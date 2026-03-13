import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { createSupabaseAdminClient } from '../supabase.js';
import { getBillingStatus } from '../services/billingUsage.js';
import { requiresProfileCompletion } from '../services/demoState.js';
import { resolveDemoStatus } from '../services/demoAccess.js';
import type { AuthenticatedRequest } from '../types/api.js';

export const demoRouter = Router();

demoRouter.get('/state', authMiddleware, async (req, res, next) => {
  try {
    const userId = (req as AuthenticatedRequest).user.id;
    const userEmail = (req as AuthenticatedRequest).user.email ?? null;
    const supabase = createSupabaseAdminClient();

    if (!supabase) {
      res.status(500).json({ error: 'Database unavailable' });
      return;
    }

    const { data: profile, error } = await supabase
      .from('profiles')
      .select(`
        id,
        email,
        first_name,
        last_name,
        date_of_birth,
        demo_status,
        demo_session_id,
        demo_started_at,
        demo_completed_at,
      demo_expires_at
      `)
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error('[Demo] Profile query error:', error);
      res.status(500).json({ error: 'Failed to fetch demo state' });
      return;
    }

    const billing = await getBillingStatus(userId);
    const profileState = {
      id: userId,
      email: userEmail,
      first_name: profile?.first_name ?? null,
      last_name: profile?.last_name ?? null,
      date_of_birth: profile?.date_of_birth ?? null,
      demo_status: resolveDemoStatus(profile?.demo_status, profile?.demo_expires_at ?? null),
      demo_session_id: profile?.demo_session_id ?? null,
      demo_started_at: profile?.demo_started_at ?? null,
      demo_completed_at: profile?.demo_completed_at ?? null,
      demo_expires_at: profile?.demo_expires_at ?? null,
    };

    res.json({
      billing: {
        isPaid: billing.entitlement.isActive,
        accessLevel: billing.entitlement.accessLevel,
        planCode: billing.entitlement.planCode,
      },
      demo: {
        status: profileState.demo_status,
        sessionId: profileState.demo_session_id,
        startedAt: profileState.demo_started_at,
        completedAt: profileState.demo_completed_at,
        resultsExpiresAt: profileState.demo_expires_at,
      },
      profile: {
        requiresCompletion: requiresProfileCompletion(billing, profileState),
        firstName: profileState.first_name,
        lastName: profileState.last_name,
        dateOfBirth: profileState.date_of_birth,
        email: profile?.email ?? userEmail,
      },
    });
  } catch (error) {
    next(error);
  }
});
