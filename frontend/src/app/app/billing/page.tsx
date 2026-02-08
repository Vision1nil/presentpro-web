'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getBillingStatus, createCheckoutSession, createBillingPortalSession } from '@/lib/services/api';
import { BillingStatusResponse, PlanCode } from '@/lib/types/billing';
import styles from './billing.module.css';

const planDisplayNames: Record<string, string> = {
  base_monthly: 'Base (Monthly)',
  base_annual: 'Base (Annual)',
  premium_monthly: 'Premium (Monthly)',
  premium_annual: 'Premium (Annual)',
  lifetime: 'Lifetime',
  none: 'Free Plan',
};

export default function BillingPage() {
  const router = useRouter();
  const [billing, setBilling] = useState<BillingStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkoutLoading, setCheckoutLoading] = useState<PlanCode | null>(null);

  useEffect(() => {
    loadBillingStatus();
  }, []);

  const loadBillingStatus = async () => {
    try {
      const status = await getBillingStatus();
      setBilling(status);
    } catch (error) {
      console.error('Failed to load billing status:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckout = async (planCode: PlanCode) => {
    setCheckoutLoading(planCode);
    try {
      const { url } = await createCheckoutSession(planCode);
      window.location.href = url;
    } catch (error) {
      console.error('Checkout error:', error);
      alert('Failed to start checkout. Please try again.');
      setCheckoutLoading(null);
    }
  };

  const handleManageBilling = async () => {
    try {
      const { url } = await createBillingPortalSession();
      window.location.href = url;
    } catch (error) {
      console.error('Portal error:', error);
      alert('Failed to open billing portal. Please try again.');
    }
  };

  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>Loading billing information...</div>
      </div>
    );
  }

  const isActive = billing?.entitlement.isActive;
  const planName = planDisplayNames[billing?.entitlement.planCode || 'none'];

  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Billing & Subscription</h1>

      {/* Current Plan Card */}
      <div className={styles.card}>
        <h2 className={styles.sectionTitle}>Current Plan</h2>
        <div className={styles.planInfo}>
          <div className={styles.planName}>
            {planName}
            {isActive && <span className={styles.activeBadge}>Active</span>}
            {!isActive && <span className={styles.inactiveBadge}>Inactive</span>}
          </div>
          {billing?.entitlement.currentPeriodEnd && (
            <p className={styles.renewalInfo}>
              Renews on {new Date(billing.entitlement.currentPeriodEnd).toLocaleDateString()}
              {billing.entitlement.cancelAtPeriodEnd && (
                <span className={styles.cancelling}> (Cancelling)</span>
              )}
            </p>
          )}
        </div>

        {isActive ? (
          <button className={styles.secondaryButton} onClick={handleManageBilling}>
            Manage Billing
          </button>
        ) : (
          <p className={styles.upgradePrompt}>
            Upgrade to access all features
          </p>
        )}
      </div>

      {/* Usage Card */}
      {isActive && billing && (
        <div className={styles.card}>
          <h2 className={styles.sectionTitle}>This Month&apos;s Usage</h2>
          <div className={styles.usageGrid}>
            <UsageBar
              label="Minutes"
              used={billing.usage.minutesUsed}
              limit={billing.limits.minutes}
            />
            <UsageBar
              label="Sessions"
              used={billing.usage.sessionsUsed}
              limit={billing.limits.sessions}
            />
            <UsageBar
              label="Chat Messages"
              used={billing.usage.chatMessagesUsed}
              limit={billing.limits.chatMessages}
            />
          </div>
        </div>
      )}

      {/* Premium Features Card */}
      {isActive && billing && (
        <div className={styles.card}>
          <h2 className={styles.sectionTitle}>Premium Features</h2>
          <div className={styles.features}>
            <FeatureCheck
              label="Custom Practice Topics"
              enabled={billing.premiumFeatures.customPracticeOther}
            />
            <FeatureCheck
              label="AI-Generated Scenarios"
              enabled={billing.premiumFeatures.aiGeneratedScenarios}
            />
          </div>
        </div>
      )}

      {/* Upgrade Options */}
      {!isActive && (
        <div className={styles.card}>
          <h2 className={styles.sectionTitle}>Choose a Plan</h2>
          <div className={styles.planOptions}>
            <PlanOption
              name="Base"
              price="$15/month"
              features={['500 minutes/month', '75 sessions/month']}
              onSubscribe={() => handleCheckout('base_monthly')}
              loading={checkoutLoading === 'base_monthly'}
            />
            <PlanOption
              name="Premium"
              price="$30/month"
              features={['1,500 minutes/month', '225 sessions/month', 'All premium features']}
              onSubscribe={() => handleCheckout('premium_monthly')}
              loading={checkoutLoading === 'premium_monthly'}
              recommended
            />
            <PlanOption
              name="Lifetime"
              price="$150 one-time"
              features={['750 minutes/month', 'All premium features', 'Forever access']}
              onSubscribe={() => handleCheckout('lifetime')}
              loading={checkoutLoading === 'lifetime'}
              limited="First 100 only"
            />
          </div>
        </div>
      )}

      {/* View All Plans Link */}
      <div className={styles.footer}>
        <a href="/pricing" className={styles.link}>View all pricing options →</a>
      </div>
    </div>
  );
}

function UsageBar({ label, used, limit }: { label: string; used: number; limit: number }) {
  const percentage = Math.min((used / limit) * 100, 100);
  return (
    <div className={styles.usageItem}>
      <div className={styles.usageHeader}>
        <span className={styles.usageLabel}>{label}</span>
        <span className={styles.usageValue}>
          {used} / {limit}
        </span>
      </div>
      <div className={styles.usageBar}>
        <div
          className={styles.usageFill}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}

function FeatureCheck({ label, enabled }: { label: string; enabled: boolean }) {
  return (
    <div className={`${styles.feature} ${enabled ? styles.featureEnabled : styles.featureDisabled}`}>
      <span className={styles.featureIcon}>{enabled ? '✓' : '✗'}</span>
      <span className={styles.featureLabel}>{label}</span>
    </div>
  );
}

function PlanOption({
  name,
  price,
  features,
  onSubscribe,
  loading,
  recommended,
  limited,
}: {
  name: string;
  price: string;
  features: string[];
  onSubscribe: () => void;
  loading: boolean;
  recommended?: boolean;
  limited?: string;
}) {
  return (
    <div className={`${styles.planOption} ${recommended ? styles.recommended : ''}`}>
      {recommended && <div className={styles.recommendedBadge}>Recommended</div>}
      {limited && <div className={styles.limitedBadge}>{limited}</div>}
      <h3 className={styles.planOptionName}>{name}</h3>
      <div className={styles.planOptionPrice}>{price}</div>
      <ul className={styles.planOptionFeatures}>
        {features.map((f) => (
          <li key={f}>{f}</li>
        ))}
      </ul>
      <button
        className={styles.primaryButton}
        onClick={onSubscribe}
        disabled={loading}
      >
        {loading ? 'Loading...' : 'Subscribe'}
      </button>
    </div>
  );
}
