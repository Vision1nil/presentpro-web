import { describe, it, expect, jest, beforeEach } from '@jest/globals';

const TEST_USER_ID = '550e8400-e29b-41d4-a716-446655440000';

type MockFn = jest.Mock<(...args: any[]) => any>;

const mockSingle = jest.fn() as MockFn;
const mockInsert = jest.fn() as MockFn;

// Create a mock supabase client builder
function createMockSupabaseClient() {
  return {
    from: jest.fn(() => ({
      select: jest.fn((cols?: string) => {
        const selectChain: Record<string, MockFn> = {
          eq: jest.fn((col: string, val: unknown) => {
            // Return an object that can chain another eq or call single
            const eqChain = {
              eq: jest.fn((col2: string, val2: unknown) => ({
                single: mockSingle,
              })),
              single: mockSingle,
            };
            return eqChain;
          }),
          single: mockSingle,
        };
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

const { getBillingStatus, recordUsage } = await import('../billingUsage.js');

describe('billingUsage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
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
});
