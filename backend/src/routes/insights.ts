import { Router } from 'express';
import { z } from 'zod';
import { createSupabaseAdminClient } from '../supabase.js';
import { authMiddleware } from '../middleware/auth.js';
import type { AuthenticatedRequest } from '../types/api.js';

export const insightsRouter = Router();

const ActivityQuerySchema = z.object({
  days: z.coerce.number().int().min(1).max(30).default(7),
  timezoneOffset: z.coerce.number().int().min(-720).max(720).default(0), // Offset in minutes (e.g., -480 for PST)
});

const DAY_MS = 24 * 60 * 60 * 1000;
const INSIGHTS_QUERY_PAGE_SIZE = 500;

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
    let from = 0;
    let totalSessions = 0;
    let totalSeconds = 0;
    let totalWords = 0;
    let totalFillerWords = 0;
    let lastPracticedAt: string | null = null;

    while (true) {
      const { data, error } = await supabase
        .from('practice_sessions')
        .select('duration_seconds, created_at, word_count, filler_word_count')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .range(from, from + INSIGHTS_QUERY_PAGE_SIZE - 1);

      if (error) {
        // SECURITY: Log actual error server-side, return generic message to client
        console.error('[Insights] Database error:', error);
        res.status(500).json({ error: 'Database error' });
        return;
      }

      if (!data || data.length === 0) {
        break;
      }

      totalSessions += data.length;
      for (const row of data) {
        totalSeconds += row.duration_seconds ?? 0;
        totalWords += row.word_count ?? 0;
        totalFillerWords += row.filler_word_count ?? 0;
        if (!lastPracticedAt && row.created_at) {
          lastPracticedAt = row.created_at;
        }
      }

      if (data.length < INSIGHTS_QUERY_PAGE_SIZE) {
        break;
      }
      from += INSIGHTS_QUERY_PAGE_SIZE;
    }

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

    const { days, timezoneOffset } = parsed.data;
    const userId = (req as AuthenticatedRequest).user.id;

    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(501).json({
        error:
          'Backend not configured for Supabase admin access. Set SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY).',
      });
      return;
    }

    // Calculate "now" in the user's local timezone
    const now = new Date();
    const localNow = new Date(now.getTime() - timezoneOffset * 60 * 1000);
    
    // Get local today's date (midnight in local time)
    const todayLocal = new Date(Date.UTC(localNow.getUTCFullYear(), localNow.getUTCMonth(), localNow.getUTCDate()));
    const tomorrowLocal = new Date(todayLocal);
    tomorrowLocal.setUTCDate(tomorrowLocal.getUTCDate() + 1);

    // Window start for activity chart (last N days in local time)
    const windowStartLocal = new Date(todayLocal);
    windowStartLocal.setUTCDate(windowStartLocal.getUTCDate() - (days - 1));

    // Week start (Sunday) in local time
    const weekStartLocal = new Date(todayLocal);
    weekStartLocal.setUTCDate(weekStartLocal.getUTCDate() - weekStartLocal.getUTCDay());

    // Streak lookback (365 days in local time)
    const streakLookbackLocal = new Date(todayLocal);
    streakLookbackLocal.setUTCDate(streakLookbackLocal.getUTCDate() - 365);

    const earliestStartLocal =
      [windowStartLocal, weekStartLocal, streakLookbackLocal].reduce((earliest, candidate) =>
        candidate.getTime() < earliest.getTime() ? candidate : earliest
      );

    // Convert local dates to UTC for database query
    const earliestStartUtc = new Date(earliestStartLocal.getTime() + timezoneOffset * 60 * 1000);
    const tomorrowUtc = new Date(tomorrowLocal.getTime() + timezoneOffset * 60 * 1000);
    const weekStartUtc = new Date(weekStartLocal.getTime() + timezoneOffset * 60 * 1000);
    const todayUtc = new Date(todayLocal.getTime() + timezoneOffset * 60 * 1000);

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

    // Build activity buckets based on local dates
    const buckets = new Map<string, number>();
    for (let i = 0; i < days; i++) {
      const date = new Date(windowStartLocal);
      date.setUTCDate(windowStartLocal.getUTCDate() + i);
      buckets.set(date.toISOString().slice(0, 10), 0);
    }

    let weeklySessions = 0;
    const sessionDayKeys = new Set<string>();

    for (const row of data ?? []) {
      if (!row?.created_at) continue;

      // Convert UTC timestamp to user's local date
      const createdAtUtc = new Date(row.created_at);
      if (Number.isNaN(createdAtUtc.getTime())) continue;
      
      // Convert to local time by applying timezone offset
      const createdAtLocal = new Date(createdAtUtc.getTime() - timezoneOffset * 60 * 1000);
      const dateKey = createdAtLocal.toISOString().slice(0, 10);
      sessionDayKeys.add(dateKey);
      if (buckets.has(dateKey)) {
        buckets.set(dateKey, (buckets.get(dateKey) ?? 0) + 1);
      }

      // Check if session falls within the current local week
      const createdAtForWeekCheck = new Date(createdAtUtc.getTime() - timezoneOffset * 60 * 1000);
      if (createdAtForWeekCheck >= weekStartLocal && createdAtForWeekCheck < tomorrowLocal) {
        weeklySessions += 1;
      }
    }

    // Calculate streak based on local dates
    const todayKey = todayLocal.toISOString().slice(0, 10);
    const yesterdayLocal = new Date(todayLocal.getTime() - DAY_MS);
    const yesterdayKey = yesterdayLocal.toISOString().slice(0, 10);

    let streakDays = 0;
    if (sessionDayKeys.has(todayKey) || sessionDayKeys.has(yesterdayKey)) {
      let cursor = sessionDayKeys.has(todayKey) ? new Date(todayLocal) : new Date(yesterdayLocal);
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
      timezoneOffset,
    });
  } catch (err) {
    next(err);
  }
});
