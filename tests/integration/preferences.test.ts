import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { errorHandler } from '../../src/shared/http/middleware/error-handler.js';
import { preferencesRouter } from '../../src/features/preferences/preferences.routes.js';
import { defaultsRouter } from '../../src/features/defaults/defaults.routes.js';
import { prisma } from '../../src/shared/db/prisma.js';
import { truncateAll, seedDefaults } from '../helpers/test-db.js';

const app = new Hono();
app.onError(errorHandler);
app.route('/', preferencesRouter);
app.route('/defaults', defaultsRouter);

beforeAll(async () => {
  await truncateAll();
  await seedDefaults();
});

afterAll(async () => {
  await truncateAll();
});

beforeEach(async () => {
  await truncateAll();
  await seedDefaults();
});

describe('GET /users/:id/preferences', () => {
  it('новый пользователь получает дефолты', async () => {
    const res = await app.request('/users/user_123/preferences');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.userId).toBe('user_123');
    expect(body.preferences.length).toBe(6);
    expect(body.quietHours).toBeNull();

    const marketingEmail = body.preferences.find(
      (p: any) => p.notificationType === 'marketing_email',
    );
    expect(marketingEmail.enabled).toBe(false);
    expect(marketingEmail.source).toBe('default');
  });

  it('предпочтения пользователя переопределяют дефолты', async () => {
    await app.request('/users/user_123/preferences', {
      method: 'POST',
      body: JSON.stringify({
        preferences: [{ notificationType: 'marketing_email', channel: 'email', enabled: true }],
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    const res = await app.request('/users/user_123/preferences');
    const body = await res.json();
    const marketingEmail = body.preferences.find(
      (p: any) => p.notificationType === 'marketing_email',
    );
    expect(marketingEmail.enabled).toBe(true);
    expect(marketingEmail.source).toBe('user');
  });
});

describe('POST /users/:id/preferences', () => {
  it('обновляет предпочтения и возвращает итоговое состояние', async () => {
    const res = await app.request('/users/user_abc/preferences', {
      method: 'POST',
      body: JSON.stringify({
        preferences: [{ notificationType: 'marketing_email', channel: 'email', enabled: true }],
        quietHours: { startTime: '22:00', endTime: '08:00', timezone: 'Europe/Moscow' },
      }),
      headers: { 'Content-Type': 'application/json' },
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.userId).toBe('user_abc');
    expect(body.quietHours).toEqual({ startTime: '22:00', endTime: '08:00', timezone: 'Europe/Moscow' });
  });

  it('идемпотентен при двойном POST', async () => {
    const body = JSON.stringify({
      preferences: [{ notificationType: 'marketing_email', channel: 'email', enabled: false }],
    });
    const headers = { 'Content-Type': 'application/json' };

    await app.request('/users/u1/preferences', { method: 'POST', body, headers });
    await app.request('/users/u1/preferences', { method: 'POST', body, headers });

    const res = await app.request('/users/u1/preferences');
    const prefs = await res.json();
    const me = prefs.preferences.find((p: any) => p.notificationType === 'marketing_email');
    expect(me.enabled).toBe(false);

    const auditLogs = await prisma.preferencesAuditLog.findMany({
      where: { userId: 'u1', action: 'update_preference' },
    });
    expect(auditLogs).toHaveLength(1);
  });

  it('установка quietHours в null удаляет настройку', async () => {
    const headers = { 'Content-Type': 'application/json' };

    await app.request('/users/u1/preferences', {
      method: 'POST',
      body: JSON.stringify({ quietHours: { startTime: '22:00', endTime: '08:00', timezone: 'UTC' } }),
      headers,
    });

    await app.request('/users/u1/preferences', {
      method: 'POST',
      body: JSON.stringify({ quietHours: null }),
      headers,
    });

    const res = await app.request('/users/u1/preferences');
    const body = await res.json();
    expect(body.quietHours).toBeNull();
  });
});
