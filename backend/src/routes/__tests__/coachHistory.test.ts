import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application, Request, Response, NextFunction } from 'express';

type MockFn = jest.Mock<(...args: any[]) => any>;

const TEST_USER_ID = '550e8400-e29b-41d4-a716-446655440000';

jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: Request, _res: Response, next: NextFunction) => {
    (req as any).user = { id: TEST_USER_ID, email: 'test@example.com' };
    next();
  }),
}));

jest.unstable_mockModule('../../middleware/rateLimit.js', () => ({
  defaultLimiter: jest.fn((_req: Request, _res: Response, next: NextFunction) => next()),
  readLimiter: jest.fn((_req: Request, _res: Response, next: NextFunction) => next()),
}));

const mockCreateSignedUrl = jest.fn() as MockFn;
const mockFrom = jest.fn() as MockFn;
const mockGetChatMessagesPerSessionLimit = jest.fn() as MockFn;

const mockSupabaseClient = {
  from: mockFrom,
  storage: {
    from: jest.fn(() => ({
      createSignedUrl: mockCreateSignedUrl,
    })),
  },
};

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
  getSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

jest.unstable_mockModule('../../services/billingUsage.js', () => ({
  getChatMessagesPerSessionLimit: mockGetChatMessagesPerSessionLimit,
}));

const { coachHistoryRouter } = await import('../coachHistory.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('Coach History Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/coach-history', coachHistoryRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetChatMessagesPerSessionLimit.mockResolvedValue(0);
    mockCreateSignedUrl.mockResolvedValue({ data: { signedUrl: 'https://example.com/video' } });
    mockFrom.mockImplementation((table: unknown) => {
      if (table !== 'llm_coach_notes') {
        return {};
      }

      return {
        select: () => ({
          eq: () => ({
            eq: () => ({
              single: async () => ({
                data: {
                  id: 'note-id',
                  session_id: '123e4567-e89b-12d3-a456-426614174000',
                  notes: 'Saved feedback',
                  expandable_sentences: [],
                  suggested_questions: [
                    'What should I tighten first?',
                    'Can you rewrite my opening?',
                  ],
                  messages: [],
                  transcript_context: null,
                  expires_at: new Date(Date.now() + 86_400_000).toISOString(),
                  created_at: '2026-03-03T00:00:00.000Z',
                  practice_sessions: {
                    title: 'Practice Session',
                    subject: null,
                    mode: 'jobInterviewPrep',
                    deca_cluster: null,
                    interview_cluster: 'general',
                    duration_seconds: 300,
                  },
                },
                error: null,
              }),
            }),
          }),
        }),
      };
    });
  });

  it('returns persisted suggested questions and preserves a zero message limit', async () => {
    const res = await request(app)
      .get('/v1/coach-history/123e4567-e89b-12d3-a456-426614174000')
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.body.suggestedQuestions).toEqual([
      'What should I tighten first?',
      'Can you rewrite my opening?',
    ]);
    expect(res.body.messageLimit).toBe(0);
    expect(res.body.limitReached).toBe(true);
  });
});
