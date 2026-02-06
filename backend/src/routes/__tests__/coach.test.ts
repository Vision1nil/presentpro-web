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

// Mock Gemini client
const mockGenerateContent = jest.fn() as MockFn;
const mockGetGeminiClient = jest.fn() as MockFn;

jest.unstable_mockModule('../../gemini.js', () => ({
  getGeminiClient: mockGetGeminiClient,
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
    mockGetGeminiClient.mockReturnValue({
      models: {
        generateContent: mockGenerateContent,
      },
    });
  });

  const validRequest = {
    sessionId: '123e4567-e89b-12d3-a456-426614174000',
    transcript: 'This is my presentation transcript',
    durationSeconds: 300,
  };

  describe('POST /v1/coach-notes', () => {
    it('returns 501 when GEMINI_API_KEY is not configured', async () => {
      mockEnv.mockReturnValue({});
      mockGetGeminiClient.mockReturnValueOnce(null);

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
        text: JSON.stringify({
          feedback: 'Great presentation!',
          expandableSentences: [],
          suggestedQuestions: [],
        }),
      });

      const res = await request(app)
        .post('/v1/coach-notes')
        .send(validRequest);

      expect(res.status).toBe(200);
      expect(res.body.feedback).toContain('Great presentation');
    });

    it('replaces generic intake suggested questions with feedback-specific fallbacks', async () => {
      mockGenerateContent.mockResolvedValue({
        text: JSON.stringify({
          feedback: 'You need more specific details and clearer structure in your answer.',
          expandableSentences: [],
          suggestedQuestions: [
            'Which specific bank are you targeting for this interview?',
            'What specific role are you targeting?',
          ],
        }),
      });

      const res = await request(app)
        .post('/v1/coach-notes')
        .send(validRequest);

      expect(res.status).toBe(200);
      expect(res.body.suggestedQuestions).toEqual([
        'Can you rewrite one of my lines to make it more specific and memorable?',
        'What structure should I use next time to make this answer easier to follow?',
      ]);
    });

    it('keeps valid feedback-linked questions and fills missing slots with fallback', async () => {
      mockGenerateContent.mockResolvedValue({
        text: JSON.stringify({
          feedback: 'Your story needs stronger specificity to feel memorable.',
          expandableSentences: [],
          suggestedQuestions: [
            'How can I make my opening example more vivid without sounding rehearsed?',
            'What specific firm are you targeting for this interview?',
          ],
        }),
      });

      const res = await request(app)
        .post('/v1/coach-notes')
        .send(validRequest);

      expect(res.status).toBe(200);
      expect(res.body.suggestedQuestions).toEqual([
        'How can I make my opening example more vivid without sounding rehearsed?',
        'Can you rewrite one of my lines to make it more specific and memorable?',
      ]);
    });

    it('handles request with all optional fields', async () => {
      mockGenerateContent.mockResolvedValue({
        text: JSON.stringify({
          feedback: 'Detailed feedback',
          expandableSentences: [],
          suggestedQuestions: [],
        }),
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
      expect(res.body.feedback).toBe('Detailed feedback');
    });

    it('handles request with jobInterviewPrep mode', async () => {
      mockGenerateContent.mockResolvedValue({
        text: JSON.stringify({
          feedback: 'Interview feedback',
          expandableSentences: [],
          suggestedQuestions: [],
        }),
      });

      const res = await request(app)
        .post('/v1/coach-notes')
        .send({
          ...validRequest,
          mode: 'jobInterviewPrep',
        });

      expect(res.status).toBe(200);
      expect(res.body.feedback).toBe('Interview feedback');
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
        text: JSON.stringify({
          feedback: 'feedback with speech stats',
          expandableSentences: [],
          suggestedQuestions: [],
        }),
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
      expect(res.body.feedback).toBe('feedback with speech stats');
    });

    it('handles request with partial postureStats', async () => {
      mockGenerateContent.mockResolvedValue({
        text: JSON.stringify({
          feedback: 'feedback with posture stats',
          expandableSentences: [],
          suggestedQuestions: [],
        }),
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
      expect(res.body.feedback).toBe('feedback with posture stats');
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
          text: JSON.stringify({
            feedback: `${cluster} feedback`,
            expandableSentences: [],
            suggestedQuestions: [],
          }),
        });

        const res = await request(app)
          .post('/v1/coach-notes')
          .send({
            ...validRequest,
            mode: 'deca',
            decaCluster: cluster,
          });

        expect(res.status).toBe(200);
        expect(res.body.feedback).toBe(`${cluster} feedback`);
      }
    });

    it('includes userId when provided', async () => {
      mockGenerateContent.mockResolvedValue({
        text: JSON.stringify({
          feedback: 'feedback',
          expandableSentences: [],
          suggestedQuestions: [],
        }),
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
