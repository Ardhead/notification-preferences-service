import { z } from 'zod';

export const evaluateSchema = z.object({
  userId: z.string().min(1),
  notificationType: z.string().min(1),
  channel: z.string().min(1),
  region: z.string().optional(),
  datetime: z.string().datetime(),
});
