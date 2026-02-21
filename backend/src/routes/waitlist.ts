import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseAdminClient } from '../supabase.js';

const WaitlistPlanEnum = z.enum([
  'base_monthly',
  'base_annual',
  'premium_monthly',
  'premium_annual',
  'lifetime',
]);

const WaitlistSchema = z.object({
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(320),
  intendedUse: z.string().trim().max(5000).optional(),
  comments: z.string().trim().max(5000).optional(),
  source: z.string().trim().max(120).optional(),
  selectedPlanCode: WaitlistPlanEnum.optional(),
});

export const waitlistRouter = Router();

waitlistRouter.post('/', async (req, res, next) => {
  try {
    const parsed = WaitlistSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Internal server error' });
      return;
    }

    const payload = parsed.data;
    const normalizedEmail = payload.email.toLowerCase();

    const { error } = await supabase
      .from('waitlist_entries')
      .upsert(
        {
          first_name: payload.firstName,
          last_name: payload.lastName,
          email: normalizedEmail,
          intended_use: payload.intendedUse || null,
          comments: payload.comments || null,
          source: payload.source || null,
          selected_plan_code: payload.selectedPlanCode || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'email' }
      );

    if (error) {
      throw error;
    }

    res.status(200).json({ ok: true });
  } catch (error) {
    console.error('[Waitlist] Create entry error:', error);
    next(error);
  }
});
