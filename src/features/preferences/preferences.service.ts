import type { ResolvedPreferences } from './preferences.types.js';
import * as preferencesRepository from './preferences.repository.js';
import * as defaultsRepository from '../defaults/defaults.repository.js';

export async function getResolvedPreferences(userId: string): Promise<ResolvedPreferences> {
  const [userPrefs, defaults, quietHours] = await Promise.all([
    preferencesRepository.findByUser(userId),
    defaultsRepository.findAll(),
    preferencesRepository.getQuietHours(userId),
  ]);

  const userPrefMap = new Map(
    userPrefs.map(p => [`${p.notificationType}:${p.channel}`, p]),
  );

  const preferences = defaults.map(d => {
    const userPref = userPrefMap.get(`${d.notificationType}:${d.channel}`);
    if (userPref) {
      return { notificationType: d.notificationType, channel: d.channel, enabled: userPref.enabled, source: 'user' as const };
    }
    return { notificationType: d.notificationType, channel: d.channel, enabled: d.enabled, source: 'default' as const };
  });

  return {
    userId,
    preferences,
    quietHours: quietHours ? { startTime: quietHours.startTime, endTime: quietHours.endTime, timezone: quietHours.timezone } : null,
  };
}

export async function updatePreferences(
  userId: string,
  data: {
    preferences?: { notificationType: string; channel: string; enabled: boolean }[];
    quietHours?: { startTime: string; endTime: string; timezone: string } | null;
  },
): Promise<ResolvedPreferences> {
  if (data.preferences) {
    for (const pref of data.preferences) {
      const existing = await preferencesRepository.findByUser(userId);
      const oldPref = existing.find(
        p => p.notificationType === pref.notificationType && p.channel === pref.channel,
      );

      await preferencesRepository.upsertPreference(userId, pref.notificationType, pref.channel, pref.enabled);

      if (!oldPref || oldPref.enabled !== pref.enabled) {
        await preferencesRepository.createAuditLog({
          userId,
          action: 'update_preference',
          notificationType: pref.notificationType,
          channel: pref.channel,
          oldValue: oldPref ? { enabled: oldPref.enabled } : null,
          newValue: { enabled: pref.enabled },
        });
      }
    }
  }

  if (data.quietHours !== undefined) {
    const existingQh = await preferencesRepository.getQuietHours(userId);

    if (data.quietHours === null) {
      if (existingQh) {
        await preferencesRepository.deleteQuietHours(userId);
        await preferencesRepository.createAuditLog({
          userId,
          action: 'update_quiet_hours',
          oldValue: { startTime: existingQh.startTime, endTime: existingQh.endTime, timezone: existingQh.timezone },
          newValue: null,
        });
      }
    } else {
      const changed = !existingQh
        || existingQh.startTime !== data.quietHours.startTime
        || existingQh.endTime !== data.quietHours.endTime
        || existingQh.timezone !== data.quietHours.timezone;

      await preferencesRepository.upsertQuietHours(
        userId, data.quietHours.startTime, data.quietHours.endTime, data.quietHours.timezone,
      );

      if (changed) {
        await preferencesRepository.createAuditLog({
          userId,
          action: 'update_quiet_hours',
          oldValue: existingQh ? { startTime: existingQh.startTime, endTime: existingQh.endTime, timezone: existingQh.timezone } : null,
          newValue: { startTime: data.quietHours.startTime, endTime: data.quietHours.endTime, timezone: data.quietHours.timezone },
        });
      }
    }
  }

  return getResolvedPreferences(userId);
}
