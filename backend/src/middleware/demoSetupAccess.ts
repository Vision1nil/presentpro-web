import type { NextFunction, Request, Response } from 'express';
import { createSupabaseAdminClient } from '../supabase.js';
import { getBillingStatus } from '../services/billingUsage.js';
import { getDemoProfileState } from '../services/demoAccess.js';
import type { AuthenticatedRequest } from '../types/api.js';

export async function requireDemoSetupAccess(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = (req as AuthenticatedRequest).user.id;
    const billing = await getBillingStatus(userId);

    if (billing.entitlement.isActive && billing.entitlement.accessLevel !== 'none') {
      res.status(403).json({ error: 'Demo access is only available for unpaid accounts' });
      return;
    }

    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database unavailable' });
      return;
    }

    const demoState = await getDemoProfileState(supabase, userId);
    if (demoState.status === 'completed' || demoState.status === 'expired') {
      res.status(403).json({ error: 'Demo setup is no longer available for this account' });
      return;
    }

    next();
  } catch (error) {
    next(error);
  }
}
