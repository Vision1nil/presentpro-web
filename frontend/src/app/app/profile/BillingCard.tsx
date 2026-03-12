'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import {
  getBillingStatus,
  createBillingPortalSession,
  createCheckoutSession,
} from '@/lib/services/api';
import { BillingStatusResponse, PlanCode } from '@/lib/types/billing';
import { getDisabledReason } from '@/lib/billing/planTransitions';
import { getCheckoutErrorMessage } from '@/lib/billing/checkoutErrors';
import { isSignupsAndBillingEnabled } from '@/lib/featureFlags';
import styles from './profile.module.css';

const planDisplayNames: Record<string, string> = {
  base_monthly: 'Base (Monthly)',
  base_annual: 'Base (Annual)',
  premium_monthly: 'Premium (Monthly)',
  premium_annual: 'Premium (Annual)',
  lifetime: 'Lifetime',
  none: 'No Active Plan',
};

interface UsageMetric {
  label: string;
  used: number;
  limit: number;
  periodLabel?: string;
}

function getUsagePercentage(used: number, limit: number): number {
  if (limit <= 0) return 0;
  const percentage = Math.round((used / limit) * 100);
  return Math.max(0, Math.min(100, percentage));
}

function formatMonthLabel(periodStart: string | null | undefined): string {
  if (!periodStart) return 'This month';
  const date = new Date(`${periodStart}T00:00:00`);
  if (Number.isNaN(date.getTime())) return 'This month';
  return date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

function formatWeekLabel(periodStart: string | null | undefined): string {
  if (!periodStart) return 'This week';
  const date = new Date(`${periodStart}T00:00:00`);
  if (Number.isNaN(date.getTime())) return 'This week';
  return `Week of ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
}

export function BillingCard() {
  const signupsAndBillingEnabled = isSignupsAndBillingEnabled();
  const [billing, setBilling] = useState<BillingStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [isUsageModalOpen, setIsUsageModalOpen] = useState(false);
  const [isUpgradeModalOpen, setIsUpgradeModalOpen] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState<PlanCode | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [isAnnual, setIsAnnual] = useState(true);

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

  const handleManageBilling = async () => {
    if (!signupsAndBillingEnabled) {
      setModalError('Billing changes are currently unavailable during beta.');
      return;
    }

    try {
      const { url } = await createBillingPortalSession();
      window.location.href = url;
    } catch (error) {
      console.error('Portal error:', error);
      alert('Failed to open billing portal. Please try again.');
    }
  };

  const handleUpgradeCheckout = async (planCode: PlanCode) => {
    if (!signupsAndBillingEnabled) {
      setModalError('Checkout is currently unavailable during beta.');
      return;
    }

    setCheckoutLoading(planCode);
    setModalError(null);
    try {
      const { url } = await createCheckoutSession(planCode);
      window.location.href = url;
    } catch (error) {
      console.error('Upgrade checkout error:', error);
      setModalError(getCheckoutErrorMessage(error));
      setCheckoutLoading(null);
    }
  };

  if (loading) {
    return (
      <div className={styles.card}>
        <h2 className={styles.cardTitle}>Billing</h2>
        <p className={styles.loadingText}>Loading...</p>
      </div>
    );
  }

  const isActive = billing?.entitlement.isActive;
  const planName = planDisplayNames[billing?.entitlement.planCode || 'none'];
  const currentPlanCode: PlanCode = billing?.entitlement.planCode ?? 'none';
  const usageMonthLabel = formatMonthLabel(billing?.usage.periodStart);
  const usageWeekLabel = formatWeekLabel(billing?.featureUsage.aiScenarioPeriodStart);
  const usageMetrics: UsageMetric[] = billing
    ? [
        {
          label: 'Minutes',
          used: billing.usage.minutesUsed,
          limit: billing.limits.minutes,
          periodLabel: usageMonthLabel,
        },
        {
          label: 'Sessions',
          used: billing.usage.sessionsUsed,
          limit: billing.limits.sessions,
          periodLabel: usageMonthLabel,
        },
        {
          label: 'Coach Messages',
          used: billing.usage.chatMessagesUsed,
          limit: billing.limits.chatMessagesMonthlyTotal || billing.limits.chatMessages,
          periodLabel: usageMonthLabel,
        },
        {
          label: 'AI Scenario Units',
          used: billing.featureUsage.aiScenarioUnitsUsed,
          limit: billing.limits.aiScenarioUnitsPerWeek,
          periodLabel: usageWeekLabel,
        },
      ]
    : [];
  const usageMetricsWithLimit = usageMetrics.filter((metric) => metric.limit > 0);
  const overallUsagePercent = usageMetricsWithLimit.length > 0
    ? Math.max(...usageMetricsWithLimit.map((metric) => getUsagePercentage(metric.used, metric.limit)))
    : 0;
  const usageCircleStyle = {
    '--usage-percent': `${overallUsagePercent}%`,
  } as CSSProperties & Record<'--usage-percent', string>;

  const plans: Array<{
    code: PlanCode;
    name: string;
    price: string;
    detail: string;
  }> = [
    {
      code: isAnnual ? 'base_annual' : 'base_monthly',
      name: 'Base',
      price: isAnnual ? '$150/year (~$12.50/mo)' : '$15/month',
      detail: '500 minutes • 75 sessions • 10 msgs/session',
    },
    {
      code: isAnnual ? 'premium_annual' : 'premium_monthly',
      name: 'Premium',
      price:
        currentPlanCode === 'lifetime'
          ? (isAnnual ? '$125/year (50% off)' : '$15/month (50% off)')
          : (isAnnual ? '$250/year' : '$30/month'),
      detail: '1,500 minutes • 225 sessions • 20 msgs/session',
    },
    {
      code: 'lifetime',
      name: 'Lifetime',
      price: '$150 one-time',
      detail: '750 minutes • 115 sessions • 15 msgs/session',
    },
  ];

  return (
    <>
      <div className={styles.card}>
        <div className={styles.billingHeader}>
          <h2 className={styles.cardTitle}>Billing</h2>
          <button
            type="button"
            className={styles.usageQuickButton}
            onClick={() => {
              setIsUpgradeModalOpen(false);
              setIsUsageModalOpen(true);
            }}
            disabled={usageMetricsWithLimit.length === 0}
            aria-label={`Open usage details (${overallUsagePercent}% used)`}
          >
            <span className={styles.usageCircle} style={usageCircleStyle}>
              <span className={styles.usageCircleInner} />
            </span>
            <span className={styles.usageQuickText}>{overallUsagePercent}%</span>
          </button>
        </div>

        <div className={styles.billingInfo}>
          <div className={styles.planRow}>
            <span className={styles.planLabel}>Current Plan</span>
            <span className={styles.planValue}>
              {planName}
              {isActive && <span className={styles.statusActive}>Active</span>}
              {!isActive && <span className={styles.statusInactive}>Inactive</span>}
            </span>
          </div>

          {billing?.entitlement.currentPeriodEnd && (
            <div className={styles.planRow}>
              <span className={styles.planLabel}>Renews On</span>
              <span className={styles.planValue}>
                {new Date(billing.entitlement.currentPeriodEnd).toLocaleDateString()}
              </span>
            </div>
          )}
        </div>

        <div className={styles.billingActions}>
          {isActive ? (
            <button
              className={styles.secondaryButton}
              onClick={handleManageBilling}
              disabled={!signupsAndBillingEnabled}
            >
              Manage Billing
            </button>
          ) : null}
          <button
            className={styles.primaryButton}
            disabled={!signupsAndBillingEnabled}
            onClick={() => {
              setIsUsageModalOpen(false);
              setModalError(null);
              setIsUpgradeModalOpen(true);
            }}
          >
            {signupsAndBillingEnabled ? 'View Plans' : 'Billing paused'}
          </button>
          {!signupsAndBillingEnabled ? (
            <p className={styles.loadingText}>Checkout and plan changes are paused during private beta.</p>
          ) : null}
          {modalError && !signupsAndBillingEnabled ? (
            <p className={styles.upgradeModalError}>{modalError}</p>
          ) : null}
        </div>
      </div>

      {isUsageModalOpen ? (
        <div className={styles.usageModalOverlay} role="dialog" aria-modal="true" aria-label="Plan usage details">
          <div className={styles.usageModal}>
            <div className={styles.usageModalHeader}>
              <h3 className={styles.usageModalTitle}>Plan Usage</h3>
              <button
                type="button"
                className={styles.usageModalClose}
                onClick={() => setIsUsageModalOpen(false)}
              >
                Close
              </button>
            </div>

            <p className={styles.usageModalSubtitle}>Monthly and weekly plan usage</p>

            {usageMetricsWithLimit.length > 0 ? (
              <div className={styles.usageGrid}>
                {usageMetricsWithLimit.map((metric) => {
                  const percentage = getUsagePercentage(metric.used, metric.limit);
                  const fillClass =
                    percentage >= 90
                      ? styles.usageFillCritical
                      : percentage >= 75
                        ? styles.usageFillWarning
                        : styles.usageFill;
                  return (
                    <div key={metric.label} className={styles.usageItem}>
                      <div className={styles.usageHeader}>
                        <span className={styles.usageLabel}>
                          {metric.label}
                          {metric.periodLabel ? ` • ${metric.periodLabel}` : ''}
                        </span>
                        <span className={styles.usageValue}>
                          {metric.used.toLocaleString()} / {metric.limit.toLocaleString()} ({percentage}%)
                        </span>
                      </div>

                      <div
                        className={styles.usageBar}
                        role="progressbar"
                        aria-label={`${metric.label} usage`}
                        aria-valuemin={0}
                        aria-valuemax={metric.limit}
                        aria-valuenow={Math.min(metric.used, metric.limit)}
                      >
                        <div className={fillClass} style={{ width: `${percentage}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className={styles.loadingText}>No usage data available for this plan yet.</p>
            )}
          </div>
        </div>
      ) : null}

      {signupsAndBillingEnabled && isUpgradeModalOpen ? (
        <div className={styles.upgradeModalOverlay} role="dialog" aria-modal="true" aria-label="Upgrade plan">
          <div className={styles.upgradeModal}>
            <div className={styles.upgradeModalHeader}>
              <h3 className={styles.upgradeModalTitle}>Upgrade your plan</h3>
              <button
                type="button"
                className={styles.upgradeModalClose}
                onClick={() => setIsUpgradeModalOpen(false)}
                disabled={checkoutLoading !== null}
              >
                Close
              </button>
            </div>

            <p className={styles.upgradeModalSubtitle}>Start checkout directly from your account.</p>

            <div className={styles.upgradeCycleToggle}>
              <button
                type="button"
                className={`${styles.upgradeCycleButton} ${!isAnnual ? styles.upgradeCycleButtonActive : ''}`}
                onClick={() => setIsAnnual(false)}
                disabled={checkoutLoading !== null}
              >
                Monthly
              </button>
              <button
                type="button"
                className={`${styles.upgradeCycleButton} ${isAnnual ? styles.upgradeCycleButtonActive : ''}`}
                onClick={() => setIsAnnual(true)}
                disabled={checkoutLoading !== null}
              >
                Annual
              </button>
            </div>

            <div className={styles.upgradePlanList}>
              {plans.map((plan) => {
                const disabledReason = getDisabledReason(currentPlanCode, plan.code);
                const isCurrent = disabledReason === 'Current plan';
                const isSubmitting = checkoutLoading === plan.code;
                const isDisabled = disabledReason !== null || checkoutLoading !== null;
                return (
                  <div key={plan.code} className={styles.upgradePlanItem}>
                    <div>
                      <p className={styles.upgradePlanName}>{plan.name}</p>
                      <p className={styles.upgradePlanPrice}>{plan.price}</p>
                      <p className={styles.upgradePlanDetail}>{plan.detail}</p>
                      {disabledReason && !isCurrent ? (
                        <p className={styles.upgradePlanRestriction}>{disabledReason}</p>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      className={styles.upgradePlanButton}
                      disabled={isDisabled}
                      onClick={() => handleUpgradeCheckout(plan.code)}
                    >
                      {isSubmitting ? 'Loading...' : isCurrent ? 'Current' : disabledReason ? 'Unavailable' : 'Choose'}
                    </button>
                  </div>
                );
              })}
            </div>

            {modalError ? (
              <p className={styles.upgradeModalError}>{modalError}</p>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
