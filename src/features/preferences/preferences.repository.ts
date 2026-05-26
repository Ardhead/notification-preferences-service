import { prisma } from '../../shared/db/prisma.js';
import { logger } from '../../shared/logging/logger.js';
import type { UserPreference, UserQuietHours } from '@prisma/client';

export type UserPreferenceRecord = UserPreference;
export type UserQuietHoursRecord = UserQuietHours;

export async function findByUser(userId: string): Promise<UserPreferenceRecord[]> {
  return prisma.userPreference.findMany({ where: { userId } });
}

export async function upsertPreference(
  userId: string,
  notificationType: string,
  channel: string,
  enabled: boolean,
): Promise<UserPreferenceRecord> {
  return prisma.userPreference.upsert({
    where: { userId_notificationType_channel: { userId, notificationType, channel } },
    update: { enabled },
    create: { userId, notificationType, channel, enabled },
  });
}

export async function getQuietHours(userId: string): Promise<UserQuietHoursRecord | null> {
  return prisma.userQuietHours.findUnique({ where: { userId } });
}

export async function upsertQuietHours(
  userId: string,
  startTime: string,
  endTime: string,
  timezone: string,
): Promise<UserQuietHoursRecord> {
  return prisma.userQuietHours.upsert({
    where: { userId },
    update: { startTime, endTime, timezone },
    create: { userId, startTime, endTime, timezone },
  });
}

export async function deleteQuietHours(userId: string): Promise<void> {
  await prisma.userQuietHours.deleteMany({ where: { userId } });
}

export async function createAuditLog(data: {
  userId: string;
  action: string;
  notificationType?: string;
  channel?: string;
  oldValue?: unknown;
  newValue?: unknown;
}): Promise<void> {
  // DECISION: используем `as any` для обхода строгих типов JSON от Prisma
  await prisma.preferencesAuditLog.create({ data: data as any });
  logger.info({ event: 'preferences_updated', ...data, auditLogId: data.action });
}
