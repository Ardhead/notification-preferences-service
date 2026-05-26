import type { Context } from 'hono';
import * as preferencesService from './preferences.service.js';

export async function getPreferences(c: Context) {
  const userId = c.req.param('id')!;
  const result = await preferencesService.getResolvedPreferences(userId);
  return c.json(result);
}

export async function updatePreferences(c: Context) {
  const userId = c.req.param('id')!;
  const data = (c as unknown as Record<string, unknown>).validated as {
    preferences?: { notificationType: string; channel: string; enabled: boolean }[];
    quietHours?: { startTime: string; endTime: string; timezone: string } | null;
  };
  const result = await preferencesService.updatePreferences(userId, data);
  return c.json(result);
}
