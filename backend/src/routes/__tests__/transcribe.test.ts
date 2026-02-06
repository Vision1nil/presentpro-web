import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

// Type definitions for mocks
type MockFn = jest.Mock<(...args: any[]) => any>;

// Mock env
const mockEnv = jest.fn() as MockFn;

jest.unstable_mockModule('../../env.js', () => ({
  env: mockEnv,
}));

// Mock auth middleware
jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: any, _res: any, next: any) => {
    req.user = { id: 'test-user-id' };
    next();
  }),
}));

// Mock rate limiter
jest.unstable_mockModule('../../middleware/rateLimit.js', () => ({
  transcriptionLimiter: jest.fn((_req: any, _res: any, next: any) => next()),
}));

// Mock Gemini client
const mockGenerateContent = jest.fn() as MockFn;
const mockGetGeminiClient = jest.fn() as MockFn;

jest.unstable_mockModule('../../gemini.js', () => ({
  getGeminiClient: mockGetGeminiClient,
}));

const { transcribeRouter } = await import('../transcribe.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('Transcribe Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/transcribe', transcribeRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockEnv.mockReturnValue({
      GEMINI_API_KEY: 'test-api-key',
      GEMINI_TRANSCRIBE_MODEL: 'gemini-2.0-flash',
    });
    mockGetGeminiClient.mockReturnValue({
      models: {
        generateContent: mockGenerateContent,
      },
    });
  });

  describe('POST /v1/transcribe', () => {
    it('returns 501 when GEMINI_API_KEY is not configured', async () => {
      mockEnv.mockReturnValue({});
      mockGetGeminiClient.mockReturnValueOnce(null);

      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', Buffer.from('fake-audio'), 'test.webm');

      expect(res.status).toBe(501);
      expect(res.body.error).toContain('Transcription not configured');
    });

    it('returns 400 when no audio file is provided', async () => {
      const res = await request(app).post('/v1/transcribe');

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('No audio file provided');
    });

    it('transcribes audio and returns tokens', async () => {
      mockGenerateContent.mockResolvedValue({
        text: 'Hello world this is a test',
      });

      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', Buffer.from('fake-audio-data'), {
          filename: 'test.webm',
          contentType: 'audio/webm',
        });

      expect(res.status).toBe(200);
      expect(res.body.fullText).toBe('Hello world this is a test');
      expect(res.body.tokens).toHaveLength(6);
      expect(res.body.tokens[0].text).toBe('Hello');
      expect(res.body.tokens[0].timeOffsetSeconds).toBe(0);
    });

    it('uses gemini-2.5-flash-lite when no transcribe model override is set', async () => {
      mockEnv.mockReturnValue({
        GEMINI_API_KEY: 'test-api-key',
      });
      mockGenerateContent.mockResolvedValue({
        text: 'Default model transcription check',
      });

      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', Buffer.from('fake-audio-data'), {
          filename: 'test.webm',
          contentType: 'audio/webm',
        });

      expect(res.status).toBe(200);
      expect(mockGenerateContent).toHaveBeenCalledWith(expect.objectContaining({
        model: 'gemini-2.5-flash-lite',
      }));
    });

    it('handles empty transcription', async () => {
      mockGenerateContent.mockResolvedValue({
        text: '   ',
      });

      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', Buffer.from('fake-audio-data'), {
          filename: 'test.webm',
          contentType: 'audio/webm',
        });

      expect(res.status).toBe(200);
      expect(res.body.fullText).toBe('');
      expect(res.body.tokens).toHaveLength(0);
    });

    it('handles Gemini API error', async () => {
      mockGenerateContent.mockRejectedValue(new Error('API Error'));

      const res = await request(app)
        .post('/v1/transcribe')
        .attach('audio', Buffer.from('fake-audio-data'), {
          filename: 'test.webm',
          contentType: 'audio/webm',
        });

      expect(res.status).toBe(500);
    });
  });
});
