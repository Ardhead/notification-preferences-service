import { isInQuietHours } from '../../shared/domain/time.js';
import { logger } from '../../shared/logging/logger.js';
import * as preferencesRepository from '../preferences/preferences.repository.js';
import * as defaultsRepository from '../defaults/defaults.repository.js';
import * as policiesRepository from '../policies/policies.repository.js';

export interface GlobalPolicyInput {
  id: string;
  notificationType: string;
  channel: string | null;
  region: string | null;
  action: string;
  reason: string;
  priority: number;
}

export interface UserPreferenceInput {
  notificationType: string;
  channel: string;
  enabled: boolean;
}

export interface DefaultPreferenceInput {
  notificationType: string;
  channel: string;
  enabled: boolean;
}

export interface QuietHoursInput {
  startTime: string;
  endTime: string;
  timezone: string;
}

export interface EvaluateParams {
  userId: string;
  notificationType: string;
  channel: string;
  region?: string;
  datetime: Date;
}

export interface ContextData {
  policies: GlobalPolicyInput[];
  quietHours: QuietHoursInput | null;
  userPrefs: UserPreferenceInput[];
  defaults: DefaultPreferenceInput[];
}

export interface EvaluateResult {
  decision: 'allow' | 'deny';
  reason: string | null;
  explanation: string;
}

// TODO(metrics): counter notification_evaluations_total{decision,notificationType,channel}
// TODO(metrics): histogram notification_evaluation_duration_ms{notificationType}

export class EvaluationService {
  async evaluateForUser(params: EvaluateParams): Promise<EvaluateResult> {
    const [userPrefs, defaults, policies, quietHours] = await Promise.all([
      preferencesRepository.findByUser(params.userId),
      defaultsRepository.findAll(),
      policiesRepository.findAll(),
      preferencesRepository.getQuietHours(params.userId),
    ]);

    const result = this.evaluate(params, {
      userPrefs: userPrefs.map(p => ({ notificationType: p.notificationType, channel: p.channel, enabled: p.enabled })),
      defaults: defaults.map(d => ({ notificationType: d.notificationType, channel: d.channel, enabled: d.enabled })),
      policies: policies.map(p => ({
        id: p.id,
        notificationType: p.notificationType,
        channel: p.channel,
        region: p.region,
        action: p.action,
        reason: p.reason,
        priority: p.priority,
      })),
      quietHours: quietHours ? { startTime: quietHours.startTime, endTime: quietHours.endTime, timezone: quietHours.timezone } : null,
    });

    // TODO(metrics): counter notification_evaluations_total{decision,notificationType,channel}

    logger.info({
      event: 'notification_evaluated',
      userId: params.userId,
      notificationType: params.notificationType,
      channel: params.channel,
      region: params.region,
      decision: result.decision,
      reason: result.reason,
    });

    return result;
  }

  evaluate(params: EvaluateParams, ctx: ContextData): EvaluateResult {
    // 1. Глобальные политики
    for (const policy of ctx.policies) {
      if (policy.notificationType !== params.notificationType) continue;
      if (policy.channel !== null && policy.channel !== params.channel) continue;
      if (policy.region !== null && policy.region !== params.region) continue;

      if (policy.action === 'deny') {
        return {
          decision: 'deny',
          reason: 'blocked_by_global_policy',
          explanation: policy.reason,
        };
      }
    }

    // 2. Тихие часы (только для marketing)
    const isMarketing = params.notificationType.startsWith('marketing_');
    if (isMarketing && ctx.quietHours) {
      if (isInQuietHours(params.datetime, ctx.quietHours)) {
        return {
          decision: 'deny',
          reason: 'blocked_by_quiet_hours',
          explanation: `Quiet hours ${ctx.quietHours.startTime}-${ctx.quietHours.endTime} (${ctx.quietHours.timezone})`,
        };
      }
    }

    // 3. Предпочтения пользователя
    const userPref = ctx.userPrefs.find(
      p => p.notificationType === params.notificationType && p.channel === params.channel,
    );
    if (userPref && !userPref.enabled) {
      return {
        decision: 'deny',
        reason: 'disabled_by_user',
        explanation: `${params.notificationType} on ${params.channel} is disabled by user`,
      };
    }

    // 4. Запасные дефолты
    if (userPref && userPref.enabled) {
      return { decision: 'allow', reason: null, explanation: 'All checks passed' };
    }

    const defaultPref = ctx.defaults.find(
      p => p.notificationType === params.notificationType && p.channel === params.channel,
    );
    if (defaultPref && !defaultPref.enabled) {
      return {
        decision: 'deny',
        reason: 'disabled_by_user',
        explanation: `${params.notificationType} on ${params.channel} is disabled by default`,
      };
    }

    // 5. Разрешить
    return { decision: 'allow', reason: null, explanation: 'All checks passed' };
  }
}
