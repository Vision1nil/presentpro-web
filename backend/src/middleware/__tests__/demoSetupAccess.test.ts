import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockGetBillingStatus = jest.fn<any>();
const mockGetDemoProfileState = jest.fn<any>();
const mockCreateSupabaseAdminClient = jest.fn<any>();

jest.unstable_mockModule('../../services/billingUsage.js', () => ({
  getBillingStatus: mockGetBillingStatus,
}));

jest.unstable_mockModule('../../services/demoAccess.js', () => ({
  getDemoProfileState: mockGetDemoProfileState,
}));

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: mockCreateSupabaseAdminClient,
}));

const { requireDemoSetupAccess } = await import('../demoSetupAccess.js');

describe('requireDemoSetupAccess', () => {
  const req = { user: { id: 'demo-user-id' } } as any;
  let res: any;
  let next: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    next = jest.fn();

    mockGetBillingStatus.mockResolvedValue({
      entitlement: {
        isActive: false,
        accessLevel: 'none',
      },
    });
    mockCreateSupabaseAdminClient.mockReturnValue({ from: jest.fn() });
    mockGetDemoProfileState.mockResolvedValue({
      status: 'eligible',
      sessionId: 'session-id',
      startedAt: null,
      completedAt: null,
      expiresAt: null,
    });
  });

  it('allows completed demo accounts to finish existing demo processing routes', async () => {
    mockGetDemoProfileState.mockResolvedValue({
      status: 'completed',
      sessionId: 'session-id',
      startedAt: '2026-03-12T00:00:00.000Z',
      completedAt: '2026-03-12T00:10:00.000Z',
      expiresAt: '2026-06-10T00:10:00.000Z',
    });

    await requireDemoSetupAccess(req, res, next);

    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('still blocks expired demo accounts', async () => {
    mockGetDemoProfileState.mockResolvedValue({
      status: 'expired',
      sessionId: 'session-id',
      startedAt: '2026-03-12T00:00:00.000Z',
      completedAt: '2026-03-12T00:10:00.000Z',
      expiresAt: '2026-03-12T00:10:00.000Z',
    });

    await requireDemoSetupAccess(req, res, next);

    expect(res.status).toHaveBeenCalledWith(403);
    expect(next).not.toHaveBeenCalled();
  });
});
