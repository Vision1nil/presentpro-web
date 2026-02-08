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
  chatMessages: number;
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
    limits: { minutes: 500, sessions: 75, chatMessages: 10 },
  },
  base_annual: {
    accessLevel: 'base',
    interval: 'year',
    limits: { minutes: 500, sessions: 75, chatMessages: 10 },
  },
  premium_monthly: {
    accessLevel: 'premium',
    interval: 'month',
    limits: { minutes: 1500, sessions: 225, chatMessages: 30 },
  },
  premium_annual: {
    accessLevel: 'premium',
    interval: 'year',
    limits: { minutes: 1500, sessions: 225, chatMessages: 30 },
  },
  lifetime: {
    accessLevel: 'lifetime',
    interval: 'lifetime',
    limits: { minutes: 750, sessions: 113, chatMessages: 15 },
  },
} as const;

export function getPlanByCode(code: PlanCode): Plan {
  if (code === 'none') {
    return {
      accessLevel: 'none',
      interval: 'none',
      limits: { minutes: 0, sessions: 0, chatMessages: 0 },
    };
  }
  return PLAN_DEFINITIONS[code];
}
