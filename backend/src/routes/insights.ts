import { Router } from 'express';
import { z } from 'zod';
import { createSupabaseAdminClient } from '../supabase.js';

export const insightsRouter = Router();

const InsightsParamsSchema = z.object({
  userId: z.string().uuid(),
});

insightsRouter.get('/:userId', async (req, res, next) => {
  try {
    const parsed = InsightsParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid userId' });
      return;
    }

    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(501).json({
        error:
          'Backend not configured for Supabase admin access. Set SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY).',
      });
      return;
    }

    const { userId } = parsed.data;
    const { data, error } = await supabase
      .from('practice_sessions')
      .select('duration_seconds, created_at')
      .eq('user_id', userId);

    if (error) {
      res.status(500).json({ error: error.message });
      return;
    }

    const totalSessions = data?.length ?? 0;
    const totalSeconds = (data ?? []).reduce(
      (sum, row) => sum + (row.duration_seconds ?? 0),
      0
    );
    const lastPracticedAt =
      (data ?? [])
        .map((r) => r.created_at as string | null)
        .filter(Boolean)
        .sort()
        .at(-1) ?? null;

    res.json({ totalSessions, totalSeconds, lastPracticedAt });
  } catch (err) {
    next(err);
  }
});
