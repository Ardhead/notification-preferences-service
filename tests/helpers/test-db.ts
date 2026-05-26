import { prisma } from '../../src/shared/db/prisma.js';

let lock: Promise<void> = Promise.resolve();

async function withLock<T>(fn: () => Promise<T>): Promise<T> {
  let release: () => void;
  const prev = lock;
  lock = new Promise<void>((resolve) => { release = resolve; });
  await prev;
  try {
    return await fn();
  } finally {
    release!();
  }
}

export async function truncateAll(): Promise<void> {
  return withLock(async () => {
    const tablenames = ['PreferencesAuditLog', 'GlobalPolicy', 'UserQuietHours', 'UserPreference', 'DefaultPreference'];
    for (const name of tablenames) {
      await prisma.$executeRawUnsafe(`TRUNCATE TABLE "${name}" CASCADE;`);
    }
  });
}

export async function seedDefaults(): Promise<void> {
  return withLock(async () => {
    const defaults = [
      { notificationType: 'transactional_email', channel: 'email', enabled: true },
      { notificationType: 'marketing_email',     channel: 'email', enabled: false },
      { notificationType: 'transactional_sms',   channel: 'sms',   enabled: true },
      { notificationType: 'marketing_sms',       channel: 'sms',   enabled: false },
      { notificationType: 'transactional_push',  channel: 'push',  enabled: true },
      { notificationType: 'marketing_push',      channel: 'push',  enabled: false },
    ];
    for (const d of defaults) {
      await prisma.defaultPreference.upsert({
        where: { notificationType_channel: { notificationType: d.notificationType, channel: d.channel } },
        update: { enabled: d.enabled },
        create: d,
      });
    }
  });
}
