import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '../../types/api.js';

const mockAdminCreateUser = jest.fn() as any;
const mockAdminListUsers = jest.fn() as any;
const mockAdminUpdateUser = jest.fn() as any;
const mockAdminDeleteUser = jest.fn() as any;
const mockSelect = jest.fn().mockReturnValue({
  eq: jest.fn().mockReturnValue({
    maybeSingle: jest.fn(),
  }),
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
} as any;

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

const { requirePlatformAdmin } = await import('../../middleware/platformAdmin.js');
const { createSupabaseAdminClient } = await import('../../supabase.js');

const mockedCreateSupabaseAdminClient = createSupabaseAdminClient as jest.MockedFunction<typeof createSupabaseAdminClient>;

describe('admin import-users', () => {
  let mockReq: Partial<AuthenticatedRequest>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    jest.clearAllMocks();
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
    mockAdminListUsers.mockResolvedValue({ data: { users: [] }, error: null });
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

    expect(mockRes.json).toHaveBeenCalledWith(
      expect.objectContaining({
        processed: 1,
        created: 1,
        failed: 0,
      })
    );
  });

  it('rolls back created auth user when entitlement provisioning fails', async () => {
    mockAdminListUsers.mockResolvedValue({ data: { users: [] }, error: null });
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

  it.skip('fails duplicate email row and continues other rows', async () => {
    mockAdminListUsers
      .mockResolvedValueOnce({ users: [{ email: 'jane@test.com' }], error: null })
      .mockResolvedValueOnce({ users: [], error: null });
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
  });
});

describe('admin usage-summary', () => {
  let mockReq: Partial<AuthenticatedRequest>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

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
    const { adminRouter } = await import('../admin.js');
    const usageRoute = adminRouter.stack.find(r => r.route?.path === '/usage-summary');
    const handler = usageRoute?.route?.stack[2]?.handle;
    if (handler) {
      await handler(mockReq as Request, mockRes as Response, mockNext);
    }
    expect(mockRes.status).toHaveBeenCalledWith(400);
  });

  it('returns 400 for invalid calendar dates in range params', async () => {
    mockReq.query = { from: '2026-02-31', to: '2026-03-01' };
    const { adminRouter } = await import('../admin.js');
    const usageRoute = adminRouter.stack.find(r => r.route?.path === '/usage-summary');
    const handler = usageRoute?.route?.stack[2]?.handle;
    if (handler) {
      await handler(mockReq as Request, mockRes as Response, mockNext);
    }
    expect(mockRes.status).toHaveBeenCalledWith(400);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Invalid date range' });
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('propagates organization lookup errors instead of returning zero summary', async () => {
    mockReq.query = { from: '2026-01-01', to: '2026-01-31', organization: 'Eastlake DECA' };

    const mockSessionsLt = jest.fn().mockReturnValue({});
    const mockSessionsGte = jest.fn().mockReturnValue({ lt: mockSessionsLt });
    const mockSessionsSelect = jest.fn().mockReturnValue({ gte: mockSessionsGte });
    const mockProfilesEq = jest.fn() as any;
    mockProfilesEq.mockResolvedValue({
      data: null,
      error: { message: 'profiles query failed' },
    });
    const mockProfilesSelect = jest.fn().mockReturnValue({ eq: mockProfilesEq });

    mockFrom.mockImplementation((table: string) => {
      if (table === 'practice_sessions') {
        return { select: mockSessionsSelect };
      }
      if (table === 'profiles') {
        return { select: mockProfilesSelect };
      }
      return { select: mockSelect, upsert: mockUpsert };
    });

    const { adminRouter } = await import('../admin.js');
    const usageRoute = adminRouter.stack.find(r => r.route?.path === '/usage-summary');
    const handler = usageRoute?.route?.stack[2]?.handle;
    if (handler) {
      await handler(mockReq as Request, mockRes as Response, mockNext);
    }

    expect(mockNext).toHaveBeenCalled();
    expect(mockRes.json).not.toHaveBeenCalled();
  });

  it('propagates session query errors instead of returning zero summary', async () => {
    const mockSessionsLt = jest.fn() as any;
    mockSessionsLt.mockResolvedValue({
      data: null,
      error: { message: 'sessions query failed' },
    });
    const mockSessionsGte = jest.fn().mockReturnValue({ lt: mockSessionsLt });
    const mockSessionsSelect = jest.fn().mockReturnValue({ gte: mockSessionsGte });

    mockFrom.mockImplementation((table: string) => {
      if (table === 'practice_sessions') {
        return { select: mockSessionsSelect };
      }
      return { select: mockSelect, upsert: mockUpsert };
    });

    const { adminRouter } = await import('../admin.js');
    const usageRoute = adminRouter.stack.find(r => r.route?.path === '/usage-summary');
    const handler = usageRoute?.route?.stack[2]?.handle;
    if (handler) {
      await handler(mockReq as Request, mockRes as Response, mockNext);
    }

    expect(mockNext).toHaveBeenCalled();
    expect(mockRes.json).not.toHaveBeenCalled();
  });

  it('propagates usage cost query errors instead of returning zero summary', async () => {
    const mockSessionsLt = jest.fn() as any;
    mockSessionsLt.mockResolvedValue({
      data: [{ user_id: 'user-1', duration_seconds: 300, created_at: '2026-01-01T10:00:00.000Z' }],
      error: null,
    });
    const mockSessionsGte = jest.fn().mockReturnValue({ lt: mockSessionsLt });
    const mockSessionsSelect = jest.fn().mockReturnValue({ gte: mockSessionsGte });

    const mockCostLt = jest.fn() as any;
    mockCostLt.mockResolvedValue({
      data: null,
      error: { message: 'cost query failed' },
    });
    const mockCostGte = jest.fn().mockReturnValue({ lt: mockCostLt });
    const mockCostSelect = jest.fn().mockReturnValue({ gte: mockCostGte });

    mockFrom.mockImplementation((table: string) => {
      if (table === 'practice_sessions') {
        return { select: mockSessionsSelect };
      }
      if (table === 'usage_cost_events') {
        return { select: mockCostSelect };
      }
      return { select: mockSelect, upsert: mockUpsert };
    });

    const { adminRouter } = await import('../admin.js');
    const usageRoute = adminRouter.stack.find(r => r.route?.path === '/usage-summary');
    const handler = usageRoute?.route?.stack[2]?.handle;
    if (handler) {
      await handler(mockReq as Request, mockRes as Response, mockNext);
    }

    expect(mockNext).toHaveBeenCalled();
    expect(mockRes.json).not.toHaveBeenCalled();
  });
});
