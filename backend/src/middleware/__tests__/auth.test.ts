import { describe, it, expect, jest, beforeEach } from '@jest/globals';
import type { Request, Response, NextFunction } from 'express';

// Type for the mock getUser function
type MockGetUserFn = jest.Mock<() => Promise<{
  data: { user: { id: string; email?: string } | null };
  error: Error | null;
}>>;

// For ESM mocking, we need to mock before importing the module under test
const mockGetUser = jest.fn() as MockGetUserFn;
const mockSupabaseClient = {
  auth: {
    getUser: mockGetUser,
  },
};

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

// Dynamic import after mock setup
const { authMiddleware } = await import('../auth.js');
const { createSupabaseAdminClient } = await import('../../supabase.js');

const mockedCreateSupabaseAdminClient = createSupabaseAdminClient as jest.MockedFunction<typeof createSupabaseAdminClient>;

describe('authMiddleware', () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let mockNext: NextFunction;

  beforeEach(() => {
    mockReq = { headers: {} };
    mockRes = {
      status: jest.fn().mockReturnThis() as unknown as Response['status'],
      json: jest.fn() as unknown as Response['json'],
    };
    mockNext = jest.fn();
    jest.clearAllMocks();
    // Reset to return the mock client by default
    mockedCreateSupabaseAdminClient.mockReturnValue(mockSupabaseClient as any);
  });

  it('returns 401 when no Authorization header', async () => {
    await authMiddleware(mockReq as Request, mockRes as Response, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(401);
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('returns 401 when Authorization header does not start with Bearer', async () => {
    mockReq.headers = { authorization: 'Basic some-token' };
    await authMiddleware(mockReq as Request, mockRes as Response, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(401);
    expect(mockNext).not.toHaveBeenCalled();
  });

  it('returns 500 when Supabase client is unavailable', async () => {
    mockReq.headers = { authorization: 'Bearer valid-token' };
    mockedCreateSupabaseAdminClient.mockReturnValue(null);

    await authMiddleware(mockReq as Request, mockRes as Response, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(500);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Auth service unavailable' });
  });

  it('returns 401 when token is invalid', async () => {
    mockReq.headers = { authorization: 'Bearer invalid-token' };
    mockGetUser.mockResolvedValue({ data: { user: null }, error: new Error('Invalid') });

    await authMiddleware(mockReq as Request, mockRes as Response, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(401);
  });

  it('attaches user and calls next when token is valid', async () => {
    mockReq.headers = { authorization: 'Bearer valid-token' };
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-123', email: 'test@example.com' } },
      error: null,
    });

    await authMiddleware(mockReq as Request, mockRes as Response, mockNext);
    expect((mockReq as any).user).toEqual({ id: 'user-123', email: 'test@example.com' });
    expect(mockNext).toHaveBeenCalled();
  });

  it('returns 401 when getUser throws an exception', async () => {
    mockReq.headers = { authorization: 'Bearer valid-token' };
    mockGetUser.mockRejectedValue(new Error('Network error'));

    await authMiddleware(mockReq as Request, mockRes as Response, mockNext);
    expect(mockRes.status).toHaveBeenCalledWith(401);
    expect(mockRes.json).toHaveBeenCalledWith({ error: 'Invalid token' });
  });
});
