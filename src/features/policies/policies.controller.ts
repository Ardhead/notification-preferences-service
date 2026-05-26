import type { Context } from 'hono';
import * as policiesService from './policies.service.js';

export async function createPolicy(c: Context) {
  const data = (c as unknown as Record<string, unknown>).validated as {
    notificationType: string; channel?: string; region?: string; action: string; reason: string; priority: number;
  };
  const policy = await policiesService.createPolicy(data);
  return c.json(policy, 201);
}
