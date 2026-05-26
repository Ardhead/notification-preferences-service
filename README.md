# Notification Preferences Service

Микросервис для хранения настроек уведомлений пользователей. Не отправляет уведомления — только отвечает на вопрос «можно ли отправить?».

## Быстрый старт

```bash
docker compose up --build
```

Сервер слушает `http://localhost:3000`. Проверка: `curl http://localhost:3000/health`.

Контейнер сам ждёт PostgreSQL, накатывает миграции, заливает дефолты (`seed.ts`) и запускает сервер с hot-reload (исходники смонтированы как volume).

## Тесты

```bash
npm test               # все
npm run test:unit       # unit (быстрые, без БД)
npm run test:integration  # integration (нужен PostgreSQL)
npm run test:coverage   # с покрытием
```

## API

### Предпочтения пользователя

```bash
# получить (дефолты + пользовательские)
curl http://localhost:3000/users/user_123/preferences

# изменить
curl -X POST http://localhost:3000/users/user_123/preferences \
  -H "Content-Type: application/json" \
  -d '{
    "preferences": [
      {"notificationType": "marketing_email", "channel": "email", "enabled": false}
    ],
    "quietHours": {
      "startTime": "22:00",
      "endTime": "08:00",
      "timezone": "Europe/Moscow"
    }
  }'
```

`quietHours: null` — удаляет настройку тихих часов. Оба поля (`preferences`, `quietHours`) опциональны. Операция идемпотентна (upsert), аудит-лог пишется только при реальном изменении.

### Оценка (evaluate)

```bash
curl -X POST http://localhost:3000/evaluate \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user_123",
    "notificationType": "marketing_email",
    "channel": "email",
    "region": "EU",
    "datetime": "2026-05-21T21:30:00Z"
  }'
```

Всегда возвращает 200. `decision: "allow"` или `"deny"` c `reason`.

### Глобальные политики (admin)

```bash
curl -X POST http://localhost:3000/admin/policies \
  -H "Content-Type: application/json" \
  -d '{
    "notificationType": "marketing_sms",
    "channel": "sms",
    "region": "EU",
    "action": "deny",
    "reason": "GDPR: explicit consent required",
    "priority": 10
  }'
```

### Дефолты

```bash
curl http://localhost:3000/defaults
```

## Архитектура

```
src/
├── features/           # изолированные фичи
│   ├── preferences/    # настройки пользователя + quiet hours
│   ├── evaluation/     # алгоритм принятия решения
│   ├── policies/       # глобальные политики
│   └── defaults/       # дефолтные предпочтения
├── shared/             # общее
│   ├── domain/         # enums, time (isInQuietHours)
│   ├── db/             # PrismaClient (синглтон)
│   ├── config/         # env (Zod-схема)
│   ├── logging/        # Pino-логгер
│   └── http/           # ошибки, middleware
└── index.ts            # сборка Hono-приложения
```

Каждая фича — свой модуль со слоями `routes → controller → service → repository`. Импорты между фичами запрещены — общая логика выносится в `shared/`.

### Алгоритм evaluate

Порядок проверок строгий:

1. **Глобальные политики** — первая совпавшая `deny` останавливает проверку.
2. **Тихие часы** — только для `marketing_*` типов. Время проверяется в часовом поясе пользователя (через `date-fns-tz`, поддержка перехода через полночь).
3. **Предпочтения пользователя** — явный `enabled: false` → deny.
4. **Дефолты** — если пользовательской записи нет, используется `DefaultPreference`. Если и его нет — оптимистичный `enabled: true`.
5. **Allow**.

### Основные решения

| Решение | Почему |
|---|---|
| **Feature-based структура** | Изоляция: фичи не импортируют друг друга напрямую. Если нужна чужая логика — только через `shared/`. |
| **Controller как прослойка** | Роуты только определяют эндпоинты. Контроллеры парсят HTTP и вызывают сервисы. Сервисы ничего не знают про HTTP. |
| **Zod на входе** | Единая точка валидации через middleware — ни один невалидный запрос не дойдёт до бизнес-логики. |
| **Prisma upsert** | `POST /users/:id/preferences` идемпотентен — повторный вызов с теми же данными не создаёт дублей. Аудит-лог пишется только при изменении. |
| **isInQuietHours чистая функция** | Никакой магии — принимает `Date` и `quietHours`, возвращает `boolean`. Легко тестируется, в том числе граничные случаи (переход через полночь, часовые пояса). |
| **Optimistic fallback** | Если для пары `(notificationType, channel)` нет ни пользовательской настройки, ни дефолта — считаем `enabled: true`. Сервис не хранит master-данные пользователей. |
| **Оценка всегда 200** | `POST /evaluate` возвращает 200 даже при `deny`. 400 — только ошибка валидации. |

## Что дальше (до продакшена)

- **Метрики (Prometheus)**: счётчики и гистограммы уже размечены `TODO(metrics)` в коде. Подключить `@hono/prometheus` или собрать через `prom-client`.
- **PgBouncer**: для высоких нагрузок понадобится PgBouncer в режиме transaction pooling поверх текущего `connection_limit=10`.
- **Rate limiting**: на `POST /evaluate` через middleware (Hono поддерживает) (не факт что надо, но хз).
- **Request ID**: сквозной идентификатор для трейсинга запросов через логгер.
- **OpenAPI / Scalar**: авто-генерация спецификации из Zod-схем.
- **CI/CD**: GitHub Actions — линтер, сборка, тесты (unit + integration в `docker compose`).
- **Миграции в CI**: `prisma migrate deploy` вместо `prisma migrate dev` для прода.
- **Idempotency key**: опциональный заголовок `Idempotency-Key` для повторной отправки без риска дублей.
- **Очередь отправки**: после `POST /evaluate` с `decision: "allow"` — класть задачу в очередь (RabbitMQ / Kafka / SQS) вместо того, чтобы клиент сам дёргал другой сервис. Это отвяжет принятие решения от фактической отправки, даст retry и dead-letter для упавших уведомлений.
