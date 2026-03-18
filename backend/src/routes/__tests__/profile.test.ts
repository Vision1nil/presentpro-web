import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application, Request, Response, NextFunction } from 'express';

type MockFn = jest.Mock<(...args: any[]) => any>;

const TEST_USER_ID = '550e8400-e29b-41d4-a716-446655440000';
const TEST_EMAIL = 'test@example.com';
const emptyRouter = () => express.Router();

jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: Request, _res: Response, next: NextFunction) => {
    (req as any).user = { id: TEST_USER_ID, email: TEST_EMAIL };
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
jest.unstable_mockModule('../insights.js', () => ({ insightsRouter: emptyRouter() }));
jest.unstable_mockModule('../coachChat.js', () => ({ coachChatRouter: emptyRouter() }));
jest.unstable_mockModule('../coachHistory.js', () => ({ coachHistoryRouter: emptyRouter() }));
jest.unstable_mockModule('../interviewQuestions.js', () => ({ interviewQuestionsRouter: emptyRouter() }));
jest.unstable_mockModule('../improvements.js', () => ({ improvementsRouter: emptyRouter() }));
jest.unstable_mockModule('../billing.js', () => ({ billingRouter: emptyRouter() }));
jest.unstable_mockModule('../admin.js', () => ({ adminRouter: emptyRouter() }));
jest.unstable_mockModule('../demo.js', () => ({ demoRouter: emptyRouter() }));

const mockGetBillingStatus = jest.fn() as MockFn;
const mockGetChatMessagesPerSessionLimit = jest.fn() as MockFn;
const mockRecordUsage = jest.fn() as MockFn;
const mockReserveMonthlyUsageWithinLimits = jest.fn() as MockFn;
const mockReleaseMonthlyUsageReservation = jest.fn() as MockFn;
const mockConsumeFeatureUsageWithinLimit = jest.fn() as MockFn;
const mockReleaseFeatureUsageConsumption = jest.fn() as MockFn;
const mockGetAIScenarioWeeklyUsage = jest.fn() as MockFn;

jest.unstable_mockModule('../../services/billingUsage.js', () => ({
  getBillingStatus: mockGetBillingStatus,
  getChatMessagesPerSessionLimit: mockGetChatMessagesPerSessionLimit,
  recordUsage: mockRecordUsage,
  reserveMonthlyUsageWithinLimits: mockReserveMonthlyUsageWithinLimits,
  releaseMonthlyUsageReservation: mockReleaseMonthlyUsageReservation,
  consumeFeatureUsageWithinLimit: mockConsumeFeatureUsageWithinLimit,
  releaseFeatureUsageConsumption: mockReleaseFeatureUsageConsumption,
  getAIScenarioWeeklyUsage: mockGetAIScenarioWeeklyUsage,
}));

const mockFrom = jest.fn() as MockFn;
const mockSelect = jest.fn() as MockFn;
const mockEq = jest.fn() as MockFn;
const mockMaybeSingle = jest.fn() as MockFn;
const mockUpsert = jest.fn() as MockFn;

const mockSupabaseClient = { from: mockFrom };

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
  getSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

const { v1Router } = await import('../index.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');
const { createSupabaseAdminClient } = await import('../../supabase.js');

const mockedCreateSupabaseAdminClient =
  createSupabaseAdminClient as jest.MockedFunction<typeof createSupabaseAdminClient>;

describe('Profile Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1', v1Router);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockedCreateSupabaseAdminClient.mockReturnValue(mockSupabaseClient as any);
    mockGetBillingStatus.mockResolvedValue({
      entitlement: { isActive: false, accessLevel: 'none', planCode: 'none' },
      limits: {},
      usage: {},
      premiumFeatures: {},
    });
  });

  describe('GET /v1/profile', () => {
    it('returns existing profile', async () => {
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValue({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValue({
        data: {
          id: TEST_USER_ID,
          email: TEST_EMAIL,
          first_name: 'Test',
          last_name: 'User',
          date_of_birth: null,
          save_practice_videos: true,
          posthog_analytics_enabled: true,
          demo_status: 'eligible',
          demo_session_id: null,
          demo_started_at: null,
          demo_completed_at: null,
          demo_expires_at: null,
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
        },
        error: null,
      });

      const res = await request(app).get('/v1/profile').set('Authorization', 'Bearer token');
      expect(res.status).toBe(200);
      expect(res.headers['cache-control']).toBe('private, no-store, max-age=0, must-revalidate');
      expect(res.body.profile.id).toBe(TEST_USER_ID);
      expect(res.body.profile.first_name).toBe('Test');
      expect(res.body.profile.demo_status).toBe('eligible');
      expect(res.body.profile.demo_session_id).toBeNull();
      expect(res.body.profile.requires_profile_completion).toBe(false);
    });

    it('returns fallback profile when profile row does not exist', async () => {
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValue({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValue({
        data: null,
        error: null,
      });

      const res = await request(app).get('/v1/profile').set('Authorization', 'Bearer token');
      expect(res.status).toBe(200);
      expect(res.body.profile.id).toBe(TEST_USER_ID);
      expect(res.body.profile.email).toBe(TEST_EMAIL);
      expect(res.body.profile.save_practice_videos).toBe(true);
      expect(res.body.profile.posthog_analytics_enabled).toBe(true);
      expect(res.body.profile.demo_status).toBe('eligible');
      expect(res.body.profile.demo_session_id).toBeNull();
      expect(res.body.profile.requires_profile_completion).toBe(false);
    });
  });

  describe('PATCH /v1/profile', () => {
    it('updates profile fields', async () => {
      mockFrom.mockReturnValue({ upsert: mockUpsert });
      mockUpsert.mockResolvedValue({ error: null });

      const res = await request(app)
        .patch('/v1/profile')
        .set('Authorization', 'Bearer token')
        .send({
          first_name: 'Harshit',
          last_name: 'K',
          date_of_birth: '2000-01-01',
          save_practice_videos: false,
          posthog_analytics_enabled: false,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('validates request body', async () => {
      const res = await request(app)
        .patch('/v1/profile')
        .set('Authorization', 'Bearer token')
        .send({ save_practice_videos: 'nope', posthog_analytics_enabled: 'nope' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid request body');
    });

    it('rejects invalid date_of_birth that is not a real calendar date', async () => {
      const res = await request(app)
        .patch('/v1/profile')
        .set('Authorization', 'Bearer token')
        .send({ date_of_birth: '2024-02-31' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid request body');
    });

    it('rejects date_of_birth in the future', async () => {
      const res = await request(app)
        .patch('/v1/profile')
        .set('Authorization', 'Bearer token')
        .send({ date_of_birth: '2999-01-01' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid request body');
    });
  });
});
