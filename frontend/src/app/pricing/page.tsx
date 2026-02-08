'use client';

import { useState, useEffect } from 'react';
import { Topbar } from '@/components/site/Topbar';
import { Footer } from '@/components/site/Footer';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { createCheckoutSession } from '@/lib/services/api';
import type { PlanCode } from '@/lib/types/billing';
import styles from './pricing.module.css';

type SubscriptionPlan = 
  | {
      name: string;
      description: string;
      monthlyPrice: number;
      annualPrice: number;
      features: string[];
      planCodes: { monthly: string; annual: string };
      popular?: boolean;
      badge?: string;
      isLifetime?: false;
    }
  | {
      name: string;
      description: string;
      price: number;
      features: string[];
      planCodes: { monthly: string; annual: string };
      popular?: boolean;
      badge: string;
      isLifetime: true;
    };

const plans: SubscriptionPlan[] = [
  {
    name: 'Base',
    description: 'Perfect for occasional practice',
    monthlyPrice: 15,
    annualPrice: 120,
    features: ['500 minutes/month', '75 sessions/month', '10 chat messages/month', '1 improvement plan/week'],
    planCodes: { monthly: 'base_monthly', annual: 'base_annual' },
  },
  {
    name: 'Premium',
    description: 'For serious presenters',
    monthlyPrice: 30,
    annualPrice: 250,
    features: ['1,500 minutes/month', '225 sessions/month', '30 chat messages/month', '3 improvement plans/week', 'Custom practice topics', 'AI-generated scenarios'],
    planCodes: { monthly: 'premium_monthly', annual: 'premium_annual' },
    popular: true,
  },
  {
    name: 'Lifetime',
    description: 'One-time payment, forever access',
    price: 150,
    isLifetime: true,
    features: ['750 minutes/month', '113 sessions/month', '15 chat messages/month', 'All Premium features', 'One-time payment'],
    badge: 'Limited: First 100 only',
    planCodes: { monthly: 'lifetime', annual: 'lifetime' },
  },
];

export default function PricingPage() {
  const [isAnnual, setIsAnnual] = useState(true);
  const [loading, setLoading] = useState<string | null>(null);
  const [user, setUser] = useState<{ id: string } | null>(null);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      supabase.auth.getUser().then(({ data }) => {
        setUser(data.user);
      });
    }
  }, []);

  const handleSubscribe = async (planCode: string) => {
    if (!user) {
      window.location.href = `/signup?next=/pricing`;
      return;
    }

    setLoading(planCode);
    try {
      const { url } = await createCheckoutSession(planCode as PlanCode);
      window.location.href = url;
    } catch (error) {
      console.error('Checkout error:', error);
      alert('Failed to start checkout. Please try again.');
    } finally {
      setLoading(null);
    }
  };

  return (
    <main className={styles.container}>
      <Topbar
        links={[
          { href: '#features', label: 'Features' },
          { href: '#personas', label: 'Built for' },
          { href: '/pricing', label: 'Pricing' },
        ]}
      />

      <section className={styles.hero}>
        <h1 className={styles.title}>Simple, transparent pricing</h1>
        <p className={styles.subtitle}>Choose the plan that fits your practice needs</p>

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
            <span className={styles.saveBadge}>Save 33%</span>
          </button>
        </div>
      </section>

      <section className={styles.plans}>
        {plans.map((plan) => (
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
                    ${isAnnual ? Math.round(plan.annualPrice / 12) : plan.monthlyPrice}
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
              onClick={() => handleSubscribe(isAnnual || plan.isLifetime ? plan.planCodes.annual : plan.planCodes.monthly)}
              disabled={!!loading}
            >
              {loading === (isAnnual || plan.isLifetime ? plan.planCodes.annual : plan.planCodes.monthly)
                ? 'Loading...'
                : user
                ? 'Subscribe'
                : 'Get Started'}
            </button>
          </div>
        ))}
      </section>

      <section className={styles.promo}>
        <p>Have a promo code? Enter it during checkout.</p>
      </section>

      <Footer />
    </main>
  );
}
