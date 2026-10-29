import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../env.js';
import { authMiddleware } from '../middleware/auth.js';
import { transcriptionLimiter, streamTokenLimiter } from '../middleware/rateLimit.js';
import { getGeminiClient } from '../gemini.js';
import { isMatchingAudioMimeType } from '../security/fileSignatures.js';
import { getSupabaseAdminClient } from '../supabase.js';
import type { AuthenticatedRequest } from '../types/api.js';
import {
  AssemblyAITranscriptionTimeoutError,
  normalizeAssemblyAITranscript,
  pollTranscriptUntilDone,
  submitTranscriptJob,
  uploadAudio,
} from '../services/assemblyai.js';
import { mintStreamingToken } from '../services/assemblyaiStreaming.js';
import {
  ASSEMBLY_AI_PRERECORDED_USD_PER_HOUR,
  ASSEMBLY_AI_STREAMING_USD_PER_HOUR,
  estimateCostUsd,
  estimateCoveredDurationFromTokens,
  logTranscriptionCostDebug,
} from '../services/transcriptionCostDebug.js';
import { recordUsageCostEvent } from '../services/usageCostEvents.js';
import { recordGeminiUsageCost } from '../services/geminiUsageCost.js';

export const transcribeRouter = Router();
const TRANSCRIBE_MODEL_FALLBACK = 'gemini-3.1-flash-lite';
const ALLOWED_AUDIO_TYPES = [
  'audio/webm',
  'audio/wav',
  'audio/wave',
  'audio/x-wav',
  'audio/mp3',
  'audio/mpeg',
  'audio/mp4',
  'audio/ogg',
  'audio/flac',
  'audio/aac',
  'audio/x-m4a',
];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

export const TranscriptTokenSchema = z.object({
  text: z.string(),
  timeOffsetSeconds: z.number(),
  durationSeconds: z.number().optional(),
});

export const TranscriptUtteranceSchema = z.object({
  speakerId: z.enum(['speaker_1', 'speaker_2']),
  text: z.string(),
  startTimeSeconds: z.number(),
  endTimeSeconds: z.number(),
  tokens: z.array(TranscriptTokenSchema).optional(),
});

export const TranscriptResponseSchema = z.object({
  fullText: z.string(),
  tokens: z.array(TranscriptTokenSchema),
  utterances: z.array(TranscriptUtteranceSchema).optional(),
});

export type TranscriptToken = z.infer<typeof TranscriptTokenSchema>;
export type TranscriptResponse = z.infer<typeof TranscriptResponseSchema>;

function isDemoMountedRoute(baseUrl: string | undefined): boolean {
  return typeof baseUrl === 'string' && baseUrl.includes('/demo/transcribe');
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError';
}

type TranscriptionSessionContext = {
  isDemo: boolean;
  isTeamRoleplay: boolean;
};

type LoadTranscriptionSessionContextResult =
  | { ok: true; context: TranscriptionSessionContext }
  | { ok: false; reason: 'not_found' | 'db_error'; error?: unknown };

function isSupabaseNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const candidate = error as { code?: string; message?: string };
  return candidate.code === 'PGRST116' || /no rows/i.test(candidate.message ?? '');
}

async function loadTranscriptionSessionContext(params: {
  supabase: ReturnType<typeof getSupabaseAdminClient>;
  userId: string;
  sessionId: string;
}): Promise<LoadTranscriptionSessionContextResult> {
  if (!params.supabase) {
    return { ok: false, reason: 'db_error' };
  }

  const { data, error } = await params.supabase
    .from('practice_sessions')
    .select('id, user_id, is_demo, is_team_roleplay')
    .eq('id', params.sessionId)
    .eq('user_id', params.userId)
    .single();

  if (error) {
    if (isSupabaseNotFoundError(error)) {
      return { ok: false, reason: 'not_found' };
    }

    return { ok: false, reason: 'db_error', error };
  }

  if (!data) {
    return { ok: false, reason: 'not_found' };
  }

  return {
    ok: true,
    context: {
      isDemo: data.is_demo === true,
      isTeamRoleplay: data.is_team_roleplay === true,
    },
  };
}

function buildTranscriptJobOptions(
  sessionContext: TranscriptionSessionContext | null
): { enableSpeakerDiarization: true; expectedSpeakerCount: 2 } | undefined {
  if (!sessionContext?.isTeamRoleplay) {
    return undefined;
  }

  return {
    enableSpeakerDiarization: true,
    expectedSpeakerCount: 2,
  };
}

function buildSyntheticTokens(fullText: string): TranscriptToken[] {
  return fullText
    .split(/\s+/)
    .filter(Boolean)
    .map((word, index) => ({
      text: word,
      timeOffsetSeconds: index * 0.3,
    }));
}

async function transcribeWithGemini(
  mimeType: string,
  audioBuffer: Buffer,
  modelName: string
): Promise<TranscriptResponse & { usageMetadata?: unknown }> {
  const genAI = getGeminiClient();
  if (!genAI) {
    throw new Error('Gemini fallback unavailable');
  }

  const audioBase64 = audioBuffer.toString('base64');

  const result = await genAI.models.generateContent({
    model: modelName,
    contents: [
      {
        inlineData: {
          mimeType,
          data: audioBase64,
        },
      },
      {
        text: 'Transcribe this audio recording accurately. Return ONLY the transcription text, nothing else. No explanations, no formatting, just the spoken words.',
      },
    ],
  });

  const fullText = (result.text || '').trim();
  return {
    fullText,
    tokens: buildSyntheticTokens(fullText),
    usageMetadata: result.usageMetadata,
  };
}

transcribeRouter.post(
  '/',
  authMiddleware,
  transcriptionLimiter,
  upload.single('audio'),
  async (req, res, next) => {
    try {
      const userId = (req as AuthenticatedRequest).user.id;
      const demoMounted = isDemoMountedRoute(req.baseUrl);
      if (!req.file) {
        res.status(400).json({ error: 'No audio file provided' });
        return;
      }

      // SECURITY: Validate audio MIME type to prevent arbitrary file uploads
      const mimeType = req.file.mimetype || 'audio/webm';
      if (!ALLOWED_AUDIO_TYPES.includes(mimeType)) {
        res.status(400).json({
          error: 'Invalid audio file type',
          message: `Supported formats: webm, wav, mp3, mp4, ogg, flac, aac, m4a`,
        });
        return;
      }

      if (!isMatchingAudioMimeType(req.file.buffer, mimeType)) {
        res.status(400).json({
          error: 'Invalid audio file content',
          message: 'File signature does not match the declared audio format.',
        });
        return;
      }

      const e = env();
      const assemblyApiKey = e.ASSEMBLY_AI_API_KEY;
      const fallbackEnabled = e.TRANSCRIPTION_GEMINI_FALLBACK_ENABLED;
      const geminiConfigured = Boolean(getGeminiClient());
      const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : '';
      const sessionIdIsUuid = sessionId.length > 0 && z.string().uuid().safeParse(sessionId).success;
      if (sessionId && !sessionIdIsUuid && demoMounted) {
        res.status(400).json({ error: 'Invalid sessionId' });
        return;
      }
      if (demoMounted && !sessionId) {
        res.status(400).json({ error: 'Invalid sessionId' });
        return;
      }

      const needsSessionLookup = demoMounted || sessionIdIsUuid;
      const supabase = needsSessionLookup ? getSupabaseAdminClient() : null;

      if (needsSessionLookup && !supabase) {
        res.status(500).json({ error: 'Database connection failed' });
        return;
      }

      const sessionContextResult = sessionIdIsUuid
        ? await loadTranscriptionSessionContext({
          supabase,
          userId,
          sessionId,
        })
        : null;

      if (sessionIdIsUuid && sessionContextResult && !sessionContextResult.ok) {
        if (sessionContextResult.reason === 'db_error') {
          console.error('[Transcribe] Failed to load session context', {
            sessionId,
            error: sessionContextResult.error,
          });
        }

        res.status(sessionContextResult.reason === 'db_error' ? 500 : 403).json({
          error: sessionContextResult.reason === 'db_error' ? 'Database error' : 'Access denied',
        });
        return;
      }

      const sessionContext = sessionContextResult?.ok ? sessionContextResult.context : null;

      if (demoMounted) {
        if (!sessionContext?.isDemo) {
          res.status(403).json({ error: 'Access denied' });
          return;
        }
      }

      if (!assemblyApiKey && (!fallbackEnabled || !geminiConfigured)) {
        res.status(501).json({
          error: 'Transcription not configured. Set ASSEMBLY_AI_API_KEY or configure GEMINI_API_KEY with fallback enabled.',
        });
        return;
      }

      if (assemblyApiKey) {
        let transcriptId = 'unknown';
        const pollStartedAt = Date.now();
        const pollingAbortController = new AbortController();
        const abortPolling = () => pollingAbortController.abort();
        req.on('aborted', abortPolling);
        const transcriptJobOptions = buildTranscriptJobOptions(sessionContext);

        try {
          const uploadUrl = await uploadAudio(assemblyApiKey, req.file.buffer);
          transcriptId = transcriptJobOptions
            ? await submitTranscriptJob(assemblyApiKey, uploadUrl, transcriptJobOptions)
            : await submitTranscriptJob(assemblyApiKey, uploadUrl);

          const completedTranscript = await pollTranscriptUntilDone(
            assemblyApiKey,
            transcriptId,
            e.ASSEMBLY_AI_POLL_INTERVAL_MS,
            e.ASSEMBLY_AI_POLL_TIMEOUT_MS,
            pollingAbortController.signal
          );

          const normalized = normalizeAssemblyAITranscript(completedTranscript);
          const response: TranscriptResponse = {
            fullText: normalized.fullText,
            tokens: normalized.tokens,
            utterances: normalized.utterances,
          };
          const estimatedCoveredSeconds = estimateCoveredDurationFromTokens(response.tokens);

          console.log('[Transcribe] provider=assemblyai', {
            transcriptId,
            pollDurationMs: Date.now() - pollStartedAt,
          });
          logTranscriptionCostDebug({
            event: 'prerecorded_transcribe_completed',
            payload: {
              userId,
              transcriptId,
              mimeType,
              audioBytes: req.file.buffer.length,
              pollDurationMs: Date.now() - pollStartedAt,
              tokenCount: response.tokens.length,
              estimatedCoveredSeconds,
              estimatedCostUsd: estimateCostUsd(
                estimatedCoveredSeconds,
                ASSEMBLY_AI_PRERECORDED_USD_PER_HOUR
              ),
              pricingAssumptionUsdPerHour: ASSEMBLY_AI_PRERECORDED_USD_PER_HOUR,
              note: 'This indicates a billable pre-recorded transcription call.',
            },
          });

          const estimatedCost = estimateCostUsd(estimatedCoveredSeconds, ASSEMBLY_AI_PRERECORDED_USD_PER_HOUR);
          await recordUsageCostEvent({
            userId,
            source: 'assemblyai_prerecorded',
            estimatedCostUsd: estimatedCost,
            meta: { transcriptId, mimeType, audioBytes: req.file.buffer.length },
          }).catch(err => console.error('[Transcribe] Failed to record cost event:', err));

          res.json(response);
          return;
        } catch (assemblyError) {
          if (isAbortError(assemblyError)) {
            console.warn('[Transcribe] Client disconnected during AssemblyAI polling', {
              transcriptId,
            });
            return;
          }

          const fallbackReason = assemblyError instanceof Error ? assemblyError.message : 'unknown';
          const canUseGeminiFallback = fallbackEnabled && geminiConfigured;

          if (canUseGeminiFallback) {
            console.warn('[Transcribe] AssemblyAI failed, using Gemini fallback', {
              transcriptId,
              fallbackReason,
            });
            logTranscriptionCostDebug({
              event: 'prerecorded_transcribe_fallback_to_gemini',
              payload: {
                userId,
                transcriptId,
                fallbackReason,
                mimeType,
                audioBytes: req.file.buffer.length,
                estimatedCostUsd: 0,
                pricingAssumptionUsdPerHour: ASSEMBLY_AI_PRERECORDED_USD_PER_HOUR,
                note: 'Fallback path still indicates a prerecorded transcription attempt occurred; estimated cost is zero unless AssemblyAI accepted billable audio before failure.',
              },
            });
            const geminiResponse = await transcribeWithGemini(
              mimeType,
              req.file.buffer,
              e.GEMINI_TRANSCRIBE_MODEL ?? TRANSCRIBE_MODEL_FALLBACK
            );
            try {
              await recordGeminiUsageCost({
                userId,
                source: 'gemini_transcribe_fallback',
                model: e.GEMINI_TRANSCRIBE_MODEL ?? TRANSCRIBE_MODEL_FALLBACK,
                usageMetadata: geminiResponse.usageMetadata,
                meta: {
                  fallbackReason,
                  mimeType,
                  audioBytes: req.file.buffer.length,
                },
              });
            } catch (err) {
              console.error('[Transcribe] Failed to record Gemini fallback cost event:', err);
            }
            console.log('[Transcribe] provider=gemini_fallback', {
              fallbackReason,
            });
            res.json({
              fullText: geminiResponse.fullText,
              tokens: geminiResponse.tokens,
            });
            return;
          }

          if (assemblyError instanceof AssemblyAITranscriptionTimeoutError) {
            res.status(504).json({
              error: `Transcription timed out after ${assemblyError.timeoutMs}ms`,
            });
            return;
          }

          throw assemblyError;
        } finally {
          req.off('aborted', abortPolling);
        }
      }

      if (fallbackEnabled && geminiConfigured) {
        const geminiResponse = await transcribeWithGemini(
          mimeType,
          req.file.buffer,
          e.GEMINI_TRANSCRIBE_MODEL ?? TRANSCRIBE_MODEL_FALLBACK
        );
        try {
          await recordGeminiUsageCost({
            userId,
            source: 'gemini_transcribe_fallback',
            model: e.GEMINI_TRANSCRIBE_MODEL ?? TRANSCRIBE_MODEL_FALLBACK,
            usageMetadata: geminiResponse.usageMetadata,
            meta: {
              fallbackReason: 'assemblyai_not_configured',
              mimeType,
              audioBytes: req.file.buffer.length,
            },
          });
        } catch (err) {
          console.error('[Transcribe] Failed to record Gemini fallback cost event:', err);
        }
        console.log('[Transcribe] provider=gemini_fallback', {
          fallbackReason: 'assemblyai_not_configured',
        });
        res.json({
          fullText: geminiResponse.fullText,
          tokens: geminiResponse.tokens,
        });
        return;
      }

      res.status(501).json({
        error: 'Transcription not configured. Set ASSEMBLY_AI_API_KEY or configure GEMINI_API_KEY with fallback enabled.',
      });
    } catch (error) {
      console.error('[Transcribe] Error:', error);
      next(error);
    }
  }
);

// Streaming token endpoint for real-time transcription
const StreamTokenRequestSchema = z.object({
  sessionId: z.string().uuid(),
  requestedMaxDurationSeconds: z.number().int().min(1).max(1500).optional(),
});

transcribeRouter.post(
  '/stream-token',
  authMiddleware,
  streamTokenLimiter,
  async (req, res, next) => {
    try {
      const parsed = StreamTokenRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        const issues = parsed.error.issues;
        const firstIssue = issues[0];
        if (firstIssue?.path[0] === 'sessionId') {
          res.status(400).json({ error: 'Invalid sessionId' });
          return;
        }
        if (firstIssue?.path[0] === 'requestedMaxDurationSeconds') {
          res.status(400).json({ error: 'Invalid requestedMaxDurationSeconds' });
          return;
        }
        res.status(400).json({ error: 'Invalid request' });
        return;
      }

      const { sessionId, requestedMaxDurationSeconds } = parsed.data;
      const userId = (req as AuthenticatedRequest).user.id;
      const demoMounted = isDemoMountedRoute(req.baseUrl);
      const e = env();

      // Check AssemblyAI configuration
      const assemblyApiKey = e.ASSEMBLY_AI_API_KEY;
      if (!assemblyApiKey) {
        res.status(500).json({ error: 'Transcription service not configured' });
        return;
      }

      // Verify session ownership
      const supabase = getSupabaseAdminClient();
      if (!supabase) {
        res.status(500).json({ error: 'Database connection failed' });
        return;
      }

      const { data: session, error: sessionError } = await supabase
        .from('practice_sessions')
        .select('id, user_id, duration_seconds, is_demo')
        .eq('id', sessionId)
        .eq('user_id', userId)
        .single();

      if (sessionError || !session || demoMounted !== (session.is_demo === true)) {
        res.status(403).json({ error: 'Access denied' });
        return;
      }

      // Calculate max session duration (clamp to min of: requested, session duration, global max)
      const globalMaxSeconds = e.ASSEMBLY_AI_STREAM_MAX_SESSION_SECONDS;
      const sessionDurationSeconds = typeof session.duration_seconds === 'number' && session.duration_seconds > 0
        ? session.duration_seconds
        : globalMaxSeconds;
      const maxSessionDurationSeconds = Math.min(
        requestedMaxDurationSeconds ?? sessionDurationSeconds,
        sessionDurationSeconds,
        globalMaxSeconds
      );

      // Mint temporary streaming token from AssemblyAI
      const tokenResult = await mintStreamingToken({
        apiKey: assemblyApiKey,
        expiresInSeconds: e.ASSEMBLY_AI_STREAM_TOKEN_TTL_SECONDS,
        maxSessionDurationSeconds,
      });
      logTranscriptionCostDebug({
        event: 'stream_token_minted',
        payload: {
          userId,
          sessionId,
          tokenExpiresInSeconds: tokenResult.expiresInSeconds,
          maxSessionDurationSeconds,
          estimatedMaxCostUsd: estimateCostUsd(
            maxSessionDurationSeconds,
            ASSEMBLY_AI_STREAMING_USD_PER_HOUR
          ),
          pricingAssumptionUsdPerHour: ASSEMBLY_AI_STREAMING_USD_PER_HOUR,
          note: 'Live streaming cost accumulates while this stream is active.',
        },
      });

      res.json({
        token: tokenResult.token,
        expiresAt: tokenResult.expiresAt,
        maxSessionDurationSeconds,
      });
    } catch (error) {
      console.error('[Transcribe/stream-token] Error:', error);
      next(error);
    }
  }
);
