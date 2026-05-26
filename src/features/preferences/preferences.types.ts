export interface ResolvedPreference {
  notificationType: string;
  channel: string;
  enabled: boolean;
  source: 'default' | 'user';
}

export interface ResolvedPreferences {
  userId: string;
  preferences: ResolvedPreference[];
  quietHours: {
    startTime: string;
    endTime: string;
    timezone: string;
  } | null;
}
