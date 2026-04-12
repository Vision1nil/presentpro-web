import { describe, it, expect, jest, beforeEach, beforeAll, afterEach } from '@jest/globals';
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
const mockCreateSignedUploadUrl = jest.fn() as MockFn;
const mockList = jest.fn() as MockFn;
const mockRecordUsageCostEvent = jest.fn() as MockFn;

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

// Mock rate limiters
const mockVideoUploadLimiter = jest.fn((req: any, _res: any, next: any) => next());
jest.unstable_mockModule('../../middleware/rateLimit.js', () => ({
  transcriptCheckpointLimiter: jest.fn((req: any, _res: any, next: any) => next()),
  videoUploadLimiter: mockVideoUploadLimiter,
}));

// Mock billing usage service
const mockGetBillingStatus = jest.fn() as MockFn;
const mockReserveMonthlyUsageWithinLimits = jest.fn() as MockFn;
const mockReleaseMonthlyUsageReservation = jest.fn() as MockFn;
jest.unstable_mockModule('../../services/billingUsage.js', () => ({
  getBillingStatus: mockGetBillingStatus,
  reserveMonthlyUsageWithinLimits: mockReserveMonthlyUsageWithinLimits,
  releaseMonthlyUsageReservation: mockReleaseMonthlyUsageReservation,
}));

jest.unstable_mockModule('../../services/usageCostEvents.js', () => ({
  recordUsageCostEvent: mockRecordUsageCostEvent,
}));

// Dynamic imports after mock setup
const { sessionsRouter } = await import('../sessions.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');
const { createSupabaseAdminClient } = await import('../../supabase.js');

const mockedCreateSupabaseAdminClient = createSupabaseAdminClient as jest.MockedFunction<typeof createSupabaseAdminClient>;

describe('Sessions Routes', () => {
  let app: Application;
  let dateNowSpy: jest.SpiedFunction<typeof Date.now> | null;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/sessions', sessionsRouter);
    app.use('/v1/demo/sessions', sessionsRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    dateNowSpy = null;

    mockFrom.mockReset();
    mockSelect.mockReset();
    mockEq.mockReset();
    mockOrder.mockReset();
    mockRange.mockReset();
    mockGte.mockReset();
    mockLte.mockReset();
    mockInsert.mockReset();
    mockUpdate.mockReset();
    mockSingle.mockReset();
    mockStorageFrom.mockReset();
    mockUpload.mockReset();
    mockCreateSignedUploadUrl.mockReset();
    mockList.mockReset();
    mockGetBillingStatus.mockReset();
    mockReserveMonthlyUsageWithinLimits.mockReset();
    mockReleaseMonthlyUsageReservation.mockReset();
    mockRecordUsageCostEvent.mockReset();
    mockedCreateSupabaseAdminClient.mockReset();

    // Reset to return the mock client by default
    mockedCreateSupabaseAdminClient.mockReturnValue(mockSupabaseClient as any);
    mockStorageFrom.mockReturnValue({
      upload: mockUpload,
      createSignedUploadUrl: mockCreateSignedUploadUrl,
      list: mockList,
    });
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
    mockReserveMonthlyUsageWithinLimits.mockResolvedValue({
      reserved: true,
      periodStart: '2026-01-01',
    });
    mockReleaseMonthlyUsageReservation.mockResolvedValue(undefined);
    mockRecordUsageCostEvent.mockResolvedValue(undefined);
  });

  afterEach(() => {
    dateNowSpy?.mockRestore();
  });

  const issueSessionStartProof = async (
    mode: 'jobInterviewPrep' | 'deca' | 'generalPresentation' = 'deca'
  ) => {
    const provisionalSessionId = '550e8400-e29b-41d4-a716-446655440000';
    const startInsert = jest.fn() as MockFn;
    const startSelect = jest.fn() as MockFn;
    const startSingle = jest.fn() as MockFn;
    startSingle.mockResolvedValue({
      data: { id: provisionalSessionId, created_at: '2026-01-30T12:00:00Z' },
      error: null,
    });
    startSelect.mockReturnValue({ single: startSingle });
    startInsert.mockReturnValue({ select: startSelect });
    mockFrom.mockReturnValueOnce({ insert: startInsert });

    const startRes = await request(app)
      .post('/v1/sessions/start')
      .send({ mode });
    expect(startRes.status).toBe(201);
    expect(typeof startRes.body.sessionId).toBe('string');
    expect(typeof startRes.body.sessionStartProof).toBe('string');
    return startRes.body.sessionStartProof as string;
  };

  const mockSessionFinalizeUpdate = (result: { data: unknown; error: unknown }) => {
    mockFrom.mockReturnValueOnce({ update: mockUpdate });
    mockUpdate.mockReturnValueOnce({ eq: mockEq });
    mockEq.mockReturnValueOnce({ eq: mockEq });
    mockEq.mockReturnValueOnce({ select: mockSelect });
    mockSelect.mockReturnValueOnce({ single: mockSingle });
    mockSingle.mockResolvedValueOnce(result);
  };

  describe('GET /v1/sessions', () => {
    it('returns paginated sessions', async () => {
      // Setup the full chain for GET
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq
        .mockReturnValueOnce({ eq: mockEq })
        .mockReturnValueOnce({ order: mockOrder });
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
      expect(mockEq).toHaveBeenNthCalledWith(1, 'user_id', 'test-user-id');
      expect(mockEq).toHaveBeenNthCalledWith(2, 'is_demo', false);
    });

    it('filters demo sessions out of the regular sessions history list', async () => {
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq
        .mockReturnValueOnce({ eq: mockEq })
        .mockReturnValueOnce({ order: mockOrder });
      mockOrder.mockReturnValue({ range: mockRange });
      mockRange.mockResolvedValue({
        data: [{ id: 'session-paid', mode: 'deca', is_demo: false }],
        error: null,
        count: 1,
      });

      const res = await request(app).get('/v1/sessions');
      expect(res.status).toBe(200);
      expect(res.body.sessions).toEqual([
        expect.objectContaining({ id: 'session-paid', is_demo: false }),
      ]);
      expect(res.body.total).toBe(1);
      expect(mockEq).toHaveBeenNthCalledWith(2, 'is_demo', false);
    });

    it('blocks paid users from the demo sessions list route', async () => {
      const res = await request(app).get('/v1/demo/sessions');
      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Demo access is only available for unpaid accounts');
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
      mockEq
        .mockReturnValueOnce({ eq: mockEq })
        .mockReturnValueOnce({ order: mockOrder });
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

    it('returns 404 for a demo session on the regular session detail route', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValue({
        data: { id: sessionId, user_id: 'test-user-id', mode: 'deca', is_demo: true },
        error: null,
      });

      const res = await request(app).get(`/v1/sessions/${sessionId}`);
      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Session not found');
    });

    it('returns 404 for a non-demo session on the demo session detail route', async () => {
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

      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValue({
        data: { id: sessionId, user_id: 'test-user-id', mode: 'deca', is_demo: false },
        error: null,
      });

      const res = await request(app).get(`/v1/demo/sessions/${sessionId}`);
      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Session not found');
    });

    it('validates session id for GET /:sessionId', async () => {
      const res = await request(app).get('/v1/sessions/not-a-uuid');
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid session ID');
    });
  });

  describe('POST /v1/sessions/start', () => {
    it('returns a signed session start proof', async () => {
      const startInsert = jest.fn() as MockFn;
      const startSelect = jest.fn() as MockFn;
      const startSingle = jest.fn() as MockFn;
      startSingle.mockResolvedValue({
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          created_at: '2026-01-30T12:00:00Z',
        },
        error: null,
      });
      startSelect.mockReturnValue({ single: startSingle });
      startInsert.mockReturnValue({ select: startSelect });
      mockFrom.mockReturnValueOnce({ insert: startInsert });

      const res = await request(app)
        .post('/v1/sessions/start')
        .send({ mode: 'deca' });

      expect(res.status).toBe(201);
      expect(typeof res.body.sessionId).toBe('string');
      expect(typeof res.body.sessionStartProof).toBe('string');
      expect(typeof res.body.startedAt).toBe('string');
    });

    it('persists team roleplay flags on provisional session creation', async () => {
      const startInsert = jest.fn() as MockFn;
      const startSelect = jest.fn() as MockFn;
      const startSingle = jest.fn() as MockFn;
      startSingle.mockResolvedValue({
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          created_at: '2026-01-30T12:00:00Z',
        },
        error: null,
      });
      startSelect.mockReturnValue({ single: startSingle });
      startInsert.mockReturnValue({ select: startSelect });
      mockFrom.mockReturnValueOnce({ insert: startInsert });

      const res = await request(app)
        .post('/v1/sessions/start')
        .send({ mode: 'deca', isTeamRoleplay: true, expectedSpeakerCount: 2 });

      expect(res.status).toBe(201);
      expect(startInsert).toHaveBeenCalledWith(expect.objectContaining({
        is_team_roleplay: true,
        expected_speaker_count: 2,
      }));
    });

    it('ignores team roleplay flags for non-DECA provisional sessions', async () => {
      const startInsert = jest.fn() as MockFn;
      const startSelect = jest.fn() as MockFn;
      const startSingle = jest.fn() as MockFn;
      startSingle.mockResolvedValue({
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          created_at: '2026-01-30T12:00:00Z',
        },
        error: null,
      });
      startSelect.mockReturnValue({ single: startSingle });
      startInsert.mockReturnValue({ select: startSelect });
      mockFrom.mockReturnValueOnce({ insert: startInsert });

      const res = await request(app)
        .post('/v1/sessions/start')
        .send({ mode: 'jobInterviewPrep', isTeamRoleplay: true, expectedSpeakerCount: 2 });

      expect(res.status).toBe(201);
      expect(startInsert).toHaveBeenCalledWith(expect.objectContaining({
        is_team_roleplay: false,
        expected_speaker_count: null,
      }));
    });

    it('validates request body', async () => {
      const res = await request(app)
        .post('/v1/sessions/start')
        .send({ mode: 'invalid' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid request body');
    });

    it('rejects generalPresentation for non-premium users', async () => {
      const res = await request(app)
        .post('/v1/sessions/start')
        .send({ mode: 'generalPresentation' });

      expect(res.status).toBe(403);
      expect(res.body.upgradeRequired).toBe(true);
      expect(res.body.redirectTo).toBe('/app/profile');
    });

    it('rejects demo session start for paid users', async () => {
      const res = await request(app)
        .post('/v1/sessions/start')
        .send({ mode: 'deca', isDemo: true });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Demo access is only available for unpaid accounts');
    });

    it('rejects demo session start when demo was already completed', async () => {
      mockGetBillingStatus.mockResolvedValueOnce({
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

      // Mock profile demo state lookup.
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ maybeSingle: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: {
          demo_status: 'completed',
          demo_session_id: '123e4567-e89b-12d3-a456-426614174000',
        },
        error: null,
      });

      const res = await request(app)
        .post('/v1/sessions/start')
        .send({ mode: 'deca', isDemo: true });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Demo session has already been completed for this account');
    });

    it('allows an unpaid eligible user to start a demo session from the demo mount', async () => {
      mockGetBillingStatus.mockResolvedValue({
        entitlement: { accessLevel: 'none', isActive: false, planCode: 'none' },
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

      const profileSelect = jest.fn() as MockFn;
      const profileEq = jest.fn() as MockFn;
      const profileMaybeSingle = jest.fn() as MockFn;
      profileMaybeSingle.mockResolvedValue({
        data: {
          id: 'test-user-id',
          demo_status: 'eligible',
          demo_session_id: null,
        },
        error: null,
      });
      profileEq.mockReturnValue({ maybeSingle: profileMaybeSingle });
      profileSelect.mockReturnValue({ eq: profileEq });

      const existingDemoSessionsSelect = jest.fn() as MockFn;
      const existingDemoSessionsEqUser = jest.fn() as MockFn;
      const existingDemoSessionsEqDemo = jest.fn() as MockFn;
      const existingDemoSessionsOrder = jest.fn() as MockFn;
      const existingDemoSessionsLimit = jest.fn() as MockFn;
      existingDemoSessionsLimit.mockResolvedValue({
        data: [],
        error: null,
      });
      existingDemoSessionsOrder.mockReturnValue({ limit: existingDemoSessionsLimit });
      existingDemoSessionsEqDemo.mockReturnValue({ order: existingDemoSessionsOrder });
      existingDemoSessionsEqUser.mockReturnValue({ eq: existingDemoSessionsEqDemo });
      existingDemoSessionsSelect.mockReturnValue({ eq: existingDemoSessionsEqUser });

      const claimSelect = jest.fn() as MockFn;
      const claimMaybeSingle = jest.fn() as MockFn;
      const claimEqDemoStatus = jest.fn() as MockFn;
      const claimEqId = jest.fn() as MockFn;
      claimMaybeSingle.mockResolvedValue({
        data: { id: 'test-user-id' },
        error: null,
      });
      claimSelect.mockReturnValue({ maybeSingle: claimMaybeSingle });
      claimEqDemoStatus.mockReturnValue({ select: claimSelect });
      claimEqId.mockReturnValue({ eq: claimEqDemoStatus });
      const claimUpdate = jest.fn() as MockFn;
      claimUpdate.mockReturnValue({ eq: claimEqId });

      const startInsert = jest.fn() as MockFn;
      const startSelect = jest.fn() as MockFn;
      const startSingle = jest.fn() as MockFn;
      startSingle.mockResolvedValue({
        data: { id: '550e8400-e29b-41d4-a716-446655440000', created_at: '2026-01-30T12:00:00Z' },
        error: null,
      });
      startSelect.mockReturnValue({ single: startSingle });
      startInsert.mockReturnValue({ select: startSelect });

      const profileAttachSelect = jest.fn() as MockFn;
      const profileAttachMaybeSingle = jest.fn() as MockFn;
      const profileAttachEqStartedAt = jest.fn() as MockFn;
      const profileAttachIsSessionId = jest.fn() as MockFn;
      const profileAttachEqDemoStatus = jest.fn() as MockFn;
      const profileAttachEqId = jest.fn() as MockFn;
      profileAttachMaybeSingle.mockResolvedValue({
        data: { id: 'test-user-id' },
        error: null,
      });
      profileAttachSelect.mockReturnValue({ maybeSingle: profileAttachMaybeSingle });
      profileAttachEqStartedAt.mockReturnValue({ select: profileAttachSelect });
      profileAttachIsSessionId.mockReturnValue({ eq: profileAttachEqStartedAt });
      profileAttachEqDemoStatus.mockReturnValue({ is: profileAttachIsSessionId });
      profileAttachEqId.mockReturnValue({ eq: profileAttachEqDemoStatus });
      const profileAttachUpdate = jest.fn() as MockFn;
      profileAttachUpdate.mockReturnValue({ eq: profileAttachEqId });

      mockFrom
        .mockReturnValueOnce({ select: profileSelect })
        .mockReturnValueOnce({ select: existingDemoSessionsSelect })
        .mockReturnValueOnce({ update: claimUpdate })
        .mockReturnValueOnce({ insert: startInsert })
        .mockReturnValueOnce({ update: profileAttachUpdate });

      const res = await request(app)
        .post('/v1/demo/sessions/start')
        .send({ mode: 'deca', origin: 'demo' });

      expect(res.status).toBe(201);
      expect(typeof res.body.sessionStartProof).toBe('string');
      expect(startInsert).toHaveBeenCalledWith(expect.objectContaining({
        user_id: 'test-user-id',
        mode: 'deca',
        is_demo: true,
      }));
      expect(claimUpdate).toHaveBeenCalled();
      expect(profileAttachUpdate).toHaveBeenCalled();
    });

    it('rejects starting a demo session when a demo row already exists even if profile state looks eligible', async () => {
      mockGetBillingStatus.mockResolvedValue({
        entitlement: { accessLevel: 'none', isActive: false, planCode: 'none' },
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

      const profileSelect = jest.fn() as MockFn;
      const profileEq = jest.fn() as MockFn;
      const profileMaybeSingle = jest.fn() as MockFn;
      profileMaybeSingle.mockResolvedValue({
        data: {
          id: 'test-user-id',
          demo_status: 'eligible',
          demo_session_id: null,
        },
        error: null,
      });
      profileEq.mockReturnValue({ maybeSingle: profileMaybeSingle });
      profileSelect.mockReturnValue({ eq: profileEq });

      const existingSessionSelect = jest.fn() as MockFn;
      const existingSessionEqUser = jest.fn() as MockFn;
      const existingSessionEqDemo = jest.fn() as MockFn;
      const existingSessionOrder = jest.fn() as MockFn;
      const existingSessionLimit = jest.fn() as MockFn;
      existingSessionLimit.mockResolvedValue({
        data: [
          {
            id: '550e8400-e29b-41d4-a716-446655440000',
            is_demo: true,
            mode: 'deca',
          },
        ],
        error: null,
      });
      existingSessionOrder.mockReturnValue({ limit: existingSessionLimit });
      existingSessionEqDemo.mockReturnValue({ order: existingSessionOrder });
      existingSessionEqUser.mockReturnValue({ eq: existingSessionEqDemo });
      existingSessionSelect.mockReturnValue({ eq: existingSessionEqUser });

      mockFrom
        .mockReturnValueOnce({ select: profileSelect })
        .mockReturnValueOnce({ select: existingSessionSelect });

      const res = await request(app)
        .post('/v1/demo/sessions/start')
        .send({ mode: 'deca', origin: 'demo' });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Demo session already in progress for this account');
      expect(res.body.existingSessionId).toBe('550e8400-e29b-41d4-a716-446655440000');
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it('rejects starting a second demo session once one has already been completed', async () => {
      mockGetBillingStatus.mockResolvedValue({
        entitlement: { accessLevel: 'none', isActive: false, planCode: 'none' },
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

      const profileSelect = jest.fn() as MockFn;
      const profileEq = jest.fn() as MockFn;
      const profileMaybeSingle = jest.fn() as MockFn;
      profileMaybeSingle.mockResolvedValue({
        data: {
          id: 'test-user-id',
          demo_status: 'completed',
          demo_session_id: '550e8400-e29b-41d4-a716-446655440000',
        },
        error: null,
      });
      profileEq.mockReturnValue({ maybeSingle: profileMaybeSingle });
      profileSelect.mockReturnValue({ eq: profileEq });
      mockFrom.mockReturnValueOnce({ select: profileSelect });

      const res = await request(app)
        .post('/v1/demo/sessions/start')
        .send({ mode: 'deca', origin: 'demo' });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Demo already used');
      expect(res.body.demoStatus).toBe('completed');
    });

    it('does not reset an in-progress demo when the requested mode does not match the existing demo session', async () => {
      mockGetBillingStatus.mockResolvedValue({
        entitlement: { accessLevel: 'none', isActive: false, planCode: 'none' },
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

      const profileSelect = jest.fn() as MockFn;
      const profileEq = jest.fn() as MockFn;
      const profileMaybeSingle = jest.fn() as MockFn;
      profileMaybeSingle.mockResolvedValue({
        data: {
          id: 'test-user-id',
          demo_status: 'in_progress',
          demo_session_id: '550e8400-e29b-41d4-a716-446655440000',
        },
        error: null,
      });
      profileEq.mockReturnValue({ maybeSingle: profileMaybeSingle });
      profileSelect.mockReturnValue({ eq: profileEq });

      const sessionSelect = jest.fn() as MockFn;
      const sessionEqId = jest.fn() as MockFn;
      const sessionEqUser = jest.fn() as MockFn;
      const sessionSingle = jest.fn() as MockFn;
      sessionSingle.mockResolvedValue({
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          is_demo: true,
          mode: 'jobInterviewPrep',
        },
        error: null,
      });
      sessionEqUser.mockReturnValue({ single: sessionSingle });
      sessionEqId.mockReturnValue({ eq: sessionEqUser });
      sessionSelect.mockReturnValue({ eq: sessionEqId });

      mockFrom
        .mockReturnValueOnce({ select: profileSelect })
        .mockReturnValueOnce({ select: sessionSelect });

      const res = await request(app)
        .post('/v1/demo/sessions/start')
        .send({ mode: 'deca', origin: 'demo' });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Demo session already in progress for this account');
      expect(res.body.demoStatus).toBe('in_progress');
      expect(mockUpdate).not.toHaveBeenCalled();
    });
  });

  describe('POST /v1/sessions', () => {
    it('creates a session', async () => {
      const startMs = Date.parse('2026-01-30T12:00:00Z');
      dateNowSpy = jest.spyOn(Date, 'now');
      dateNowSpy.mockReturnValue(startMs);
      const sessionStartProof = await issueSessionStartProof('deca');

      dateNowSpy.mockReturnValue(startMs + 300_000); // 5 minutes later
      mockSessionFinalizeUpdate({
        data: { id: 'new-id', created_at: '2026-01-30T12:00:00Z' },
        error: null,
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'deca', sessionStartProof, durationSeconds: 0 });

      expect(res.status).toBe(201);
      expect(res.body.id).toBe('new-id');
      expect(res.body.createdAt).toBe('2026-01-30T12:00:00Z');
      expect(mockReserveMonthlyUsageWithinLimits).toHaveBeenCalledWith(
        'test-user-id',
        5,
        1,
        500,
        75
      );
      expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({
        duration_seconds: 300,
      }));
      expect(mockReleaseMonthlyUsageReservation).not.toHaveBeenCalled();
    });

    it('treats finalize as demo when lifecycle session is marked demo even without isDemo flag', async () => {
      const startMs = Date.parse('2026-01-30T12:00:00Z');
      dateNowSpy = jest.spyOn(Date, 'now');
      dateNowSpy.mockReturnValue(startMs);
      const sessionStartProof = await issueSessionStartProof('deca');

      mockGetBillingStatus.mockResolvedValue({
        entitlement: { accessLevel: 'none', isActive: false, planCode: 'none' },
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

      const lifecycleSelect = jest.fn() as MockFn;
      const lifecycleEq = jest.fn() as MockFn;
      const lifecycleSingle = jest.fn() as MockFn;
      lifecycleSingle.mockResolvedValue({
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          is_demo: true,
          demo_retention_expires_at: '2026-05-30T12:00:00.000Z',
        },
        error: null,
      });
      lifecycleEq.mockReturnValueOnce({ eq: lifecycleEq });
      lifecycleEq.mockReturnValueOnce({ single: lifecycleSingle });
      lifecycleSelect.mockReturnValue({ eq: lifecycleEq });

      const profileSelect = jest.fn() as MockFn;
      const profileEq = jest.fn() as MockFn;
      const profileMaybeSingle = jest.fn() as MockFn;
      profileMaybeSingle.mockResolvedValue({
        data: {
          demo_status: 'in_progress',
          demo_session_id: '550e8400-e29b-41d4-a716-446655440000',
          demo_started_at: '2026-01-30T12:00:00.000Z',
          demo_completed_at: null,
          demo_expires_at: '2026-05-30T12:00:00.000Z',
        },
        error: null,
      });
      profileEq.mockReturnValue({ maybeSingle: profileMaybeSingle });
      profileSelect.mockReturnValue({ eq: profileEq });

      mockFrom
        .mockReturnValueOnce({ select: lifecycleSelect })
        .mockReturnValueOnce({ select: profileSelect });
      mockSessionFinalizeUpdate({
        data: { id: 'new-id', created_at: '2026-01-30T12:00:00Z' },
        error: null,
      });

      const profileUpdate = jest.fn() as MockFn;
      const profileUpdateEq = jest.fn() as MockFn;
      profileUpdateEq.mockResolvedValue({ error: null });
      profileUpdate.mockReturnValue({ eq: profileUpdateEq });
      mockFrom.mockReturnValueOnce({ update: profileUpdate });

      dateNowSpy.mockReturnValue(startMs + 60_000);

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'deca', sessionStartProof, durationSeconds: 60 });

      expect(res.status).toBe(201);
      expect(mockReserveMonthlyUsageWithinLimits).not.toHaveBeenCalled();
      expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({
        is_demo: true,
      }));
      expect(profileUpdate).toHaveBeenCalled();
    });

    it('rejects demo finalize when the proof session is no longer the active demo session', async () => {
      const startMs = Date.parse('2026-01-30T12:00:00Z');
      dateNowSpy = jest.spyOn(Date, 'now');
      dateNowSpy.mockReturnValue(startMs);
      const sessionStartProof = await issueSessionStartProof('deca');

      mockGetBillingStatus.mockResolvedValue({
        entitlement: { accessLevel: 'none', isActive: false, planCode: 'none' },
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

      const lifecycleSelect = jest.fn() as MockFn;
      const lifecycleEq = jest.fn() as MockFn;
      const lifecycleSingle = jest.fn() as MockFn;
      lifecycleSingle.mockResolvedValue({
        data: {
          id: '550e8400-e29b-41d4-a716-446655440000',
          is_demo: true,
          demo_retention_expires_at: '2026-05-30T12:00:00.000Z',
        },
        error: null,
      });
      lifecycleEq.mockReturnValueOnce({ eq: lifecycleEq });
      lifecycleEq.mockReturnValueOnce({ single: lifecycleSingle });
      lifecycleSelect.mockReturnValue({ eq: lifecycleEq });

      const profileSelect = jest.fn() as MockFn;
      const profileEq = jest.fn() as MockFn;
      const profileMaybeSingle = jest.fn() as MockFn;
      profileMaybeSingle.mockResolvedValue({
        data: {
          demo_status: 'in_progress',
          demo_session_id: '11111111-1111-4111-8111-111111111111',
          demo_started_at: '2026-01-30T12:00:00.000Z',
          demo_completed_at: null,
          demo_expires_at: '2026-05-30T12:00:00.000Z',
        },
        error: null,
      });
      profileEq.mockReturnValue({ maybeSingle: profileMaybeSingle });
      profileSelect.mockReturnValue({ eq: profileEq });

      mockFrom
        .mockReturnValueOnce({ select: lifecycleSelect })
        .mockReturnValueOnce({ select: profileSelect });

      dateNowSpy.mockReturnValue(startMs + 60_000);

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'deca', isDemo: true, sessionStartProof, durationSeconds: 60 });

      expect(res.status).toBe(409);
      expect(res.body.error).toBe('Invalid demo session lifecycle');
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it('validates required fields - missing mode', async () => {
      const sessionStartProof = await issueSessionStartProof('deca');
      const res = await request(app).post('/v1/sessions').send({
        sessionStartProof,
        durationSeconds: 300,
      });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid request body');
    });

    it('validates required fields - missing sessionStartProof', async () => {
      const res = await request(app).post('/v1/sessions').send({ mode: 'deca', durationSeconds: 300 });
      expect(res.status).toBe(400);
    });

    it('validates required fields - empty body', async () => {
      const res = await request(app).post('/v1/sessions').send({});
      expect(res.status).toBe(400);
    });

    it('accepts optional speechStats', async () => {
      const sessionStartProof = await issueSessionStartProof('deca');
      mockSessionFinalizeUpdate({
        data: { id: 'new-id', created_at: '2026-01-30T12:00:00Z' },
        error: null,
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({
          mode: 'deca',
          sessionStartProof,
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
      const sessionStartProof = await issueSessionStartProof('jobInterviewPrep');
      mockSessionFinalizeUpdate({
        data: { id: 'new-id', created_at: '2026-01-30T12:00:00Z' },
        error: null,
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({
          mode: 'jobInterviewPrep',
          sessionStartProof,
          durationSeconds: 300,
          interviewCluster: 'consulting',
          title: 'Consulting practice',
        });

      expect(res.status).toBe(201);
      expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({
        interview_cluster: 'consulting',
        title: 'Consulting practice',
      }));
    });

    it('persists team roleplay flags on session creation', async () => {
      const sessionStartProof = await issueSessionStartProof('deca');
      mockSessionFinalizeUpdate({
        data: { id: 'new-id', created_at: '2026-01-30T12:00:00Z' },
        error: null,
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({
          mode: 'deca',
          sessionStartProof,
          durationSeconds: 600,
          decaCluster: 'marketing',
          isTeamRoleplay: true,
          expectedSpeakerCount: 2,
        });

      expect(res.status).toBe(201);
      expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({
        is_team_roleplay: true,
        expected_speaker_count: 2,
      }));
    });

    it('ignores team roleplay flags for non-DECA session creation', async () => {
      const sessionStartProof = await issueSessionStartProof('jobInterviewPrep');
      mockSessionFinalizeUpdate({
        data: { id: 'new-id', created_at: '2026-01-30T12:00:00Z' },
        error: null,
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({
          mode: 'jobInterviewPrep',
          sessionStartProof,
          durationSeconds: 600,
          interviewCluster: 'general',
          isTeamRoleplay: true,
          expectedSpeakerCount: 2,
        });

      expect(res.status).toBe(201);
      expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({
        is_team_roleplay: false,
        expected_speaker_count: null,
      }));
    });

    it('returns 500 when database is unavailable', async () => {
      const sessionStartProof = await issueSessionStartProof('deca');
      mockedCreateSupabaseAdminClient.mockReturnValue(null);

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'deca', sessionStartProof, durationSeconds: 300 });

      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Database unavailable');
    });

    it('returns 500 when finalize update fails', async () => {
      const startMs = Date.parse('2026-01-30T12:00:00Z');
      dateNowSpy = jest.spyOn(Date, 'now');
      dateNowSpy.mockReturnValue(startMs);
      const sessionStartProof = await issueSessionStartProof('deca');

      dateNowSpy.mockReturnValue(startMs + 300_000);
      mockSessionFinalizeUpdate({
        data: null,
        error: { message: 'Insert failed' },
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'deca', sessionStartProof, durationSeconds: 300 });

      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Failed to create session');
      expect(mockReleaseMonthlyUsageReservation).toHaveBeenCalledWith('test-user-id', 5, 1, '2026-01-01');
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

      const sessionStartProof = await issueSessionStartProof('generalPresentation');
      mockSessionFinalizeUpdate({
        data: { id: 'new-id', created_at: '2026-01-30T12:00:00Z' },
        error: null,
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'generalPresentation', sessionStartProof, durationSeconds: 300 });

      expect(res.status).toBe(201);
    });

    it('rejects generalPresentation finalize when entitlement is revoked mid-session', async () => {
      mockGetBillingStatus
        .mockResolvedValueOnce({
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
        })
        .mockResolvedValueOnce({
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

      const sessionStartProof = await issueSessionStartProof('generalPresentation');

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'generalPresentation', sessionStartProof, durationSeconds: 300 });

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

      const sessionStartProof = await issueSessionStartProof('generalPresentation');
      mockSessionFinalizeUpdate({
        data: { id: 'new-id', created_at: '2026-01-30T12:00:00Z' },
        error: null,
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'generalPresentation', sessionStartProof, durationSeconds: 300 });

      expect(res.status).toBe(201);
    });

    it('rejects session creation when monthly usage reservation is denied', async () => {
      const sessionStartProof = await issueSessionStartProof('deca');
      mockReserveMonthlyUsageWithinLimits.mockResolvedValue({
        reserved: false,
        periodStart: '2026-01-01',
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'deca', sessionStartProof, durationSeconds: 120 });

      expect(res.status).toBe(403);
      expect(res.body.upgradeRequired).toBe(true);
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it('returns 500 when usage reservation fails with a service error', async () => {
      const sessionStartProof = await issueSessionStartProof('deca');
      mockReserveMonthlyUsageWithinLimits.mockRejectedValue(new Error('rpc failed'));

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'deca', sessionStartProof, durationSeconds: 60 });

      expect(res.status).toBe(500);
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it('rejects finalize when sessionStartProof is invalid', async () => {
      const res = await request(app)
        .post('/v1/sessions')
        .send({
          mode: 'deca',
          sessionStartProof: 'invalid-proof',
          durationSeconds: 60,
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid session start proof');
      expect(mockUpdate).not.toHaveBeenCalled();
    });
  });

  describe('PATCH /v1/sessions/:sessionId/speech-stats', () => {
    it('updates session speech stats', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      mockFrom
        .mockReturnValueOnce({ select: mockSelect })
        .mockReturnValueOnce({ update: mockUpdate });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, is_demo: false },
        error: null,
      });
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
      mockFrom
        .mockReturnValueOnce({ select: mockSelect })
        .mockReturnValueOnce({ update: mockUpdate });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, is_demo: false },
        error: null,
      });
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

    it('rejects non-demo sessions on the demo speech stats route', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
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

      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id', is_demo: false },
        error: null,
      });

      const res = await request(app)
        .patch(`/v1/demo/sessions/${sessionId}/speech-stats`)
        .send({
          wordCount: 100,
          fillerWordCount: 3,
          weakLanguageCount: 2,
          averageWPM: 110,
          fillerEvents: [],
          weakLanguageEvents: [],
          wpmSeries: [],
        });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Session not found');
    });
  });

  describe('POST /v1/sessions/:sessionId/video', () => {
    it('applies videoUploadLimiter middleware', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      mockVideoUploadLimiter.mockClear();

      const res = await request(app).post(`/v1/sessions/${sessionId}/video`);

      expect(mockVideoUploadLimiter).toHaveBeenCalled();
    });

    it('requires a video file', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      const res = await request(app).post(`/v1/sessions/${sessionId}/video`);

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('No video file provided');
    });

    it('retries transient storage upload failures before succeeding', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';

      // Mock session ownership check
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id' },
        error: null,
      });

      mockUpload
        .mockResolvedValueOnce({
          error: {
            message: 'fetch failed',
            originalError: { code: 'EPIPE' },
          },
        })
        .mockResolvedValueOnce({ error: null });

      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/video`)
        .attach('video', Buffer.from('fake-video-bytes'), {
          filename: 'recording.webm',
          contentType: 'video/webm',
        });

      expect(res.status).toBe(201);
      expect(mockUpload).toHaveBeenCalledTimes(2);
    });
  });

  describe('POST /v1/sessions/:sessionId/transcript-checkpoint', () => {
    const mockOrderCheckpoints = jest.fn() as MockFn;
    const mockLimitCheckpoints = jest.fn() as MockFn;

    beforeEach(() => {
      // Setup chain for checking existing checkpoints (for monotonic validation)
      mockOrderCheckpoints.mockReturnValue({ limit: mockLimitCheckpoints });
      mockLimitCheckpoints.mockResolvedValue({
        data: [],
        error: null,
      });
    });

    it('accepts monotonic checkpoint deltas for owned session (200, returns acceptedSequence)', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      
      // Mock session ownership check
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id' },
        error: null,
      });

      // Mock checking existing checkpoints (none exist)
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ order: mockOrderCheckpoints });

      // Mock insert
      mockFrom.mockReturnValueOnce({ insert: mockInsert });
      mockInsert.mockResolvedValueOnce({ error: null });

      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-checkpoint`)
        .send({
          sequence: 1,
          baseOffset: 0,
          deltaText: 'Hello world',
          isFinalFlush: false,
        });

      expect(res.status).toBe(200);
      expect(res.body.acceptedSequence).toBe(1);
    });

    it('treats duplicate/stale sequence as idempotent success', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      
      // Mock session ownership check
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id' },
        error: null,
      });

      // Mock checking existing checkpoints - one exists with sequence 5
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ order: mockOrderCheckpoints });
      mockLimitCheckpoints.mockResolvedValueOnce({
        data: [{ sequence: 5 }],
        error: null,
      });

      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-checkpoint`)
        .send({
          sequence: 3, // Less than last accepted (5)
          baseOffset: 100,
          deltaText: 'More text',
          isFinalFlush: false,
        });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ acceptedSequence: 5 });
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it('rejects stale baseOffset when sequence is new, returning latest accepted sequence', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';

      // Mock session ownership check
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id' },
        error: null,
      });

      // Mock checking existing checkpoints - one exists with sequence 5
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ order: mockOrderCheckpoints });
      mockLimitCheckpoints.mockResolvedValueOnce({
        data: [{ sequence: 5 }],
        error: null,
      });

      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-checkpoint`)
        .send({
          sequence: 6,
          baseOffset: 3, // stale: expected 5
          deltaText: 'More text',
          isFinalFlush: false,
        });

      expect(res.status).toBe(409);
      expect(res.body.error).toContain('base offset');
      expect(res.body.acceptedSequence).toBe(5);
      expect(mockInsert).not.toHaveBeenCalled();
    });

    it('rejects for non-owned session (403/404)', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      
      // Mock session ownership check - session not found (different user)
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: null,
        error: { message: 'Not found' },
      });

      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-checkpoint`)
        .send({
          sequence: 1,
          baseOffset: 0,
          deltaText: 'Hello world',
          isFinalFlush: false,
        });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Session not found');
    });

    it('validates input (400 for invalid body fields)', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';

      // Test missing required field
      const res1 = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-checkpoint`)
        .send({
          sequence: 1,
          // missing baseOffset
          deltaText: 'Hello',
          isFinalFlush: false,
        });
      expect(res1.status).toBe(400);

      // Test invalid sequence (must be >= 1)
      const res2 = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-checkpoint`)
        .send({
          sequence: 0,
          baseOffset: 0,
          deltaText: 'Hello',
          isFinalFlush: false,
        });
      expect(res2.status).toBe(400);

      // Test invalid baseOffset (must be >= 0)
      const res3 = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-checkpoint`)
        .send({
          sequence: 1,
          baseOffset: -1,
          deltaText: 'Hello',
          isFinalFlush: false,
        });
      expect(res3.status).toBe(400);

      // Test invalid deltaText (too long)
      const res4 = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-checkpoint`)
        .send({
          sequence: 1,
          baseOffset: 0,
          deltaText: 'a'.repeat(20001),
          isFinalFlush: false,
        });
      expect(res4.status).toBe(400);

      // Test invalid isFinalFlush (not boolean)
      const res5 = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-checkpoint`)
        .send({
          sequence: 1,
          baseOffset: 0,
          deltaText: 'Hello',
          isFinalFlush: 'true',
        });
      expect(res5.status).toBe(400);
    });

    it('accepts optional deltaTokens array', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      
      // Mock session ownership check
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id' },
        error: null,
      });

      // Mock checking existing checkpoints (none exist)
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ order: mockOrderCheckpoints });
      mockLimitCheckpoints.mockResolvedValueOnce({
        data: [],
        error: null,
      });

      // Mock insert
      mockFrom.mockReturnValueOnce({ insert: mockInsert });
      mockInsert.mockResolvedValueOnce({ error: null });

      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-checkpoint`)
        .send({
          sequence: 1,
          baseOffset: 0,
          deltaText: 'Hello world',
          deltaTokens: [
            { text: 'Hello', timeOffsetSeconds: 0, durationSeconds: 0.5 },
            { text: ' world', timeOffsetSeconds: 0.5 },
          ],
          isFinalFlush: false,
        });

      expect(res.status).toBe(200);
      expect(res.body.acceptedSequence).toBe(1);
    });

    it('accepts optional deltaUtterances for team roleplay checkpoints', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';

      // Mock session ownership check
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id' },
        error: null,
      });

      // Mock checking existing checkpoints (none exist)
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ order: mockOrderCheckpoints });
      mockLimitCheckpoints.mockResolvedValueOnce({
        data: [],
        error: null,
      });

      // Mock insert
      mockFrom.mockReturnValueOnce({ insert: mockInsert });
      mockInsert.mockResolvedValueOnce({ error: null });

      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-checkpoint`)
        .send({
          sequence: 1,
          baseOffset: 0,
          deltaText: 'Hello there',
          deltaUtterances: [
            {
              speakerId: 'speaker_1',
              text: 'Hello there',
              startTimeSeconds: 0,
              endTimeSeconds: 1.1,
            },
          ],
          isFinalFlush: false,
        });

      expect(res.status).toBe(200);
      expect(res.body.acceptedSequence).toBe(1);
      expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({
        delta_utterances: [
          expect.objectContaining({
            speakerId: 'speaker_1',
            text: 'Hello there',
          }),
        ],
      }));
    });

    it('validates deltaTokens structure', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';

      // Test invalid deltaTokens (missing required text field)
      const res1 = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-checkpoint`)
        .send({
          sequence: 1,
          baseOffset: 0,
          deltaText: 'Hello',
          deltaTokens: [
            { timeOffsetSeconds: 0 }, // missing text
          ],
          isFinalFlush: false,
        });
      expect(res1.status).toBe(400);

      // Test invalid deltaTokens (too many items) - body too large returns 413
      const res2 = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-checkpoint`)
        .send({
          sequence: 1,
          baseOffset: 0,
          deltaText: 'Hello',
          deltaTokens: Array(5001).fill({ text: 'a', timeOffsetSeconds: 0 }),
          isFinalFlush: false,
        });
      expect(res2.status).toBe(413);
    });
  });

  describe('GET /v1/sessions/:sessionId/transcript-checkpoint/latest', () => {
    it('returns assembled transcript from checkpoints', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      
      // Mock session ownership check: from().select().eq().eq().single()
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id' },
        error: null,
      });

      // Mock checkpoints query: from().select().eq().eq().order().range()
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ order: mockOrder });
      mockOrder.mockReturnValueOnce({ range: mockRange });
      mockRange.mockResolvedValueOnce({
        data: [
          { sequence: 1, delta_text: 'Hello', delta_tokens: [{ text: 'Hello', timeOffsetSeconds: 0, durationSeconds: 0.5 }] },
          { sequence: 2, delta_text: 'world', delta_tokens: [{ text: 'world', timeOffsetSeconds: 0.5, durationSeconds: 0.4 }] },
        ],
        error: null,
      });

      const res = await request(app).get(`/v1/sessions/${sessionId}/transcript-checkpoint/latest`);

      expect(res.status).toBe(200);
      expect(res.body.fullText).toBe('Hello world');
      expect(res.body.tokens).toHaveLength(2);
      expect(res.body.tokens[0]).toEqual({
        text: 'Hello',
        timeOffsetSeconds: 0,
        durationSeconds: 0.5,
      });
      expect(res.body.utterances).toBeUndefined();
      expect(res.body.finalSequence).toBe(2);
    });

    it('returns assembled utterances from checkpoints when available', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';

      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id' },
        error: null,
      });

      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ order: mockOrder });
      mockOrder.mockReturnValueOnce({ range: mockRange });
      mockRange.mockResolvedValueOnce({
        data: [
          {
            sequence: 1,
            delta_text: 'Hello',
            delta_tokens: [{ text: 'Hello', timeOffsetSeconds: 0, durationSeconds: 0.5 }],
            delta_utterances: [
              {
                speakerId: 'speaker_1',
                text: 'Hello',
                startTimeSeconds: 0,
                endTimeSeconds: 0.5,
              },
            ],
          },
          {
            sequence: 2,
            delta_text: 'there',
            delta_tokens: [{ text: 'there', timeOffsetSeconds: 0.5, durationSeconds: 0.4 }],
            delta_utterances: [
              {
                speakerId: 'speaker_2',
                text: 'there',
                startTimeSeconds: 0.5,
                endTimeSeconds: 0.9,
              },
            ],
          },
        ],
        error: null,
      });

      const res = await request(app).get(`/v1/sessions/${sessionId}/transcript-checkpoint/latest`);

      expect(res.status).toBe(200);
      expect(res.body.fullText).toBe('Hello there');
      expect(res.body.utterances).toEqual([
        expect.objectContaining({ speakerId: 'speaker_1', text: 'Hello' }),
        expect.objectContaining({ speakerId: 'speaker_2', text: 'there' }),
      ]);
      expect(res.body.finalSequence).toBe(2);
    });

    it('returns empty transcript when no checkpoints exist', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      
      // Mock session ownership check
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id' },
        error: null,
      });

      // Mock checkpoints query - empty result
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ order: mockOrder });
      mockOrder.mockReturnValueOnce({ range: mockRange });
      mockRange.mockResolvedValueOnce({
        data: [],
        error: null,
      });

      const res = await request(app).get(`/v1/sessions/${sessionId}/transcript-checkpoint/latest`);

      expect(res.status).toBe(200);
      expect(res.body.fullText).toBe('');
      expect(res.body.tokens).toEqual([]);
      expect(res.body.finalSequence).toBe(-1);
    });

    it('enforces session ownership for latest checkpoint', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      
      // First query: verify session ownership - session not found
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: null,
        error: { message: 'Session not found' },
      });

      const res = await request(app).get(`/v1/sessions/${sessionId}/transcript-checkpoint/latest`);

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Session not found');
    });

    it('validates session id format', async () => {
      const res = await request(app).get('/v1/sessions/not-a-uuid/transcript-checkpoint/latest');
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid session ID');
    });

    it('rejects non-demo sessions on the demo latest-checkpoint route', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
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

      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id', is_demo: false },
        error: null,
      });

      const res = await request(app).get(`/v1/demo/sessions/${sessionId}/transcript-checkpoint/latest`);

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Session not found');
    });
  });

  describe('POST /v1/sessions/:sessionId/transcript-finalize', () => {
    const mockLteFinalize = jest.fn() as MockFn;

    it('returns coverage percent and shouldFallback', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      const expectedDurationSeconds = 60;
      
      // Mock session ownership check: from().select().eq().eq().single()
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id', duration_seconds: expectedDurationSeconds },
        error: null,
      });

      // Mock checkpoint query for assembly: from().select().eq().eq().lte().order().range()
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ lte: mockLteFinalize });
      mockLteFinalize.mockReturnValueOnce({ order: mockOrder });
      mockOrder.mockReturnValueOnce({ range: mockRange });
      mockRange.mockResolvedValueOnce({
        data: [
          {
            sequence: 1,
            delta_text: 'Hello',
            delta_tokens: [{ text: 'Hello', timeOffsetSeconds: 0, durationSeconds: 0.5 }],
            delta_utterances: [
              {
                speakerId: 'speaker_1',
                text: 'Hello',
                startTimeSeconds: 0,
                endTimeSeconds: 0.5,
              },
            ],
          },
          {
            sequence: 2,
            delta_text: 'world',
            delta_tokens: [{ text: 'world', timeOffsetSeconds: 0.5, durationSeconds: 0.4 }],
            delta_utterances: [
              {
                speakerId: 'speaker_2',
                text: 'world',
                startTimeSeconds: 0.5,
                endTimeSeconds: 0.9,
              },
            ],
          },
        ],
        error: null,
      });

      // Mock session transcript update: from().update().eq().eq()
      mockFrom.mockReturnValueOnce({ update: mockUpdate });
      mockUpdate.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockResolvedValueOnce({ error: null });

      // Mock checkpoint purge update: from().update().eq().eq().lte()
      mockFrom.mockReturnValueOnce({ update: mockUpdate });
      mockUpdate.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ lte: mockLteFinalize });
      mockLteFinalize.mockResolvedValueOnce({ error: null });

      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-finalize`)
        .send({ finalSequence: 1, expectedDurationSeconds });

      expect(res.status).toBe(200);
      expect(typeof res.body.coveragePercent).toBe('number');
      expect(typeof res.body.shouldFallback).toBe('boolean');
      expect(res.body.utterances).toEqual([
        expect.objectContaining({ speakerId: 'speaker_1', text: 'Hello' }),
        expect.objectContaining({ speakerId: 'speaker_2', text: 'world' }),
      ]);
    });

    it('returns shouldFallback=true when coverage is below 85%', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      const expectedDurationSeconds = 300; // 5 minutes
      
      // Mock session ownership check
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id', duration_seconds: expectedDurationSeconds },
        error: null,
      });

      // Mock checkpoint query - very few tokens for a long session
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ lte: mockLteFinalize });
      mockLteFinalize.mockReturnValueOnce({ order: mockOrder });
      mockOrder.mockReturnValueOnce({ range: mockRange });
      mockRange.mockResolvedValueOnce({
        data: [
          { sequence: 1, delta_text: 'Hi', delta_tokens: [{ text: 'Hi', timeOffsetSeconds: 0, durationSeconds: 0.3 }] },
        ],
        error: null,
      });

      // Mock session transcript update
      mockFrom.mockReturnValueOnce({ update: mockUpdate });
      mockUpdate.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockResolvedValueOnce({ error: null });

      // Mock checkpoint purge update
      mockFrom.mockReturnValueOnce({ update: mockUpdate });
      mockUpdate.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ lte: mockLteFinalize });
      mockLteFinalize.mockResolvedValueOnce({ error: null });

      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-finalize`)
        .send({ finalSequence: 1, expectedDurationSeconds });

      expect(res.status).toBe(200);
      expect(res.body.coveragePercent).toBeLessThan(85);
      expect(res.body.shouldFallback).toBe(true);
    });

    it('enforces session ownership for finalize', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      
      // Mock session ownership check - session not found
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: null,
        error: { message: 'Session not found' },
      });

      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-finalize`)
        .send({ finalSequence: 5, expectedDurationSeconds: 60 });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Session not found');
    });

    it('is idempotent - safe to call multiple times', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      const expectedDurationSeconds = 60;
      
      // First call setup
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id', duration_seconds: expectedDurationSeconds },
        error: null,
      });

      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ lte: mockLteFinalize });
      mockLteFinalize.mockReturnValueOnce({ order: mockOrder });
      mockOrder.mockReturnValueOnce({ range: mockRange });
      mockRange.mockResolvedValueOnce({
        data: [
          { sequence: 1, delta_text: 'Hello', delta_tokens: [{ text: 'Hello', timeOffsetSeconds: 0, durationSeconds: 0.5 }] },
        ],
        error: null,
      });

      mockFrom.mockReturnValueOnce({ update: mockUpdate });
      mockUpdate.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockResolvedValueOnce({ error: null });

      mockFrom.mockReturnValueOnce({ update: mockUpdate });
      mockUpdate.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ lte: mockLteFinalize });
      mockLteFinalize.mockResolvedValueOnce({ error: null });

      const firstRes = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-finalize`)
        .send({ finalSequence: 1, expectedDurationSeconds });

      expect(firstRes.status).toBe(200);
      const firstCoverage = firstRes.body.coveragePercent;

      // Second call - should succeed with same result
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id', duration_seconds: expectedDurationSeconds },
        error: null,
      });

      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ lte: mockLteFinalize });
      mockLteFinalize.mockReturnValueOnce({ order: mockOrder });
      mockOrder.mockReturnValueOnce({ range: mockRange });
      mockRange.mockResolvedValueOnce({
        data: [
          { sequence: 1, delta_text: 'Hello', delta_tokens: [{ text: 'Hello', timeOffsetSeconds: 0, durationSeconds: 0.5 }] },
        ],
        error: null,
      });

      mockFrom.mockReturnValueOnce({ update: mockUpdate });
      mockUpdate.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockResolvedValueOnce({ error: null });

      mockFrom.mockReturnValueOnce({ update: mockUpdate });
      mockUpdate.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ lte: mockLteFinalize });
      mockLteFinalize.mockResolvedValueOnce({ error: null });

      const secondRes = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-finalize`)
        .send({ finalSequence: 1, expectedDurationSeconds });

      expect(secondRes.status).toBe(200);
      expect(secondRes.body.coveragePercent).toBe(firstCoverage);
    });

    it('validates request body - missing finalSequence', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      
      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-finalize`)
        .send({ expectedDurationSeconds: 60 });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid request body');
    });

    it('validates request body - invalid finalSequence', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      
      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-finalize`)
        .send({ finalSequence: -1, expectedDurationSeconds: 60 });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid request body');
    });

    it('validates request body - missing expectedDurationSeconds', async () => {
      const sessionId = '550e8400-e29b-41d4-a716-446655440000';
      
      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/transcript-finalize`)
        .send({ finalSequence: 1 });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid request body');
    });

    it('validates session id format', async () => {
      const res = await request(app)
        .post('/v1/sessions/not-a-uuid/transcript-finalize')
        .send({ finalSequence: 1, expectedDurationSeconds: 60 });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid session ID');
    });
  });

  describe('POST /v1/sessions/:sessionId/video/upload-intent', () => {
    const sessionId = '550e8400-e29b-41d4-a716-446655440000';

    it('returns signed upload credentials for owned session', async () => {
      // Mock session ownership check
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id' },
        error: null,
      });

      // Mock update for video_upload_status = 'pending'
      mockFrom.mockReturnValueOnce({ update: mockUpdate });
      mockUpdate.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockResolvedValueOnce({ error: null });

      // Mock createSignedUploadUrl
      mockCreateSignedUploadUrl.mockResolvedValueOnce({
        data: {
          path: `test-user-id/${sessionId}.webm`,
          token: 'signed-token-abc',
          signedUrl: 'https://storage.example.com/upload?token=signed-token-abc',
        },
        error: null,
      });

      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/video/upload-intent`)
        .send({ mimeType: 'video/webm', fileSizeBytes: 1024 * 1024 });

      expect(res.status).toBe(200);
      expect(res.body.path).toBeDefined();
      expect(res.body.token).toBe('signed-token-abc');
      expect(res.body.signedUrl).toBeDefined();
    });

    it('sets video_upload_status to pending', async () => {
      // Mock session ownership check
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id' },
        error: null,
      });

      // Mock update for video_upload_status = 'pending'
      mockFrom.mockReturnValueOnce({ update: mockUpdate });
      mockUpdate.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockResolvedValueOnce({ error: null });

      // Mock createSignedUploadUrl
      mockCreateSignedUploadUrl.mockResolvedValueOnce({
        data: {
          path: `test-user-id/${sessionId}.webm`,
          token: 'signed-token-abc',
          signedUrl: 'https://storage.example.com/upload?token=signed-token-abc',
        },
        error: null,
      });

      await request(app)
        .post(`/v1/sessions/${sessionId}/video/upload-intent`)
        .send({ mimeType: 'video/webm', fileSizeBytes: 1024 * 1024 });

      expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({
        video_upload_status: 'pending',
      }));
    });

    it('returns 404 for non-owned session', async () => {
      // Mock session ownership check - not found
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: null,
        error: { message: 'Not found' },
      });

      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/video/upload-intent`)
        .send({ mimeType: 'video/webm', fileSizeBytes: 1024 * 1024 });

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Session not found');
    });

    it('validates request body', async () => {
      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/video/upload-intent`)
        .send({});

      expect(res.status).toBe(400);
    });

    it('validates session id format', async () => {
      const res = await request(app)
        .post('/v1/sessions/not-a-uuid/video/upload-intent')
        .send({ mimeType: 'video/webm', fileSizeBytes: 1024 });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid session ID');
    });

    it('rejects upload intent for demo sessions', async () => {
      // Mock session ownership check with demo marker.
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id', is_demo: true },
        error: null,
      });

      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/video/upload-intent`)
        .send({ mimeType: 'video/webm', fileSizeBytes: 1024 * 1024 });

      expect(res.status).toBe(403);
      expect(res.body.error).toBe('Video uploads are disabled for demo sessions');
    });
  });

  describe('POST /v1/sessions/:sessionId/video/complete', () => {
    const sessionId = '550e8400-e29b-41d4-a716-446655440000';
    const maxUploadSizeBytes = 500 * 1024 * 1024;

    it('returns 200 when storage object exists and marks complete', async () => {
      // Mock session ownership check
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id' },
        error: null,
      });

      // Mock storage list to confirm object exists
      mockList.mockResolvedValueOnce({
        data: [{
          name: `${sessionId}.webm`,
          metadata: { size: maxUploadSizeBytes - 1 },
        }],
        error: null,
      });

      // Mock update for video_upload_status = 'complete'
      mockFrom.mockReturnValueOnce({ update: mockUpdate });
      mockUpdate.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockResolvedValueOnce({ error: null });

      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/video/complete`);

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('complete');
    });

    it('returns 409 when storage object missing and marks failed', async () => {
      // Mock session ownership check
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id' },
        error: null,
      });

      // Mock storage list - no objects found
      mockList.mockResolvedValueOnce({
        data: [],
        error: null,
      });

      // Mock update for video_upload_status = 'failed'
      mockFrom.mockReturnValueOnce({ update: mockUpdate });
      mockUpdate.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockResolvedValueOnce({ error: null });

      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/video/complete`);

      expect(res.status).toBe(409);
      expect(res.body.status).toBe('failed');
    });

    it('returns 500 when storage verification fails and does not mark failed', async () => {
      // Mock session ownership check
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id' },
        error: null,
      });

      // Mock storage list failure (transient API/storage error)
      mockList.mockResolvedValueOnce({
        data: null,
        error: { message: 'storage unavailable' },
      });

      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/video/complete`);

      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Failed to verify uploaded video');
      expect(mockUpdate).not.toHaveBeenCalled();
    });

    it('returns 409 when uploaded object exceeds max size and marks failed', async () => {
      // Mock session ownership check
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: { id: sessionId, user_id: 'test-user-id' },
        error: null,
      });

      // Mock storage list with oversize object
      mockList.mockResolvedValueOnce({
        data: [{
          name: `${sessionId}.webm`,
          metadata: { size: maxUploadSizeBytes + 1 },
        }],
        error: null,
      });

      // Mock update for video_upload_status = 'failed'
      mockFrom.mockReturnValueOnce({ update: mockUpdate });
      mockUpdate.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockResolvedValueOnce({ error: null });

      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/video/complete`);

      expect(res.status).toBe(409);
      expect(res.body.status).toBe('failed');
      expect(res.body.error).toContain('exceeds');
      expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({
        video_upload_status: 'failed',
      }));
    });

    it('returns 404 for non-owned session', async () => {
      // Mock session ownership check - not found
      mockFrom.mockReturnValueOnce({ select: mockSelect });
      mockSelect.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ eq: mockEq });
      mockEq.mockReturnValueOnce({ single: mockSingle });
      mockSingle.mockResolvedValueOnce({
        data: null,
        error: { message: 'Not found' },
      });

      const res = await request(app)
        .post(`/v1/sessions/${sessionId}/video/complete`);

      expect(res.status).toBe(404);
      expect(res.body.error).toBe('Session not found');
    });

    it('validates session id format', async () => {
      const res = await request(app)
        .post('/v1/sessions/not-a-uuid/video/complete');

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid session ID');
    });
  });
});
