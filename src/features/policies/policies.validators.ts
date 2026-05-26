import { z } from 'zod';

export const createPolicySchema = z.object({
  notificationType: z.string().min(1),
  channel: z.string().optional(),
  region: z.string().optional(),
  action: z.enum(['allow', 'deny']),
  reason: z.string().min(1),
  priority: z.number().int().default(0),
});
