import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import type { Application, Request, Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '../../types/api.js';
import request from 'supertest';
import express from 'express';

const mockAdminCreateUser = jest.fn() as any;
const mockAdminListUsers = jest.fn() as any;
const mockAdminUpdateUser = jest.fn() as any;
const mockAdminDeleteUser = jest.fn() as any;
const mockRpc = jest.fn() as any;
const mockMaybeSingle = jest.fn() as any;
const mockSelect = jest.fn().mockReturnValue({
  eq: jest.fn().mockReturnValue({ maybeSingle: mockMaybeSingle }),
});
const mockUpsert = jest.fn().mockReturnValue({ select: jest.fn() }) as any;

const mockFrom = jest.fn() as any;
mockFrom.mockReturnValue({ select: mockSelect, upsert: mockUpsert });

const mockSupabaseClient = {
  auth: {
    admin: {
      createUser: mockAdminCreateUser,
      listUsers: mockAdminListUsers,
      updateUser: mockAdminUpdateUser,
      deleteUser: mockAdminDeleteUser,
    },
  },
  from: mockFrom,
  rpc: mockRpc,
} as any;

jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: Request, _res: Response, next: NextFunction) => {
    (req as any).user = { id: 'admin-123' };
    next();
  }),
}));

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

const { requirePlatformAdmin } = await import('../../middleware/platformAdmin.js');
const { createSupabaseAdminClient } = await import('../../supabase.js');
const { adminRouter } = await import('../admin.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

const mockedCreateSupabaseAdminClient = createSupabaseAdminClient as jest.MockedFunction<typeof createSupabaseAdminClient>;

describe('admin import-users', () => {
  let mockReq: Partial<AuthenticatedRequest>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    jest.clearAllMocks();
    mockRpc.mockResolvedValue({ data: [], error: null });
    mockReq = {
      headers: {},
      user: { id: 'admin-123' },
      body: {
        organization: 'Eastlake DECA',
        rows: [
          { first_name: 'John', last_name: 'Doe', email: 'john@test.com', password: 'password123', date_of_birth: '2000-01-01' },
        ],
      },
    } as any;
    mockRes = {
      status: jest.fn().mockReturnThis() as unknown as Response['status'],
      json: jest.fn() as unknown as Response['json'],
    };
    mockNext = jest.fn();
    mockedCreateSupabaseAdminClient.mockReturnValue(mockSupabaseClient);
  });

  it('returns 400 when organization is missing', async () => {
    mockReq.body = { rows: [] };
    const { importUsersHandler } = await import('../admin.js');
    await importUsersHandler(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(400);
  });

  it('returns 400 when rows is missing', async () => {
    mockReq.body = { organization: 'Test' };
    const { importUsersHandler } = await import('../admin.js');
    await importUsersHandler(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(400);
  });

  it('creates user with email_confirm true and provisions base entitlement', async () => {
    mockAdminCreateUser.mockResolvedValue({ data: { user: { id: 'new-user-123' } }, error: null });
    mockUpsert.mockResolvedValue({ error: null });

    const { importUsersHandler } = await import('../admin.js');
    await importUsersHandler(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

    expect(mockAdminCreateUser).toHaveBeenCalledWith({
      email: 'john@test.com',
      password: 'password123',
      email_confirm: true,
      user_metadata: expect.objectContaining({
        first_name: 'John',
        last_name: 'Doe',
        date_of_birth: '2000-01-01',
        accepted_legal: true,
        terms_privacy_accepted_at: expect.any(String),
      }),
    });
    expect(mockUpsert).toHaveBeenNthCalledWith(2, expect.objectContaining({
      user_id: 'new-user-123',
      plan_code: 'base_monthly',
      access_level: 'base',
      billing_status: 'active',
      interval: 'month',
      current_period_start: null,
      current_period_end: null,
    }));

    expect(mockRes.json).toHaveBeenCalledWith(
      expect.objectContaining({
        processed: 1,
        created: 1,
        failed: 0,
      })
    );
  });

  it('rolls back created auth user when entitlement provisioning fails', async () => {
    mockAdminCreateUser.mockResolvedValue({ data: { user: { id: 'new-user-123' } }, error: null });
    mockUpsert
      .mockResolvedValueOnce({ error: null })
      .mockResolvedValueOnce({ error: { message: 'entitlement write failed' } });
    mockAdminDeleteUser.mockResolvedValue({ data: { user: null }, error: null });

    const { importUsersHandler } = await import('../admin.js');
    await importUsersHandler(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

    expect(mockAdminDeleteUser).toHaveBeenCalledWith('new-user-123');
    expect(mockRes.json).toHaveBeenCalledWith(
      expect.objectContaining({
        processed: 1,
        created: 0,
        failed: 1,
      })
    );
  });

  it('fails duplicate email row and continues other rows', async () => {
    mockRpc
      .mockResolvedValueOnce({
        data: [{ id: 'existing-user-123', email: 'jane@test.com', email_confirmed_at: null, confirmed_at: null }],
        error: null,
      })
      .mockResolvedValueOnce({ data: [], error: null });
    mockAdminCreateUser.mockResolvedValueOnce({ data: { user: { id: 'new-user-456' } }, error: null });

    mockReq.body = {
      organization: 'Eastlake DECA',
      rows: [
        { first_name: 'Jane', last_name: 'Doe', email: 'jane@test.com', password: 'password123', date_of_birth: '2000-01-02' },
        { first_name: 'Bob', last_name: 'Smith', email: 'bob@test.com', password: 'password123', date_of_birth: '2000-01-03' },
      ],
    };

    mockUpsert.mockResolvedValue({ error: null });

    const { importUsersHandler } = await import('../admin.js');
    await importUsersHandler(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

    const response = (mockRes.json as jest.Mock).mock.calls[0][0] as { processed: number; created: number; failed: number };
    expect(response.processed).toBe(2);
    expect(response.failed).toBe(1);
    expect(response.created).toBe(1);
    expect(mockAdminCreateUser).toHaveBeenCalledTimes(1);
  });

  it('provisions a premium entitlement with a bounded month duration', async () => {
    mockAdminCreateUser.mockResolvedValue({ data: { user: { id: 'new-user-789' } }, error: null });
    mockUpsert.mockResolvedValue({ error: null });

    mockReq.body = {
      organization: 'Eastlake DECA',
      rows: [
        { first_name: 'Priya', last_name: 'Lee', email: 'priya@test.com', password: 'password123', date_of_birth: '2000-01-04' },
      ],
      plan: 'premium_monthly',
      durationMonths: 12,
    };

    const { importUsersHandler } = await import('../admin.js');
    await importUsersHandler(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

    expect(mockUpsert).toHaveBeenNthCalledWith(2, expect.objectContaining({
      user_id: 'new-user-789',
      plan_code: 'premium_monthly',
      access_level: 'premium',
      billing_status: 'active',
      interval: 'month',
      current_period_start: expect.any(String),
      current_period_end: expect.any(String),
    }));

    const entitlementInsert = mockUpsert.mock.calls[1][0] as {
      current_period_start: string;
      current_period_end: string;
    };
    expect(new Date(entitlementInsert.current_period_end).getTime())
      .toBeGreaterThan(new Date(entitlementInsert.current_period_start).getTime());
  });

  it('returns 400 when duration exceeds the supported month cap', async () => {
    mockReq.body = {
      organization: 'Eastlake DECA',
      rows: [
        { first_name: 'John', last_name: 'Doe', email: 'john@test.com', password: 'password123', date_of_birth: '2000-01-01' },
      ],
      durationMonths: 121,
    };

    const { importUsersHandler } = await import('../admin.js');
    await importUsersHandler(mockReq as AuthenticatedRequest, mockRes as Response, mockNext);

    expect(mockRes.status).toHaveBeenCalledWith(400);
    expect(mockAdminCreateUser).not.toHaveBeenCalled();
  });
});

describe('admin usage-summary', () => {
  let mockReq: Partial<AuthenticatedRequest>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  type PageResult<T> = {
    data: T[] | null;
    error: any;
  };

  const getUsageSummaryHandler = async () => {
    const { adminRouter } = await import('../admin.js');
    const usageRoute = adminRouter.stack.find(r => r.route?.path === '/usage-summary');
    return usageRoute?.route?.stack[2]?.handle as
      | ((req: Request, res: Response, next: NextFunction) => Promise<void>)
      | undefined;
  };

  const createProfilesPagedQuery = (pages: Array<PageResult<{ id: string }>>) => {
    const mockRange = jest.fn() as any;
    for (const page of pages) {
      mockRange.mockResolvedValueOnce(page);
    }
    const mockOrder = jest.fn().mockReturnValue({ range: mockRange });
    const mockEq = jest.fn().mockReturnValue({ order: mockOrder });
    const mockSelectForProfiles = jest.fn().mockReturnValue({ eq: mockEq });
    return { mockSelectForProfiles, mockEq, mockOrder, mockRange };
  };

  const createDateRangePagedQuery = <T>(pages: Array<PageResult<T>>) => {
    const mockRange = jest.fn() as any;
    for (const page of pages) {
      mockRange.mockResolvedValueOnce(page);
    }
    const mockOrder = jest.fn() as any;
    const orderedQuery = {
      order: mockOrder,
      range: mockRange,
    };
    mockOrder.mockReturnValue(orderedQuery);

    const mockIn = jest.fn().mockReturnValue(orderedQuery);
    const mockLt = jest.fn().mockReturnValue({
      in: mockIn,
      order: mockOrder,
    });
    const mockGte = jest.fn().mockReturnValue({ lt: mockLt });
    const mockSelectForTable = jest.fn().mockReturnValue({ gte: mockGte });
    return { mockSelectForTable, mockGte, mockLt, mockIn, mockOrder, mockRange };
  };

  beforeEach(() => {
    jest.clearAllMocks();
    mockReq = {
      headers: {},
      user: { id: 'admin-123' },
      query: { from: '2026-01-01', to: '2026-01-31' },
    } as any;
    mockRes = {
      status: jest.fn().mockReturnThis() as unknown as Response['status'],
      json: jest.fn() as unknown as Response['json'],
    };
    mockNext = jest.fn();
    mockedCreateSupabaseAdminClient.mockReturnValue(mockSupabaseClient);
  });

  it('returns 400 when from/to params missing', async () => {
    mockReq.query = {};
    const handler = await getUsageSummaryHandler();
    if (handler) {
      await handler(mockReq as Request, mockRes as Response, mockNext);
    }
    expect(mockRes.status).toHaveBeenCalledWith(400);
  });

  it('returns 400 for invalid calendar dates in range params', async () => {
    mockReq.query = { from: '2026-02-31', to: '2026-03-01' };
    const handler = await getUsageSummaryHandler();
    if (handler) {
      await handler(mockReq as Request, mockRes as Response, mockNext);
    }
    expect(mockRes.status).toHaveBeenCalledWith(400);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Invalid date range' });
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('propagates organization lookup errors instead of returning zero summary', async () => {
    mockReq.query = { from: '2026-01-01', to: '2026-01-31', organization: 'Eastlake DECA' };

    const profilesQuery = createProfilesPagedQuery([
      { data: null, error: { message: 'profiles query failed' } },
    ]);

    mockFrom.mockImplementation((table: string) => {
      if (table === 'profiles') {
        return { select: profilesQuery.mockSelectForProfiles };
      }
      return { select: mockSelect, upsert: mockUpsert };
    });

    const handler = await getUsageSummaryHandler();
    if (handler) {
      await handler(mockReq as Request, mockRes as Response, mockNext);
    }

    expect(mockNext).toHaveBeenCalled();
    expect(mockRes.json).not.toHaveBeenCalled();
  });

  it('propagates session query errors instead of returning zero summary', async () => {
    const sessionsQuery = createDateRangePagedQuery([
      { data: null, error: { message: 'sessions query failed' } },
    ]);

    mockFrom.mockImplementation((table: string) => {
      if (table === 'practice_sessions') {
        return { select: sessionsQuery.mockSelectForTable };
      }
      return { select: mockSelect, upsert: mockUpsert };
    });

    const handler = await getUsageSummaryHandler();
    if (handler) {
      await handler(mockReq as Request, mockRes as Response, mockNext);
    }

    expect(mockNext).toHaveBeenCalled();
    expect(mockRes.json).not.toHaveBeenCalled();
  });

  it('propagates usage cost query errors instead of returning zero summary', async () => {
    const sessionsQuery = createDateRangePagedQuery([
      {
        data: [{ user_id: 'user-1', duration_seconds: 300, created_at: '2026-01-01T10:00:00.000Z' }],
        error: null,
      },
    ]);
    const costsQuery = createDateRangePagedQuery([
      { data: null, error: { message: 'cost query failed' } },
    ]);

    mockFrom.mockImplementation((table: string) => {
      if (table === 'practice_sessions') {
        return { select: sessionsQuery.mockSelectForTable };
      }
      if (table === 'usage_cost_events') {
        return { select: costsQuery.mockSelectForTable };
      }
      return { select: mockSelect, upsert: mockUpsert };
    });

    const handler = await getUsageSummaryHandler();
    if (handler) {
      await handler(mockReq as Request, mockRes as Response, mockNext);
    }

    expect(mockNext).toHaveBeenCalled();
    expect(mockRes.json).not.toHaveBeenCalled();
  });

  it('uses current-org membership user_ids for both sessions and costs', async () => {
    mockReq.query = { from: '2026-01-01', to: '2026-01-31', organization: 'Eastlake DECA' };

    const profilesQuery = createProfilesPagedQuery([
      { data: [{ id: 'user-1' }], error: null },
    ]);
    const sessionsQuery = createDateRangePagedQuery([
      {
        data: [{ user_id: 'user-1', duration_seconds: 60, created_at: '2026-01-05T10:00:00.000Z' }],
        error: null,
      },
    ]);
    const costsQuery = createDateRangePagedQuery([
      {
        data: [
          { user_id: 'user-1', source: 'gemini_coach', estimated_cost_usd: 0.123456 },
          { user_id: 'user-1', source: 'openai_session_label_fallback', estimated_cost_usd: 0.010001 },
        ],
        error: null,
      },
    ]);

    mockFrom.mockImplementation((table: string) => {
      if (table === 'profiles') {
        return { select: profilesQuery.mockSelectForProfiles };
      }
      if (table === 'practice_sessions') {
        return { select: sessionsQuery.mockSelectForTable };
      }
      if (table === 'usage_cost_events') {
        return { select: costsQuery.mockSelectForTable };
      }
      return { select: mockSelect, upsert: mockUpsert };
    });

    const handler = await getUsageSummaryHandler();
    if (handler) {
      await handler(mockReq as Request, mockRes as Response, mockNext);
    }

    expect(sessionsQuery.mockIn).toHaveBeenCalledWith('user_id', ['user-1']);
    expect(costsQuery.mockIn).toHaveBeenCalledWith('user_id', ['user-1']);
    expect(profilesQuery.mockOrder).toHaveBeenCalledWith('id', { ascending: true });
    expect(sessionsQuery.mockOrder).toHaveBeenCalledWith('created_at', { ascending: true });
    expect(sessionsQuery.mockOrder).toHaveBeenCalledWith('id', { ascending: true });
    expect(costsQuery.mockOrder).toHaveBeenCalledWith('occurred_at', { ascending: true });
    expect(costsQuery.mockOrder).toHaveBeenCalledWith('id', { ascending: true });
    expect(mockRes.json).toHaveBeenCalledWith(
      expect.objectContaining({
        organization: 'Eastlake DECA',
        totals: expect.objectContaining({
          total_session_minutes: 1,
          gemini_estimated_usd: 0.123456,
          openai_estimated_usd: 0.010001,
        }),
        users: [expect.objectContaining({ openai: 0.010001 })],
      })
    );
  });

  it('aggregates across multiple pages for sessions and costs', async () => {
    const firstSessionsPage = Array.from({ length: 1000 }, (_, i) => ({
      user_id: `user-${i}`,
      duration_seconds: 60,
      created_at: '2026-01-05T10:00:00.000Z',
    }));
    const secondSessionsPage = [
      { user_id: 'user-1000', duration_seconds: 120, created_at: '2026-01-06T10:00:00.000Z' },
      { user_id: 'user-1001', duration_seconds: 120, created_at: '2026-01-07T10:00:00.000Z' },
    ];
    const sessionsQuery = createDateRangePagedQuery([
      { data: firstSessionsPage, error: null },
      { data: secondSessionsPage, error: null },
    ]);

    const firstCostsPage = Array.from({ length: 1000 }, (_, i) => ({
      user_id: `user-${i}`,
      source: 'gemini_coach',
      estimated_cost_usd: 0.0001,
    }));
    const secondCostsPage = [
      { user_id: 'user-1000', source: 'assemblyai_streaming', estimated_cost_usd: 0.25 },
      { user_id: 'user-1001', source: 'assemblyai_prerecorded', estimated_cost_usd: 0.25 },
      { user_id: 'user-1001', source: 'openai_pdf_extract_fallback', estimated_cost_usd: 0.02 },
    ];
    const costsQuery = createDateRangePagedQuery([
      { data: firstCostsPage, error: null },
      { data: secondCostsPage, error: null },
    ]);

    mockFrom.mockImplementation((table: string) => {
      if (table === 'practice_sessions') {
        return { select: sessionsQuery.mockSelectForTable };
      }
      if (table === 'usage_cost_events') {
        return { select: costsQuery.mockSelectForTable };
      }
      return { select: mockSelect, upsert: mockUpsert };
    });

    const handler = await getUsageSummaryHandler();
    if (handler) {
      await handler(mockReq as Request, mockRes as Response, mockNext);
    }

    expect(sessionsQuery.mockRange).toHaveBeenCalledTimes(2);
    expect(costsQuery.mockRange).toHaveBeenCalledTimes(2);
    expect(sessionsQuery.mockOrder).toHaveBeenCalledWith('created_at', { ascending: true });
    expect(sessionsQuery.mockOrder).toHaveBeenCalledWith('id', { ascending: true });
    expect(costsQuery.mockOrder).toHaveBeenCalledWith('occurred_at', { ascending: true });
    expect(costsQuery.mockOrder).toHaveBeenCalledWith('id', { ascending: true });
    expect(mockRes.json).toHaveBeenCalledWith(
      expect.objectContaining({
        organization: null,
        totals: expect.objectContaining({
          total_session_minutes: 1004,
          assemblyai_estimated_usd: 0.5,
          gemini_estimated_usd: 0.1,
          openai_estimated_usd: 0.02,
          storage_charge_usd: 0.8032,
          total_estimated_usd: 1.4232,
        }),
      })
    );
  });

  it('chunks large organization user filters for sessions and costs', async () => {
    mockReq.query = { from: '2026-01-01', to: '2026-01-31', organization: 'Eastlake DECA' };

    const orgUserIds = Array.from({ length: 401 }, (_, i) => `user-${i}`);
    const profilesQuery = createProfilesPagedQuery([
      {
        data: orgUserIds.map(id => ({ id })),
        error: null,
      },
    ]);

    const sessionsQuery = createDateRangePagedQuery([
      {
        data: [{ user_id: 'user-0', duration_seconds: 60, created_at: '2026-01-05T10:00:00.000Z' }],
        error: null,
      },
      {
        data: [{ user_id: 'user-200', duration_seconds: 120, created_at: '2026-01-06T10:00:00.000Z' }],
        error: null,
      },
      {
        data: [{ user_id: 'user-400', duration_seconds: 180, created_at: '2026-01-07T10:00:00.000Z' }],
        error: null,
      },
    ]);

    const costsQuery = createDateRangePagedQuery([
      {
        data: [
          { user_id: 'user-0', source: 'gemini_coach', estimated_cost_usd: 0.1 },
          { user_id: 'user-0', source: 'openai_session_label_fallback', estimated_cost_usd: 0.05 },
        ],
        error: null,
      },
      {
        data: [{ user_id: 'user-200', source: 'assemblyai_streaming', estimated_cost_usd: 0.2 }],
        error: null,
      },
      {
        data: [{ user_id: 'user-400', source: 'gemini_coach', estimated_cost_usd: 0.3 }],
        error: null,
      },
    ]);

    mockFrom.mockImplementation((table: string) => {
      if (table === 'profiles') {
        return { select: profilesQuery.mockSelectForProfiles };
      }
      if (table === 'practice_sessions') {
        return { select: sessionsQuery.mockSelectForTable };
      }
      if (table === 'usage_cost_events') {
        return { select: costsQuery.mockSelectForTable };
      }
      return { select: mockSelect, upsert: mockUpsert };
    });

    const handler = await getUsageSummaryHandler();
    if (handler) {
      await handler(mockReq as Request, mockRes as Response, mockNext);
    }

    expect(profilesQuery.mockOrder).toHaveBeenCalledWith('id', { ascending: true });
    expect(sessionsQuery.mockIn).toHaveBeenNthCalledWith(1, 'user_id', orgUserIds.slice(0, 200));
    expect(sessionsQuery.mockIn).toHaveBeenNthCalledWith(2, 'user_id', orgUserIds.slice(200, 400));
    expect(sessionsQuery.mockIn).toHaveBeenNthCalledWith(3, 'user_id', orgUserIds.slice(400, 401));
    expect(costsQuery.mockIn).toHaveBeenNthCalledWith(1, 'user_id', orgUserIds.slice(0, 200));
    expect(costsQuery.mockIn).toHaveBeenNthCalledWith(2, 'user_id', orgUserIds.slice(200, 400));
    expect(costsQuery.mockIn).toHaveBeenNthCalledWith(3, 'user_id', orgUserIds.slice(400, 401));
    expect(sessionsQuery.mockRange).toHaveBeenCalledTimes(3);
    expect(costsQuery.mockRange).toHaveBeenCalledTimes(3);
    expect(mockRes.json).toHaveBeenCalledWith(
      expect.objectContaining({
        organization: 'Eastlake DECA',
        totals: expect.objectContaining({
          total_session_minutes: 6,
          assemblyai_estimated_usd: 0.2,
          gemini_estimated_usd: 0.4,
          openai_estimated_usd: 0.05,
          storage_charge_usd: 0.0048,
          total_estimated_usd: 0.6548,
        }),
      })
    );
  });
});
