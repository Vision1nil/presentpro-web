export type BillingEntitlementSnapshot = {
  access_level?: string | null;
  billing_status?: string | null;
  current_period_end?: string | null;
  lifetime_granted_at?: string | null;
};

export function hasActiveEntitlement(
  entitlement: BillingEntitlementSnapshot | null | undefined,
  now: Date = new Date()
): boolean {
  if (!entitlement) {
    return false;
  }

  if (entitlement.access_level === "lifetime" && entitlement.lifetime_granted_at) {
    return true;
  }

  const hasPaidAccessLevel =
    entitlement.access_level === "base" || entitlement.access_level === "premium";
  const hasActiveBillingStatus =
    entitlement.billing_status === "active" || entitlement.billing_status === "trialing";

  if (!hasPaidAccessLevel || !hasActiveBillingStatus) {
    return false;
  }

  if (!entitlement.current_period_end) {
    return true;
  }

  const periodEnd = new Date(entitlement.current_period_end);
  return Number.isFinite(periodEnd.getTime()) && periodEnd > now;
}
