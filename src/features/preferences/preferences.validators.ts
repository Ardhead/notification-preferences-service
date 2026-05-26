import { z } from 'zod';

export const preferenceEntrySchema = z.object({
  notificationType: z.string().min(1),
  channel: z.string().min(1),
  enabled: z.boolean(),
});

export const quietHoursSchema = z.object({
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  endTime: z.string().regex(/^\d{2}:\d{2}$/),
  timezone: z.string().min(1),
});

export const updatePreferencesSchema = z.object({
  preferences: z.array(preferenceEntrySchema).optional(),
  quietHours: quietHoursSchema.nullable().optional(),
});
