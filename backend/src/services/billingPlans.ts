export type PlanCode =
  | 'none'
  | 'base_monthly'
  | 'base_annual'
  | 'premium_monthly'
  | 'premium_annual'
  | 'lifetime';

export type AccessLevel = 'none' | 'base' | 'premium' | 'lifetime';

export type Interval = 'none' | 'month' | 'year' | 'lifetime';

export interface PlanLimits {
  minutes: number;
  sessions: number;
  /**
   * Legacy field kept for compatibility.
   * Represents monthly total coach-chat messages.
   */
  chatMessages: number;
  chatMessagesPerSession: number;
  chatMessagesMonthlyTotal: number;
  improvementPlansPerWeek: number;
  improvementAnalysisRefreshesPerDay: number;
  aiScenarioUnitsPerWeek: number;
}

export interface Plan {
  accessLevel: AccessLevel;
  interval: Interval;
  limits: PlanLimits;
}

export const PLAN_DEFINITIONS: Record<Exclude<PlanCode, 'none'>, Plan> = {
  base_monthly: {
    accessLevel: 'base',
    interval: 'month',
    limits: {
      minutes: 500,
      sessions: 75,
      chatMessages: 500,
      chatMessagesPerSession: 10,
      chatMessagesMonthlyTotal: 500,
      improvementPlansPerWeek: 1,
      improvementAnalysisRefreshesPerDay: 1,
      aiScenarioUnitsPerWeek: 0,
    },
  },
  base_annual: {
    accessLevel: 'base',
    interval: 'year',
    limits: {
      minutes: 500,
      sessions: 75,
      chatMessages: 500,
      chatMessagesPerSession: 10,
      chatMessagesMonthlyTotal: 500,
      improvementPlansPerWeek: 1,
      improvementAnalysisRefreshesPerDay: 1,
      aiScenarioUnitsPerWeek: 0,
    },
  },
  premium_monthly: {
    accessLevel: 'premium',
    interval: 'month',
    limits: {
      minutes: 1500,
      sessions: 225,
      chatMessages: 1500,
      chatMessagesPerSession: 20,
      chatMessagesMonthlyTotal: 1500,
      improvementPlansPerWeek: 3,
      improvementAnalysisRefreshesPerDay: 1,
      aiScenarioUnitsPerWeek: 100,
    },
  },
  premium_annual: {
    accessLevel: 'premium',
    interval: 'year',
    limits: {
      minutes: 1500,
      sessions: 225,
      chatMessages: 1500,
      chatMessagesPerSession: 20,
      chatMessagesMonthlyTotal: 1500,
      improvementPlansPerWeek: 3,
      improvementAnalysisRefreshesPerDay: 1,
      aiScenarioUnitsPerWeek: 100,
    },
  },
  lifetime: {
    accessLevel: 'lifetime',
    interval: 'lifetime',
    limits: {
      minutes: 750,
      sessions: 115,
      chatMessages: 750,
      chatMessagesPerSession: 15,
      chatMessagesMonthlyTotal: 750,
      improvementPlansPerWeek: 2,
      improvementAnalysisRefreshesPerDay: 1,
      aiScenarioUnitsPerWeek: 75,
    },
  },
} as const;

export function getPlanByCode(code: PlanCode): Plan {
  if (code === 'none') {
    return {
      accessLevel: 'none',
      interval: 'none',
      limits: {
        minutes: 0,
        sessions: 0,
        chatMessages: 0,
        chatMessagesPerSession: 0,
        chatMessagesMonthlyTotal: 0,
        improvementPlansPerWeek: 0,
        improvementAnalysisRefreshesPerDay: 0,
        aiScenarioUnitsPerWeek: 0,
      },
    };
  }
  return PLAN_DEFINITIONS[code];
}
