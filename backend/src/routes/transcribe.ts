import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../env.js';
import { authMiddleware } from '../middleware/auth.js';
import { transcriptionLimiter } from '../middleware/rateLimit.js';
import { getGeminiClient } from '../gemini.js';
import { isMatchingAudioMimeType } from '../security/fileSignatures.js';
import {
  AssemblyAITranscriptionTimeoutError,
  normalizeAssemblyAITranscript,
  pollTranscriptUntilDone,
  submitTranscriptJob,
  uploadAudio,
} from '../services/assemblyai.js';

export const transcribeRouter = Router();
const TRANSCRIBE_MODEL_FALLBACK = 'gemini-2.5-flash-lite';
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

export const TranscriptResponseSchema = z.object({
  fullText: z.string(),
  tokens: z.array(TranscriptTokenSchema),
});

export type TranscriptToken = z.infer<typeof TranscriptTokenSchema>;
export type TranscriptResponse = z.infer<typeof TranscriptResponseSchema>;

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
): Promise<TranscriptResponse> {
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
  };
}

transcribeRouter.post(
  '/',
  authMiddleware,
  transcriptionLimiter,
  upload.single('audio'),
  async (req, res, next) => {
    try {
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

      if (!assemblyApiKey && (!fallbackEnabled || !geminiConfigured)) {
        res.status(501).json({
          error: 'Transcription not configured. Set ASSEMBLY_AI_API_KEY or configure GEMINI_API_KEY with fallback enabled.',
        });
        return;
      }

      if (assemblyApiKey) {
        let transcriptId = 'unknown';
        const pollStartedAt = Date.now();

        try {
          const uploadUrl = await uploadAudio(assemblyApiKey, req.file.buffer);
          transcriptId = await submitTranscriptJob(assemblyApiKey, uploadUrl);

          const completedTranscript = await pollTranscriptUntilDone(
            assemblyApiKey,
            transcriptId,
            e.ASSEMBLY_AI_POLL_INTERVAL_MS,
            e.ASSEMBLY_AI_POLL_TIMEOUT_MS
          );

          const normalized = normalizeAssemblyAITranscript(completedTranscript);
          const response: TranscriptResponse = {
            fullText: normalized.fullText,
            tokens: normalized.tokens,
          };

          console.log('[Transcribe] provider=assemblyai', {
            transcriptId,
            pollDurationMs: Date.now() - pollStartedAt,
          });
          res.json(response);
          return;
        } catch (assemblyError) {
          const fallbackReason = assemblyError instanceof Error ? assemblyError.message : 'unknown';
          const canUseGeminiFallback = fallbackEnabled && geminiConfigured;

          if (canUseGeminiFallback) {
            console.warn('[Transcribe] AssemblyAI failed, using Gemini fallback', {
              transcriptId,
              fallbackReason,
            });
            const geminiResponse = await transcribeWithGemini(
              mimeType,
              req.file.buffer,
              e.GEMINI_TRANSCRIBE_MODEL ?? TRANSCRIBE_MODEL_FALLBACK
            );
            console.log('[Transcribe] provider=gemini_fallback', {
              fallbackReason,
            });
            res.json(geminiResponse);
            return;
          }

          if (assemblyError instanceof AssemblyAITranscriptionTimeoutError) {
            res.status(504).json({
              error: `Transcription timed out after ${assemblyError.timeoutMs}ms`,
            });
            return;
          }

          throw assemblyError;
        }
      }

      if (fallbackEnabled && geminiConfigured) {
        const geminiResponse = await transcribeWithGemini(
          mimeType,
          req.file.buffer,
          e.GEMINI_TRANSCRIBE_MODEL ?? TRANSCRIBE_MODEL_FALLBACK
        );
        console.log('[Transcribe] provider=gemini_fallback', {
          fallbackReason: 'assemblyai_not_configured',
        });
        res.json(geminiResponse);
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
