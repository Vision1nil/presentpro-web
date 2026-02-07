import { Router } from 'express';
import { createSupabaseAdminClient } from '../supabase.js';
import { authMiddleware } from '../middleware/auth.js';
import type { AuthenticatedRequest } from '../types/api.js';

export const insightsRouter = Router();

/**
 * GET /v1/insights
 *
 * Returns aggregated practice session insights for the authenticated user.
 *
 * SECURITY: This route uses authMiddleware to authenticate the user and
 * retrieves the user ID from req.user.id (set by the middleware after
 * validating the JWT token). We NEVER trust user-provided IDs in URL
 * params or request body for authorization - the authenticated user can
 * only access their own data.
 *
 * Note: We use the admin Supabase client which bypasses RLS, so authorization
 * is enforced entirely by filtering queries with the authenticated user's ID.
 */
insightsRouter.get('/', authMiddleware, async (req, res, next) => {
  try {
    // SECURITY: Get user ID from authenticated session, not from URL params
    // This prevents unauthorized access to other users' data
    const userId = (req as AuthenticatedRequest).user.id;

    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(501).json({
        error:
          'Backend not configured for Supabase admin access. Set SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY).',
      });
      return;
    }

    // SECURITY: Filter by authenticated user's ID - never trust client-provided userId
    const { data, error } = await supabase
      .from('practice_sessions')
      .select('duration_seconds, created_at, word_count, filler_word_count')
      .eq('user_id', userId);

    if (error) {
      // SECURITY: Log actual error server-side, return generic message to client
      console.error('[Insights] Database error:', error);
      res.status(500).json({ error: 'Database error' });
      return;
    }

    const totalSessions = data?.length ?? 0;
    const totalSeconds = (data ?? []).reduce(
      (sum, row) => sum + (row.duration_seconds ?? 0),
      0
    );
    const totalWords = (data ?? []).reduce(
      (sum, row) => sum + (row.word_count ?? 0),
      0
    );
    const totalFillerWords = (data ?? []).reduce(
      (sum, row) => sum + (row.filler_word_count ?? 0),
      0
    );
    const lastPracticedAt =
      (data ?? [])
        .map((r) => r.created_at as string | null)
        .filter(Boolean)
        .sort()
        .at(-1) ?? null;

    res.json({ totalSessions, totalSeconds, lastPracticedAt, totalWords, totalFillerWords });
  } catch (err) {
    next(err);
  }
});
