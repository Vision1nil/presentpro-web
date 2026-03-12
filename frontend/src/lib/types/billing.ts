/**
 * Billing Types
 * Type definitions for Stripe billing integration
 */

export type PlanCode = 'none' | 'base_monthly' | 'base_annual' | 'premium_monthly' | 'premium_annual' | 'lifetime';

export interface EntitlementStatus {
  isActive: boolean;
  accessLevel: string;
  planCode: PlanCode;
  interval: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

export interface PlanLimits {
  minutes: number;
  sessions: number;
  chatMessages: number;
  chatMessagesPerSession: number;
  chatMessagesMonthlyTotal: number;
  improvementPlansPerWeek: number;
  improvementAnalysisRefreshesPerDay: number;
  aiScenarioUnitsPerWeek: number;
}

export interface MonthlyUsage {
  periodStart: string;
  minutesUsed: number;
  sessionsUsed: number;
  chatMessagesUsed: number;
  transcriptTokensUsed: number;
  storageBytesUsed: number;
}

export interface PremiumFeatures {
  customPracticeOther: boolean;
  aiGeneratedScenarios: boolean;
}

export interface FeatureUsage {
  aiScenarioUnitsUsed: number;
  aiScenarioPeriodStart: string;
}

export interface BillingStatusResponse {
  entitlement: EntitlementStatus;
  limits: PlanLimits;
  usage: MonthlyUsage;
  featureUsage: FeatureUsage;
  premiumFeatures: PremiumFeatures;
}

export interface CheckoutSessionResponse {
  url: string;
}

export interface PortalSessionResponse {
  url: string;
}

export interface StartSignupCheckoutRequest {
  planCode: PlanCode;
  email: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  password: string;
  acceptedLegal: boolean;
}

export interface CheckoutResultResponse {
  ready: boolean;
  redirectUrl?: string;
}
