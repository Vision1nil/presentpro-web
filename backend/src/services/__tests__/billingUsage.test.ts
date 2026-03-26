import { describe, it, expect, jest, beforeEach } from '@jest/globals';

const TEST_USER_ID = '550e8400-e29b-41d4-a716-446655440000';

type MockFn = jest.Mock<(...args: any[]) => any>;

const mockSingle = jest.fn() as MockFn;
const mockInsert = jest.fn() as MockFn;
const mockRpc = jest.fn() as MockFn;

// Create a mock supabase client builder
function createMockSupabaseClient() {
  const createEqChain = () => {
    const chain: Record<string, MockFn> = {
      eq: jest.fn(() => chain),
      single: mockSingle,
      maybeSingle: mockSingle,
    };
    return chain;
  };

  return {
    rpc: mockRpc,
    from: jest.fn(() => ({
      select: jest.fn((cols?: string) => {
        const selectChain: Record<string, MockFn> = createEqChain();
        return selectChain;
      }),
      insert: mockInsert,
      update: jest.fn(() => ({
        eq: jest.fn(() => ({
          eq: jest.fn(() => ({ error: null })),
        })),
      })),
    })),
  };
}

const mockSupabaseClient = createMockSupabaseClient();

jest.unstable_mockModule('../../supabase.js', () => ({
  getSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

const {
  getBillingStatus,
  getAIScenarioWeeklyUsage,
  getChatMessagesPerSessionLimit,
  recordUsage,
  reserveMonthlyUsageWithinLimits,
  releaseMonthlyUsageReservation,
  consumeFeatureUsageWithinLimit,
  releaseFeatureUsageConsumption,
} = await import('../billingUsage.js');

describe('billingUsage', () => {
  beforeEach(() => {
    mockSingle.mockReset();
    mockInsert.mockReset();
    mockRpc.mockReset();
    mockSingle.mockResolvedValue({ data: null, error: null });
  });

  describe('getBillingStatus', () => {
    it('returns default status for user without entitlement', async () => {
      mockSingle.mockResolvedValue({ data: null, error: null });

      const status = await getBillingStatus(TEST_USER_ID);
      expect(status.entitlement.isActive).toBe(false);
      expect(status.entitlement.planCode).toBe('none');
      expect(status.limits.minutes).toBe(0);
      expect(status.premiumFeatures.customPracticeOther).toBe(false);
      expect(status.premiumFeatures.aiGeneratedScenarios).toBe(false);
    });

    it('returns active status for premium subscription', async () => {
      mockSingle
        .mockResolvedValueOnce({
          data: {
            plan_code: 'premium_monthly',
            access_level: 'premium',
            billing_status: 'active',
            interval: 'month',
            current_period_end: '2026-12-01T00:00:00Z',
            cancel_at_period_end: false,
            lifetime_granted_at: null,
          },
          error: null,
        })
        .mockResolvedValueOnce({
          data: {
            user_id: TEST_USER_ID,
            period_start: '2026-02-01',
            minutes_used: 120,
            sessions_used: 15,
            chat_messages_used: 8,
            transcript_tokens_used: 50000,
            storage_bytes_used: 10485760,
          },
          error: null,
        });

      const status = await getBillingStatus(TEST_USER_ID);
      expect(status.entitlement.isActive).toBe(true);
      expect(status.entitlement.planCode).toBe('premium_monthly');
      expect(status.entitlement.accessLevel).toBe('premium');
      expect(status.limits.minutes).toBe(1500);
      expect(status.limits.sessions).toBe(225);
      expect(status.usage.minutesUsed).toBe(120);
      expect(status.usage.sessionsUsed).toBe(15);
      expect(status.premiumFeatures.customPracticeOther).toBe(true);
      expect(status.premiumFeatures.aiGeneratedScenarios).toBe(true);
    });

    it('returns active status for lifetime plan', async () => {
      mockSingle.mockResolvedValue({
        data: {
          plan_code: 'lifetime',
          access_level: 'lifetime',
          billing_status: 'active',
          interval: 'lifetime',
          current_period_end: null,
          cancel_at_period_end: false,
          lifetime_granted_at: '2026-01-15T00:00:00Z',
        },
        error: null,
      });

      const status = await getBillingStatus(TEST_USER_ID);
      expect(status.entitlement.isActive).toBe(true);
      expect(status.entitlement.accessLevel).toBe('lifetime');
      expect(status.premiumFeatures.aiGeneratedScenarios).toBe(true);
    });

    it('returns inactive for expired subscription', async () => {
      mockSingle.mockResolvedValue({
        data: {
          plan_code: 'base_monthly',
          access_level: 'base',
          billing_status: 'active',
          interval: 'month',
          current_period_end: '2025-12-01T00:00:00Z', // Expired
          cancel_at_period_end: false,
          lifetime_granted_at: null,
        },
        error: null,
      });

      const status = await getBillingStatus(TEST_USER_ID);
      expect(status.entitlement.isActive).toBe(false);
    });

    it('returns inactive for past_due billing status', async () => {
      mockSingle.mockResolvedValue({
        data: {
          plan_code: 'premium_monthly',
          access_level: 'premium',
          billing_status: 'past_due',
          interval: 'month',
          current_period_end: '2026-12-01T00:00:00Z',
          cancel_at_period_end: false,
          lifetime_granted_at: null,
        },
        error: null,
      });

      const status = await getBillingStatus(TEST_USER_ID);
      expect(status.entitlement.isActive).toBe(false);
    });

    it('returns active for trialing status', async () => {
      mockSingle.mockResolvedValue({
        data: {
          plan_code: 'premium_monthly',
          access_level: 'premium',
          billing_status: 'trialing',
          interval: 'month',
          current_period_end: '2026-12-01T00:00:00Z',
          cancel_at_period_end: false,
          lifetime_granted_at: null,
        },
        error: null,
      });

      const status = await getBillingStatus(TEST_USER_ID);
      expect(status.entitlement.isActive).toBe(true);
    });

    it('returns zero usage when no usage record exists', async () => {
      mockSingle
        .mockResolvedValueOnce({
          data: {
            plan_code: 'base_monthly',
            access_level: 'base',
            billing_status: 'active',
            interval: 'month',
            current_period_end: '2026-12-01T00:00:00Z',
            cancel_at_period_end: false,
            lifetime_granted_at: null,
          },
          error: null,
        })
        .mockResolvedValueOnce({ data: null, error: null }); // No usage record

      const status = await getBillingStatus(TEST_USER_ID);
      expect(status.usage.minutesUsed).toBe(0);
      expect(status.usage.sessionsUsed).toBe(0);
      expect(status.usage.chatMessagesUsed).toBe(0);
    });

    it('returns unbounded usage limits for platform admins without changing entitlement', async () => {
      mockSingle
        .mockResolvedValueOnce({
          data: {
            plan_code: 'base_monthly',
            access_level: 'base',
            billing_status: 'active',
            interval: 'month',
            current_period_end: '2026-12-01T00:00:00Z',
            cancel_at_period_end: false,
            lifetime_granted_at: null,
          },
          error: null,
        })
        .mockResolvedValueOnce({
          data: {
            user_id: TEST_USER_ID,
            period_start: '2026-02-01',
            minutes_used: 120,
            sessions_used: 15,
            chat_messages_used: 8,
            transcript_tokens_used: 50000,
            storage_bytes_used: 10485760,
          },
          error: null,
        })
        .mockResolvedValueOnce({
          data: {
            role: 'platform_admin',
          },
          error: null,
        });

      const status = await getBillingStatus(TEST_USER_ID);
      expect(status.entitlement.accessLevel).toBe('base');
      expect(status.limits.minutes).toBe(2_147_483_647);
      expect(status.limits.sessions).toBe(2_147_483_647);
      expect(status.limits.chatMessagesPerSession).toBe(2_147_483_647);
      expect(status.limits.chatMessagesMonthlyTotal).toBe(2_147_483_647);
      expect(status.limits.improvementPlansPerWeek).toBe(2_147_483_647);
      expect(status.limits.improvementAnalysisRefreshesPerDay).toBe(2_147_483_647);
      expect(status.limits.aiScenarioUnitsPerWeek).toBe(2_147_483_647);
      expect(status.usage.minutesUsed).toBe(120);
    });
  });

  describe('getChatMessagesPerSessionLimit', () => {
    it('returns the exact billing limit, including zero', async () => {
      mockSingle
        .mockResolvedValueOnce({
          data: {
            plan_code: 'none',
            access_level: 'none',
            billing_status: 'inactive',
            interval: 'none',
            current_period_end: null,
            cancel_at_period_end: false,
            lifetime_granted_at: null,
          },
          error: null,
        })
        .mockResolvedValueOnce({
          data: null,
          error: null,
        });

      const limit = await getChatMessagesPerSessionLimit(TEST_USER_ID, 30);
      expect(limit).toBe(0);
    });

    it('falls back when billing lookup throws', async () => {
      const { getSupabaseAdminClient } = await import('../../supabase.js');
      (getSupabaseAdminClient as jest.Mock).mockReturnValueOnce(null);

      const limit = await getChatMessagesPerSessionLimit(TEST_USER_ID, 30);
      expect(limit).toBe(30);
    });
  });

  describe('getAIScenarioWeeklyUsage', () => {
    it('returns the weekly AI scenario unit usage count', async () => {
      mockSingle.mockResolvedValue({
        data: {
          usage_count: 12,
        },
        error: null,
      });

      const usage = await getAIScenarioWeeklyUsage(TEST_USER_ID);
      expect(usage.used).toBe(12);
      expect(usage.periodStart).toEqual(expect.any(String));
    });
  });

  describe('recordUsage', () => {
    it('creates new usage record when none exists', async () => {
      mockSingle.mockResolvedValue({ data: null, error: null });
      mockInsert.mockResolvedValue({ error: null });

      await recordUsage(TEST_USER_ID, 'minutes', 10);
      expect(mockInsert).toHaveBeenCalled();
    });

    it('throws error when database is unavailable', async () => {
      const { getSupabaseAdminClient } = await import('../../supabase.js');
      (getSupabaseAdminClient as jest.Mock).mockReturnValueOnce(null);

      await expect(recordUsage(TEST_USER_ID, 'minutes', 10)).rejects.toThrow('Database unavailable');
    });
  });

  describe('reserveMonthlyUsageWithinLimits', () => {
    it('returns true when reservation succeeds', async () => {
      mockRpc.mockResolvedValue({ data: true, error: null });

      await expect(
        reserveMonthlyUsageWithinLimits(TEST_USER_ID, 5, 1, 500, 75)
      ).resolves.toEqual(
        expect.objectContaining({
          reserved: true,
          periodStart: expect.any(String),
        })
      );
      expect(mockRpc).toHaveBeenCalledWith(
        'try_reserve_monthly_usage',
        expect.objectContaining({
          p_user_id: TEST_USER_ID,
          p_minutes_delta: 5,
          p_sessions_delta: 1,
          p_period_start: expect.any(String),
        })
      );
    });

    it('returns false when reservation is denied', async () => {
      mockRpc.mockResolvedValue({ data: false, error: null });
      await expect(
        reserveMonthlyUsageWithinLimits(TEST_USER_ID, 5, 1, 500, 75)
      ).resolves.toEqual(
        expect.objectContaining({
          reserved: false,
          periodStart: expect.any(String),
        })
      );
    });
  });

  describe('releaseMonthlyUsageReservation', () => {
    it('calls release rpc', async () => {
      mockRpc.mockResolvedValue({ data: true, error: null });

      await releaseMonthlyUsageReservation(TEST_USER_ID, 5, 1);
      expect(mockRpc).toHaveBeenCalledWith(
        'release_monthly_usage_reservation',
        expect.objectContaining({
          p_user_id: TEST_USER_ID,
          p_minutes_delta: 5,
          p_sessions_delta: 1,
          p_period_start: null,
        })
      );
    });
  });

  describe('consumeFeatureUsageWithinLimit', () => {
    it('returns true when feature usage is consumed', async () => {
      mockRpc.mockResolvedValue({ data: true, error: null });

      await expect(
        consumeFeatureUsageWithinLimit(TEST_USER_ID, 'improvement_plan_create', 'week', 1, 1)
      ).resolves.toEqual(
        expect.objectContaining({
          consumed: true,
          periodStart: expect.any(String),
        })
      );
      expect(mockRpc).toHaveBeenCalledWith(
        'try_consume_feature_usage',
        expect.objectContaining({
          p_user_id: TEST_USER_ID,
          p_feature_key: 'improvement_plan_create',
          p_period_type: 'week',
          p_limit: 1,
          p_amount: 1,
          p_period_start: expect.any(String),
        })
      );
    });

    it('returns false when feature usage is denied', async () => {
      mockRpc.mockResolvedValue({ data: false, error: null });
      await expect(
        consumeFeatureUsageWithinLimit(TEST_USER_ID, 'improvement_analysis_refresh', 'day', 1, 1)
      ).resolves.toEqual(
        expect.objectContaining({
          consumed: false,
          periodStart: expect.any(String),
        })
      );
    });
  });

  describe('releaseFeatureUsageConsumption', () => {
    it('calls feature usage release rpc', async () => {
      mockRpc.mockResolvedValue({ data: true, error: null });

      await releaseFeatureUsageConsumption(TEST_USER_ID, 'improvement_analysis_refresh', 'day', 1);
      expect(mockRpc).toHaveBeenCalledWith(
        'release_feature_usage',
        expect.objectContaining({
          p_user_id: TEST_USER_ID,
          p_feature_key: 'improvement_analysis_refresh',
          p_period_type: 'day',
          p_amount: 1,
          p_period_start: null,
        })
      );
    });
  });
});
