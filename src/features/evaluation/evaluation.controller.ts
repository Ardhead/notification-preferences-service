import type { Context } from 'hono';
import { EvaluationService } from './evaluation.service.js';

const evaluationService = new EvaluationService();

export async function evaluate(c: Context) {
  const data = (c as unknown as Record<string, unknown>).validated as {
    userId: string; notificationType: string; channel: string; region?: string; datetime: string;
  };

  const result = await evaluationService.evaluateForUser({
    userId: data.userId,
    notificationType: data.notificationType,
    channel: data.channel,
    region: data.region,
    datetime: new Date(data.datetime),
  });

  return c.json(result);
}
