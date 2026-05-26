import { prisma } from '../../shared/db/prisma.js';
import type { GlobalPolicy } from '@prisma/client';

export type GlobalPolicyRecord = GlobalPolicy;

export async function findAll(): Promise<GlobalPolicyRecord[]> {
  return prisma.globalPolicy.findMany({ orderBy: { priority: 'desc' } });
}

export async function create(data: {
  notificationType: string;
  channel?: string;
  region?: string;
  action: string;
  reason: string;
  priority: number;
}): Promise<GlobalPolicyRecord> {
  return prisma.globalPolicy.create({ data });
}
