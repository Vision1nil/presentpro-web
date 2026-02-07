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

jest.unstable_mockModule('../../middleware/rateLimit.js', () => ({
  transcriptionLimiter: jest.fn((_req: any, _res: any, next: any) => next()),
}));

const mockGenerateContent = jest.fn() as MockFn;
const mockGetGeminiClient = jest.fn() as MockFn;
jest.unstable_mockModule('../../gemini.js', () => ({
  getGeminiClient: mockGetGeminiClient,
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

const mockNormalizeAssemblyAITranscript = jest.fn((transcript: any) => {
  const fullText = (transcript.text || '').trim();
  if (Array.isArray(transcript.words) && transcript.words.length > 0) {
    return {
      fullText,
      tokens: transcript.words.map((word: any) => ({
        text: word.text,
        timeOffsetSeconds: word.start / 1000,
        durationSeconds: (word.end - word.start) / 1000,
      })),
    };
  }

  const words = fullText.split(/\s+/).filter(Boolean);
  return {
    fullText,
    tokens: words.map((word: string, index: number) => ({
      text: word,
      timeOffsetSeconds: index * 0.3,
    })),
  };
});

jest.unstable_mockModule('../../services/assemblyai.js', () => ({
  uploadAudio: mockUploadAudio,
  submitTranscriptJob: mockSubmitTranscriptJob,
  pollTranscriptUntilDone: mockPollTranscriptUntilDone,
  normalizeAssemblyAITranscript: mockNormalizeAssemblyAITranscript,
  AssemblyAITranscriptionTimeoutError: MockAssemblyAITranscriptionTimeoutError,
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
        120000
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
});
