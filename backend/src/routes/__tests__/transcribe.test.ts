import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

type MockFn = jest.Mock<(...args: any[]) => any>;

const mockEnv = jest.fn() as MockFn;
jest.unstable_mockModule('../../env.js', () => ({
  env: mockEnv,
}));

jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: any, _res: any, next: any) => {
    req.user = { id: 'test-user-id' };
    next();
  }),
}));

jest.unstable_mockModule('../../middleware/billingAccess.js', () => ({
  requireActivePaidAccess: jest.fn((_req: any, _res: any, next: any) => next()),
  requirePremiumAccess: jest.fn((_req: any, _res: any, next: any) => next()),
}));

jest.unstable_mockModule('../../middleware/rateLimit.js', () => ({
  transcriptionLimiter: jest.fn((_req: any, _res: any, next: any) => next()),
  streamTokenLimiter: jest.fn((_req: any, _res: any, next: any) => next()),
}));

const mockGenerateContent = jest.fn() as MockFn;
const mockGetGeminiClient = jest.fn() as MockFn;
jest.unstable_mockModule('../../gemini.js', () => ({
  getGeminiClient: mockGetGeminiClient,
}));

const mockRecordGeminiUsageCost = jest.fn() as MockFn;
jest.unstable_mockModule('../../services/geminiUsageCost.js', () => ({
  recordGeminiUsageCost: mockRecordGeminiUsageCost,
}));

const mockUploadAudio = jest.fn() as MockFn;
const mockSubmitTranscriptJob = jest.fn() as MockFn;
const mockPollTranscriptUntilDone = jest.fn() as MockFn;

class MockAssemblyAITranscriptionTimeoutError extends Error {
  transcriptId: string;
  timeoutMs: number;

  constructor(transcriptId: string, timeoutMs: number) {
    super(`AssemblyAI transcription timed out after ${timeoutMs}ms`);
    this.name = 'AssemblyAITranscriptionTimeoutError';
    this.transcriptId = transcriptId;
    this.timeoutMs = timeoutMs;
  }
}

const mockMintStreamingToken = jest.fn() as MockFn;
jest.unstable_mockModule('../../services/assemblyaiStreaming.js', () => ({
  mintStreamingToken: mockMintStreamingToken,
}));

const mockNormalizeAssemblyAITranscript = jest.fn((transcript: any) => {
  const fullText = (transcript.text || '').trim();
  const normalizeSpeakerId = (speaker: unknown) => {
    if (speaker === 'A') return 'speaker_1';
    if (speaker === 'B') return 'speaker_2';
    return undefined;
  };

  if (Array.isArray(transcript.words) && transcript.words.length > 0) {
    return {
      fullText,
      tokens: transcript.words.map((word: any) => ({
        text: word.text,
        timeOffsetSeconds: word.start / 1000,
        durationSeconds: (word.end - word.start) / 1000,
      })),
      utterances: Array.isArray(transcript.utterances)
        ? transcript.utterances
            .map((utterance: any) => {
              const speakerId = normalizeSpeakerId(utterance.speaker);
              if (!speakerId) return null;
              return {
                speakerId,
                text: utterance.text,
                startTimeSeconds: utterance.start / 1000,
                endTimeSeconds: utterance.end / 1000,
              };
            })
            .filter(Boolean)
        : undefined,
    };
  }

  const words = fullText.split(/\s+/).filter(Boolean);
  return {
    fullText,
    tokens: words.map((word: string, index: number) => ({
      text: word,
      timeOffsetSeconds: index * 0.3,
    })),
    utterances: Array.isArray(transcript.utterances)
      ? transcript.utterances
          .map((utterance: any) => {
            const speakerId = normalizeSpeakerId(utterance.speaker);
            if (!speakerId) return null;
            return {
              speakerId,
              text: utterance.text,
              startTimeSeconds: utterance.start / 1000,
              endTimeSeconds: utterance.end / 1000,
            };
          })
          .filter(Boolean)
      : undefined,
  };
});

jest.unstable_mockModule('../../services/assemblyai.js', () => ({
  uploadAudio: mockUploadAudio,
  submitTranscriptJob: mockSubmitTranscriptJob,
  pollTranscriptUntilDone: mockPollTranscriptUntilDone,
  normalizeAssemblyAITranscript: mockNormalizeAssemblyAITranscript,
  AssemblyAITranscriptionTimeoutError: MockAssemblyAITranscriptionTimeoutError,
}));

const mockSupabaseFrom = jest.fn() as MockFn;
const mockSupabaseSelect = jest.fn() as MockFn;
const mockSupabaseEq1 = jest.fn() as MockFn;
const mockSupabaseEq2 = jest.fn() as MockFn;
const mockSupabaseSingle = jest.fn() as MockFn;

// Build the chain: from().select().eq().eq().single()
const mockEq2Chain = {
  single: mockSupabaseSingle,
};

const mockEq1Chain = {
  eq: mockSupabaseEq2.mockReturnValue(mockEq2Chain),
};

const mockSelectChain = {
  eq: mockSupabaseEq1.mockReturnValue(mockEq1Chain),
};

const mockSupabaseAdminClient = {
  from: mockSupabaseFrom.mockReturnValue({
    select: mockSupabaseSelect.mockReturnValue(mockSelectChain),
  }),
};

jest.unstable_mockModule('../../supabase.js', () => ({
  getSupabaseAdminClient: jest.fn(() => mockSupabaseAdminClient),
  createSupabaseAdminClient: jest.fn(() => mockSupabaseAdminClient),
}));

const { transcribeRouter } = await import('../transcribe.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('Transcribe Routes', () => {
  let app: Application;
  const validWebmBuffer = Buffer.from([
    0x1a, 0x45, 0xdf, 0xa3, 0x93, 0x42, 0x82, 0x88,
  ]);

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/transcribe', transcribeRouter);
    app.use('/v1/demo/transcribe', transcribeRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();

    mockEnv.mockReturnValue({
      ASSEMBLY_AI_API_KEY: 'assembly-test-key',
      ASSEMBLY_AI_POLL_INTERVAL_MS: 2500,
      ASSEMBLY_AI_POLL_TIMEOUT_MS: 120000,
      TRANSCRIPTION_GEMINI_FALLBACK_ENABLED: true,
      GEMINI_API_KEY: 'gemini-test-key',
      GEMINI_TRANSCRIBE_MODEL: 'gemini-2.0-flash',
      ASSEMBLY_AI_STREAM_TOKEN_TTL_SECONDS: 60,
      ASSEMBLY_AI_STREAM_MAX_SESSION_SECONDS: 1500,
    });

    // Reset Supabase mock chain: from().select().eq().eq().single()
    mockSupabaseFrom.mockReturnValue({
      select: mockSupabaseSelect.mockReturnValue({
        eq: mockSupabaseEq1.mockReturnValue({
          eq: mockSupabaseEq2.mockReturnValue({
            single: mockSupabaseSingle,
          }),
        }),
      }),
    });

    mockUploadAudio.mockResolvedValue('https://cdn.assemblyai.test/upload.wav');
    mockSubmitTranscriptJob.mockResolvedValue('transcript-123');
    mockPollTranscriptUntilDone.mockResolvedValue({
      id: 'transcript-123',
      status: 'completed',
      text: 'Hello world from assembly ai',
      words: [
        { text: 'Hello', start: 0, end: 200 },
        { text: 'world', start: 230, end: 430 },
      ],
    });

    mockGetGeminiClient.mockReturnValue({
      models: {
        generateContent: mockGenerateContent,
      },
    });
    mockGenerateContent.mockResolvedValue({ text: 'gemini fallback transcript' });
  });

  describe('POST /v1/transcribe', () => {
    it('returns 501 when no provider is configured', async () => {
      mockEnv.mockReturnValue({
        TRANSCRIPTION_GEMINI_FALLBACK_ENABLED: false,
      });
      mockGetGeminiClient.mockReturnValue(null);

      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', validWebmBuffer, {
          filename: 'test.webm',
          contentType: 'audio/webm',
        });

      expect(res.status).toBe(501);
      expect(res.body.error).toContain('Transcription not configured');
    });

    it('returns 400 when no audio file is provided', async () => {
      const res = await request(app).post('/v1/transcribe');

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('No audio file provided');
    });

    it('returns 400 for unsupported audio mime type', async () => {
      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', Buffer.from('not-audio-data'), {
          filename: 'test.txt',
          contentType: 'text/plain',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid audio file type');
    });

    it('transcribes with AssemblyAI and returns timestamped tokens', async () => {
      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', validWebmBuffer, {
          filename: 'test.webm',
          contentType: 'audio/webm',
        });

      expect(res.status).toBe(200);
      expect(res.body.fullText).toBe('Hello world from assembly ai');
      expect(res.body.tokens).toEqual([
        { text: 'Hello', timeOffsetSeconds: 0, durationSeconds: 0.2 },
        { text: 'world', timeOffsetSeconds: 0.23, durationSeconds: 0.2 },
      ]);

      expect(mockUploadAudio).toHaveBeenCalledWith('assembly-test-key', expect.any(Buffer));
      expect(mockSubmitTranscriptJob).toHaveBeenCalledWith(
        'assembly-test-key',
        'https://cdn.assemblyai.test/upload.wav'
      );
      expect(mockPollTranscriptUntilDone).toHaveBeenCalledWith(
        'assembly-test-key',
        'transcript-123',
        2500,
        120000,
        expect.any(Object)
      );
    });

    it('enables diarization for team roleplay session-backed transcription', async () => {
      const validSessionId = '123e4567-e89b-12d3-a456-426614174000';
      mockSupabaseSingle.mockResolvedValueOnce({
        data: {
          id: validSessionId,
          user_id: 'test-user-id',
          is_demo: false,
          is_team_roleplay: true,
        },
        error: null,
      });
      mockPollTranscriptUntilDone.mockResolvedValueOnce({
        id: 'transcript-123',
        status: 'completed',
        text: 'Hello from team roleplay',
        words: [
          { text: 'Hello', start: 0, end: 200 },
          { text: 'from', start: 230, end: 430 },
        ],
        utterances: [
          {
            speaker: 'A',
            text: 'Hello',
            start: 0,
            end: 200,
            words: [{ text: 'Hello', start: 0, end: 200 }],
          },
          {
            speaker: 'B',
            text: 'from team roleplay',
            start: 230,
            end: 760,
            words: [
              { text: 'from', start: 230, end: 430 },
              { text: 'team', start: 440, end: 600 },
              { text: 'roleplay', start: 610, end: 760 },
            ],
          },
        ],
      });

      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', validWebmBuffer, {
          filename: 'test.webm',
          contentType: 'audio/webm',
        })
        .field('sessionId', validSessionId);

      expect(res.status).toBe(200);
      expect(res.body.utterances).toEqual([
        expect.objectContaining({
          speakerId: 'speaker_1',
          text: 'Hello',
        }),
        expect.objectContaining({
          speakerId: 'speaker_2',
          text: 'from team roleplay',
        }),
      ]);
      expect(mockSubmitTranscriptJob).toHaveBeenCalledWith(
        'assembly-test-key',
        'https://cdn.assemblyai.test/upload.wav',
        {
          enableSpeakerDiarization: true,
          expectedSpeakerCount: 2,
        }
      );
    });

    it('keeps the single-speaker path when a session is not marked as team roleplay', async () => {
      const validSessionId = '123e4567-e89b-12d3-a456-426614174000';
      mockSupabaseSingle.mockResolvedValueOnce({
        data: {
          id: validSessionId,
          user_id: 'test-user-id',
          is_demo: false,
          is_team_roleplay: false,
        },
        error: null,
      });

      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', validWebmBuffer, {
          filename: 'test.webm',
          contentType: 'audio/webm',
        })
        .field('sessionId', validSessionId);

      expect(res.status).toBe(200);
      expect(res.body.utterances).toBeUndefined();
      expect(mockSubmitTranscriptJob).toHaveBeenCalledWith(
        'assembly-test-key',
        'https://cdn.assemblyai.test/upload.wav'
      );
    });

    it('returns 500 when session lookup fails due to a database error', async () => {
      const validSessionId = '123e4567-e89b-12d3-a456-426614174000';
      mockSupabaseSingle.mockResolvedValueOnce({
        data: null,
        error: { message: 'database timeout' },
      });

      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', validWebmBuffer, {
          filename: 'test.webm',
          contentType: 'audio/webm',
        })
        .field('sessionId', validSessionId);

      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Database error');
      expect(mockUploadAudio).not.toHaveBeenCalled();
    });

    it('allows prerecorded transcription for local-only fallback session ids', async () => {
      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', validWebmBuffer, {
          filename: 'test.webm',
          contentType: 'audio/webm',
        })
        .field('sessionId', 'session_1711550000000');

      expect(res.status).toBe(200);
      expect(mockSubmitTranscriptJob).toHaveBeenCalledWith(
        'assembly-test-key',
        'https://cdn.assemblyai.test/upload.wav'
      );
    });

    it('falls back to synthetic tokens when AssemblyAI response has no words', async () => {
      mockPollTranscriptUntilDone.mockResolvedValue({
        id: 'transcript-123',
        status: 'completed',
        text: 'Fallback synthetic tokens',
      });

      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', validWebmBuffer, {
          filename: 'test.webm',
          contentType: 'audio/webm',
        });

      expect(res.status).toBe(200);
      expect(res.body.fullText).toBe('Fallback synthetic tokens');
      expect(res.body.tokens).toEqual([
        { text: 'Fallback', timeOffsetSeconds: 0 },
        { text: 'synthetic', timeOffsetSeconds: 0.3 },
        { text: 'tokens', timeOffsetSeconds: 0.6 },
      ]);
    });

    it('uses Gemini fallback when AssemblyAI fails and fallback is enabled', async () => {
      mockUploadAudio.mockRejectedValue(new Error('AssemblyAI unavailable'));
      mockGenerateContent.mockResolvedValue({ text: 'Gemini recovered transcript' });

      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', validWebmBuffer, {
          filename: 'test.webm',
          contentType: 'audio/webm',
        });

      expect(res.status).toBe(200);
      expect(res.body.fullText).toBe('Gemini recovered transcript');
      expect(res.body.tokens).toEqual([
        { text: 'Gemini', timeOffsetSeconds: 0 },
        { text: 'recovered', timeOffsetSeconds: 0.3 },
        { text: 'transcript', timeOffsetSeconds: 0.6 },
      ]);
      expect(mockGenerateContent).toHaveBeenCalledWith(expect.objectContaining({
        model: 'gemini-2.0-flash',
      }));
      expect(mockRecordGeminiUsageCost).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'test-user-id',
          source: 'gemini_transcribe_fallback',
          model: 'gemini-2.0-flash',
        })
      );
    });

    it('returns 504 when AssemblyAI times out and fallback is disabled', async () => {
      mockEnv.mockReturnValue({
        ASSEMBLY_AI_API_KEY: 'assembly-test-key',
        ASSEMBLY_AI_POLL_INTERVAL_MS: 2500,
        ASSEMBLY_AI_POLL_TIMEOUT_MS: 120000,
        TRANSCRIPTION_GEMINI_FALLBACK_ENABLED: false,
      });
      mockPollTranscriptUntilDone.mockRejectedValue(
        new MockAssemblyAITranscriptionTimeoutError('transcript-123', 120000)
      );

      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', validWebmBuffer, {
          filename: 'test.webm',
          contentType: 'audio/webm',
        });

      expect(res.status).toBe(504);
      expect(res.body.error).toContain('timed out');
    });

    it('falls back to Gemini when AssemblyAI is not configured', async () => {
      mockEnv.mockReturnValue({
        TRANSCRIPTION_GEMINI_FALLBACK_ENABLED: true,
        GEMINI_API_KEY: 'gemini-test-key',
        GEMINI_TRANSCRIBE_MODEL: 'gemini-2.0-flash',
      });
      mockGenerateContent.mockResolvedValue({ text: 'Gemini only path transcript' });

      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', validWebmBuffer, {
          filename: 'test.webm',
          contentType: 'audio/webm',
        });

      expect(res.status).toBe(200);
      expect(res.body.fullText).toBe('Gemini only path transcript');
      expect(mockUploadAudio).not.toHaveBeenCalled();
      expect(mockGenerateContent).toHaveBeenCalled();
      expect(mockRecordGeminiUsageCost).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'test-user-id',
          source: 'gemini_transcribe_fallback',
          model: 'gemini-2.0-flash',
        })
      );
    });

    it('returns 500 when provider fails and no fallback is available', async () => {
      mockEnv.mockReturnValue({
        ASSEMBLY_AI_API_KEY: 'assembly-test-key',
        ASSEMBLY_AI_POLL_INTERVAL_MS: 2500,
        ASSEMBLY_AI_POLL_TIMEOUT_MS: 120000,
        TRANSCRIPTION_GEMINI_FALLBACK_ENABLED: false,
      });
      mockUploadAudio.mockRejectedValue(new Error('hard failure'));

      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', validWebmBuffer, {
          filename: 'test.webm',
          contentType: 'audio/webm',
        });

      expect(res.status).toBe(500);
    });

    it('returns 400 when MIME type is audio but file signature is invalid', async () => {
      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', Buffer.from('this is not audio'), {
          filename: 'test.webm',
          contentType: 'audio/webm',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Invalid audio file');
    });
  });

  describe('POST /v1/transcribe/stream-token', () => {
    const validSessionId = '123e4567-e89b-12d3-a456-426614174000';

    beforeEach(() => {
      mockSupabaseSingle.mockResolvedValue({
        data: { id: validSessionId, user_id: 'test-user-id', duration_seconds: 300, is_demo: false },
        error: null,
      });
      mockMintStreamingToken.mockResolvedValue({
        token: 'temp-streaming-token-123',
        expiresAt: '2026-02-11T01:00:00.000Z',
        expiresInSeconds: 60,
      });
    });

    it('mints temporary token for owned session (200, returns token + maxSessionDurationSeconds)', async () => {
      const res = await request(app)
        .post('/v1/transcribe/stream-token')
        .send({ sessionId: validSessionId });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        token: 'temp-streaming-token-123',
        expiresAt: '2026-02-11T01:00:00.000Z',
        maxSessionDurationSeconds: 300,
      });
      expect(mockSupabaseFrom).toHaveBeenCalledWith('practice_sessions');
      expect(mockSupabaseSelect).toHaveBeenCalledWith('id, user_id, duration_seconds, is_demo');
      expect(mockMintStreamingToken).toHaveBeenCalledWith({
        apiKey: 'assembly-test-key',
        expiresInSeconds: 60,
        maxSessionDurationSeconds: 300,
      });
    });

    it('rejects for non-owned session (403)', async () => {
      mockSupabaseSingle.mockResolvedValue({
        data: null,
        error: { message: 'No rows found' },
      });

      const res = await request(app)
        .post('/v1/transcribe/stream-token')
        .send({ sessionId: validSessionId });

      expect(res.status).toBe(403);
      expect(res.body.error).toContain('Access denied');
      expect(mockMintStreamingToken).not.toHaveBeenCalled();
    });

    it('returns 400 for invalid sessionId format', async () => {
      const res = await request(app)
        .post('/v1/transcribe/stream-token')
        .send({ sessionId: 'not-a-uuid' });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Invalid sessionId');
      expect(mockMintStreamingToken).not.toHaveBeenCalled();
    });

    it('returns 400 for negative requestedMaxDurationSeconds', async () => {
      const res = await request(app)
        .post('/v1/transcribe/stream-token')
        .send({ sessionId: validSessionId, requestedMaxDurationSeconds: -1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Invalid requestedMaxDurationSeconds');
    });

    it('returns 400 for requestedMaxDurationSeconds exceeding max allowed', async () => {
      const res = await request(app)
        .post('/v1/transcribe/stream-token')
        .send({ sessionId: validSessionId, requestedMaxDurationSeconds: 2000 });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain('Invalid requestedMaxDurationSeconds');
    });

    it('clamps max duration to min(requested, session duration, 1500)', async () => {
      mockSupabaseSingle.mockResolvedValue({
        data: { id: validSessionId, user_id: 'test-user-id', duration_seconds: 600, is_demo: false },
        error: null,
      });

      // Request 1200, session is 600, max is 1500 -> should clamp to 600
      const res = await request(app)
        .post('/v1/transcribe/stream-token')
        .send({ sessionId: validSessionId, requestedMaxDurationSeconds: 1200 });

      expect(res.status).toBe(200);
      expect(res.body.maxSessionDurationSeconds).toBe(600);
    });

    it('clamps max duration to requested when it is the smallest', async () => {
      mockSupabaseSingle.mockResolvedValue({
        data: { id: validSessionId, user_id: 'test-user-id', duration_seconds: 1200, is_demo: false },
        error: null,
      });

      // Request 300, session is 1200, max is 1500 -> should clamp to 300
      const res = await request(app)
        .post('/v1/transcribe/stream-token')
        .send({ sessionId: validSessionId, requestedMaxDurationSeconds: 300 });

      expect(res.status).toBe(200);
      expect(res.body.maxSessionDurationSeconds).toBe(300);
    });

    it('clamps max duration to global max (1500) when session duration is larger', async () => {
      mockSupabaseSingle.mockResolvedValue({
        data: { id: validSessionId, user_id: 'test-user-id', duration_seconds: 2000, is_demo: false },
        error: null,
      });

      // Request 1500, session is 2000, max is 1500 -> should clamp to 1500
      const res = await request(app)
        .post('/v1/transcribe/stream-token')
        .send({ sessionId: validSessionId, requestedMaxDurationSeconds: 1500 });

      expect(res.status).toBe(200);
      expect(res.body.maxSessionDurationSeconds).toBe(1500);
    });

    it('uses session duration_seconds when no requestedMaxDurationSeconds provided', async () => {
      mockSupabaseSingle.mockResolvedValue({
        data: { id: validSessionId, user_id: 'test-user-id', duration_seconds: 600, is_demo: false },
        error: null,
      });

      const res = await request(app)
        .post('/v1/transcribe/stream-token')
        .send({ sessionId: validSessionId });

      expect(res.status).toBe(200);
      expect(res.body.maxSessionDurationSeconds).toBe(600);
    });

    it('falls back to global max when stored session duration is 0', async () => {
      mockSupabaseSingle.mockResolvedValue({
        data: { id: validSessionId, user_id: 'test-user-id', duration_seconds: 0, is_demo: false },
        error: null,
      });

      const res = await request(app)
        .post('/v1/transcribe/stream-token')
        .send({ sessionId: validSessionId });

      expect(res.status).toBe(200);
      expect(res.body.maxSessionDurationSeconds).toBe(1500);
    });

    it('returns 500 when AssemblyAI is not configured', async () => {
      mockEnv.mockReturnValue({
        ASSEMBLY_AI_API_KEY: undefined,
        ASSEMBLY_AI_STREAM_TOKEN_TTL_SECONDS: 60,
        ASSEMBLY_AI_STREAM_MAX_SESSION_SECONDS: 1500,
      });

      const res = await request(app)
        .post('/v1/transcribe/stream-token')
        .send({ sessionId: validSessionId });

      expect(res.status).toBe(500);
      expect(res.body.error).toContain('Transcription service not configured');
    });

    it('returns 500 when token minting fails', async () => {
      mockMintStreamingToken.mockRejectedValue(new Error('AssemblyAI API error'));

      const res = await request(app)
        .post('/v1/transcribe/stream-token')
        .send({ sessionId: validSessionId });

      expect(res.status).toBe(500);
      expect(res.body.error).toContain('Internal server error');
    });

    it('returns 500 when Supabase is not configured', async () => {
      // Override the mock to return null for this test
      const { getSupabaseAdminClient } = await import('../../supabase.js');
      (getSupabaseAdminClient as jest.MockedFunction<typeof getSupabaseAdminClient>).mockReturnValueOnce(null);

      const res = await request(app)
        .post('/v1/transcribe/stream-token')
        .send({ sessionId: validSessionId });

      expect(res.status).toBe(500);
      expect(res.body.error).toContain('Database connection failed');
    });

    it('allows stream tokens on the demo mount only for demo sessions', async () => {
      mockSupabaseSingle.mockResolvedValue({
        data: { id: validSessionId, user_id: 'test-user-id', duration_seconds: 300, is_demo: true },
        error: null,
      });

      const res = await request(app)
        .post('/v1/demo/transcribe/stream-token')
        .send({ sessionId: validSessionId });

      expect(res.status).toBe(200);
      expect(res.body.maxSessionDurationSeconds).toBe(300);
    });
  });

  describe('POST /v1/demo/transcribe', () => {
    const validSessionId = '123e4567-e89b-12d3-a456-426614174000';

    it('requires a demo session id on the demo mount', async () => {
      const res = await request(app)
        .post('/v1/demo/transcribe')
        .attach('audio', validWebmBuffer, {
          filename: 'test.webm',
          contentType: 'audio/webm',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid sessionId');
    });

    it('rejects non-demo sessions on the demo mount', async () => {
      mockSupabaseSingle.mockResolvedValue({
        data: { id: validSessionId, user_id: 'test-user-id', is_demo: false },
        error: null,
      });

      const res = await request(app)
        .post('/v1/demo/transcribe')
        .field('sessionId', validSessionId)
        .attach('audio', validWebmBuffer, {
          filename: 'test.webm',
          contentType: 'audio/webm',
        });

      expect(res.status).toBe(403);
      expect(res.body.error).toContain('Access denied');
    });
  });
});
