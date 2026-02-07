import { Router } from 'express';
import { z } from 'zod';
import { createSupabaseAdminClient } from '../supabase.js';
import { authMiddleware } from '../middleware/auth.js';
import type { AuthenticatedRequest } from '../types/api.js';

/**
 * Sessions Router
 *
 * SECURITY ARCHITECTURE:
 * - All routes use authMiddleware to authenticate the user via JWT token
 * - User ID is obtained from req.user.id (set by middleware after token validation)
 * - ALL database queries are filtered by the authenticated user's ID
 * - We use the admin Supabase client which bypasses RLS, so authorization
 *   is enforced entirely at the application layer via user_id filtering
 * - NEVER trust user-provided IDs in request body/params for authorization
 */
export const sessionsRouter = Router();

// SECURITY: Validate date format to prevent injection and ensure valid queries
const isoDateRegex = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}:\d{2}(\.\d{3})?(Z|[+-]\d{2}:\d{2})?)?$/;

const SessionsQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(100).default(20),
  offset: z.coerce.number().min(0).default(0),
  startDate: z.string().regex(isoDateRegex, 'Invalid date format. Use ISO 8601 format (YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss)').optional(),
  endDate: z.string().regex(isoDateRegex, 'Invalid date format. Use ISO 8601 format (YYYY-MM-DD or YYYY-MM-DDTHH:mm:ss)').optional(),
});

const QuestionTimingSchema = z.object({
  questionNumber: z.number().min(1),
  questionText: z.string().max(2000),
  questionType: z.enum(['behavioral', 'technical', 'motivational', 'situational', 'general']),
  startTime: z.number().min(0),
  endTime: z.number().min(0),
  durationSeconds: z.number().min(0),
});

const CreateSessionSchema = z.object({
  mode: z.enum(['jobInterviewPrep', 'deca']),
  durationSeconds: z.number().min(0).max(1500),
  subject: z.string().optional(),
  decaCluster: z.string().optional(),
  speechStats: z.object({
    wordCount: z.number(),
    fillerWordCount: z.number(),
    avgWpm: z.number(),
  }).optional(),
  questionTimings: z.array(QuestionTimingSchema).max(50).optional(),
});

/**
 * GET /v1/sessions
 * Returns paginated practice sessions for the authenticated user.
 */
sessionsRouter.get('/', authMiddleware, async (req, res, next) => {
  try {
    const parsed = SessionsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid query parameters' });
      return;
    }

    const { limit, offset, startDate, endDate } = parsed.data;
    // SECURITY: User ID from authenticated token, not from request params
    const userId = (req as AuthenticatedRequest).user.id;
    const supabase = createSupabaseAdminClient();

    if (!supabase) {
      res.status(500).json({ error: 'Database unavailable' });
      return;
    }

    let query = supabase
      .from('practice_sessions')
      .select('*', { count: 'exact' })
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (startDate) query = query.gte('created_at', startDate);
    if (endDate) query = query.lte('created_at', endDate);

    const { data, error, count } = await query;

    if (error) {
      console.error('[Sessions] Query error:', error);
      res.status(500).json({ error: 'Failed to fetch sessions' });
      return;
    }

    res.json({
      sessions: data ?? [],
      total: count ?? 0,
      limit,
      offset,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/sessions
 * Creates a new practice session for the authenticated user.
 */
sessionsRouter.post('/', authMiddleware, async (req, res, next) => {
  try {
    const parsed = CreateSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request body' });
      return;
    }

    // SECURITY: User ID from authenticated token - session is created for the authenticated user only
    const userId = (req as AuthenticatedRequest).user.id;
    const supabase = createSupabaseAdminClient();

    if (!supabase) {
      res.status(500).json({ error: 'Database unavailable' });
      return;
    }

    const { mode, durationSeconds, subject, decaCluster, speechStats, questionTimings } = parsed.data;

    const { data, error } = await supabase
      .from('practice_sessions')
      .insert({
        user_id: userId,
        mode,
        duration_seconds: durationSeconds,
        subject,
        deca_cluster: decaCluster,
        word_count: speechStats?.wordCount,
        filler_word_count: speechStats?.fillerWordCount,
        avg_wpm: speechStats?.avgWpm,
        question_timings: questionTimings ?? [],
      })
      .select('id, created_at')
      .single();

    if (error) {
      console.error('[Sessions] Insert error:', error);
      res.status(500).json({ error: 'Failed to create session' });
      return;
    }

    res.status(201).json({
      id: data.id,
      createdAt: data.created_at,
    });
  } catch (err) {
    next(err);
  }
});
