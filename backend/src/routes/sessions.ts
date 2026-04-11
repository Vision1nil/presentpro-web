import { Router } from 'express';
import multer from 'multer';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { createSupabaseAdminClient } from '../supabase.js';
import { authMiddleware } from '../middleware/auth.js';
import { transcriptCheckpointLimiter, videoUploadLimiter } from '../middleware/rateLimit.js';
import {
  getBillingStatus,
  reserveMonthlyUsageWithinLimits,
  releaseMonthlyUsageReservation,
} from '../services/billingUsage.js';
import {
  buildDemoRetentionExpiryIso,
  getDemoProfileState,
  isDemoStatusTerminal,
} from '../services/demoAccess.js';
import {
  ASSEMBLY_AI_STREAMING_USD_PER_HOUR,
  estimateCostUsd,
  estimateCoveredDurationFromTokens,
  logTranscriptionCostDebug,
} from '../services/transcriptionCostDebug.js';
import { recordUsageCostEvent } from '../services/usageCostEvents.js';
import type { AuthenticatedRequest } from '../types/api.js';
import type { TranscriptToken } from './transcribe.js';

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

function isDemoMountedRoute(baseUrl: string | undefined): boolean {
  return typeof baseUrl === 'string' && baseUrl.includes('/demo/sessions');
}

function isPaidAccessActive(accessLevel: string | null | undefined, isActive: boolean): boolean {
  if (!isActive) return false;
  return accessLevel !== 'none';
}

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

const SessionModeSchema = z.enum(['jobInterviewPrep', 'deca', 'generalPresentation']);

const FinalizeSessionSchema = z.object({
  mode: SessionModeSchema,
  isDemo: z.boolean().optional(),
  sessionStartProof: z.string().min(1).max(2000),
  durationSeconds: z.number().min(0).max(1500).optional(),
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
  isTeamRoleplay: z.boolean().optional(),
  expectedSpeakerCount: z.literal(2).optional(),
});

const StartSessionSchema = z.object({
  mode: SessionModeSchema,
  isDemo: z.boolean().optional(),
  subject: z.string().optional(),
  decaCluster: z.string().optional(),
  interviewCluster: z.string().optional(),
  isTeamRoleplay: z.boolean().optional(),
  expectedSpeakerCount: z.literal(2).optional(),
});

const DeltaTokenSchema = z.object({
  text: z.string().max(100),
  timeOffsetSeconds: z.number(),
  durationSeconds: z.number().optional(),
});

const DeltaUtteranceSchema = z.object({
  speakerId: z.enum(['speaker_1', 'speaker_2']),
  text: z.string().max(2000),
  startTimeSeconds: z.number().min(0),
  endTimeSeconds: z.number().min(0),
  tokens: z.array(DeltaTokenSchema).max(1000).optional(),
});

const TranscriptCheckpointSchema = z.object({
  sequence: z.number().int().min(1),
  baseOffset: z.number().int().min(0),
  deltaText: z.string().max(20000),
  deltaTokens: z.array(DeltaTokenSchema).max(1000).optional(),
  deltaUtterances: z.array(DeltaUtteranceSchema).max(1000).optional(),
  isFinalFlush: z.boolean(),
});

const SessionProofClaimsSchema = z.object({
  v: z.literal(1),
  sub: z.string().min(1),
  mode: z.enum(['jobInterviewPrep', 'deca', 'generalPresentation']),
  startedAtMs: z.number().int().nonnegative(),
  sid: z.string().uuid().optional(),
  nonce: z.string().min(8),
});

const MAX_SESSION_DURATION_SECONDS = 1500;
const SESSION_PROOF_VERSION = 1;
const VIDEO_UPLOAD_MAX_ATTEMPTS = 2;
const VIDEO_UPLOAD_RETRY_DELAY_MS = 150;

const ALLOWED_VIDEO_TYPES = ['video/webm', 'video/mp4'];
const ALLOWED_UPLOAD_INTENT_MIME_TYPES = ['video/webm', 'video/mp4'];
const MAX_UPLOAD_FILE_SIZE_BYTES = 500 * 1024 * 1024; // 500 MB

const uploadVideo = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_FILE_SIZE_BYTES },
});

const UploadIntentSchema = z.object({
  mimeType: z.string().refine((v) => ALLOWED_UPLOAD_INTENT_MIME_TYPES.includes(v), {
    message: 'Invalid mime type',
  }),
  fileSizeBytes: z.number().int().min(1).max(MAX_UPLOAD_FILE_SIZE_BYTES),
});

function normalizeTeamRoleplayFlags(params: {
  mode: z.infer<typeof SessionModeSchema>;
  isTeamRoleplay?: boolean;
  expectedSpeakerCount?: 2;
}): {
  isTeamRoleplay: boolean;
  expectedSpeakerCount: 2 | null;
} {
  if (params.mode !== 'deca' || !params.isTeamRoleplay) {
    return {
      isTeamRoleplay: false,
      expectedSpeakerCount: null,
    };
  }

  return {
    isTeamRoleplay: true,
    expectedSpeakerCount: 2,
  };
}

function getSessionProofSecret(): string | null {
  const configured = process.env.SESSION_PROOF_SECRET
    || process.env.SUPABASE_SECRET_KEY
    || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (configured && configured.length > 0) {
    return configured;
  }
  if (process.env.NODE_ENV === 'test') {
    return 'test-session-proof-secret';
  }
  return null;
}

function signSessionClaims(payloadBase64: string, secret: string): string {
  return createHmac('sha256', secret).update(payloadBase64).digest('hex');
}

function createSessionStartProof(params: {
  userId: string;
  mode: z.infer<typeof SessionModeSchema>;
  startedAtMs: number;
  sessionId: string;
  secret: string;
}): string {
  const claims = {
    v: SESSION_PROOF_VERSION,
    sub: params.userId,
    mode: params.mode,
    startedAtMs: params.startedAtMs,
    sid: params.sessionId,
    nonce: randomBytes(16).toString('hex'),
  };
  const payload = Buffer.from(JSON.stringify(claims), 'utf8').toString('base64url');
  const signature = signSessionClaims(payload, params.secret);
  return `${payload}.${signature}`;
}

function verifySessionStartProof(params: {
  proof: string;
  userId: string;
  expectedMode: z.infer<typeof SessionModeSchema>;
  secret: string;
}): z.infer<typeof SessionProofClaimsSchema> | null {
  const [payloadBase64, providedSignatureHex, ...extra] = params.proof.split('.');
  if (!payloadBase64 || !providedSignatureHex || extra.length > 0) {
    return null;
  }

  let providedSignature: Buffer;
  try {
    providedSignature = Buffer.from(providedSignatureHex, 'hex');
  } catch {
    return null;
  }

  const expectedSignature = Buffer.from(signSessionClaims(payloadBase64, params.secret), 'hex');
  if (providedSignature.length !== expectedSignature.length) {
    return null;
  }
  if (!timingSafeEqual(providedSignature, expectedSignature)) {
    return null;
  }

  let parsedClaims: unknown;
  try {
    parsedClaims = JSON.parse(Buffer.from(payloadBase64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  const claims = SessionProofClaimsSchema.safeParse(parsedClaims);
  if (!claims.success) {
    return null;
  }
  if (claims.data.sub !== params.userId || claims.data.mode !== params.expectedMode) {
    return null;
  }

  return claims.data;
}

function extractErrorCode(error: unknown): string | null {
  if (!error || typeof error !== 'object') {
    return null;
  }

  const record = error as Record<string, unknown>;
  if (typeof record.code === 'string') {
    return record.code;
  }

  if (record.originalError && typeof record.originalError === 'object') {
    const original = record.originalError as Record<string, unknown>;
    if (typeof original.code === 'string') {
      return original.code;
    }
    if (original.cause && typeof original.cause === 'object') {
      const cause = original.cause as Record<string, unknown>;
      if (typeof cause.code === 'string') {
        return cause.code;
      }
    }
  }

  return null;
}

function isTransientStorageUploadError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const record = error as Record<string, unknown>;
  const statusCode = typeof record.statusCode === 'number' ? record.statusCode : null;
  if (statusCode && [408, 429, 500, 502, 503, 504].includes(statusCode)) {
    return true;
  }

  const message = typeof record.message === 'string' ? record.message.toLowerCase() : '';
  if (message.includes('fetch failed') || message.includes('network') || message.includes('timeout')) {
    return true;
  }

  const code = extractErrorCode(error);
  return code === 'EPIPE' || code === 'ECONNRESET' || code === 'ETIMEDOUT';
}

async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, ms));
}

function parseStorageObjectSize(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return value;
  }

  if (typeof value === 'string') {
    const parsed = Number.parseInt(value, 10);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }

  return null;
}

function getStorageObjectSizeBytes(storageObject: unknown): number | null {
  if (!storageObject || typeof storageObject !== 'object') {
    return null;
  }

  const record = storageObject as Record<string, unknown>;
  const directSize = parseStorageObjectSize(record.size);
  if (directSize !== null) {
    return directSize;
  }

  if (record.metadata && typeof record.metadata === 'object') {
    const metadata = record.metadata as Record<string, unknown>;
    const metadataSize = parseStorageObjectSize(metadata.size);
    if (metadataSize !== null) {
      return metadataSize;
    }
  }

  return null;
}

/**
 * SESSION LIFECYCLE INVARIANTS (DO NOT VIOLATE)
 *
 * 1) Session creation is two-step: `POST /v1/sessions/start` then `POST /v1/sessions`.
 * 2) `POST /v1/sessions` must require and verify `sessionStartProof`.
 * 3) Billing duration is server-trusted elapsed time from proof start timestamp,
 *    not client-reported duration.
 * 4) Monthly usage must be reserved atomically before insert and released on failure.
 *
 * Rationale: prevents forged duration/session usage and closes quota race conditions.
 */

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
    const demoMounted = isDemoMountedRoute(req.baseUrl);
    if (demoMounted) {
      const billing = await getBillingStatus(userId);
      if (isPaidAccessActive(billing.entitlement.accessLevel, billing.entitlement.isActive)) {
        res.status(403).json({ error: 'Demo access is only available for unpaid accounts' });
        return;
      }
    }

    const supabase = createSupabaseAdminClient();

    if (!supabase) {
      res.status(500).json({ error: 'Database unavailable' });
      return;
    }

    let query = supabase
      .from('practice_sessions')
      .select('*', { count: 'exact' })
      .eq('user_id', userId)
      .eq('is_demo', demoMounted);

    if (startDate) query = query.gte('created_at', startDate);
    if (endDate) query = query.lte('created_at', endDate);
    query = query
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    const { data, error, count } = await query;

    if (error) {
      console.error('[Sessions] Query error:', error);
      res.status(500).json({ error: 'Failed to fetch sessions' });
      return;
    }

    const sessions = data ?? [];

    res.json({
      sessions,
      total: count ?? sessions.length,
      limit,
      offset,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/sessions/start
 * Starts a server-trusted lifecycle for a practice session.
 */
sessionsRouter.post('/start', authMiddleware, async (req, res, next) => {
  try {
    const parsed = StartSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request body' });
      return;
    }

    const userId = (req as AuthenticatedRequest).user.id;
    const userEmail = (req as AuthenticatedRequest).user.email ?? null;
    const {
      mode,
      isDemo,
      subject,
      decaCluster,
      interviewCluster,
      isTeamRoleplay,
      expectedSpeakerCount,
    } = parsed.data;
    const demoViaMount = isDemoMountedRoute(req.baseUrl);
    const isDemoSession = isDemo === true || demoViaMount;
    const normalizedRoleplay = normalizeTeamRoleplayFlags({
      mode,
      isTeamRoleplay,
      expectedSpeakerCount,
    });
    const billing = await getBillingStatus(userId);

    if (isDemoSession && billing.entitlement.isActive) {
      res.status(403).json({
        error: 'Demo access is only available for unpaid accounts',
        upgradeRequired: false,
      });
      return;
    }

    if (isDemoSession && mode === 'generalPresentation') {
      res.status(400).json({ error: 'Demo mode does not support general presentation sessions' });
      return;
    }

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

    const secret = getSessionProofSecret();
    if (!secret) {
      console.error('[Sessions] SESSION_PROOF_SECRET (or fallback secret) is not configured');
      res.status(500).json({ error: 'Internal server error' });
      return;
    }

    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database unavailable' });
      return;
    }

    const demoRetentionExpiresAt = isDemoSession ? buildDemoRetentionExpiryIso() : null;
    let demoClaimedAt: string | null = null;

    if (isDemoSession) {
      const demoState = await getDemoProfileState(supabase, userId);
      if (demoState.status === 'in_progress') {
        if (demoState.sessionId) {
          const { data: existingSession, error: existingSessionError } = await supabase
            .from('practice_sessions')
            .select('id, is_demo, mode')
            .eq('id', demoState.sessionId)
            .eq('user_id', userId)
            .single();

          if (!existingSessionError && existingSession?.is_demo === true && existingSession.mode === mode) {
            const startedAtMs = Date.now();
            const sessionStartProof = createSessionStartProof({
              userId,
              mode,
              startedAtMs,
              sessionId: existingSession.id,
              secret,
            });

            res.json({
              sessionId: existingSession.id,
              sessionStartProof,
              startedAt: new Date(startedAtMs).toISOString(),
              resumed: true,
            });
            return;
          }

          if (!existingSessionError && existingSession?.is_demo === true) {
            res.status(409).json({
              error: 'Demo session already in progress for this account',
              demoStatus: demoState.status,
              existingSessionId: existingSession.id,
            });
            return;
          }
        }

        const { error: resetDemoStateError } = await supabase
          .from('profiles')
          .update({
            demo_status: 'eligible',
            demo_session_id: null,
            demo_started_at: null,
          })
          .eq('id', userId);

        if (resetDemoStateError) {
          res.status(409).json({
            error: 'Demo session already in progress for this account',
            demoStatus: demoState.status,
            existingSessionId: demoState.sessionId,
          });
          return;
        }
      }

      if (isDemoStatusTerminal(demoState.status)) {
        res.status(409).json({
          error: demoState.status === 'completed'
            ? demoViaMount
              ? 'Demo already used'
              : 'Demo session has already been completed for this account'
            : demoState.status === 'expired'
            ? 'Demo session is no longer available for this account'
            : 'Demo session has already been completed for this account',
          demoStatus: demoState.status,
          existingSessionId: demoState.sessionId,
        });
        return;
      }

      const { data: existingDemoSessions, error: existingDemoSessionsError } = await supabase
        .from('practice_sessions')
        .select('id, is_demo, mode')
        .eq('user_id', userId)
        .eq('is_demo', true)
        .order('created_at', { ascending: false })
        .limit(1);

      if (existingDemoSessionsError) {
        console.error('[Sessions/start] Failed to inspect existing demo session:', existingDemoSessionsError);
        res.status(500).json({ error: 'Failed to start session lifecycle' });
        return;
      }

      const existingDemoSession = Array.isArray(existingDemoSessions) ? existingDemoSessions[0] : null;
      if (existingDemoSession?.is_demo === true) {
        res.status(409).json({
          error: 'Demo session already in progress for this account',
          demoStatus: demoState.status,
          existingSessionId: existingDemoSession.id,
        });
        return;
      }

      const claimDemoSlot = async (claimAt: string) => {
        let claim = await supabase
          .from('profiles')
          .update({
            demo_status: 'in_progress',
            demo_started_at: claimAt,
            demo_expires_at: demoRetentionExpiresAt,
            demo_session_id: null,
          })
          .eq('id', userId)
          .eq('demo_status', 'eligible')
          .select('id')
          .maybeSingle();

        if (!claim.error && claim.data) {
          return claim;
        }

        const { error: insertProfileError } = await supabase
          .from('profiles')
          .insert({
            id: userId,
            email: userEmail,
            demo_status: 'eligible',
          });

        if (insertProfileError && (insertProfileError as { code?: string }).code !== '23505') {
          return { data: null, error: insertProfileError };
        }

        claim = await supabase
          .from('profiles')
          .update({
            demo_status: 'in_progress',
            demo_started_at: claimAt,
            demo_expires_at: demoRetentionExpiresAt,
            demo_session_id: null,
          })
          .eq('id', userId)
          .eq('demo_status', 'eligible')
          .select('id')
          .maybeSingle();

        return claim;
      };

      demoClaimedAt = new Date().toISOString();
      const { data: claimedProfile, error: claimError } = await claimDemoSlot(demoClaimedAt);
      if (claimError) {
        console.error('[Sessions/start] Failed to claim demo lifecycle:', claimError);
        res.status(500).json({ error: 'Failed to start session lifecycle' });
        return;
      }

      if (!claimedProfile) {
        const refreshedDemoState = await getDemoProfileState(supabase, userId);
        res.status(409).json({
          error: refreshedDemoState.status === 'completed'
            ? 'Demo session has already been completed for this account'
            : refreshedDemoState.status === 'expired'
            ? 'Demo session is no longer available for this account'
            : 'Demo session already in progress for this account',
          demoStatus: refreshedDemoState.status,
          existingSessionId: refreshedDemoState.sessionId,
        });
        return;
      }
    }

    const { data: provisionalSession, error: provisionalSessionError } = await supabase
      .from('practice_sessions')
      .insert({
        user_id: userId,
        mode,
        duration_seconds: 0,
        subject,
        deca_cluster: decaCluster,
        interview_cluster: interviewCluster,
        is_team_roleplay: normalizedRoleplay.isTeamRoleplay,
        expected_speaker_count: normalizedRoleplay.expectedSpeakerCount,
        is_demo: isDemoSession,
        demo_retention_expires_at: demoRetentionExpiresAt,
      })
      .select('id, created_at')
      .single();

    if (provisionalSessionError || !provisionalSession) {
      if (isDemoSession && demoClaimedAt) {
        await supabase
          .from('profiles')
          .update({
            demo_status: 'eligible',
            demo_session_id: null,
            demo_started_at: null,
            demo_expires_at: null,
          })
          .eq('id', userId)
          .eq('demo_status', 'in_progress')
          .is('demo_session_id', null)
          .eq('demo_started_at', demoClaimedAt);
      }
      console.error('[Sessions/start] Failed to create provisional session:', provisionalSessionError);
      res.status(500).json({ error: 'Failed to start session lifecycle' });
      return;
    }

    if (isDemoSession) {
      const { data: claimedSessionProfile, error: profileUpdateError } = await supabase
        .from('profiles')
        .update({
          demo_session_id: provisionalSession.id,
        })
        .eq('id', userId)
        .eq('demo_status', 'in_progress')
        .is('demo_session_id', null)
        .eq('demo_started_at', demoClaimedAt)
        .select('id')
        .maybeSingle();

      if (profileUpdateError || !claimedSessionProfile) {
        await supabase
          .from('practice_sessions')
          .delete()
          .eq('id', provisionalSession.id)
          .eq('user_id', userId);
        await supabase
          .from('profiles')
          .update({
            demo_status: 'eligible',
            demo_session_id: null,
            demo_started_at: null,
            demo_expires_at: null,
          })
          .eq('id', userId)
          .eq('demo_status', 'in_progress')
          .is('demo_session_id', null)
          .eq('demo_started_at', demoClaimedAt);
        console.error('[Sessions/start] Failed to update demo profile state:', profileUpdateError);
        res.status(409).json({ error: 'Demo session already in progress for this account' });
        return;
      }
    }

    const startedAtMs = Date.now();
    const sessionStartProof = createSessionStartProof({
      userId,
      mode,
      startedAtMs,
      sessionId: provisionalSession.id,
      secret,
    });

    res.status(201).json({
      sessionId: provisionalSession.id,
      sessionStartProof,
      startedAt: new Date(startedAtMs).toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /v1/sessions
 * Finalizes and persists a session using server-trusted elapsed time.
 */
sessionsRouter.post('/', authMiddleware, async (req, res, next) => {
  try {
    const parsed = FinalizeSessionSchema.safeParse(req.body);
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
      isDemo,
      sessionStartProof,
      durationSeconds,
      subject,
      decaCluster,
      interviewCluster,
      title,
      speechStats,
      questionTimings,
      isTeamRoleplay,
      expectedSpeakerCount,
    } = parsed.data;
    let isDemoSession = isDemo === true || isDemoMountedRoute(req.baseUrl);
    const normalizedRoleplay = normalizeTeamRoleplayFlags({
      mode,
      isTeamRoleplay,
      expectedSpeakerCount,
    });

    const secret = getSessionProofSecret();
    if (!secret) {
      console.error('[Sessions] SESSION_PROOF_SECRET (or fallback secret) is not configured');
      res.status(500).json({ error: 'Internal server error' });
      return;
    }

    const claims = verifySessionStartProof({
      proof: sessionStartProof,
      userId,
      expectedMode: mode,
      secret,
    });
    if (!claims) {
      res.status(400).json({ error: 'Invalid session start proof' });
      return;
    }

    const elapsedSeconds = Math.floor((Date.now() - claims.startedAtMs) / 1000);
    const trustedDurationSeconds = Math.max(0, Math.min(MAX_SESSION_DURATION_SECONDS, elapsedSeconds));
    const billedMinutes = Math.max(0, Math.ceil(trustedDurationSeconds / 60));
    if (durationSeconds !== undefined && Math.abs(durationSeconds - trustedDurationSeconds) > 30) {
      console.warn('[Sessions] Client-reported duration differs from server duration', {
        userId,
        mode,
        durationSeconds,
        trustedDurationSeconds,
      });
    }

    let demoRetentionExpiresAt: string | null = null;
    const sessionIdFromProof = claims.sid;

    // Premium feature: generalPresentation mode requires premium or lifetime access
    const billing = await getBillingStatus(userId);
    if (isDemoSession && billing.entitlement.isActive) {
      res.status(403).json({
        error: 'Demo access is only available for unpaid accounts',
      });
      return;
    }

    const shouldResolveDemoLifecycle = isDemoSession || !billing.entitlement.isActive;
    if (sessionIdFromProof && shouldResolveDemoLifecycle) {
      const { data: lifecycleSession, error: lifecycleSessionLookupError } = await supabase
        .from('practice_sessions')
        .select('id, is_demo, demo_retention_expires_at')
        .eq('id', sessionIdFromProof)
        .eq('user_id', userId)
        .single();

      if (lifecycleSessionLookupError || !lifecycleSession) {
        res.status(404).json({ error: 'Session not found' });
        return;
      }

      const lifecycleIsDemo = lifecycleSession.is_demo === true;
      if (isDemoSession && !lifecycleIsDemo) {
        res.status(400).json({ error: 'Invalid demo session lifecycle' });
        return;
      }

      if (lifecycleIsDemo) {
        const demoState = await getDemoProfileState(supabase, userId);
        const demoSessionStillClaimed = demoState.sessionId === sessionIdFromProof
          && (demoState.status === 'in_progress' || demoState.status === 'completed');

        if (!demoSessionStillClaimed) {
          res.status(409).json({
            error: demoState.status === 'expired'
              ? 'Demo session is no longer available for this account'
              : 'Invalid demo session lifecycle',
          });
          return;
        }

        isDemoSession = true;
        demoRetentionExpiresAt = lifecycleSession.demo_retention_expires_at ?? buildDemoRetentionExpiryIso();
      }
    }

    if (isDemoSession && !sessionIdFromProof) {
      res.status(400).json({ error: 'Invalid demo session lifecycle' });
      return;
    }
    if (isDemoSession && mode === 'generalPresentation') {
      res.status(400).json({ error: 'Demo mode does not support general presentation sessions' });
      return;
    }

    if (isDemoSession && !demoRetentionExpiresAt) {
      demoRetentionExpiresAt = buildDemoRetentionExpiryIso();
    }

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

    let usageReservation: { reserved: boolean; periodStart: string } | null = null;
    if (!isDemoSession) {
      usageReservation = await reserveMonthlyUsageWithinLimits(
        userId,
        billedMinutes,
        1,
        billing.limits.minutes,
        billing.limits.sessions
      );
      if (!usageReservation.reserved) {
        res.status(403).json({
          error: 'Monthly practice limit reached. Upgrade your plan to continue.',
          upgradeRequired: true,
          redirectTo: '/app/profile',
        });
        return;
      }
    }

    const sessionUpdatePayload: Record<string, unknown> = {
      mode,
      duration_seconds: trustedDurationSeconds,
      subject,
      deca_cluster: decaCluster,
      interview_cluster: interviewCluster,
      is_team_roleplay: normalizedRoleplay.isTeamRoleplay,
      expected_speaker_count: normalizedRoleplay.expectedSpeakerCount,
      title,
      word_count: speechStats?.wordCount,
      filler_word_count: speechStats?.fillerWordCount,
      avg_wpm: speechStats?.avgWpm,
      question_timings: questionTimings ?? [],
    };
    if (isDemoSession) {
      sessionUpdatePayload.is_demo = true;
      sessionUpdatePayload.demo_retention_expires_at = demoRetentionExpiresAt;
    }

    const { data, error } = sessionIdFromProof
      ? await supabase
          .from('practice_sessions')
          .update(sessionUpdatePayload)
          .eq('id', sessionIdFromProof)
          .eq('user_id', userId)
          .select('id, created_at')
          .single()
      : await supabase
          .from('practice_sessions')
          .insert({
            user_id: userId,
            ...sessionUpdatePayload,
          })
          .select('id, created_at')
          .single();

    if (error) {
      if (usageReservation?.reserved) {
        try {
          await releaseMonthlyUsageReservation(userId, billedMinutes, 1, usageReservation.periodStart);
        } catch (releaseError) {
          console.error('[Sessions] Failed to release usage reservation after insert error:', releaseError);
        }
      }
      console.error('[Sessions] Session finalize persistence error:', error);
      res.status(500).json({ error: 'Failed to create session' });
      return;
    }

    if (isDemoSession && sessionIdFromProof) {
      const { error: profileUpdateError } = await supabase
        .from('profiles')
        .update({
          demo_status: 'completed',
          demo_session_id: sessionIdFromProof,
          demo_completed_at: new Date().toISOString(),
          demo_expires_at: demoRetentionExpiresAt,
        })
        .eq('id', userId);

      if (profileUpdateError) {
        console.error('[Sessions] Failed to update demo completion state:', profileUpdateError);
      }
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
    const demoMounted = isDemoMountedRoute(req.baseUrl);
    if (demoMounted) {
      const billing = await getBillingStatus(userId);
      if (isPaidAccessActive(billing.entitlement.accessLevel, billing.entitlement.isActive)) {
        res.status(403).json({ error: 'Demo access is only available for unpaid accounts' });
        return;
      }
    }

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

    const isDemoSession = ((data as { is_demo?: boolean }).is_demo ?? false) === true;
    if (demoMounted !== isDemoSession) {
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
    const demoMounted = isDemoMountedRoute(req.baseUrl);
    if (demoMounted) {
      const billing = await getBillingStatus(userId);
      if (isPaidAccessActive(billing.entitlement.accessLevel, billing.entitlement.isActive)) {
        res.status(403).json({ error: 'Demo access is only available for unpaid accounts' });
        return;
      }
    }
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

    const { data: session, error: sessionError } = await supabase
      .from('practice_sessions')
      .select('id, is_demo')
      .eq('id', sessionId)
      .eq('user_id', userId)
      .single();

    if (sessionError || !session || demoMounted !== (session.is_demo === true)) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }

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
  videoUploadLimiter,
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
        .select('id, is_demo')
        .eq('id', sessionId)
        .eq('user_id', userId)
        .single();

      if (sessionError || !session) {
        res.status(404).json({ error: 'Session not found' });
        return;
      }

      if (session.is_demo) {
        res.status(403).json({ error: 'Video uploads are disabled for demo sessions' });
        return;
      }

      const filePath = `${userId}/${sessionId}.webm`;
      console.log('[Sessions] Proxy video upload started', {
        sessionId,
        userId,
        mimeType: req.file.mimetype,
        bytes: req.file.size,
      });
      let uploadError: unknown = null;
      for (let attempt = 1; attempt <= VIDEO_UPLOAD_MAX_ATTEMPTS; attempt += 1) {
        const uploadResult = await supabase.storage
          .from('practice-videos')
          .upload(filePath, req.file.buffer, {
            contentType: req.file.mimetype,
            upsert: false,
          });

        uploadError = uploadResult.error;
        if (!uploadError) {
          break;
        }

        const canRetry = isTransientStorageUploadError(uploadError) && attempt < VIDEO_UPLOAD_MAX_ATTEMPTS;
        if (!canRetry) {
          break;
        }

        console.warn('[Sessions] Video upload transient error, retrying', {
          attempt,
          sessionId,
          code: extractErrorCode(uploadError),
        });
        await sleep(VIDEO_UPLOAD_RETRY_DELAY_MS);
      }

      if (uploadError) {
        console.error('[Sessions] Video upload error:', uploadError);
        res.status(500).json({ error: 'Failed to upload video' });
        return;
      }

      console.log('[Sessions] Proxy video upload completed', {
        sessionId,
        userId,
        path: filePath,
      });
      res.status(201).json({ success: true });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /v1/sessions/:sessionId/video/upload-intent
 * Returns signed upload credentials so the frontend can upload directly
 * to Supabase Storage, bypassing the backend memory buffer.
 */
sessionsRouter.post(
  '/:sessionId/video/upload-intent',
  authMiddleware,
  videoUploadLimiter,
  async (req, res, next) => {
    try {
      const parsedParams = SessionIdParamsSchema.safeParse(req.params);
      if (!parsedParams.success) {
        res.status(400).json({ error: 'Invalid session ID' });
        return;
      }

      const parsedBody = UploadIntentSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({ error: 'Invalid request body' });
        return;
      }

      const userId = (req as AuthenticatedRequest).user.id;
      const { sessionId } = parsedParams.data;
      const { mimeType, fileSizeBytes } = parsedBody.data;
      const supabase = createSupabaseAdminClient();
      if (!supabase) {
        res.status(500).json({ error: 'Database unavailable' });
        return;
      }

      // Verify session ownership
      const { data: session, error: sessionError } = await supabase
        .from('practice_sessions')
        .select('id, is_demo')
        .eq('id', sessionId)
        .eq('user_id', userId)
        .single();

      if (sessionError || !session) {
        res.status(404).json({ error: 'Session not found' });
        return;
      }

      if (session.is_demo) {
        res.status(403).json({ error: 'Video uploads are disabled for demo sessions' });
        return;
      }

      const filePath = `${userId}/${sessionId}.webm`;
      console.log('[Sessions] Direct upload intent requested', {
        sessionId,
        userId,
        mimeType,
        requestedBytes: fileSizeBytes,
        path: filePath,
      });

      // Set status to pending, clear prior error
      const { error: updateError } = await supabase
        .from('practice_sessions')
        .update({
          video_upload_status: 'pending',
          video_upload_error: null,
        })
        .eq('id', sessionId)
        .eq('user_id', userId);

      if (updateError) {
        console.error('[Sessions] Failed to set video upload status to pending:', updateError);
        res.status(500).json({ error: 'Failed to prepare upload' });
        return;
      }

      // Generate signed upload URL
      const { data: signedData, error: signedError } = await supabase.storage
        .from('practice-videos')
        .createSignedUploadUrl(filePath, { upsert: true });

      if (signedError || !signedData) {
        console.error('[Sessions] Failed to create signed upload URL:', signedError);
        const { error: markFailedError } = await supabase
          .from('practice_sessions')
          .update({
            video_upload_status: 'failed',
            video_upload_error: 'Failed to generate upload credentials',
          })
          .eq('id', sessionId)
          .eq('user_id', userId);
        if (markFailedError) {
          console.error('[Sessions] Failed to mark upload intent as failed:', markFailedError);
        }
        res.status(500).json({ error: 'Failed to generate upload credentials' });
        return;
      }

      console.log('[Sessions] Direct upload intent issued', {
        sessionId,
        userId,
        path: signedData.path,
      });
      res.json({
        bucket: 'practice-videos',
        path: signedData.path,
        token: signedData.token,
        signedUrl: signedData.signedUrl,
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /v1/sessions/:sessionId/video/complete
 * Confirms the direct upload succeeded by verifying the storage object exists.
 */
sessionsRouter.post(
  '/:sessionId/video/complete',
  authMiddleware,
  videoUploadLimiter,
  async (req, res, next) => {
    try {
      const parsedParams = SessionIdParamsSchema.safeParse(req.params);
      if (!parsedParams.success) {
        res.status(400).json({ error: 'Invalid session ID' });
        return;
      }

      const userId = (req as AuthenticatedRequest).user.id;
      const { sessionId } = parsedParams.data;
      const supabase = createSupabaseAdminClient();
      if (!supabase) {
        res.status(500).json({ error: 'Database unavailable' });
        return;
      }

      // Verify session ownership
      const { data: session, error: sessionError } = await supabase
        .from('practice_sessions')
        .select('id, is_demo')
        .eq('id', sessionId)
        .eq('user_id', userId)
        .single();

      if (sessionError || !session) {
        res.status(404).json({ error: 'Session not found' });
        return;
      }

      if (session.is_demo) {
        res.status(403).json({ error: 'Video uploads are disabled for demo sessions' });
        return;
      }

      // Check that the object actually exists in storage
      const { data: objects, error: listError } = await supabase.storage
        .from('practice-videos')
        .list(userId, { search: `${sessionId}.webm` });

      if (listError) {
        console.error('[Sessions] Failed to verify uploaded video object:', listError);
        res.status(500).json({ error: 'Failed to verify uploaded video' });
        return;
      }

      const expectedObjectName = `${sessionId}.webm`;
      const uploadedObject = objects?.find((obj) => obj.name === expectedObjectName) ?? null;

      const markUploadFailed = async (errorMessage: string) => {
        console.warn('[Sessions] Marking video upload as failed', {
          sessionId,
          userId,
          reason: errorMessage,
        });
        const { error: updateError } = await supabase
          .from('practice_sessions')
          .update({
            video_upload_status: 'failed',
            video_upload_error: errorMessage,
          })
          .eq('id', sessionId)
          .eq('user_id', userId);

        if (updateError) {
          console.error('[Sessions] Failed to mark video upload failed:', updateError);
        }
      };

      if (!uploadedObject) {
        const errorMessage = 'Video object not found in storage after upload';
        await markUploadFailed(errorMessage);
        res.status(409).json({ status: 'failed', error: errorMessage });
        return;
      }

      const uploadedSizeBytes = getStorageObjectSizeBytes(uploadedObject);
      if (uploadedSizeBytes === null) {
        const errorMessage = 'Failed to verify uploaded video size';
        await markUploadFailed(errorMessage);
        console.error('[Sessions] Unable to determine uploaded video size for verification', {
          sessionId,
          userId,
        });
        res.status(500).json({ error: errorMessage });
        return;
      }

      if (uploadedSizeBytes > MAX_UPLOAD_FILE_SIZE_BYTES) {
        const errorMessage = `Uploaded video exceeds maximum size limit (${MAX_UPLOAD_FILE_SIZE_BYTES} bytes)`;
        await markUploadFailed(errorMessage);
        res.status(409).json({ status: 'failed', error: errorMessage });
        return;
      }

      const { error: updateError } = await supabase
        .from('practice_sessions')
        .update({
          video_upload_status: 'complete',
          video_uploaded_at: new Date().toISOString(),
          video_upload_error: null,
        })
        .eq('id', sessionId)
        .eq('user_id', userId);

      if (updateError) {
        console.error('[Sessions] Failed to mark video upload complete:', updateError);
        res.status(500).json({ error: 'Failed to update upload status' });
        return;
      }

      console.log('[Sessions] Direct video upload verified and completed', {
        sessionId,
        userId,
        uploadedSizeBytes,
      });
      res.json({ status: 'complete' });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /v1/sessions/:sessionId/transcript-checkpoint
 * Accepts incremental transcript checkpoints for a live session.
 * Enforces monotonic sequence numbers per session.
 */
sessionsRouter.post(
  '/:sessionId/transcript-checkpoint',
  authMiddleware,
  transcriptCheckpointLimiter,
  async (req, res, next) => {
    try {
      const parsedParams = SessionIdParamsSchema.safeParse(req.params);
      if (!parsedParams.success) {
        res.status(400).json({ error: 'Invalid session ID' });
        return;
      }

      const parsedBody = TranscriptCheckpointSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({ error: 'Invalid request body' });
        return;
      }

      const userId = (req as AuthenticatedRequest).user.id;
      const demoMounted = isDemoMountedRoute(req.baseUrl);
      const supabase = createSupabaseAdminClient();
      if (!supabase) {
        res.status(500).json({ error: 'Database unavailable' });
        return;
      }

      const { sessionId } = parsedParams.data;
      const {
        sequence,
        baseOffset,
        deltaText,
        deltaTokens,
        deltaUtterances,
        isFinalFlush,
      } = parsedBody.data;

      if (demoMounted) {
        const billing = await getBillingStatus(userId);
        if (isPaidAccessActive(billing.entitlement.accessLevel, billing.entitlement.isActive)) {
          res.status(403).json({ error: 'Demo access is only available for unpaid accounts' });
          return;
        }
      }

      // Verify session ownership
      const { data: session, error: sessionError } = await supabase
        .from('practice_sessions')
        .select('id, is_demo')
        .eq('id', sessionId)
        .eq('user_id', userId)
        .single();

      if (sessionError || !session || demoMounted !== (session.is_demo === true)) {
        res.status(404).json({ error: 'Session not found' });
        return;
      }

      // Check monotonic sequence constraint
      const { data: existingCheckpoints, error: checkpointError } = await supabase
        .from('session_transcript_checkpoints')
        .select('sequence')
        .eq('session_id', sessionId)
        .eq('user_id', userId)
        .order('sequence', { ascending: false })
        .limit(1);

      if (checkpointError) {
        console.error('[Sessions] Error checking existing checkpoints:', checkpointError);
        res.status(500).json({ error: 'Failed to validate checkpoint sequence' });
        return;
      }

      const lastSequence = existingCheckpoints && existingCheckpoints.length > 0
        ? existingCheckpoints[0].sequence
        : 0;

      if (sequence <= lastSequence) {
        // Idempotent behavior: duplicate or stale retries return the latest accepted sequence
        // so clients can resync ACK state when a previous response was dropped.
        res.json({ acceptedSequence: lastSequence });
        return;
      }

      if (baseOffset !== lastSequence) {
        // Strict delta chaining: enforce that each new checkpoint starts exactly from
        // the latest accepted sequence. This prevents silent truncation on assembly.
        res.status(409).json({
          error: `Checkpoint base offset mismatch: expected ${lastSequence}, received ${baseOffset}`,
          acceptedSequence: lastSequence,
        });
        return;
      }

      // Insert the checkpoint
      const { error: insertError } = await supabase
        .from('session_transcript_checkpoints')
        .insert({
          session_id: sessionId,
          user_id: userId,
          sequence,
          base_offset: baseOffset,
          delta_text: deltaText,
          delta_tokens: deltaTokens ?? [],
          delta_utterances: deltaUtterances ?? [],
          is_final_flush: isFinalFlush,
        });

      if (insertError) {
        if ((insertError as { code?: string }).code === '23505') {
          res.status(409).json({ error: 'Checkpoint sequence conflict' });
          return;
        }
        console.error('[Sessions] Error inserting checkpoint:', insertError);
        res.status(500).json({ error: 'Failed to store checkpoint' });
        return;
      }

      res.json({ acceptedSequence: sequence });
    } catch (err) {
      next(err);
    }
  }
);

const TranscriptFinalizeSchema = z.object({
  finalSequence: z.number().int().min(0),
  expectedDurationSeconds: z.number().int().min(0),
  clientStreamElapsedSeconds: z.number().int().min(0).max(3600).optional(),
});

interface TranscriptCheckpointRow {
  sequence: number;
  base_offset: number;
  delta_text: string | null;
  delta_tokens: unknown;
  delta_utterances: unknown;
}

interface TranscriptUtterance {
  speakerId: 'speaker_1' | 'speaker_2';
  text: string;
  startTimeSeconds: number;
  endTimeSeconds: number;
  tokens?: TranscriptToken[];
}

function normalizeCheckpointToken(token: unknown): TranscriptToken | null {
  if (!token || typeof token !== 'object') {
    return null;
  }

  const tokenRecord = token as Record<string, unknown>;
  const text = typeof tokenRecord.text === 'string' ? tokenRecord.text : '';
  const rawOffset = tokenRecord.timeOffsetSeconds ?? tokenRecord.time_offset_seconds;
  const rawDuration = tokenRecord.durationSeconds ?? tokenRecord.duration_seconds;

  if (typeof rawOffset !== 'number' || Number.isNaN(rawOffset)) {
    return null;
  }

  return {
    text,
    timeOffsetSeconds: rawOffset,
    durationSeconds:
      typeof rawDuration === 'number' && !Number.isNaN(rawDuration)
        ? rawDuration
        : undefined,
  };
}

function normalizeCheckpointUtterance(utterance: unknown): TranscriptUtterance | null {
  if (!utterance || typeof utterance !== 'object') {
    return null;
  }

  const record = utterance as Record<string, unknown>;
  const speakerId = record.speakerId;
  if (speakerId !== 'speaker_1' && speakerId !== 'speaker_2') {
    return null;
  }

  const text = typeof record.text === 'string' ? record.text.trim() : '';
  const startTimeSeconds = typeof record.startTimeSeconds === 'number' ? record.startTimeSeconds : null;
  const endTimeSeconds = typeof record.endTimeSeconds === 'number' ? record.endTimeSeconds : null;
  if (!text || startTimeSeconds === null || endTimeSeconds === null) {
    return null;
  }

  const tokens = Array.isArray(record.tokens)
    ? record.tokens
        .map(normalizeCheckpointToken)
        .filter((token): token is TranscriptToken => token !== null)
    : [];

  return {
    speakerId,
    text,
    startTimeSeconds,
    endTimeSeconds,
    tokens: tokens.length > 0 ? tokens : undefined,
  };
}

function assembleTranscriptFromCheckpoints(checkpoints: TranscriptCheckpointRow[] | null | undefined): {
  fullText: string;
  tokens: TranscriptToken[];
  utterances?: TranscriptUtterance[];
  finalSequence: number;
} {
  if (!checkpoints || checkpoints.length === 0) {
    return {
      fullText: '',
      tokens: [],
      finalSequence: -1,
    };
  }

  const ordered = [...checkpoints].sort((a, b) => a.sequence - b.sequence);
  const textParts: string[] = [];
  const tokens: TranscriptToken[] = [];
  const utterances: TranscriptUtterance[] = [];
  let appliedSequence = 0;

  for (const checkpoint of ordered) {
    const sequence = checkpoint.sequence;
    const baseOffset = checkpoint.base_offset;

    if (sequence <= appliedSequence) {
      continue;
    }

    if (baseOffset < appliedSequence) {
      continue;
    }

    const deltaText = typeof checkpoint.delta_text === 'string' ? checkpoint.delta_text.trim() : '';
    if (deltaText.length > 0) {
      textParts.push(deltaText);
    }

    if (Array.isArray(checkpoint.delta_tokens)) {
      for (const rawToken of checkpoint.delta_tokens) {
        const normalized = normalizeCheckpointToken(rawToken);
        if (normalized) {
          tokens.push(normalized);
        }
      }
    }

    if (Array.isArray(checkpoint.delta_utterances)) {
      for (const rawUtterance of checkpoint.delta_utterances) {
        const normalized = normalizeCheckpointUtterance(rawUtterance);
        if (normalized) {
          utterances.push(normalized);
        }
      }
    }

    appliedSequence = sequence;
  }

  return {
    fullText: textParts.join(' ').trim(),
    tokens,
    utterances: utterances.length > 0 ? utterances : undefined,
    finalSequence: appliedSequence > 0 ? appliedSequence : -1,
  };
}

/**
 * GET /v1/sessions/:sessionId/transcript-checkpoint/latest
 * Returns assembled transcript from checkpoints.
 * Response: { fullText: string, tokens: TranscriptToken[], utterances?: TranscriptUtterance[], finalSequence: number }
 */
sessionsRouter.get(
  '/:sessionId/transcript-checkpoint/latest',
  authMiddleware,
  async (req, res, next) => {
    try {
      const parsedParams = SessionIdParamsSchema.safeParse(req.params);
      if (!parsedParams.success) {
        res.status(400).json({ error: 'Invalid session ID' });
        return;
      }

      const userId = (req as AuthenticatedRequest).user.id;
      const demoMounted = isDemoMountedRoute(req.baseUrl);
      const supabase = createSupabaseAdminClient();
      if (!supabase) {
        res.status(500).json({ error: 'Database unavailable' });
        return;
      }

      const { sessionId } = parsedParams.data;

      if (demoMounted) {
        const billing = await getBillingStatus(userId);
        if (isPaidAccessActive(billing.entitlement.accessLevel, billing.entitlement.isActive)) {
          res.status(403).json({ error: 'Demo access is only available for unpaid accounts' });
          return;
        }
      }

      // Verify session ownership
      const { data: session, error: sessionError } = await supabase
        .from('practice_sessions')
        .select('id, is_demo')
        .eq('id', sessionId)
        .eq('user_id', userId)
        .single();

      if (sessionError || !session || demoMounted !== (session.is_demo === true)) {
        res.status(404).json({ error: 'Session not found' });
        return;
      }

      // Fetch all checkpoints for this session, ordered by sequence
      const { data: checkpoints, error: checkpointsError } = await supabase
        .from('session_transcript_checkpoints')
        .select('sequence, base_offset, delta_text, delta_tokens, delta_utterances')
        .eq('session_id', sessionId)
        .eq('user_id', userId)
        .order('sequence', { ascending: true })
        .range(0, 10000);

      if (checkpointsError) {
        console.error('[Sessions] Error fetching checkpoints:', checkpointsError);
        res.status(500).json({ error: 'Failed to fetch checkpoints' });
        return;
      }

      const assembled = assembleTranscriptFromCheckpoints(checkpoints as TranscriptCheckpointRow[]);

      res.json({
        fullText: assembled.fullText,
        tokens: assembled.tokens,
        utterances: assembled.utterances,
        finalSequence: assembled.finalSequence,
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /v1/sessions/:sessionId/transcript-finalize
 * Assembles canonical transcript from checkpoints and updates practice_sessions.transcript.
 * Sets purge_after = now() + 24 hours on checkpoint rows.
 * Returns: { coveragePercent: number, shouldFallback: boolean }
 * shouldFallback = true if coveragePercent < 85
 */
sessionsRouter.post(
  '/:sessionId/transcript-finalize',
  authMiddleware,
  async (req, res, next) => {
    try {
      const parsedParams = SessionIdParamsSchema.safeParse(req.params);
      if (!parsedParams.success) {
        res.status(400).json({ error: 'Invalid session ID' });
        return;
      }

      const parsedBody = TranscriptFinalizeSchema.safeParse(req.body);
      if (!parsedBody.success) {
        res.status(400).json({ error: 'Invalid request body' });
        return;
      }

      const userId = (req as AuthenticatedRequest).user.id;
      const demoMounted = isDemoMountedRoute(req.baseUrl);
      const supabase = createSupabaseAdminClient();
      if (!supabase) {
        res.status(500).json({ error: 'Database unavailable' });
        return;
      }

      const { sessionId } = parsedParams.data;
      const { finalSequence, expectedDurationSeconds, clientStreamElapsedSeconds } = parsedBody.data;

      if (demoMounted) {
        const billing = await getBillingStatus(userId);
        if (isPaidAccessActive(billing.entitlement.accessLevel, billing.entitlement.isActive)) {
          res.status(403).json({ error: 'Demo access is only available for unpaid accounts' });
          return;
        }
      }

      // Verify session ownership
      const { data: session, error: sessionError } = await supabase
        .from('practice_sessions')
        .select('id, duration_seconds, is_demo')
        .eq('id', sessionId)
        .eq('user_id', userId)
        .single();

      if (sessionError || !session || demoMounted !== (session.is_demo === true)) {
        res.status(404).json({ error: 'Session not found' });
        return;
      }

      // Fetch all checkpoints up to finalSequence
      const { data: checkpoints, error: checkpointsError } = await supabase
        .from('session_transcript_checkpoints')
        .select('sequence, base_offset, delta_text, delta_tokens, delta_utterances')
        .eq('session_id', sessionId)
        .eq('user_id', userId)
        .lte('sequence', finalSequence)
        .order('sequence', { ascending: true })
        .range(0, 10000);

      if (checkpointsError) {
        console.error('[Sessions] Error fetching checkpoints for finalization:', checkpointsError);
        res.status(500).json({ error: 'Failed to fetch checkpoints' });
        return;
      }

      const assembled = assembleTranscriptFromCheckpoints(checkpoints as TranscriptCheckpointRow[]);
      const fullText = assembled.fullText;
      const tokens = assembled.tokens;

      // Calculate coverage: based on the time span covered by checkpoints vs expected duration
      // Estimate: each token covers duration_seconds or average time between tokens
      const coveredDurationSeconds = estimateCoveredDurationFromTokens(tokens);

      const coveragePercent = expectedDurationSeconds > 0
        ? Math.min(100, Math.round((coveredDurationSeconds / expectedDurationSeconds) * 100))
        : 0;

      const shouldFallback = coveragePercent < 85;
      logTranscriptionCostDebug({
        event: 'streaming_finalize_evaluated',
        payload: {
          userId,
          sessionId,
          finalSequence,
          expectedDurationSeconds,
          coveredDurationSeconds,
          coveragePercent,
          shouldFallback,
          estimatedCostUsd: estimateCostUsd(
            coveredDurationSeconds,
            ASSEMBLY_AI_STREAMING_USD_PER_HOUR
          ),
          estimatedClientElapsedCostUsd: estimateCostUsd(
            clientStreamElapsedSeconds ?? 0,
            ASSEMBLY_AI_STREAMING_USD_PER_HOUR
          ),
          clientStreamElapsedSeconds: clientStreamElapsedSeconds ?? null,
          pricingAssumptionUsdPerHour: ASSEMBLY_AI_STREAMING_USD_PER_HOUR,
          tokenCount: tokens.length,
          transcriptChars: fullText.length,
          note: shouldFallback
            ? 'Fallback likely: transcript page may invoke prerecorded /v1/transcribe (extra cost). Covered-token estimate is a lower bound; use clientStreamElapsedSeconds estimate for connection-time billing.'
            : 'Streaming transcript likely sufficient: fallback should not be needed. Covered-token estimate is a lower bound; use clientStreamElapsedSeconds estimate for connection-time billing.',
        },
      });

      const billedDurationSeconds = clientStreamElapsedSeconds ?? coveredDurationSeconds;
      const streamingCost = estimateCostUsd(billedDurationSeconds, ASSEMBLY_AI_STREAMING_USD_PER_HOUR);
      await recordUsageCostEvent({
        userId,
        source: 'assemblyai_streaming',
        estimatedCostUsd: streamingCost,
        meta: { sessionId, billedDurationSeconds, coveredDurationSeconds, clientStreamElapsedSeconds: clientStreamElapsedSeconds ?? null },
      }).catch(err => console.error('[Sessions/transcript-finalize] Failed to record streaming cost event:', err));

      // Update session with canonical transcript (idempotent - always overwrites)
      const { error: updateError } = await supabase
        .from('practice_sessions')
        .update({ transcript: fullText })
        .eq('id', sessionId)
        .eq('user_id', userId);

      if (updateError) {
        console.error('[Sessions] Error updating session transcript:', updateError);
        res.status(500).json({ error: 'Failed to update session transcript' });
        return;
      }

      // Set purge_after on checkpoint rows (24 hours from now)
      const purgeAfter = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      const { error: purgeError } = await supabase
        .from('session_transcript_checkpoints')
        .update({ purge_after: purgeAfter })
        .eq('session_id', sessionId)
        .eq('user_id', userId)
        .lte('sequence', finalSequence);

      if (purgeError) {
        // Non-fatal: log but don't fail the request
        console.warn('[Sessions] Error setting purge_after on checkpoints:', purgeError);
      }

      res.json({
        coveragePercent,
        shouldFallback,
        utterances: assembled.utterances,
      });
    } catch (err) {
      next(err);
    }
  }
);
