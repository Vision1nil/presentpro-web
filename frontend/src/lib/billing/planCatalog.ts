import type { PlanCode } from '@/lib/types/billing';

type BillingPlanCatalogEntry = {
  code: Exclude<PlanCode, 'none'>;
  name: string;
  description: string;
  features: string[];
  monthlyPrice?: number;
  annualPrice?: number;
  oneTimePrice?: number;
  badge?: string;
  popular?: boolean;
  isLifetime?: boolean;
};

export const PLAN_DISPLAY_NAMES: Record<PlanCode, string> = {
  base_monthly: 'Base (Monthly)',
  base_annual: 'Base (Annual)',
  premium_monthly: 'Premium (Monthly)',
  premium_annual: 'Premium (Annual)',
  lifetime: 'Lifetime',
  none: 'No Active Plan',
};

export const BILLING_PLAN_CATALOG: BillingPlanCatalogEntry[] = [
  {
    code: 'base_monthly',
    name: 'Base',
    description: 'Perfect for occasional practice',
    monthlyPrice: 15,
    annualPrice: 150,
    features: [
      '500 minutes/month',
      '75 camera sessions/month',
      '10 chat messages/session',
      '500 total chat messages/month',
      'Access to more than 200 drills',
      '1 new improvement plan/week',
      'Video playback',
    ],
  },
  {
    code: 'premium_monthly',
    name: 'Premium',
    description: 'Get interview-ready, fast',
    monthlyPrice: 30,
    annualPrice: 250,
    features: [
      '1,500 minutes/month',
      '225 camera sessions/month',
      '20 chat messages/session',
      '1,500 total chat messages/month',
      '3 new improvement plans/week',
      'Custom practice topics',
      'AI-generated scenarios',
    ],
    popular: true,
  },
  {
    code: 'lifetime',
    name: 'Lifetime',
    description: 'One-time payment, forever access',
    oneTimePrice: 150,
    features: [
      '750 minutes/month',
      '115 camera sessions/month',
      '15 chat messages/session',
      '750 total chat messages/month',
      '2 new improvement plans/week',
      'All Premium features',
      'One-time payment',
    ],
    badge: 'Limited: First 100 only',
    isLifetime: true,
  },
];

export type PricingPlanCard = {
  name: string;
  description: string;
  features: string[];
  planCodes: { monthly: PlanCode; annual: PlanCode };
  monthlyPrice?: number;
  annualPrice?: number;
  price?: number;
  badge?: string;
  popular?: boolean;
  isLifetime?: boolean;
};

export const PRICING_PLAN_CARDS: PricingPlanCard[] = BILLING_PLAN_CATALOG.map((plan) => {
  if (plan.code === 'lifetime') {
    return {
      name: plan.name,
      description: plan.description,
      price: plan.oneTimePrice ?? 0,
      features: plan.features,
      badge: plan.badge,
      popular: plan.popular,
      isLifetime: true,
      planCodes: { monthly: 'lifetime', annual: 'lifetime' },
    };
  }

  const annualCode = plan.code === 'base_monthly' ? 'base_annual' : 'premium_annual';
  return {
    name: plan.name,
    description: plan.description,
    monthlyPrice: plan.monthlyPrice,
    annualPrice: plan.annualPrice,
    features: plan.features,
    popular: plan.popular,
    planCodes: { monthly: plan.code, annual: annualCode },
  };
});

type BillingSummaryPlanCode = Exclude<PlanCode, 'none'>;

const BILLING_SUMMARY_BY_CODE: Record<BillingSummaryPlanCode, string> = {
  base_monthly: '500 minutes • 75 sessions • 10 msgs/session • 1 plan/week',
  base_annual: '500 minutes • 75 sessions • 10 msgs/session • 1 plan/week',
  premium_monthly: '1,500 minutes • 225 sessions • 20 msgs/session • 3 plans/week',
  premium_annual: '1,500 minutes • 225 sessions • 20 msgs/session • 3 plans/week',
  lifetime: '750 minutes • 115 sessions • 15 msgs/session • 2 plans/week',
};

export function getBillingPlanSummary(planCode: BillingSummaryPlanCode): string {
  return BILLING_SUMMARY_BY_CODE[planCode];
}
