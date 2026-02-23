import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

type MockFn = jest.Mock<(...args: any[]) => any>;

jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: any, _res: any, next: any) => {
    req.user = { id: 'test-user-id' };
    next();
  }),
}));

jest.unstable_mockModule('../../middleware/rateLimit.js', () => ({
  coachLimiter: jest.fn((_req: any, _res: any, next: any) => next()),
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

const { interviewQuestionsRouter } = await import('../interviewQuestions.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('Interview Questions Routes', () => {
  let app: Application;

  const baseQuestions = [
    { text: 'Tell me about yourself.', type: 'behavioral' as const },
    { text: 'How would you debug a production outage?', type: 'technical' as const },
  ];

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/interview-questions', interviewQuestionsRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetGeminiClient.mockReturnValue({
      models: {
        generateContent: mockGenerateContent,
      },
    });
  });

  describe('POST /v1/interview-questions/tweak', () => {
    it('returns original questions when no context is provided', async () => {
      const res = await request(app)
        .post('/v1/interview-questions/tweak')
        .send({ questions: baseQuestions });

      expect(res.status).toBe(200);
      expect(res.body.questions).toEqual(baseQuestions);
      expect(mockGenerateContent).not.toHaveBeenCalled();
    });

    it('falls back to original questions when model output is invalid JSON', async () => {
      mockGenerateContent.mockResolvedValue({ text: 'not valid json' });

      const res = await request(app)
        .post('/v1/interview-questions/tweak')
        .send({
          questions: baseQuestions,
          interviewerRole: 'Engineering Manager',
        });

      expect(res.status).toBe(200);
      expect(res.body.questions).toEqual(baseQuestions);
      expect(mockRecordGeminiUsageCost).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'test-user-id',
          source: 'gemini_interview_questions_tweak',
          model: 'gemini-2.0-flash',
        })
      );
    });

    it('normalizes invalid question types and clamps long question text', async () => {
      const longQuestion = 'x'.repeat(700);
      mockGenerateContent.mockResolvedValue({
        text: JSON.stringify([
          { text: `   ${longQuestion}   `, type: 'culture fit' },
          { text: 'How would you approach this migration?', type: 'technical deep dive' },
        ]),
      });

      const res = await request(app)
        .post('/v1/interview-questions/tweak')
        .send({
          questions: baseQuestions,
          interviewerRole: 'Engineering Manager',
          interviewingFor: 'Backend Engineer',
        });

      expect(res.status).toBe(200);
      expect(res.body.questions).toHaveLength(2);
      expect(res.body.questions[0].type).toBe('behavioral');
      expect(res.body.questions[0].text.length).toBeLessThanOrEqual(500);
      expect(res.body.questions[1].type).toBe('technical');
    });
  });
});
