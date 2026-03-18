"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createCheckoutSession, getBillingStatus } from "@/lib/services/api";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { PlanCode } from "@/lib/types/billing";
import { getCheckoutErrorMessage } from "@/lib/billing/checkoutErrors";
import { getDisabledReason } from "@/lib/billing/planTransitions";
import pricingStyles from "../../pricing/pricing.module.css";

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
    name: "Base",
    description: "Perfect for occasional practice",
    monthlyPrice: 15,
    annualPrice: 150,
    features: [
      "500 minutes/month",
      "75 camera sessions/month",
      "Access to more than 200 drills",
      "10 chat messages/session",
      "500 total chat messages/month",
      "1 new improvement plan/week",
      "Video playback",
    ],
    planCodes: { monthly: "base_monthly", annual: "base_annual" },
  },
  {
    name: "Premium",
    description: "For serious presenters",
    monthlyPrice: 30,
    annualPrice: 250,
    features: [
      "1,500 minutes/month",
      "225 camera sessions/month",
      "20 chat messages/session",
      "1,500 total chat messages/month",
      "3 new improvement plans/week",
      "Custom practice topics",
      "AI-generated scenarios",
    ],
    planCodes: { monthly: "premium_monthly", annual: "premium_annual" },
    popular: true,
  },
  {
    name: "Lifetime",
    description: "One-time payment, forever access",
    price: 150,
    isLifetime: true,
    features: [
      "750 minutes/month",
      "115 camera sessions/month",
      "15 chat messages/session",
      "750 total chat messages/month",
      "2 new improvement plans/week",
      "All Premium features",
      "One-time payment",
    ],
    badge: "Limited: First 100 only",
    planCodes: { monthly: "lifetime", annual: "lifetime" },
  },
];

function formatMonthlyEquivalent(annualPrice: number, planName: string): string {
  const value = annualPrice / 12;
  if (planName === "Premium") {
    return String(Math.round(value));
  }
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

interface DemoPricingClientProps {
  variant?: "page" | "modal";
}

export function DemoPricingClientContent({ variant = "page" }: DemoPricingClientProps) {
  const router = useRouter();
  const [isAnnual, setIsAnnual] = useState(true);
  const [loadingPlan, setLoadingPlan] = useState<PlanCode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [currentPlanCode, setCurrentPlanCode] = useState<PlanCode>("none");

  useEffect(() => {
    let active = true;
    const guard = async () => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        router.replace("/demo/auth?next=/demo/pricing");
        return;
      }

      const { data } = await supabase.auth.getUser();
      if (!active) return;
      if (!data.user) {
        router.replace("/demo/auth?next=/demo/pricing");
        return;
      }
      const isVerified = Boolean(
        data.user.email_confirmed_at ?? data.user.confirmed_at
      );
      if (!isVerified) {
        router.replace("/demo/check-email");
        return;
      }

      try {
        const billing = await getBillingStatus();
        if (!active) return;
        if (billing.entitlement.isActive) {
          router.replace("/app");
          return;
        }
        setCurrentPlanCode(billing.entitlement.planCode);
      } catch {
        // Keep pricing accessible if billing status fetch is temporarily unavailable.
      } finally {
        if (active) {
          setReady(true);
        }
      }
    };

    void guard();
    return () => {
      active = false;
    };
  }, [router]);

  const startCheckout = async (planCode: PlanCode) => {
    setError(null);
    const disabledReason = getDisabledReason(currentPlanCode, planCode);
    if (disabledReason) {
      setError(disabledReason === "Current plan" ? "You are already on this plan." : disabledReason);
      return;
    }
    setLoadingPlan(planCode);
    try {
      const { url } = await createCheckoutSession(planCode);
      window.location.href = url;
    } catch (checkoutError) {
      setError(getCheckoutErrorMessage(checkoutError));
      setLoadingPlan(null);
    }
  };

  if (!ready) {
    return <p>Loading demo pricing...</p>;
  }

  return (
    <div className={variant === "modal" ? pricingStyles.inlineModal : pricingStyles.container}>
      {variant === "page" ? (
        <section className={pricingStyles.hero}>
          <h1 className={pricingStyles.title}>Pick a plan, pay, and start full sessions.</h1>
          <p className={pricingStyles.subtitle}>
            Upgrade out of the demo and move straight into the full PresentPro practice flow.
          </p>
          {error ? (
            <p className={pricingStyles.errorBanner} role="alert">
              {error}
            </p>
          ) : null}

          <div className={pricingStyles.toggle}>
            <button
              className={!isAnnual ? pricingStyles.toggleActive : ""}
              onClick={() => setIsAnnual(false)}
            >
              Monthly
            </button>
            <button
              className={isAnnual ? pricingStyles.toggleActive : ""}
              onClick={() => setIsAnnual(true)}
            >
              Annual
              <span className={pricingStyles.saveBadge}>Annual billing</span>
            </button>
          </div>
        </section>
      ) : (
        <div className={pricingStyles.inlineControls}>
          {error ? (
            <p className={pricingStyles.errorBanner} role="alert">
              {error}
            </p>
          ) : null}

          <div className={pricingStyles.toggle}>
            <button
              className={!isAnnual ? pricingStyles.toggleActive : ""}
              onClick={() => setIsAnnual(false)}
            >
              Monthly
            </button>
            <button
              className={isAnnual ? pricingStyles.toggleActive : ""}
              onClick={() => setIsAnnual(true)}
            >
              Annual
              <span className={pricingStyles.saveBadge}>Annual billing</span>
            </button>
          </div>
        </div>
      )}

      <section className={`${pricingStyles.plans} ${variant === "modal" ? pricingStyles.inlinePlans : ""}`}>
        {plans.map((plan) => {
          const selectedPlanCode = isAnnual || plan.isLifetime ? plan.planCodes.annual : plan.planCodes.monthly;
          const disabledReason = getDisabledReason(currentPlanCode, selectedPlanCode);
          const isCurrentPlan = disabledReason === "Current plan";

          return (
            <div
              key={plan.name}
              className={`${pricingStyles.card} ${plan.popular ? pricingStyles.popular : ""}`}
            >
              {plan.popular && <div className={pricingStyles.popularBadge}>Most Popular</div>}
              {plan.badge && <div className={pricingStyles.limitedBadge}>{plan.badge}</div>}

              <h3 className={pricingStyles.planName}>{plan.name}</h3>
              <p className={pricingStyles.planDescription}>{plan.description}</p>

              <div className={pricingStyles.price}>
                {plan.isLifetime ? (
                  <>
                    <span className={pricingStyles.amount}>${plan.price}</span>
                    <span className={pricingStyles.period}>one-time</span>
                  </>
                ) : (
                  <>
                    <span className={pricingStyles.amount}>
                      ${isAnnual ? formatMonthlyEquivalent(plan.annualPrice, plan.name) : plan.monthlyPrice}
                    </span>
                    <span className={pricingStyles.period}>/month</span>
                    <p className={pricingStyles.annualPrice}>
                      {isAnnual ? `$${plan.annualPrice}/year` : "Billed monthly"}
                    </p>
                  </>
                )}
              </div>

              <ul className={pricingStyles.features}>
                {plan.features.map((feature) => (
                  <li key={feature}>{feature}</li>
                ))}
              </ul>

              <button
                className={pricingStyles.cta}
                onClick={() => startCheckout(selectedPlanCode)}
                disabled={loadingPlan !== null || disabledReason !== null}
              >
                {loadingPlan === selectedPlanCode
                  ? "Redirecting..."
                  : isCurrentPlan
                  ? "Current Plan"
                  : disabledReason
                  ? "Unavailable"
                  : "Choose Plan"}
              </button>
              {disabledReason && !isCurrentPlan ? (
                <p className={pricingStyles.planRestriction}>{disabledReason}</p>
              ) : null}
            </div>
          );
        })}
      </section>

      {variant === "page" ? (
        <section className={pricingStyles.promo}>
          <p>After checkout, you will land in the paid app and finish the required profile details once.</p>
        </section>
      ) : null}
    </div>
  );
}

export function DemoPricingClient(props: DemoPricingClientProps) {
  return <DemoPricingClientContent {...props} />;
}
