import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';

// Mock dependencies
jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: any, _res: any, next: any) => {
    req.user = { id: 'test-user-id' };
    next();
  }),
}));

jest.unstable_mockModule('../../middleware/rateLimit.js', () => ({
  coachLimiter: jest.fn((_req: any, _res: any, next: any) => next()),
}));

jest.unstable_mockModule('../../env.js', () => ({
  env: () => ({
    GEMINI_API_KEY: 'test-key',
    GEMINI_COACH_MODEL: 'gemini-2.0-flash',
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_SECRET_KEY: 'test-secret',
  }),
}));

const mockSupabaseFrom = jest.fn();
jest.unstable_mockModule('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: mockSupabaseFrom,
  }),
}));

jest.unstable_mockModule('@google/generative-ai', () => ({
  GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
    getGenerativeModel: () => ({
      startChat: () => ({
        sendMessage: async () => ({
          response: {
            text: () => 'Test coach reply',
            functionCalls: () => null,
          },
        }),
      }),
      generateContent: async () => ({
        response: { text: () => 'Rolling summary' },
      }),
    }),
  })),
  SchemaType: {
    OBJECT: 'OBJECT',
    STRING: 'STRING',
  },
}));

const { coachChatRouter } = await import('../coachChat.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('Coach Chat Routes', () => {
  let app: express.Express;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/coach-chat', coachChatRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /v1/coach-chat', () => {
    it('returns 400 for invalid session ID', async () => {
      const res = await request(app)
        .post('/v1/coach-chat')
        .send({ sessionId: 'not-a-uuid', message: 'Hello' });

      expect(res.status).toBe(400);
    });

    it('returns 400 for message exceeding character limit', async () => {
      const res = await request(app)
        .post('/v1/coach-chat')
        .send({
          sessionId: '123e4567-e89b-12d3-a456-426614174000',
          message: 'a'.repeat(1001),
        });

      expect(res.status).toBe(400);
    });

    it('returns 404 when coach notes not found', async () => {
      mockSupabaseFrom.mockReturnValue({
        select: () => ({
          eq: () => ({
            eq: () => ({
              single: async () => ({ data: null, error: { message: 'Not found' } }),
            }),
          }),
        }),
      });

      const res = await request(app)
        .post('/v1/coach-chat')
        .send({
          sessionId: '123e4567-e89b-12d3-a456-426614174000',
          message: 'Hello coach',
        });

      expect(res.status).toBe(404);
    });

    it('returns 400 when message limit reached', async () => {
      // MAX_MESSAGES is 30 according to CHAT_LIMITS
      mockSupabaseFrom.mockReturnValue({
        select: () => ({
          eq: () => ({
            eq: () => ({
              single: async () => ({
                data: {
                  id: 'note-id',
                  messages: Array(30).fill({ role: 'user', content: 'test', created_at: new Date().toISOString() }),
                  transcript_context: {
                    scenario: 'Test presentation',
                    summary: 'A test presentation summary',
                    structure: 'Good structure',
                    deliveryNotes: 'Good delivery',
                    keyPoints: ['Point 1'],
                    strengths: ['Strength 1'],
                    identifiedIssues: [],
                    notableQuotes: [],
                  },
                  notes: 'Initial notes',
                },
                error: null,
              }),
            }),
          }),
        }),
      });

      const res = await request(app)
        .post('/v1/coach-chat')
        .send({
          sessionId: '123e4567-e89b-12d3-a456-426614174000',
          message: 'Hello coach',
        });

      expect(res.status).toBe(400);
      expect(res.body.limitReached).toBe(true);
    });
  });
});
