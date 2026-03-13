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
  coachLimiter: jest.fn((_req: Request, _res: Response, next: NextFunction) => next()),
  readLimiter: jest.fn((_req: Request, _res: Response, next: NextFunction) => next()),
}));

const mockFrom = jest.fn() as MockFn;
const mockSelect = jest.fn() as MockFn;
const mockDelete = jest.fn() as MockFn;
const mockEq = jest.fn() as MockFn;
const mockMaybeSingle = jest.fn() as MockFn;
const mockGetBillingStatus = jest.fn() as MockFn;

const mockSupabaseClient = { from: mockFrom };

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
  getSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

jest.unstable_mockModule('../../services/billingUsage.js', () => ({
  getBillingStatus: mockGetBillingStatus,
  getChatMessagesPerSessionLimit: jest.fn(async () => 30),
}));

const { coachHistoryRouter } = await import('../coachHistory.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');
const { createSupabaseAdminClient } = await import('../../supabase.js');

const mockedCreateSupabaseAdminClient =
  createSupabaseAdminClient as jest.MockedFunction<typeof createSupabaseAdminClient>;

describe('Coach History Delete Note Route', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/coach-history', coachHistoryRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockedCreateSupabaseAdminClient.mockReturnValue(mockSupabaseClient as any);
    mockGetBillingStatus.mockResolvedValue({
      entitlement: { accessLevel: 'none', isActive: false },
      limits: {},
      usage: {},
    });
  });

  it('deletes an owned coach note', async () => {
    const noteId = 'b7cf6f21-5e73-4d27-a0f9-bf1cda1eb1df';
    mockFrom.mockReturnValueOnce({ select: mockSelect });
    mockSelect.mockReturnValueOnce({ eq: mockEq });
    mockEq.mockReturnValueOnce({ eq: mockEq });
    mockEq.mockReturnValueOnce({ maybeSingle: mockMaybeSingle });
    mockMaybeSingle.mockResolvedValueOnce({
      data: { id: noteId, is_demo: false },
      error: null,
    });

    mockFrom.mockReturnValueOnce({ delete: mockDelete });
    mockDelete.mockReturnValue({ eq: mockEq });
    mockEq.mockReturnValueOnce({ eq: mockEq });
    mockEq.mockResolvedValueOnce({ error: null });

    const res = await request(app)
      .delete(`/v1/coach-history/note/${noteId}`)
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it('validates note id', async () => {
    const res = await request(app)
      .delete('/v1/coach-history/note/not-a-uuid')
      .set('Authorization', 'Bearer token');

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid note ID');
  });
});
