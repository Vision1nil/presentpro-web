"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { createCheckoutSession, getBillingStatus } from "@/lib/services/api";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { PlanCode } from "@/lib/types/billing";
import styles from "./pricing.module.css";

type DemoPlan = {
  code: PlanCode;
  name: string;
  price: string;
  description: string;
  bullets: string[];
};

const PLANS: DemoPlan[] = [
  {
    code: "base_monthly",
    name: "Base Monthly",
    price: "$15/month",
    description: "Solid weekly practice with structured feedback and transcript review.",
    bullets: ["500 minutes/month", "75 sessions/month", "10 coach messages/session"],
  },
  {
    code: "base_annual",
    name: "Base Annual",
    price: "$150/year",
    description: "Lower annual price with the same Base limits and full account features.",
    bullets: ["500 minutes/month", "75 sessions/month", "Annual billing discount"],
  },
  {
    code: "premium_monthly",
    name: "Premium Monthly",
    price: "$30/month",
    description: "Higher limits plus advanced scenario coverage for heavier practice cycles.",
    bullets: ["1,500 minutes/month", "225 sessions/month", "20 coach messages/session"],
  },
  {
    code: "premium_annual",
    name: "Premium Annual",
    price: "$250/year",
    description: "Premium limits with annual billing and full scenario access.",
    bullets: ["1,500 minutes/month", "225 sessions/month", "Annual billing discount"],
  },
  {
    code: "lifetime",
    name: "Lifetime",
    price: "$150 one-time",
    description: "Single purchase for ongoing access with lifetime entitlement.",
    bullets: ["One-time purchase", "Premium feature set", "No renewal cycle"],
  },
];

export function DemoPricingClient() {
  const router = useRouter();
  const [loadingPlan, setLoadingPlan] = useState<PlanCode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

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

      try {
        const billing = await getBillingStatus();
        if (!active) return;
        if (billing.entitlement.isActive) {
          router.replace("/app");
          return;
        }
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
    setLoadingPlan(planCode);
    try {
      const { url } = await createCheckoutSession(planCode);
      window.location.href = url;
    } catch (checkoutError) {
      setError(checkoutError instanceof Error ? checkoutError.message : "Unable to start checkout.");
      setLoadingPlan(null);
    }
  };

  if (!ready) {
    return <p className={styles.loading}>Loading demo pricing...</p>;
  }

  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Upgrade</p>
        <h1 className={styles.title}>Choose your plan and continue to secure checkout.</h1>
        <p className={styles.subtitle}>
          After upgrade, you will be moved into the paid path and asked to complete final profile
          details before starting full sessions.
        </p>
        {error ? <p className={styles.error}>{error}</p> : null}
      </header>

      <section className={styles.grid}>
        {PLANS.map((plan) => (
          <article key={plan.code} className={styles.card}>
            <h2>{plan.name}</h2>
            <p className={styles.price}>{plan.price}</p>
            <p className={styles.description}>{plan.description}</p>
            <ul>
              {plan.bullets.map((bullet) => (
                <li key={bullet}>{bullet}</li>
              ))}
            </ul>
            <Button
              onClick={() => startCheckout(plan.code)}
              disabled={loadingPlan !== null}
            >
              {loadingPlan === plan.code ? "Redirecting..." : "Choose Plan"}
            </Button>
          </article>
        ))}
      </section>
    </div>
  );
}

