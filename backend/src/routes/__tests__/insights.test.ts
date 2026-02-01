import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

// Type definitions for mocks
type MockFn = jest.Mock<(...args: any[]) => any>;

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

  describe('GET /v1/insights/:userId', () => {
    const validUserId = '550e8400-e29b-41d4-a716-446655440000';

    it('returns 400 for invalid userId format', async () => {
      const res = await request(app).get('/v1/insights/not-a-uuid');

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid userId');
    });

    it('returns 501 when Supabase is not configured', async () => {
      mockedCreateSupabaseAdminClient.mockReturnValue(null);

      const res = await request(app).get(`/v1/insights/${validUserId}`);

      expect(res.status).toBe(501);
      expect(res.body.error).toContain('Backend not configured');
    });

    it('returns aggregated insights for user', async () => {
      mockEq.mockResolvedValue({
        data: [
          { duration_seconds: 300, created_at: '2026-01-30T10:00:00Z' },
          { duration_seconds: 600, created_at: '2026-01-31T10:00:00Z' },
        ],
        error: null,
      });

      const res = await request(app).get(`/v1/insights/${validUserId}`);

      expect(res.status).toBe(200);
      expect(res.body.totalSessions).toBe(2);
      expect(res.body.totalSeconds).toBe(900);
      expect(res.body.lastPracticedAt).toBe('2026-01-31T10:00:00Z');
    });

    it('returns zeros when user has no sessions', async () => {
      mockEq.mockResolvedValue({
        data: [],
        error: null,
      });

      const res = await request(app).get(`/v1/insights/${validUserId}`);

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

      const res = await request(app).get(`/v1/insights/${validUserId}`);

      expect(res.status).toBe(200);
      expect(res.body.totalSessions).toBe(0);
    });

    it('returns 500 on database error', async () => {
      mockEq.mockResolvedValue({
        data: null,
        error: { message: 'Database error' },
      });

      const res = await request(app).get(`/v1/insights/${validUserId}`);

      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Database error');
    });

    it('handles sessions with null duration_seconds', async () => {
      mockEq.mockResolvedValue({
        data: [
          { duration_seconds: null, created_at: '2026-01-30T10:00:00Z' },
          { duration_seconds: 300, created_at: '2026-01-31T10:00:00Z' },
        ],
        error: null,
      });

      const res = await request(app).get(`/v1/insights/${validUserId}`);

      expect(res.status).toBe(200);
      expect(res.body.totalSeconds).toBe(300);
    });
  });
});
