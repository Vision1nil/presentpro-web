import type { BillingStatus } from './billingUsage.js';

export const DEMO_STATUS_VALUES = ['eligible', 'in_progress', 'completed', 'expired'] as const;

export type DemoStatus = (typeof DEMO_STATUS_VALUES)[number];

export type DemoProfileState = {
  first_name: string | null;
  last_name: string | null;
  date_of_birth: string | null;
  demo_status?: string | null;
  demo_session_id?: string | null;
  demo_started_at?: string | null;
  demo_completed_at?: string | null;
  demo_expires_at?: string | null;
};

export function normalizeDemoStatus(value: string | null | undefined): DemoStatus {
  if (value && DEMO_STATUS_VALUES.includes(value as DemoStatus)) {
    return value as DemoStatus;
  }
  return 'eligible';
}

export function requiresProfileCompletion(
  billing: Pick<BillingStatus, 'entitlement'>,
  profile: Pick<DemoProfileState, 'first_name' | 'last_name' | 'date_of_birth'>
): boolean {
  if (!billing.entitlement.isActive) {
    return false;
  }

  return !profile.first_name || !profile.last_name || !profile.date_of_birth;
}
