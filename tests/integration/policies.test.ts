import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { Hono } from 'hono';
import { errorHandler } from '../../src/shared/http/middleware/error-handler.js';
import { policiesRouter } from '../../src/features/policies/policies.routes.js';
import { truncateAll } from '../helpers/test-db.js';

const app = new Hono();
app.onError(errorHandler);
app.route('/admin/policies', policiesRouter);

beforeAll(async () => {
  await truncateAll();
});

afterAll(async () => {
  await truncateAll();
});

beforeEach(async () => {
  await truncateAll();
});

describe('POST /admin/policies', () => {
  it('создаёт глобальную политику', async () => {
    const res = await app.request('/admin/policies', {
      method: 'POST',
      body: JSON.stringify({
        notificationType: 'marketing_sms', channel: 'sms', region: 'EU',
        action: 'deny', reason: 'GDPR', priority: 10,
      }),
      headers: { 'Content-Type': 'application/json' },
    });
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.notificationType).toBe('marketing_sms');
    expect(body.action).toBe('deny');
    expect(body.id).toBeDefined();
  });

  it('возвращает 400 при невалидном теле', async () => {
    const res = await app.request('/admin/policies', {
      method: 'POST',
      body: JSON.stringify({ notificationType: '' }),
      headers: { 'Content-Type': 'application/json' },
    });
    expect(res.status).toBe(400);
  });
});
