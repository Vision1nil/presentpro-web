import type { PlanCode } from './billing.js';

export interface WaitlistSubmissionRequest {
  firstName: string;
  lastName: string;
  email: string;
  intendedUse?: string;
  comments?: string;
  source?: string;
  selectedPlanCode?: Exclude<PlanCode, 'none'>;
}

export interface WaitlistSubmissionResponse {
  ok: boolean;
}
