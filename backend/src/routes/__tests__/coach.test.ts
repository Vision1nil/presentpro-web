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
  coachLimiter: jest.fn((_req: any, _res: any, next: any) => next()),
}));

// Mock prompts
jest.unstable_mockModule('../../prompts/index.js', () => ({
  buildCoachPrompt: jest.fn(() => 'mock prompt'),
}));

// Mock Gemini
const mockGenerateContent = jest.fn() as MockFn;
const mockGetGenerativeModel = jest.fn() as MockFn;

jest.unstable_mockModule('@google/generative-ai', () => ({
  GoogleGenerativeAI: jest.fn(() => ({
    getGenerativeModel: mockGetGenerativeModel,
  })),
}));

const { coachRouter } = await import('../coach.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('Coach Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/coach-notes', coachRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockEnv.mockReturnValue({
      GEMINI_API_KEY: 'test-api-key',
      GEMINI_COACH_MODEL: 'gemini-2.0-flash',
    });
    mockGetGenerativeModel.mockReturnValue({
      generateContent: mockGenerateContent,
    });
  });

  const validRequest = {
    sessionId: 'session-123',
    transcript: 'This is my presentation transcript',
    durationSeconds: 300,
  };

  describe('POST /v1/coach-notes', () => {
    it('returns 501 when GEMINI_API_KEY is not configured', async () => {
      mockEnv.mockReturnValue({});

      const res = await request(app)
        .post('/v1/coach-notes')
        .send(validRequest);

      expect(res.status).toBe(501);
      expect(res.body.error).toContain('Coach notes not configured');
    });

    it('returns 400 when request body is invalid', async () => {
      const res = await request(app)
        .post('/v1/coach-notes')
        .send({ transcript: 'missing required fields' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid request body');
    });

    it('returns 400 when sessionId is missing', async () => {
      const res = await request(app)
        .post('/v1/coach-notes')
        .send({ transcript: 'test', durationSeconds: 300 });

      expect(res.status).toBe(400);
    });

    it('returns 400 when transcript is missing', async () => {
      const res = await request(app)
        .post('/v1/coach-notes')
        .send({ sessionId: 'session-123', durationSeconds: 300 });

      expect(res.status).toBe(400);
    });

    it('returns 400 when durationSeconds is missing', async () => {
      const res = await request(app)
        .post('/v1/coach-notes')
        .send({ sessionId: 'session-123', transcript: 'test' });

      expect(res.status).toBe(400);
    });

    it('generates coach notes successfully', async () => {
      mockGenerateContent.mockResolvedValue({
        response: {
          text: () => '## Feedback\n\nGreat presentation!',
        },
      });

      const res = await request(app)
        .post('/v1/coach-notes')
        .send(validRequest);

      expect(res.status).toBe(200);
      expect(res.body.notes).toContain('Great presentation');
    });

    it('handles request with all optional fields', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => 'Detailed feedback' },
      });

      const res = await request(app)
        .post('/v1/coach-notes')
        .send({
          ...validRequest,
          mode: 'deca',
          decaCluster: 'marketing',
          subject: 'Marketing Campaign Analysis',
          speechStats: {
            wordCount: 500,
            fillerWordCount: 5,
            weakLanguageCount: 2,
            averageWPM: 120,
          },
          postureStats: {
            goodSeconds: 250,
            armsCrossedSeconds: 30,
            handsHiddenSeconds: 10,
            slouchingSeconds: 10,
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.notes).toBe('Detailed feedback');
    });

    it('handles request with jobInterviewPrep mode', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => 'Interview feedback' },
      });

      const res = await request(app)
        .post('/v1/coach-notes')
        .send({
          ...validRequest,
          mode: 'jobInterviewPrep',
        });

      expect(res.status).toBe(200);
      expect(res.body.notes).toBe('Interview feedback');
    });

    it('handles request with classPresentation mode', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => 'Class presentation feedback' },
      });

      const res = await request(app)
        .post('/v1/coach-notes')
        .send({
          ...validRequest,
          mode: 'classPresentation',
        });

      expect(res.status).toBe(200);
      expect(res.body.notes).toBe('Class presentation feedback');
    });

    it('handles request with publicSpeaking mode', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => 'Public speaking feedback' },
      });

      const res = await request(app)
        .post('/v1/coach-notes')
        .send({
          ...validRequest,
          mode: 'publicSpeaking',
        });

      expect(res.status).toBe(200);
      expect(res.body.notes).toBe('Public speaking feedback');
    });

    it('handles invalid mode gracefully', async () => {
      const res = await request(app)
        .post('/v1/coach-notes')
        .send({
          ...validRequest,
          mode: 'invalidMode',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid request body');
    });

    it('handles invalid decaCluster gracefully', async () => {
      const res = await request(app)
        .post('/v1/coach-notes')
        .send({
          ...validRequest,
          mode: 'deca',
          decaCluster: 'invalidCluster',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid request body');
    });

    it('handles Gemini API error', async () => {
      mockGenerateContent.mockRejectedValue(new Error('API Error'));

      const res = await request(app)
        .post('/v1/coach-notes')
        .send(validRequest);

      expect(res.status).toBe(500);
    });

    it('handles request with partial speechStats', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => 'feedback with speech stats' },
      });

      const res = await request(app)
        .post('/v1/coach-notes')
        .send({
          ...validRequest,
          speechStats: {
            wordCount: 100,
            fillerWordCount: 0,
            weakLanguageCount: 0,
            averageWPM: 100,
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.notes).toBe('feedback with speech stats');
    });

    it('handles request with partial postureStats', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => 'feedback with posture stats' },
      });

      const res = await request(app)
        .post('/v1/coach-notes')
        .send({
          ...validRequest,
          postureStats: {
            goodSeconds: 300,
            armsCrossedSeconds: 0,
            handsHiddenSeconds: 0,
            slouchingSeconds: 0,
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.notes).toBe('feedback with posture stats');
    });

    it('handles all DECA cluster types', async () => {
      const decaClusters = [
        'marketing',
        'finance',
        'hospitalityTourism',
        'businessManagementAdmin',
        'entrepreneurship',
      ];

      for (const cluster of decaClusters) {
        mockGenerateContent.mockResolvedValue({
          response: { text: () => `${cluster} feedback` },
        });

        const res = await request(app)
          .post('/v1/coach-notes')
          .send({
            ...validRequest,
            mode: 'deca',
            decaCluster: cluster,
          });

        expect(res.status).toBe(200);
        expect(res.body.notes).toBe(`${cluster} feedback`);
      }
    });

    it('includes userId when provided', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => 'feedback' },
      });

      const res = await request(app)
        .post('/v1/coach-notes')
        .send({
          ...validRequest,
          userId: 'custom-user-id',
        });

      expect(res.status).toBe(200);
    });
  });
});
