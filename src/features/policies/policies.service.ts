import * as policiesRepository from './policies.repository.js';

export async function createPolicy(data: {
  notificationType: string;
  channel?: string;
  region?: string;
  action: string;
  reason: string;
  priority: number;
}) {
  return policiesRepository.create(data);
}
