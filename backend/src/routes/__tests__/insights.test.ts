import { describe, it, expect, jest, beforeEach, beforeAll, afterAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application, Request, Response, NextFunction } from 'express';

// Type definitions for mocks
type MockFn = jest.Mock<(...args: any[]) => any>;
const emptyRouter = () => express.Router();

// Mock auth middleware to inject authenticated user
const TEST_USER_ID = '550e8400-e29b-41d4-a716-446655440000';
jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: Request, _res: Response, next: NextFunction) => {
    (req as any).user = { id: TEST_USER_ID, email: 'test@example.com' };
    next();
  }),
}));

jest.unstable_mockModule('../../middleware/billingAccess.js', () => ({
  requireActivePaidAccess: jest.fn((_req: Request, _res: Response, next: NextFunction) => next()),
}));

jest.unstable_mockModule('../health.js', () => ({ healthRouter: emptyRouter() }));
jest.unstable_mockModule('../sessions.js', () => ({ sessionsRouter: emptyRouter() }));
jest.unstable_mockModule('../transcribe.js', () => ({ transcribeRouter: emptyRouter() }));
jest.unstable_mockModule('../pdf.js', () => ({ pdfRouter: emptyRouter(), ocrRouter: emptyRouter() }));
jest.unstable_mockModule('../coach.js', () => ({ coachRouter: emptyRouter() }));
jest.unstable_mockModule('../sessionLabel.js', () => ({ sessionLabelRouter: emptyRouter() }));
jest.unstable_mockModule('../coachChat.js', () => ({ coachChatRouter: emptyRouter() }));
jest.unstable_mockModule('../coachHistory.js', () => ({ coachHistoryRouter: emptyRouter() }));
jest.unstable_mockModule('../interviewQuestions.js', () => ({ interviewQuestionsRouter: emptyRouter() }));
jest.unstable_mockModule('../improvements.js', () => ({ improvementsRouter: emptyRouter() }));
jest.unstable_mockModule('../profile.js', () => ({ profileRouter: emptyRouter() }));
jest.unstable_mockModule('../billing.js', () => ({ billingRouter: emptyRouter() }));
jest.unstable_mockModule('../admin.js', () => ({ adminRouter: emptyRouter() }));
jest.unstable_mockModule('../waitlist.js', () => ({ waitlistRouter: emptyRouter() }));

// Mock supabase
const mockSelect = jest.fn() as MockFn;
const mockEq = jest.fn() as MockFn;
const mockOrder = jest.fn() as MockFn;
const mockRange = jest.fn() as MockFn;
const mockGte = jest.fn() as MockFn;
const mockLt = jest.fn() as MockFn;
const mockFrom = jest.fn() as MockFn;
const mockSupabaseClient = { from: mockFrom };

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
  getSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

const { v1Router } = await import('../index.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');
const { createSupabaseAdminClient } = await import('../../supabase.js');

const mockedCreateSupabaseAdminClient = createSupabaseAdminClient as jest.MockedFunction<typeof createSupabaseAdminClient>;

describe('Insights Routes', () => {
  let app: Application;

  beforeAll(() => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-02-07T12:00:00Z'));

    app = express();
    app.use(express.json());
    app.use('/v1', v1Router);
    app.use(errorHandler);
  });

  afterAll(() => {
    jest.useRealTimers();
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockedCreateSupabaseAdminClient.mockReturnValue(mockSupabaseClient as any);
    mockFrom.mockReturnValue({ select: mockSelect });
    mockSelect.mockReturnValue({ eq: mockEq });
    mockEq.mockReturnValue({ order: mockOrder });
    mockOrder.mockReturnValue({ range: mockRange });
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
      mockRange.mockResolvedValue({
        data: [
          { duration_seconds: 600, word_count: 600, filler_word_count: 12, created_at: '2026-01-31T10:00:00Z' },
          { duration_seconds: 300, word_count: 450, filler_word_count: 9, created_at: '2026-01-30T10:00:00Z' },
        ],
        error: null,
      });

      const res = await request(app)
        .get('/v1/insights')
        .set('Authorization', 'Bearer test-token');

      expect(res.status).toBe(200);
      expect(res.headers['cache-control']).toBe('private, no-store, max-age=0, must-revalidate');
      expect(res.body.totalSessions).toBe(2);
      expect(res.body.totalSeconds).toBe(900);
      expect(res.body.totalWords).toBe(1050);
      expect(res.body.totalFillerWords).toBe(21);
      expect(res.body.lastPracticedAt).toBe('2026-01-31T10:00:00Z');

      // SECURITY: Verify the query was filtered by the authenticated user's ID
      expect(mockEq).toHaveBeenCalledWith('user_id', TEST_USER_ID);
    });

    it('returns zeros when user has no sessions', async () => {
      mockRange.mockResolvedValue({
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
      mockRange.mockResolvedValue({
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
      mockRange.mockResolvedValue({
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
      mockRange.mockResolvedValue({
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
      mockRange.mockResolvedValue({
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

  describe('GET /v1/insights/activity', () => {
    it('returns 501 when Supabase is not configured', async () => {
      mockedCreateSupabaseAdminClient.mockReturnValue(null);

      const res = await request(app)
        .get('/v1/insights/activity')
        .set('Authorization', 'Bearer test-token');

      expect(res.status).toBe(501);
      expect(res.body.error).toContain('Backend not configured');
    });

    it('returns activity buckets and weekly session count from database data', async () => {
      mockEq.mockReturnValue({ gte: mockGte });
      mockGte.mockReturnValue({ lt: mockLt });
      mockLt.mockResolvedValue({
        data: [
          { created_at: '2026-02-01T08:00:00Z' },
          { created_at: '2026-02-01T14:00:00Z' },
          { created_at: '2026-02-05T10:00:00Z' },
          { created_at: '2026-02-05T11:00:00Z' },
          { created_at: '2026-02-06T10:00:00Z' },
        ],
        error: null,
      });

      const res = await request(app)
        .get('/v1/insights/activity')
        .set('Authorization', 'Bearer test-token');

      expect(res.status).toBe(200);
      expect(res.body.days).toBe(7);
      expect(res.body.weeklySessions).toBe(5);
      expect(res.body.streakDays).toBe(2);
      expect(res.body.timezoneOffset).toBe(0);
      expect(res.body.activity).toEqual([
        { date: '2026-02-01', sessions: 2 },
        { date: '2026-02-02', sessions: 0 },
        { date: '2026-02-03', sessions: 0 },
        { date: '2026-02-04', sessions: 0 },
        { date: '2026-02-05', sessions: 2 },
        { date: '2026-02-06', sessions: 1 },
        { date: '2026-02-07', sessions: 0 },
      ]);

      expect(mockFrom).toHaveBeenCalledWith('practice_sessions');
      expect(mockSelect).toHaveBeenCalledWith('created_at');
      expect(mockEq).toHaveBeenCalledWith('user_id', TEST_USER_ID);
      // With default timezoneOffset of 0, dates remain in UTC
      expect(mockGte).toHaveBeenCalledWith('created_at', '2025-02-07T00:00:00.000Z');
      expect(mockLt).toHaveBeenCalledWith('created_at', '2026-02-08T00:00:00.000Z');
    });

    it('supports custom days query parameter', async () => {
      mockEq.mockReturnValue({ gte: mockGte });
      mockGte.mockReturnValue({ lt: mockLt });
      mockLt.mockResolvedValue({
        data: [{ created_at: '2026-02-07T05:00:00Z' }],
        error: null,
      });

      const res = await request(app)
        .get('/v1/insights/activity?days=3')
        .set('Authorization', 'Bearer test-token');

      expect(res.status).toBe(200);
      expect(res.body.days).toBe(3);
      expect(res.body.streakDays).toBe(1);
      expect(res.body.activity).toEqual([
        { date: '2026-02-05', sessions: 0 },
        { date: '2026-02-06', sessions: 0 },
        { date: '2026-02-07', sessions: 1 },
      ]);
    });

    it('supports timezone offset parameter for local date calculations', async () => {
      mockEq.mockReturnValue({ gte: mockGte });
      mockGte.mockReturnValue({ lt: mockLt });
      mockLt.mockResolvedValue({
        data: [{ created_at: '2026-02-07T05:00:00Z' }], // 5 AM UTC
        error: null,
      });

      // Test with PST timezone offset (-480 minutes = 8 hours behind UTC)
      const res = await request(app)
        .get('/v1/insights/activity?days=3&timezoneOffset=480')
        .set('Authorization', 'Bearer test-token');

      expect(res.status).toBe(200);
      expect(res.body.days).toBe(3);
      expect(res.body.timezoneOffset).toBe(480);
      
      // With -480 offset (PST), the query should account for the timezone shift
      // 2026-02-07 12:00:00 UTC = 2026-02-06 04:00:00 PST (previous day in PST)
      // So the query range should be adjusted
    });

    it('returns 400 for invalid days query parameter', async () => {
      const res = await request(app)
        .get('/v1/insights/activity?days=0')
        .set('Authorization', 'Bearer test-token');

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid query parameters');
    });

    it('returns 400 for invalid timezone offset', async () => {
      const res = await request(app)
        .get('/v1/insights/activity?timezoneOffset=800') // Beyond valid range
        .set('Authorization', 'Bearer test-token');

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid query parameters');
    });

    it('returns 500 on database error', async () => {
      mockEq.mockReturnValue({ gte: mockGte });
      mockGte.mockReturnValue({ lt: mockLt });
      mockLt.mockResolvedValue({
        data: null,
        error: { message: 'failed' },
      });

      const res = await request(app)
        .get('/v1/insights/activity')
        .set('Authorization', 'Bearer test-token');

      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Database error');
    });
  });
});
