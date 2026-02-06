import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { env } from '../env.js';
import { authMiddleware } from '../middleware/auth.js';
import { transcriptionLimiter } from '../middleware/rateLimit.js';
import { getGeminiClient } from '../gemini.js';

export const transcribeRouter = Router();
const TRANSCRIBE_MODEL_FALLBACK = 'gemini-2.5-flash-lite';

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

transcribeRouter.post(
  '/',
  authMiddleware,
  transcriptionLimiter,
  upload.single('audio'),
  async (req, res, next) => {
    try {
      const genAI = getGeminiClient();
      if (!genAI) {
        res.status(501).json({
          error: 'Transcription not configured. Set GEMINI_API_KEY environment variable.',
        });
        return;
      }
      const e = env();

      if (!req.file) {
        res.status(400).json({ error: 'No audio file provided' });
        return;
      }

      // SECURITY: Validate audio MIME type to prevent arbitrary file uploads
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

      const mimeType = req.file.mimetype || 'audio/webm';
      if (!ALLOWED_AUDIO_TYPES.includes(mimeType)) {
        res.status(400).json({
          error: 'Invalid audio file type',
          message: `Supported formats: webm, wav, mp3, mp4, ogg, flac, aac, m4a`,
        });
        return;
      }

      const audioBase64 = req.file.buffer.toString('base64');

      const result = await genAI.models.generateContent({
        model: e.GEMINI_TRANSCRIBE_MODEL ?? TRANSCRIBE_MODEL_FALLBACK,
        contents: [
          {
            inlineData: {
              mimeType,
              data: audioBase64,
            },
          },
          {
            text: `Transcribe this audio recording accurately. Return ONLY the transcription text, nothing else. No explanations, no formatting, just the spoken words.`,
          },
        ],
      });

      const fullText = (result.text || '').trim();

      const words = fullText.split(/\s+/).filter(Boolean);
      const tokens: TranscriptToken[] = words.map((word, index) => ({
        text: word,
        timeOffsetSeconds: index * 0.3,
      }));

      const response: TranscriptResponse = {
        fullText,
        tokens,
      };

      res.json(response);
    } catch (error) {
      console.error('[Transcribe] Error:', error);
      next(error);
    }
  }
);
