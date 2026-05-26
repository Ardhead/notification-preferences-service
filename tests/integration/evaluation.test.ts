import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { errorHandler } from '../../src/shared/http/middleware/error-handler.js';
import { evaluationRouter } from '../../src/features/evaluation/evaluation.routes.js';
import { preferencesRouter } from '../../src/features/preferences/preferences.routes.js';
import { policiesRouter } from '../../src/features/policies/policies.routes.js';
import { truncateAll, seedDefaults } from '../helpers/test-db.js';

const app = new Hono();
app.onError(errorHandler);
app.route('/', evaluationRouter);
app.route('/', preferencesRouter);
app.route('/admin/policies', policiesRouter);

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

function evaluate(body: Record<string, unknown>) {
  return app.request('/evaluate', {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('POST /evaluate', () => {
  it('разрешает transactional_email по умолчанию', async () => {
    const res = await evaluate({
      userId: 'u1', notificationType: 'transactional_email', channel: 'email', datetime: '2026-05-21T10:00:00Z',
    });
    const body = await res.json();
    expect(body.decision).toBe('allow');
  });

  it('запрещает marketing_email по умолчанию (дефолт отключён)', async () => {
    const res = await evaluate({
      userId: 'u1', notificationType: 'marketing_email', channel: 'email', datetime: '2026-05-21T10:00:00Z',
    });
    const body = await res.json();
    expect(body.decision).toBe('deny');
    expect(body.reason).toBe('disabled_by_user');
  });

  it('разрешает marketing_email, если пользователь его включил', async () => {
    await app.request('/users/u1/preferences', {
      method: 'POST',
      body: JSON.stringify({
        preferences: [{ notificationType: 'marketing_email', channel: 'email', enabled: true }],
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    const res = await evaluate({
      userId: 'u1', notificationType: 'marketing_email', channel: 'email', datetime: '2026-05-21T10:00:00Z',
    });
    const body = await res.json();
    expect(body.decision).toBe('allow');
  });

  it('тихие часы блокируют marketing_push', async () => {
    await app.request('/users/u1/preferences', {
      method: 'POST',
      body: JSON.stringify({
        quietHours: { startTime: '22:00', endTime: '08:00', timezone: 'UTC' },
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    const res = await evaluate({
      userId: 'u1', notificationType: 'marketing_push', channel: 'push', datetime: '2026-05-21T23:00:00Z',
    });
    const body = await res.json();
    expect(body.decision).toBe('deny');
    expect(body.reason).toBe('blocked_by_quiet_hours');
  });

  it('тихие часы НЕ блокируют transactional_email', async () => {
    await app.request('/users/u1/preferences', {
      method: 'POST',
      body: JSON.stringify({
        quietHours: { startTime: '22:00', endTime: '08:00', timezone: 'UTC' },
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    const res = await evaluate({
      userId: 'u1', notificationType: 'transactional_email', channel: 'email', datetime: '2026-05-21T23:00:00Z',
    });
    const body = await res.json();
    expect(body.decision).toBe('allow');
  });

  it('глобальная политика запрещает marketing_sms в EU', async () => {
    await app.request('/admin/policies', {
      method: 'POST',
      body: JSON.stringify({
        notificationType: 'marketing_sms', channel: 'sms', region: 'EU',
        action: 'deny', reason: 'GDPR', priority: 10,
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    const res = await evaluate({
      userId: 'u1', notificationType: 'marketing_sms', channel: 'sms', region: 'EU', datetime: '2026-05-21T10:00:00Z',
    });
    const body = await res.json();
    expect(body.decision).toBe('deny');
    expect(body.reason).toBe('blocked_by_global_policy');
  });

  it('глобальная политика переопределяет предпочтение пользователя', async () => {
    await app.request('/users/u1/preferences', {
      method: 'POST',
      body: JSON.stringify({
        preferences: [{ notificationType: 'marketing_sms', channel: 'sms', enabled: true }],
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    await app.request('/admin/policies', {
      method: 'POST',
      body: JSON.stringify({
        notificationType: 'marketing_sms', channel: 'sms', region: 'EU',
        action: 'deny', reason: 'GDPR', priority: 10,
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    const res = await evaluate({
      userId: 'u1', notificationType: 'marketing_sms', channel: 'sms', region: 'EU', datetime: '2026-05-21T10:00:00Z',
    });
    const body = await res.json();
    expect(body.decision).toBe('deny');
    expect(body.reason).toBe('blocked_by_global_policy');
  });
});
