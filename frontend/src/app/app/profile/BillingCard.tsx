'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getBillingStatus, createBillingPortalSession } from '@/lib/services/api';
import { BillingStatusResponse } from '@/lib/types/billing';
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
  const router = useRouter();
  const [billing, setBilling] = useState<BillingStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);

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

  return (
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
          onClick={() => router.push('/app/billing')}
        >
          View Plans
        </button>
      </div>
    </div>
  );
}
