export const NotificationType = {
  TRANSACTIONAL_EMAIL: 'transactional_email',
  MARKETING_EMAIL:     'marketing_email',
  TRANSACTIONAL_SMS:   'transactional_sms',
  MARKETING_SMS:       'marketing_sms',
  TRANSACTIONAL_PUSH:  'transactional_push',
  MARKETING_PUSH:      'marketing_push',
  TRANSACTIONAL_MESSENGER: 'transactional_messenger',
  MARKETING_MESSENGER:     'marketing_messenger',
} as const;
export type NotificationType = typeof NotificationType[keyof typeof NotificationType];

export const Channel = {
  EMAIL: 'email', SMS: 'sms', PUSH: 'push', MESSENGER: 'messenger',
} as const;
export type Channel = typeof Channel[keyof typeof Channel];

export const PolicyAction = { ALLOW: 'allow', DENY: 'deny' } as const;
export type PolicyAction = typeof PolicyAction[keyof typeof PolicyAction];

export const DenyReason = {
  DISABLED_BY_USER:         'disabled_by_user',
  BLOCKED_BY_GLOBAL_POLICY: 'blocked_by_global_policy',
  BLOCKED_BY_QUIET_HOURS:   'blocked_by_quiet_hours',
  UNKNOWN:                  'unknown',
} as const;
export type DenyReason = typeof DenyReason[keyof typeof DenyReason];
