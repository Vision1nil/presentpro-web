import { Router } from 'express';
import { z } from 'zod';
import { createSupabaseAdminClient } from '../supabase.js';
import { authMiddleware } from '../middleware/auth.js';
import { getBillingStatus } from '../services/billingUsage.js';
import { normalizeDemoStatus, requiresProfileCompletion } from '../services/demoState.js';
import type { AuthenticatedRequest } from '../types/api.js';

export const profileRouter = Router();

const UpdateProfileSchema = z.object({
  first_name: z.string().max(100).nullable().optional(),
  last_name: z.string().max(100).nullable().optional(),
  date_of_birth: z.string().max(20).nullable().optional(),
  save_practice_videos: z.boolean().optional(),
  posthog_analytics_enabled: z.boolean().optional(),
});

/**
 * GET /v1/profile
 * Returns the authenticated user's profile.
 */
profileRouter.get('/', authMiddleware, async (req, res, next) => {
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
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error('[Profile] Query error:', error);
      res.status(500).json({ error: 'Failed to fetch profile' });
      return;
    }

    if (!profile) {
      const billing = await getBillingStatus(userId);
      res.json({
        profile: {
          id: userId,
          email: userEmail,
          first_name: null,
          last_name: null,
          date_of_birth: null,
          save_practice_videos: true,
          posthog_analytics_enabled: true,
          demo_status: 'eligible',
          demo_session_id: null,
          demo_started_at: null,
          demo_completed_at: null,
          demo_expires_at: null,
          requires_profile_completion: requiresProfileCompletion(billing, {
            first_name: null,
            last_name: null,
            date_of_birth: null,
          }),
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
      });
      return;
    }

    const billing = await getBillingStatus(userId);

    res.json({
      profile: {
        ...profile,
        demo_status: normalizeDemoStatus(profile.demo_status),
        demo_session_id: profile.demo_session_id ?? null,
        demo_started_at: profile.demo_started_at ?? null,
        demo_completed_at: profile.demo_completed_at ?? null,
        demo_expires_at: profile.demo_expires_at ?? null,
        requires_profile_completion: requiresProfileCompletion(billing, {
          first_name: profile.first_name ?? null,
          last_name: profile.last_name ?? null,
          date_of_birth: profile.date_of_birth ?? null,
        }),
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /v1/profile
 * Updates editable fields of the authenticated user's profile.
 */
profileRouter.patch('/', authMiddleware, async (req, res, next) => {
  try {
    const parsed = UpdateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request body' });
      return;
    }

    const authUser = (req as AuthenticatedRequest).user;
    const userId = authUser.id;
    const userEmail = authUser.email ?? null;
    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database unavailable' });
      return;
    }

    const payload = parsed.data;
    const now = new Date().toISOString();
    const { error } = await supabase
      .from('profiles')
      .upsert({
        id: userId,
        email: userEmail,
        ...payload,
        updated_at: now,
      }, {
        onConflict: 'id',
      });

    if (error) {
      console.error('[Profile] Update error:', error);
      res.status(500).json({ error: 'Failed to update profile' });
      return;
    }

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});
