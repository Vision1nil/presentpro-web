'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Topbar } from '@/components/site/Topbar';
import { Footer } from '@/components/site/Footer';
import { ButtonLink } from '@/components/ui/button-link';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { createCheckoutSession, getBillingStatus } from '@/lib/services/api';
import type { PlanCode } from '@/lib/types/billing';
import { getDisabledReason } from '@/lib/billing/planTransitions';
import { getCheckoutErrorMessage } from '@/lib/billing/checkoutErrors';
import styles from './pricing.module.css';

type SubscriptionPlan =
  | {
      name: string;
      description: string;
      monthlyPrice: number;
      annualPrice: number;
      features: string[];
      planCodes: { monthly: PlanCode; annual: PlanCode };
      popular?: boolean;
      badge?: string;
      isLifetime?: false;
    }
  | {
      name: string;
      description: string;
      price: number;
      features: string[];
      planCodes: { monthly: PlanCode; annual: PlanCode };
      popular?: boolean;
      badge: string;
      isLifetime: true;
    };

const plans: SubscriptionPlan[] = [
  {
    name: 'Base',
    description: 'Perfect for occasional practice',
    monthlyPrice: 15,
    annualPrice: 150,
    features: [
      '500 minutes/month',
      '75 camera sessions/month',
      'Access to more than 200 drills',
      '10 chat messages/session',
      '500 total chat messages/month',
      '1 new improvement plan/week',
      'Video playback',
    ],
    planCodes: { monthly: 'base_monthly', annual: 'base_annual' },
  },
  {
    name: 'Premium',
    description: 'For serious presenters',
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
    planCodes: { monthly: 'premium_monthly', annual: 'premium_annual' },
    popular: true,
  },
  {
    name: 'Lifetime',
    description: 'One-time payment, forever access',
    price: 150,
    isLifetime: true,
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
    planCodes: { monthly: 'lifetime', annual: 'lifetime' },
  },
];

const validPlanCodes = new Set<PlanCode>([
  'base_monthly',
  'base_annual',
  'premium_monthly',
  'premium_annual',
  'lifetime',
]);

function formatMonthlyEquivalent(annualPrice: number, planName: string): string {
  const value = annualPrice / 12;
  if (planName === 'Premium') {
    return String(Math.round(value));
  }
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

export default function PricingPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isAnnual, setIsAnnual] = useState(true);
  const [loading, setLoading] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [billingReady, setBillingReady] = useState(false);
  const [currentPlanCode, setCurrentPlanCode] = useState<PlanCode>('none');
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const autoStartAttemptRef = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setBillingReady(true);
      return;
    }

    const initialize = async () => {
      const { data } = await supabase.auth.getUser();
      const isSignedIn = Boolean(data.user);
      if (cancelled) return;

      setSignedIn(isSignedIn);
      setCheckoutError(null);

      if (!isSignedIn) {
        setCurrentPlanCode('none');
        setBillingReady(true);
        return;
      }

      try {
        const status = await getBillingStatus();
        if (cancelled) return;
        setCurrentPlanCode(status.entitlement.planCode);
      } catch {
        if (cancelled) return;
        setCurrentPlanCode('none');
        setCheckoutError('Could not load your current plan. You can still try checkout.');
      } finally {
        if (!cancelled) {
          setBillingReady(true);
        }
      }
    };

    void initialize();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const queryPlan = searchParams.get('plan');
    if (queryPlan === 'base_monthly' || queryPlan === 'premium_monthly') {
      setIsAnnual(false);
      return;
    }
    if (
      queryPlan === 'base_annual' ||
      queryPlan === 'premium_annual' ||
      queryPlan === 'lifetime'
    ) {
      setIsAnnual(true);
    }
  }, [searchParams]);

  const handleSubscribe = async (planCode: PlanCode) => {
    if (signedIn) {
      const disabledReason = getDisabledReason(currentPlanCode, planCode);
      if (billingReady && disabledReason) {
        setCheckoutError(disabledReason === 'Current plan'
          ? 'You are already on this plan.'
          : disabledReason);
        return;
      }

      setCheckoutError(null);
      setLoading(planCode);
      try {
        const { url } = await createCheckoutSession(planCode);
        window.location.href = url;
      } catch (error) {
        setCheckoutError(getCheckoutErrorMessage(error));
      } finally {
        setLoading(null);
      }
    } else {
      router.push(`/start-signup?plan=${encodeURIComponent(planCode)}`);
    }
  };

  useEffect(() => {
    const queryPlan = searchParams.get('plan');
    const autoStart = searchParams.get('autostart') === '1';

    if (!autoStart || !signedIn || !billingReady || !queryPlan || !validPlanCodes.has(queryPlan as PlanCode)) {
      return;
    }

    if (autoStartAttemptRef.current === queryPlan) {
      return;
    }

    autoStartAttemptRef.current = queryPlan;
    void handleSubscribe(queryPlan as PlanCode);
  }, [billingReady, currentPlanCode, searchParams, signedIn]);

  return (
    <main className={styles.container}>
      <Topbar
        right={
          <ButtonLink href="/login" size="sm">
            Sign in
          </ButtonLink>
        }
      />

      <section className={styles.hero}>
        <h1 className={styles.title}>Simple, transparent pricing</h1>
        <p className={styles.subtitle}>Choose the plan that fits your practice needs</p>
        {checkoutError ? (
          <p className={styles.errorBanner} role="alert">{checkoutError}</p>
        ) : null}

        <div className={styles.toggle}>
          <button
            className={!isAnnual ? styles.toggleActive : ''}
            onClick={() => setIsAnnual(false)}
          >
            Monthly
          </button>
          <button
            className={isAnnual ? styles.toggleActive : ''}
            onClick={() => setIsAnnual(true)}
          >
            Annual
            <span className={styles.saveBadge}>Annual billing</span>
          </button>
        </div>
      </section>

      <section className={styles.plans}>
        {plans.map((plan) => {
          const selectedPlanCode = isAnnual || plan.isLifetime ? plan.planCodes.annual : plan.planCodes.monthly;
          const isCheckingPlan = signedIn && !billingReady;
          const disabledReason = signedIn && billingReady
            ? getDisabledReason(currentPlanCode, selectedPlanCode)
            : null;
          const isDisabled = loading !== null || isCheckingPlan || disabledReason !== null;
          const isCurrentPlan = disabledReason === 'Current plan';

          return (
            <div
              key={plan.name}
              className={`${styles.card} ${plan.popular ? styles.popular : ''}`}
            >
              {plan.popular && <div className={styles.popularBadge}>Most Popular</div>}
              {plan.badge && <div className={styles.limitedBadge}>{plan.badge}</div>}

              <h3 className={styles.planName}>{plan.name}</h3>
              <p className={styles.planDescription}>{plan.description}</p>

              <div className={styles.price}>
                {plan.isLifetime ? (
                  <>
                    <span className={styles.amount}>${plan.price}</span>
                    <span className={styles.period}>one-time</span>
                  </>
                ) : (
                  <>
                    <span className={styles.amount}>
                      ${isAnnual ? formatMonthlyEquivalent(plan.annualPrice, plan.name) : plan.monthlyPrice}
                    </span>
                    <span className={styles.period}>/month</span>
                    {isAnnual && !plan.isLifetime && (
                      <p className={styles.annualPrice}>${plan.annualPrice}/year</p>
                    )}
                  </>
                )}
              </div>

              <ul className={styles.features}>
                {plan.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>

              <button
                className={styles.cta}
                onClick={() => handleSubscribe(selectedPlanCode)}
                disabled={isDisabled}
              >
                {loading === selectedPlanCode
                  ? 'Loading...'
                  : isCheckingPlan
                  ? 'Checking...'
                  : isCurrentPlan
                  ? 'Current Plan'
                  : disabledReason
                  ? 'Unavailable'
                  : 'Buy Now'}
              </button>
              {signedIn && disabledReason && !isCurrentPlan ? (
                <p className={styles.planRestriction}>{disabledReason}</p>
              ) : null}
            </div>
          );
        })}
      </section>

      <section className={styles.promo}>
        <p>
          Have a promo code? Enter it during checkout.
        </p>
      </section>

      <Footer />
    </main>
  );
}
