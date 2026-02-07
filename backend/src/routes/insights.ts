import { Router } from 'express';
import { z } from 'zod';
import { createSupabaseAdminClient } from '../supabase.js';
import { authMiddleware } from '../middleware/auth.js';
import type { AuthenticatedRequest } from '../types/api.js';

export const insightsRouter = Router();

const ActivityQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(30).default(7),
});

const DAY_MS = 24 * 60 * 60 * 1000;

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

/**
 * GET /v1/insights/activity
 *
 * Returns:
 * - Last N days activity buckets for charting
 * - Current week session total for practice goal card
 *
 * SECURITY: Authenticated user ID is always read from req.user.id and every
 * query is filtered by user_id to prevent cross-user access.
 */
insightsRouter.get('/activity', authMiddleware, async (req, res, next) => {
  try {
    const parsed = ActivityQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid query parameters' });
      return;
    }

    const { days } = parsed.data;
    const userId = (req as AuthenticatedRequest).user.id;

    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(501).json({
        error:
          'Backend not configured for Supabase admin access. Set SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY).',
      });
      return;
    }

    const now = new Date();
    const todayUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const tomorrowUtc = new Date(todayUtc);
    tomorrowUtc.setUTCDate(tomorrowUtc.getUTCDate() + 1);

    const windowStartUtc = new Date(todayUtc);
    windowStartUtc.setUTCDate(windowStartUtc.getUTCDate() - (days - 1));

    const weekStartUtc = new Date(todayUtc);
    weekStartUtc.setUTCDate(weekStartUtc.getUTCDate() - weekStartUtc.getUTCDay());

    const streakLookbackUtc = new Date(todayUtc);
    streakLookbackUtc.setUTCDate(streakLookbackUtc.getUTCDate() - 365);

    const earliestStartUtc =
      [windowStartUtc, weekStartUtc, streakLookbackUtc].reduce((earliest, candidate) =>
        candidate.getTime() < earliest.getTime() ? candidate : earliest
      );

    const { data, error } = await supabase
      .from('practice_sessions')
      .select('created_at')
      .eq('user_id', userId)
      .gte('created_at', earliestStartUtc.toISOString())
      .lt('created_at', tomorrowUtc.toISOString());

    if (error) {
      console.error('[Insights Activity] Database error:', error);
      res.status(500).json({ error: 'Database error' });
      return;
    }

    const buckets = new Map<string, number>();
    for (let i = 0; i < days; i++) {
      const date = new Date(windowStartUtc);
      date.setUTCDate(windowStartUtc.getUTCDate() + i);
      buckets.set(date.toISOString().slice(0, 10), 0);
    }

    let weeklySessions = 0;
    const sessionDayKeys = new Set<string>();

    for (const row of data ?? []) {
      if (!row?.created_at) continue;

      const createdAt = new Date(row.created_at);
      if (Number.isNaN(createdAt.getTime())) continue;

      const dateKey = createdAt.toISOString().slice(0, 10);
      sessionDayKeys.add(dateKey);
      if (buckets.has(dateKey)) {
        buckets.set(dateKey, (buckets.get(dateKey) ?? 0) + 1);
      }

      if (createdAt >= weekStartUtc && createdAt < tomorrowUtc) {
        weeklySessions += 1;
      }
    }

    const todayKey = todayUtc.toISOString().slice(0, 10);
    const yesterdayUtc = new Date(todayUtc.getTime() - DAY_MS);
    const yesterdayKey = yesterdayUtc.toISOString().slice(0, 10);

    let streakDays = 0;
    if (sessionDayKeys.has(todayKey) || sessionDayKeys.has(yesterdayKey)) {
      let cursor = sessionDayKeys.has(todayKey) ? new Date(todayUtc) : new Date(yesterdayUtc);
      while (sessionDayKeys.has(cursor.toISOString().slice(0, 10))) {
        streakDays += 1;
        cursor = new Date(cursor.getTime() - DAY_MS);
      }
    }

    res.json({
      activity: Array.from(buckets.entries()).map(([date, sessions]) => ({
        date,
        sessions,
      })),
      weeklySessions,
      streakDays,
      days,
    });
  } catch (err) {
    next(err);
  }
});
