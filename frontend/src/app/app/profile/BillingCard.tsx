'use client';

import { useEffect, useState } from 'react';
import {
  getBillingStatus,
  createBillingPortalSession,
  createCheckoutSession,
} from '@/lib/services/api';
import { BillingStatusResponse, PlanCode } from '@/lib/types/billing';
import styles from './profile.module.css';

const planDisplayNames: Record<string, string> = {
  base_monthly: 'Base (Monthly)',
  base_annual: 'Base (Annual)',
  premium_monthly: 'Premium (Monthly)',
  premium_annual: 'Premium (Annual)',
  lifetime: 'Lifetime',
  none: 'No Active Plan',
};

export function BillingCard() {
  const [billing, setBilling] = useState<BillingStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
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
    try {
      const { url } = await createBillingPortalSession();
      window.location.href = url;
    } catch (error) {
      console.error('Portal error:', error);
      alert('Failed to open billing portal. Please try again.');
    }
  };

  const handleUpgradeCheckout = async (planCode: PlanCode) => {
    setCheckoutLoading(planCode);
    setModalError(null);
    try {
      const { url } = await createCheckoutSession(planCode);
      window.location.href = url;
    } catch (error) {
      console.error('Upgrade checkout error:', error);
      setModalError(error instanceof Error ? error.message : 'Failed to start checkout. Please try again.');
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
  const currentPlanCode = billing?.entitlement.planCode || 'none';

  const plans: Array<{
    code: PlanCode;
    name: string;
    price: string;
    detail: string;
  }> = [
    {
      code: isAnnual ? 'base_annual' : 'base_monthly',
      name: 'Base',
      price: isAnnual ? '$120/year' : '$15/month',
      detail: '500 minutes/month',
    },
    {
      code: isAnnual ? 'premium_annual' : 'premium_monthly',
      name: 'Premium',
      price: isAnnual ? '$250/year' : '$30/month',
      detail: '1,500 minutes/month',
    },
    {
      code: 'lifetime',
      name: 'Lifetime',
      price: '$150 one-time',
      detail: 'Forever access',
    },
  ];

  return (
    <>
      <div className={styles.card}>
        <h2 className={styles.cardTitle}>Billing</h2>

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
            <button className={styles.secondaryButton} onClick={handleManageBilling}>
              Manage Billing
            </button>
          ) : null}
          <button
            className={styles.primaryButton}
            onClick={() => {
              setModalError(null);
              setIsUpgradeModalOpen(true);
            }}
          >
            View Plans
          </button>
        </div>
      </div>

      {isUpgradeModalOpen ? (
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
                const isCurrent = currentPlanCode === plan.code;
                const isSubmitting = checkoutLoading === plan.code;
                return (
                  <div key={plan.code} className={styles.upgradePlanItem}>
                    <div>
                      <p className={styles.upgradePlanName}>{plan.name}</p>
                      <p className={styles.upgradePlanPrice}>{plan.price}</p>
                      <p className={styles.upgradePlanDetail}>{plan.detail}</p>
                    </div>
                    <button
                      type="button"
                      className={styles.upgradePlanButton}
                      disabled={isCurrent || checkoutLoading !== null}
                      onClick={() => handleUpgradeCheckout(plan.code)}
                    >
                      {isSubmitting ? 'Loading...' : isCurrent ? 'Current' : 'Choose'}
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
