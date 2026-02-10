import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

// Type definitions for mocks
type MockFn = jest.Mock<(...args: any[]) => any>;

// Mock the supabase client
const mockFrom = jest.fn() as MockFn;
const mockSelect = jest.fn() as MockFn;
const mockEq = jest.fn() as MockFn;
const mockOrder = jest.fn() as MockFn;
const mockRange = jest.fn() as MockFn;
const mockGte = jest.fn() as MockFn;
const mockLte = jest.fn() as MockFn;
const mockInsert = jest.fn() as MockFn;
const mockUpdate = jest.fn() as MockFn;
const mockSingle = jest.fn() as MockFn;
const mockStorageFrom = jest.fn() as MockFn;
const mockUpload = jest.fn() as MockFn;

const mockSupabaseClient = {
  from: mockFrom,
  storage: {
    from: mockStorageFrom,
  },
};

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
  getSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

// Mock the auth middleware to inject test user
jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: any, _res: any, next: any) => {
    req.user = { id: 'test-user-id' };
    next();
  }),
}));

// Mock billing usage service
const mockGetBillingStatus = jest.fn() as MockFn;
const mockRecordUsage = jest.fn() as MockFn;
jest.unstable_mockModule('../../services/billingUsage.js', () => ({
  getBillingStatus: mockGetBillingStatus,
  recordUsage: mockRecordUsage,
}));

// Dynamic imports after mock setup
const { sessionsRouter } = await import('../sessions.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');
const { createSupabaseAdminClient } = await import('../../supabase.js');

const mockedCreateSupabaseAdminClient = createSupabaseAdminClient as jest.MockedFunction<typeof createSupabaseAdminClient>;

describe('Sessions Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/sessions', sessionsRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();

    // Reset to return the mock client by default
    mockedCreateSupabaseAdminClient.mockReturnValue(mockSupabaseClient as any);
    mockStorageFrom.mockReturnValue({ upload: mockUpload });
    mockUpload.mockResolvedValue({ error: null });
    mockGetBillingStatus.mockResolvedValue({
      entitlement: { accessLevel: 'base', isActive: true },
      limits: {
        minutes: 500,
        sessions: 75,
        chatMessages: 500,
        chatMessagesPerSession: 10,
        chatMessagesMonthlyTotal: 500,
        improvementPlansPerWeek: 1,
        improvementAnalysisRefreshesPerDay: 1,
      },
      usage: {
        minutesUsed: 0,
        sessionsUsed: 0,
        chatMessagesUsed: 0,
      },
    });
    mockRecordUsage.mockResolvedValue(undefined);
  });

  describe('GET /v1/sessions', () => {
    it('returns paginated sessions', async () => {
      // Setup the full chain for GET
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValue({ order: mockOrder });
      mockOrder.mockReturnValue({ range: mockRange });
      mockRange.mockResolvedValue({
        data: [{ id: 'session-1', mode: 'deca' }],
        error: null,
        count: 1,
      });

      const res = await request(app).get('/v1/sessions');
      expect(res.status).toBe(200);
      expect(res.body.sessions).toHaveLength(1);
      expect(res.body.total).toBe(1);
    });

    it('validates query parameters - invalid limit', async () => {
      const res = await request(app).get('/v1/sessions').query({ limit: 'invalid' });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid query parameters');
    });

    it('validates query parameters - limit too large', async () => {
      const res = await request(app).get('/v1/sessions').query({ limit: 200 });
      expect(res.status).toBe(400);
    });

    it('returns 500 when database is unavailable', async () => {
      mockedCreateSupabaseAdminClient.mockReturnValue(null);

      const res = await request(app).get('/v1/sessions');
      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Database unavailable');
    });

    it('returns 500 when query fails', async () => {
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValue({ order: mockOrder });
      mockOrder.mockReturnValue({ range: mockRange });
      mockRange.mockResolvedValue({
        data: null,
        error: { message: 'Database error' },
        count: null,
      });

      const res = await request(app).get('/v1/sessions');
      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Failed to fetch sessions');
    });

    it('returns one session by id', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValue({
        data: { id: sessionId, user_id: 'test-user-id', mode: 'deca' },
        error: null,
      });

      const res = await request(app).get(`/v1/sessions/${sessionId}`);
      expect(res.status).toBe(200);
      expect(res.body.session.id).toBe(sessionId);
    });

    it('validates session id for GET /:sessionId', async () => {
      const res = await request(app).get('/v1/sessions/not-a-uuid');
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid session ID');
    });
  });

  describe('POST /v1/sessions', () => {
    it('creates a session', async () => {
      mockFrom.mockReturnValue({ insert: mockInsert });
      mockInsert.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ single: mockSingle });
      mockSingle.mockResolvedValue({
        data: { id: 'new-id', created_at: '2026-01-30T12:00:00Z' },
        error: null,
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'deca', durationSeconds: 300 });

      expect(res.status).toBe(201);
      expect(res.body.id).toBe('new-id');
      expect(res.body.createdAt).toBe('2026-01-30T12:00:00Z');
      expect(mockRecordUsage).toHaveBeenNthCalledWith(1, 'test-user-id', 'sessions', 1);
      expect(mockRecordUsage).toHaveBeenNthCalledWith(2, 'test-user-id', 'minutes', 5);
    });

    it('validates required fields - missing mode', async () => {
      const res = await request(app).post('/v1/sessions').send({ durationSeconds: 300 });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid request body');
    });

    it('validates required fields - missing durationSeconds', async () => {
      const res = await request(app).post('/v1/sessions').send({ mode: 'deca' });
      expect(res.status).toBe(400);
    });

    it('validates required fields - empty body', async () => {
      const res = await request(app).post('/v1/sessions').send({});
      expect(res.status).toBe(400);
    });

    it('accepts optional speechStats', async () => {
      mockFrom.mockReturnValue({ insert: mockInsert });
      mockInsert.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ single: mockSingle });
      mockSingle.mockResolvedValue({
        data: { id: 'new-id', created_at: '2026-01-30T12:00:00Z' },
        error: null,
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({
          mode: 'deca',
          durationSeconds: 300,
          speechStats: {
            wordCount: 150,
            fillerWordCount: 5,
            avgWpm: 120,
          },
        });

      expect(res.status).toBe(201);
    });

    it('accepts optional interviewCluster and title', async () => {
      mockFrom.mockReturnValue({ insert: mockInsert });
      mockInsert.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ single: mockSingle });
      mockSingle.mockResolvedValue({
        data: { id: 'new-id', created_at: '2026-01-30T12:00:00Z' },
        error: null,
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({
          mode: 'jobInterviewPrep',
          durationSeconds: 300,
          interviewCluster: 'consulting',
          title: 'Consulting practice',
        });

      expect(res.status).toBe(201);
      expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({
        interview_cluster: 'consulting',
        title: 'Consulting practice',
      }));
    });

    it('returns 500 when database is unavailable', async () => {
      mockedCreateSupabaseAdminClient.mockReturnValue(null);

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'deca', durationSeconds: 300 });

      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Database unavailable');
    });

    it('returns 500 when insert fails', async () => {
      mockFrom.mockReturnValue({ insert: mockInsert });
      mockInsert.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ single: mockSingle });
      mockSingle.mockResolvedValue({
        data: null,
        error: { message: 'Insert failed' },
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'deca', durationSeconds: 300 });

      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Failed to create session');
    });

    it('creates a general presentation session for premium users', async () => {
      // Mock premium billing status
      mockGetBillingStatus.mockResolvedValue({
        entitlement: { accessLevel: 'premium', isActive: true },
        limits: {
          minutes: 1500,
          sessions: 225,
          chatMessages: 1500,
          chatMessagesPerSession: 20,
          chatMessagesMonthlyTotal: 1500,
          improvementPlansPerWeek: 3,
          improvementAnalysisRefreshesPerDay: 1,
        },
        usage: {
          minutesUsed: 0,
          sessionsUsed: 0,
          chatMessagesUsed: 0,
        },
      });

      mockFrom.mockReturnValue({ insert: mockInsert });
      mockInsert.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ single: mockSingle });
      mockSingle.mockResolvedValue({
        data: { id: 'new-id', created_at: '2026-01-30T12:00:00Z' },
        error: null,
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'generalPresentation', durationSeconds: 300 });

      expect(res.status).toBe(201);
    });

    it('rejects generalPresentation session for non-premium users', async () => {
      // Mock base billing status (not premium)
      mockGetBillingStatus.mockResolvedValue({
        entitlement: { accessLevel: 'base', isActive: true },
        limits: {
          minutes: 500,
          sessions: 75,
          chatMessages: 500,
          chatMessagesPerSession: 10,
          chatMessagesMonthlyTotal: 500,
          improvementPlansPerWeek: 1,
          improvementAnalysisRefreshesPerDay: 1,
        },
        usage: {
          minutesUsed: 0,
          sessionsUsed: 0,
          chatMessagesUsed: 0,
        },
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'generalPresentation', durationSeconds: 300 });

      expect(res.status).toBe(403);
      expect(res.body.upgradeRequired).toBe(true);
      expect(res.body.redirectTo).toBe('/app/profile');
    });

    it('rejects generalPresentation session for free users', async () => {
      // Mock no billing status (free tier)
      mockGetBillingStatus.mockResolvedValue({
        entitlement: { accessLevel: 'none', isActive: false },
        limits: {
          minutes: 0,
          sessions: 0,
          chatMessages: 0,
          chatMessagesPerSession: 0,
          chatMessagesMonthlyTotal: 0,
          improvementPlansPerWeek: 0,
          improvementAnalysisRefreshesPerDay: 0,
        },
        usage: {
          minutesUsed: 0,
          sessionsUsed: 0,
          chatMessagesUsed: 0,
        },
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'generalPresentation', durationSeconds: 300 });

      expect(res.status).toBe(403);
      expect(res.body.upgradeRequired).toBe(true);
    });

    it('allows generalPresentation session for lifetime users', async () => {
      // Mock lifetime billing status
      mockGetBillingStatus.mockResolvedValue({
        entitlement: { accessLevel: 'lifetime', isActive: true },
        limits: {
          minutes: 750,
          sessions: 115,
          chatMessages: 750,
          chatMessagesPerSession: 15,
          chatMessagesMonthlyTotal: 750,
          improvementPlansPerWeek: 2,
          improvementAnalysisRefreshesPerDay: 1,
        },
        usage: {
          minutesUsed: 0,
          sessionsUsed: 0,
          chatMessagesUsed: 0,
        },
      });

      mockFrom.mockReturnValue({ insert: mockInsert });
      mockInsert.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ single: mockSingle });
      mockSingle.mockResolvedValue({
        data: { id: 'new-id', created_at: '2026-01-30T12:00:00Z' },
        error: null,
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'generalPresentation', durationSeconds: 300 });

      expect(res.status).toBe(201);
    });

    it('rejects session creation when projected monthly minutes exceed plan limit', async () => {
      mockGetBillingStatus.mockResolvedValue({
        entitlement: { accessLevel: 'base', isActive: true },
        limits: {
          minutes: 500,
          sessions: 75,
          chatMessages: 500,
          chatMessagesPerSession: 10,
          chatMessagesMonthlyTotal: 500,
          improvementPlansPerWeek: 1,
          improvementAnalysisRefreshesPerDay: 1,
        },
        usage: {
          minutesUsed: 499,
          sessionsUsed: 10,
          chatMessagesUsed: 10,
        },
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'deca', durationSeconds: 120 });

      expect(res.status).toBe(403);
      expect(res.body.upgradeRequired).toBe(true);
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it('rejects session creation when projected monthly session count exceeds plan limit', async () => {
      mockGetBillingStatus.mockResolvedValue({
        entitlement: { accessLevel: 'base', isActive: true },
        limits: {
          minutes: 500,
          sessions: 75,
          chatMessages: 500,
          chatMessagesPerSession: 10,
          chatMessagesMonthlyTotal: 500,
          improvementPlansPerWeek: 1,
          improvementAnalysisRefreshesPerDay: 1,
        },
        usage: {
          minutesUsed: 100,
          sessionsUsed: 75,
          chatMessagesUsed: 0,
        },
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'deca', durationSeconds: 60 });

      expect(res.status).toBe(403);
      expect(res.body.upgradeRequired).toBe(true);
      expect(mockInsert).not.toHaveBeenCalled();
    });
  });

  describe('PATCH /v1/sessions/:sessionId/speech-stats', () => {
    it('updates session speech stats', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      mockFrom.mockReturnValue({ update: mockUpdate });
      mockUpdate.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockResolvedValueOnce({ error: null });

      const res = await request(app)
        .patch(`/v1/sessions/${sessionId}/speech-stats`)
        .send({
          wordCount: 100,
          fillerWordCount: 3,
          weakLanguageCount: 2,
          averageWPM: 110,
          fillerEvents: [],
          weakLanguageEvents: [],
          wpmSeries: [],
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('stores transcript when provided in speech stats patch', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      mockFrom.mockReturnValue({ update: mockUpdate });
      mockUpdate.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockResolvedValueOnce({ error: null });

      const res = await request(app)
        .patch(`/v1/sessions/${sessionId}/speech-stats`)
        .send({
          wordCount: 120,
          fillerWordCount: 4,
          weakLanguageCount: 1,
          averageWPM: 115,
          transcript: 'This is the persisted transcript text.',
          fillerEvents: [],
          weakLanguageEvents: [],
          wpmSeries: [],
        });

      expect(res.status).toBe(200);
      expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({
        transcript: 'This is the persisted transcript text.',
      }));
    });

    it('validates body for speech stats patch', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      const res = await request(app)
        .patch(`/v1/sessions/${sessionId}/speech-stats`)
        .send({ wordCount: -1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid request body');
    });
  });

  describe('POST /v1/sessions/:sessionId/video', () => {
    it('requires a video file', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      const res = await request(app).post(`/v1/sessions/${sessionId}/video`);

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('No video file provided');
    });
  });
});
