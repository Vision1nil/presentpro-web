import { beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import type { Application, NextFunction, Request, Response } from 'express';

type MockFn = jest.Mock<(...args: any[]) => any>;

const TEST_USER_ID = '550e8400-e29b-41d4-a716-446655440000';
const TEST_EMAIL = 'demo@example.com';

jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: Request, _res: Response, next: NextFunction) => {
    (req as any).user = { id: TEST_USER_ID, email: TEST_EMAIL };
    next();
  }),
}));

const mockGetBillingStatus = jest.fn() as MockFn;
jest.unstable_mockModule('../../services/billingUsage.js', () => ({
  getBillingStatus: mockGetBillingStatus,
}));

const mockFrom = jest.fn() as MockFn;
const mockSupabaseClient = {
  from: mockFrom,
};

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

const { demoRouter } = await import('../demo.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('Demo Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/demo', demoRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockGetBillingStatus.mockResolvedValue({
      entitlement: {
        isActive: false,
        accessLevel: 'none',
        planCode: 'none',
        interval: 'none',
        currentPeriodEnd: null,
        cancelAtPeriodEnd: false,
      },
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
        periodStart: '2026-03-01',
        minutesUsed: 0,
        sessionsUsed: 0,
        chatMessagesUsed: 0,
        transcriptTokensUsed: 0,
        storageBytesUsed: 0,
      },
      premiumFeatures: {
        customPracticeOther: false,
        aiGeneratedScenarios: false,
      },
    });
  });

  it('returns fallback eligible demo state for an unpaid user with no profile row', async () => {
    mockFrom.mockImplementation((table: string) => {
      if (table === 'profiles') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: null }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const res = await request(app)
      .get('/v1/demo/state')
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.body.billing.isPaid).toBe(false);
    expect(res.body.demo.status).toBe('eligible');
    expect(res.body.demo.sessionId).toBeNull();
    expect(res.body.demo.resultsExpiresAt).toBeNull();
  });

  it('returns paid state and profile completion requirement for an upgraded user missing profile data', async () => {
    mockGetBillingStatus.mockResolvedValue({
      entitlement: {
        isActive: true,
        accessLevel: 'base',
        planCode: 'base_monthly',
        interval: 'month',
        currentPeriodEnd: '2026-04-01T00:00:00.000Z',
        cancelAtPeriodEnd: false,
      },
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
        periodStart: '2026-03-01',
        minutesUsed: 0,
        sessionsUsed: 0,
        chatMessagesUsed: 0,
        transcriptTokensUsed: 0,
        storageBytesUsed: 0,
      },
      premiumFeatures: {
        customPracticeOther: false,
        aiGeneratedScenarios: false,
      },
    });

    mockFrom.mockImplementation((table: string) => {
      if (table === 'profiles') {
        return {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: TEST_USER_ID,
                  email: TEST_EMAIL,
                  first_name: null,
                  last_name: null,
                  date_of_birth: null,
                  demo_status: 'completed',
                  demo_session_id: '123e4567-e89b-12d3-a456-426614174000',
                  demo_started_at: '2026-03-12T20:00:00.000Z',
                  demo_completed_at: '2026-03-12T20:20:00.000Z',
                  demo_expires_at: '2026-06-10T20:00:00.000Z',
                },
                error: null,
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table: ${table}`);
    });

    const res = await request(app)
      .get('/v1/demo/state')
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.body.billing.isPaid).toBe(true);
    expect(res.body.demo.status).toBe('completed');
    expect(res.body.demo.sessionId).toBe('123e4567-e89b-12d3-a456-426614174000');
    expect(res.body.profile.requiresCompletion).toBe(true);
  });
});
