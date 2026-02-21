import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '../../types/api.js';

const mockMaybeSingle = jest.fn() as any;
const mockEq = jest.fn().mockReturnValue({ maybeSingle: mockMaybeSingle });
const mockSelect = jest.fn().mockReturnValue({ eq: mockEq });
const mockFrom = jest.fn().mockReturnValue({ select: mockSelect });

const mockSupabaseClient = {
  from: mockFrom,
};

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

const { requirePlatformAdmin } = await import('../platformAdmin.js');
const { createSupabaseAdminClient } = await import('../../supabase.js');

const mockedCreateSupabaseAdminClient = createSupabaseAdminClient as jest.MockedFunction<typeof createSupabaseAdminClient>;

describe('requirePlatformAdmin', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockReq = {
      headers: {},
      user: { id: 'user-123' },
    } as unknown as AuthenticatedRequest;
    mockRes = {
      status: jest.fn().mockReturnThis() as unknown as Response['status'],
      json: jest.fn() as unknown as Response['json'],
    };
    mockNext = jest.fn();
    jest.clearAllMocks();
    mockedCreateSupabaseAdminClient.mockReturnValue(mockSupabaseClient as any);
  });

  it('returns 500 when user is not authenticated', async () => {
    (mockReq as any).user = undefined;
    await requirePlatformAdmin(mockReq as Request, mockRes as Response, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(500);
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('returns 403 when role is not platform_admin', async () => {
    mockMaybeSingle.mockResolvedValue({ data: { role: 'user' }, error: null });
    await requirePlatformAdmin(mockReq as Request, mockRes as Response, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(403);
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('calls next when role is platform_admin', async () => {
    mockMaybeSingle.mockResolvedValue({ data: { role: 'platform_admin' }, error: null });
    await requirePlatformAdmin(mockReq as Request, mockRes as Response, mockNext);
    expect(mockNext).toHaveBeenCalled();
    expect(mockRes.status).not.toHaveBeenCalled();
  });

  it('returns 500 when supabase client is unavailable', async () => {
    mockedCreateSupabaseAdminClient.mockReturnValue(null);
    await requirePlatformAdmin(mockReq as Request, mockRes as Response, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(500);
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('returns 500 when role lookup fails', async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: { message: 'query failed' } });
    await requirePlatformAdmin(mockReq as Request, mockRes as Response, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(500);
    expect(mockNext).not.toHaveBeenCalled();
  });
});
