import { Request, Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../types/api.js';
import { getBillingStatus } from '../services/billingUsage.js';

/**
 * Middleware that requires an active paid subscription (base, premium, or lifetime)
 * Rejects users with no active subscription (accessLevel: 'none')
 */
export async function requireActivePaidAccess(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = (req as AuthenticatedRequest).user.id;
    const billing = await getBillingStatus(userId);

    if (!billing.entitlement.isActive) {
      res.status(403).json({
        error: 'Active subscription required',
        upgradeRequired: true,
        redirectTo: '/app/billing',
      });
      return;
    }

    // Attach billing status to request for downstream use
    (req as AuthenticatedRequest & { billing: typeof billing }).billing = billing;
    next();
  } catch (error) {
    console.error('[BillingAccess] Error checking access:', error);
    res.status(500).json({ error: 'Failed to verify billing status' });
  }
}

/**
 * Middleware that requires premium or lifetime access
 * Rejects users with base or no subscription
 */
export async function requirePremiumAccess(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = (req as AuthenticatedRequest).user.id;
    const billing = await getBillingStatus(userId);

    const isPremium = ['premium', 'lifetime'].includes(billing.entitlement.accessLevel);

    if (!isPremium) {
      res.status(403).json({
        error: 'Premium subscription required',
        upgradeRequired: true,
        redirectTo: '/app/billing',
      });
      return;
    }

    (req as AuthenticatedRequest & { billing: typeof billing }).billing = billing;
    next();
  } catch (error) {
    console.error('[BillingAccess] Error checking premium:', error);
    res.status(500).json({ error: 'Failed to verify premium status' });
  }
}
