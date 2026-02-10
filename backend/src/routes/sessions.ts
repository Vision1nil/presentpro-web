import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { createSupabaseAdminClient } from '../supabase.js';
import { authMiddleware } from '../middleware/auth.js';
import { getBillingStatus, recordUsage } from '../services/billingUsage.js';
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

const SessionIdParamsSchema = z.object({
  sessionId: z.string().uuid(),
});

const SpeechLocationEventSchema = z.object({
  text: z.string().max(200),
  timeOffsetSeconds: z.number().min(0),
  type: z.enum(['filler', 'weakLanguage']),
});

const WpmBucketSchema = z.object({
  startSeconds: z.number().min(0),
  endSeconds: z.number().min(0),
  wpm: z.number().min(0),
  wordCount: z.number().min(0),
});

const SpeechStatsPatchSchema = z.object({
  wordCount: z.number().min(0),
  fillerWordCount: z.number().min(0),
  weakLanguageCount: z.number().min(0),
  averageWPM: z.number().min(0),
  transcript: z.string().max(100_000).optional(),
  fillerEvents: z.array(SpeechLocationEventSchema).optional(),
  weakLanguageEvents: z.array(SpeechLocationEventSchema).optional(),
  wpmSeries: z.array(WpmBucketSchema).optional(),
});

const CreateSessionSchema = z.object({
  mode: z.enum(['jobInterviewPrep', 'deca', 'generalPresentation']),
  durationSeconds: z.number().min(0).max(1500),
  subject: z.string().optional(),
  decaCluster: z.string().optional(),
  interviewCluster: z.string().optional(),
  title: z.string().max(200).optional(),
  speechStats: z.object({
    wordCount: z.number(),
    fillerWordCount: z.number(),
    avgWpm: z.number(),
  }).optional(),
  questionTimings: z.array(QuestionTimingSchema).max(50).optional(),
});

const ALLOWED_VIDEO_TYPES = ['video/webm', 'video/mp4'];
const uploadVideo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 150 * 1024 * 1024 },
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

    const {
      mode,
      durationSeconds,
      subject,
      decaCluster,
      interviewCluster,
      title,
      speechStats,
      questionTimings,
    } = parsed.data;

    const billing = await getBillingStatus(userId);
    const billedMinutes = Math.max(0, Math.ceil(durationSeconds / 60));
    const projectedMinutesUsed = billing.usage.minutesUsed + billedMinutes;
    const projectedSessionsUsed = billing.usage.sessionsUsed + 1;

    // Enforce monthly usage quotas before creating a new camera practice session.
    if (projectedMinutesUsed > billing.limits.minutes || projectedSessionsUsed > billing.limits.sessions) {
      res.status(403).json({
        error: 'Monthly practice limit reached. Upgrade your plan to continue.',
        upgradeRequired: true,
        redirectTo: '/app/profile',
      });
      return;
    }

    // Premium feature: generalPresentation mode requires premium or lifetime access
    if (mode === 'generalPresentation') {
      const isPremium = ['premium', 'lifetime'].includes(billing.entitlement.accessLevel);

      if (!isPremium) {
        res.status(403).json({
          error: 'Premium subscription required for custom practice',
          upgradeRequired: true,
          redirectTo: '/app/profile',
        });
        return;
      }
    }

    const { data, error } = await supabase
      .from('practice_sessions')
      .insert({
        user_id: userId,
        mode,
        duration_seconds: durationSeconds,
        subject,
        deca_cluster: decaCluster,
        interview_cluster: interviewCluster,
        title,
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

    try {
      await recordUsage(userId, 'sessions', 1);
      if (billedMinutes > 0) {
        await recordUsage(userId, 'minutes', billedMinutes);
      }
    } catch (usageError) {
      console.error('[Sessions] Failed to record billing usage:', usageError);
      // Best-effort rollback to avoid untracked session creation when usage writes fail.
      const { error: rollbackError } = await supabase
        .from('practice_sessions')
        .delete()
        .eq('id', data.id)
        .eq('user_id', userId);
      if (rollbackError) {
        console.error('[Sessions] Failed to rollback session after usage write failure:', rollbackError);
      }
      res.status(500).json({ error: 'Failed to record usage' });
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

/**
 * GET /v1/sessions/:sessionId
 * Returns a single practice session owned by the authenticated user.
 */
sessionsRouter.get('/:sessionId', authMiddleware, async (req, res, next) => {
  try {
    const parsedParams = SessionIdParamsSchema.safeParse(req.params);
    if (!parsedParams.success) {
      res.status(400).json({ error: 'Invalid session ID' });
      return;
    }

    const userId = (req as AuthenticatedRequest).user.id;
    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database unavailable' });
      return;
    }

    const { sessionId } = parsedParams.data;
    const { data, error } = await supabase
      .from('practice_sessions')
      .select('*')
      .eq('id', sessionId)
      .eq('user_id', userId)
      .single();

    if (error || !data) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }

    res.json({ session: data });
  } catch (err) {
    next(err);
  }
});

/**
 * PATCH /v1/sessions/:sessionId/speech-stats
 * Updates speech metrics for a single session owned by the authenticated user.
 */
sessionsRouter.patch('/:sessionId/speech-stats', authMiddleware, async (req, res, next) => {
  try {
    const parsedParams = SessionIdParamsSchema.safeParse(req.params);
    if (!parsedParams.success) {
      res.status(400).json({ error: 'Invalid session ID' });
      return;
    }

    const parsedBody = SpeechStatsPatchSchema.safeParse(req.body);
    if (!parsedBody.success) {
      res.status(400).json({ error: 'Invalid request body' });
      return;
    }

    const userId = (req as AuthenticatedRequest).user.id;
    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database unavailable' });
      return;
    }

    const { sessionId } = parsedParams.data;
    const {
      wordCount,
      fillerWordCount,
      weakLanguageCount,
      averageWPM,
      transcript,
      fillerEvents = [],
      weakLanguageEvents = [],
      wpmSeries = [],
    } = parsedBody.data;

    const updatePayload: Record<string, unknown> = {
      word_count: wordCount,
      filler_word_count: fillerWordCount,
      weak_language_count: weakLanguageCount,
      avg_wpm: averageWPM,
      filler_events: fillerEvents,
      weak_language_events: weakLanguageEvents,
      wpm_series: wpmSeries,
      ...(transcript !== undefined ? { transcript } : {}),
    };

    const { error } = await supabase
      .from('practice_sessions')
      .update(updatePayload)
      .eq('id', sessionId)
      .eq('user_id', userId);

    if (error) {
      console.error('[Sessions] Speech stats update error:', error);
      res.status(500).json({ error: 'Failed to update speech stats' });
      return;
    }

    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/sessions/:sessionId/video
 * Uploads a session video for a session owned by the authenticated user.
 */
sessionsRouter.post(
  '/:sessionId/video',
  authMiddleware,
  uploadVideo.single('video'),
  async (req, res, next) => {
    try {
      const parsedParams = SessionIdParamsSchema.safeParse(req.params);
      if (!parsedParams.success) {
        res.status(400).json({ error: 'Invalid session ID' });
        return;
      }

      if (!req.file) {
        res.status(400).json({ error: 'No video file provided' });
        return;
      }

      if (!ALLOWED_VIDEO_TYPES.includes(req.file.mimetype)) {
        res.status(400).json({ error: 'Invalid video file type' });
        return;
      }

      const userId = (req as AuthenticatedRequest).user.id;
      const { sessionId } = parsedParams.data;
      const supabase = createSupabaseAdminClient();
      if (!supabase) {
        res.status(500).json({ error: 'Database unavailable' });
        return;
      }

      const { data: session, error: sessionError } = await supabase
        .from('practice_sessions')
        .select('id')
        .eq('id', sessionId)
        .eq('user_id', userId)
        .single();

      if (sessionError || !session) {
        res.status(404).json({ error: 'Session not found' });
        return;
      }

      const filePath = `${userId}/${sessionId}.webm`;
      const { error: uploadError } = await supabase.storage
        .from('practice-videos')
        .upload(filePath, req.file.buffer, {
          contentType: req.file.mimetype,
          upsert: false,
        });

      if (uploadError) {
        console.error('[Sessions] Video upload error:', uploadError);
        res.status(500).json({ error: 'Failed to upload video' });
        return;
      }

      res.status(201).json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);
