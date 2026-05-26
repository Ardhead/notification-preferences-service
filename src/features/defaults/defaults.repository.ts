import { prisma } from '../../shared/db/prisma.js';
import type { DefaultPreference } from '@prisma/client';

export type DefaultPreferenceRecord = DefaultPreference;

export async function findAll(): Promise<DefaultPreferenceRecord[]> {
  return prisma.defaultPreference.findMany({ orderBy: [{ notificationType: 'asc' }, { channel: 'asc' }] });
}

export async function findByTypeAndChannel(
  notificationType: string,
  channel: string,
): Promise<DefaultPreferenceRecord | null> {
  return prisma.defaultPreference.findUnique({
    where: { notificationType_channel: { notificationType, channel } },
  });
}
