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

// Mock Gemini
const mockGenerateContent = jest.fn() as MockFn;
const mockGetGenerativeModel = jest.fn() as MockFn;

jest.unstable_mockModule('@google/generative-ai', () => ({
  GoogleGenerativeAI: jest.fn(() => ({
    getGenerativeModel: mockGetGenerativeModel,
  })),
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
    mockGetGenerativeModel.mockReturnValue({
      generateContent: mockGenerateContent,
    });
  });

  describe('POST /v1/transcribe', () => {
    it('returns 501 when GEMINI_API_KEY is not configured', async () => {
      mockEnv.mockReturnValue({});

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
        response: {
          text: () => 'Hello world this is a test',
        },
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

    it('handles empty transcription', async () => {
      mockGenerateContent.mockResolvedValue({
        response: {
          text: () => '   ',
        },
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
