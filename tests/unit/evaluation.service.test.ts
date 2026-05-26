import { describe, it, expect } from 'vitest';
import { EvaluationService } from '../../src/features/evaluation/evaluation.service.js';
import type { ContextData, EvaluateParams } from '../../src/features/evaluation/evaluation.service.js';

function makeParams(overrides: Partial<EvaluateParams> = {}): EvaluateParams {
  return {
    userId: 'u1',
    notificationType: 'marketing_email',
    channel: 'email',
    region: 'US',
    datetime: new Date('2026-05-21T10:00:00Z'),
    ...overrides,
  };
}

function makeCtx(overrides: Partial<ContextData> = {}): ContextData {
  return {
    policies: [],
    quietHours: null,
    userPrefs: [],
    defaults: [
      { notificationType: 'transactional_email', channel: 'email', enabled: true },
      { notificationType: 'marketing_email', channel: 'email', enabled: false },
    ],
    ...overrides,
  };
}

describe('EvaluationService', () => {
  const svc = new EvaluationService();

  it('все проверки пройдены — разрешено', () => {
    const result = svc.evaluate(
      makeParams({ notificationType: 'transactional_email' }),
      makeCtx({ defaults: [{ notificationType: 'transactional_email', channel: 'email', enabled: true }] }),
    );
    expect(result.decision).toBe('allow');
    expect(result.reason).toBeNull();
  });

  it('глобальная политика блокирует marketing_sms в EU', () => {
    const result = svc.evaluate(
      makeParams({ notificationType: 'marketing_sms', channel: 'sms', region: 'EU' }),
      makeCtx({
        policies: [{
          id: 'p1', notificationType: 'marketing_sms', channel: 'sms', region: 'EU',
          action: 'deny', reason: 'GDPR: explicit consent required', priority: 10,
        }],
      }),
    );
    expect(result.decision).toBe('deny');
    expect(result.reason).toBe('blocked_by_global_policy');
  });

  it('глобальная политика не срабатывает, если регион не совпадает', () => {
    const result = svc.evaluate(
      makeParams({ notificationType: 'marketing_sms', channel: 'sms', region: 'US' }),
      makeCtx({
        policies: [{
          id: 'p1', notificationType: 'marketing_sms', channel: 'sms', region: 'EU',
          action: 'deny', reason: 'GDPR', priority: 10,
        }],
      }),
    );
    expect(result.decision).toBe('allow');
  });

  it('глобальная политика с null channel применяется к любому каналу', () => {
    const result = svc.evaluate(
      makeParams({ notificationType: 'marketing_sms', channel: 'sms', region: 'EU' }),
      makeCtx({
        policies: [{
          id: 'p1', notificationType: 'marketing_sms', channel: null, region: 'EU',
          action: 'deny', reason: 'GDPR', priority: 10,
        }],
      }),
    );
    expect(result.decision).toBe('deny');
  });

  it('тихие часы блокируют marketing_push', () => {
    const result = svc.evaluate(
      makeParams({ notificationType: 'marketing_push', channel: 'push', datetime: new Date('2026-05-21T23:30:00Z') }),
      makeCtx({
        quietHours: { startTime: '22:00', endTime: '08:00', timezone: 'UTC' },
      }),
    );
    expect(result.decision).toBe('deny');
    expect(result.reason).toBe('blocked_by_quiet_hours');
  });

  it('тихие часы НЕ блокируют transactional_email', () => {
    const result = svc.evaluate(
      makeParams({ notificationType: 'transactional_email', channel: 'email', datetime: new Date('2026-05-21T23:30:00Z') }),
      makeCtx({
        quietHours: { startTime: '22:00', endTime: '08:00', timezone: 'UTC' },
      }),
    );
    expect(result.decision).toBe('allow');
  });

  it('выключенное пользователем предпочтение — disabled_by_user', () => {
    const result = svc.evaluate(
      makeParams({ notificationType: 'marketing_email', channel: 'email' }),
      makeCtx({
        userPrefs: [{ notificationType: 'marketing_email', channel: 'email', enabled: false }],
      }),
    );
    expect(result.decision).toBe('deny');
    expect(result.reason).toBe('disabled_by_user');
  });

  it('глобальная политика переопределяет предпочтение пользователя', () => {
    const result = svc.evaluate(
      makeParams({ notificationType: 'marketing_sms', channel: 'sms', region: 'EU' }),
      makeCtx({
        userPrefs: [{ notificationType: 'marketing_sms', channel: 'sms', enabled: true }],
        policies: [{
          id: 'p1', notificationType: 'marketing_sms', channel: 'sms', region: 'EU',
          action: 'deny', reason: 'GDPR', priority: 10,
        }],
      }),
    );
    expect(result.decision).toBe('deny');
    expect(result.reason).toBe('blocked_by_global_policy');
  });

  it('запасной вариант disabled_by_user: настройки нет, дефолт отключён', () => {
    const result = svc.evaluate(
      makeParams({ notificationType: 'marketing_email', channel: 'email' }),
      makeCtx(),
    );
    expect(result.decision).toBe('deny');
    expect(result.reason).toBe('disabled_by_user');
  });

  it('оптимистичный fallback: разрешено, если дефолт не найден', () => {
    const result = svc.evaluate(
      makeParams({ notificationType: 'transactional_push', channel: 'push' }),
      makeCtx({
        defaults: [],
      }),
    );
    expect(result.decision).toBe('allow');
  });

  it('явно включённое предпочтение проходит проверку', () => {
    const result = svc.evaluate(
      makeParams({ notificationType: 'marketing_email', channel: 'email' }),
      makeCtx({
        userPrefs: [{ notificationType: 'marketing_email', channel: 'email', enabled: true }],
      }),
    );
    expect(result.decision).toBe('allow');
  });
});
