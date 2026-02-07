import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application, Request, Response, NextFunction } from 'express';

// Type definitions for mocks
type MockFn = jest.Mock<(...args: any[]) => any>;

// Mock auth middleware to inject authenticated user
const TEST_USER_ID = '550e8400-e29b-41d4-a716-446655440000';
jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: Request, _res: Response, next: NextFunction) => {
    (req as any).user = { id: TEST_USER_ID, email: 'test@example.com' };
    next();
  }),
}));

// Mock supabase
const mockSelect = jest.fn() as MockFn;
const mockEq = jest.fn() as MockFn;
const mockFrom = jest.fn() as MockFn;
const mockSupabaseClient = { from: mockFrom };

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

const { insightsRouter } = await import('../insights.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');
const { createSupabaseAdminClient } = await import('../../supabase.js');

const mockedCreateSupabaseAdminClient = createSupabaseAdminClient as jest.MockedFunction<typeof createSupabaseAdminClient>;

describe('Insights Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/insights', insightsRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockedCreateSupabaseAdminClient.mockReturnValue(mockSupabaseClient as any);
    mockFrom.mockReturnValue({ select: mockSelect });
    mockSelect.mockReturnValue({ eq: mockEq });
  });

  describe('GET /v1/insights', () => {
    /**
     * SECURITY: The insights endpoint now uses authentication to determine
     * the user ID, rather than accepting it as a URL parameter. This prevents
     * unauthorized access to other users' data.
     */

    it('returns 501 when Supabase is not configured', async () => {
      mockedCreateSupabaseAdminClient.mockReturnValue(null);

      const res = await request(app)
        .get('/v1/insights')
        .set('Authorization', 'Bearer test-token');

      expect(res.status).toBe(501);
      expect(res.body.error).toContain('Backend not configured');
    });

    it('returns aggregated insights for authenticated user', async () => {
      mockEq.mockResolvedValue({
        data: [
          { duration_seconds: 300, word_count: 450, filler_word_count: 9, created_at: '2026-01-30T10:00:00Z' },
          { duration_seconds: 600, word_count: 600, filler_word_count: 12, created_at: '2026-01-31T10:00:00Z' },
        ],
        error: null,
      });

      const res = await request(app)
        .get('/v1/insights')
        .set('Authorization', 'Bearer test-token');

      expect(res.status).toBe(200);
      expect(res.body.totalSessions).toBe(2);
      expect(res.body.totalSeconds).toBe(900);
      expect(res.body.totalWords).toBe(1050);
      expect(res.body.totalFillerWords).toBe(21);
      expect(res.body.lastPracticedAt).toBe('2026-01-31T10:00:00Z');

      // SECURITY: Verify the query was filtered by the authenticated user's ID
      expect(mockEq).toHaveBeenCalledWith('user_id', TEST_USER_ID);
    });

    it('returns zeros when user has no sessions', async () => {
      mockEq.mockResolvedValue({
        data: [],
        error: null,
      });

      const res = await request(app)
        .get('/v1/insights')
        .set('Authorization', 'Bearer test-token');

      expect(res.status).toBe(200);
      expect(res.body.totalSessions).toBe(0);
      expect(res.body.totalSeconds).toBe(0);
      expect(res.body.lastPracticedAt).toBeNull();
    });

    it('handles null data from Supabase', async () => {
      mockEq.mockResolvedValue({
        data: null,
        error: null,
      });

      const res = await request(app)
        .get('/v1/insights')
        .set('Authorization', 'Bearer test-token');

      expect(res.status).toBe(200);
      expect(res.body.totalSessions).toBe(0);
      expect(res.body.totalWords).toBe(0);
      expect(res.body.totalFillerWords).toBe(0);
    });

    it('returns 500 on database error', async () => {
      mockEq.mockResolvedValue({
        data: null,
        error: { message: 'Database error' },
      });

      const res = await request(app)
        .get('/v1/insights')
        .set('Authorization', 'Bearer test-token');

      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Database error');
    });

    it('handles sessions with null duration_seconds', async () => {
      mockEq.mockResolvedValue({
        data: [
          { duration_seconds: null, word_count: null, filler_word_count: null, created_at: '2026-01-30T10:00:00Z' },
          { duration_seconds: 300, word_count: 250, filler_word_count: 5, created_at: '2026-01-31T10:00:00Z' },
        ],
        error: null,
      });

      const res = await request(app)
        .get('/v1/insights')
        .set('Authorization', 'Bearer test-token');

      expect(res.status).toBe(200);
      expect(res.body.totalSeconds).toBe(300);
      expect(res.body.totalWords).toBe(250);
      expect(res.body.totalFillerWords).toBe(5);
    });

    it('uses authenticated user ID for all queries', async () => {
      mockEq.mockResolvedValue({
        data: [],
        error: null,
      });

      await request(app)
        .get('/v1/insights')
        .set('Authorization', 'Bearer test-token');

      // SECURITY: Verify the query uses the authenticated user's ID from the token,
      // not from URL params or request body
      expect(mockFrom).toHaveBeenCalledWith('practice_sessions');
      expect(mockSelect).toHaveBeenCalledWith('duration_seconds, created_at, word_count, filler_word_count');
      expect(mockEq).toHaveBeenCalledWith('user_id', TEST_USER_ID);
    });
  });
});
