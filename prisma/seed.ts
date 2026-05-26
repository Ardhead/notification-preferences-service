import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const defaults = [
  { notificationType: 'transactional_email', channel: 'email', enabled: true },
  { notificationType: 'marketing_email',     channel: 'email', enabled: false },
  { notificationType: 'transactional_sms',   channel: 'sms',   enabled: true },
  { notificationType: 'marketing_sms',       channel: 'sms',   enabled: false },
  { notificationType: 'transactional_push',  channel: 'push',  enabled: true },
  { notificationType: 'marketing_push',      channel: 'push',  enabled: false },
] as const;

async function main() {
  for (const d of defaults) {
    await prisma.defaultPreference.upsert({
      where: { notificationType_channel: { notificationType: d.notificationType, channel: d.channel } },
      update: { enabled: d.enabled },
      create: d,
    });
  }
  console.log('Seed completed');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
