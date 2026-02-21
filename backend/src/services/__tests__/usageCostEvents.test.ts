import { describe, it, expect, jest, beforeEach } from '@jest/globals';

const mockMaybeSingle = jest.fn() as any;
const mockEq = jest.fn().mockReturnValue({ maybeSingle: mockMaybeSingle });
const mockSelect = jest.fn().mockReturnValue({ eq: mockEq });

const mockInsert = jest.fn() as any;
const mockInsertFn = jest.fn().mockReturnValue({ insert: mockInsert });

let callCount = 0;
const mockFrom = jest.fn().mockImplementation(() => {
  callCount++;
  if (callCount === 1) {
    return { select: mockSelect };
  }
  return { insert: mockInsert };
});

const mockSupabaseClient = {
  from: mockFrom,
};

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

const { recordUsageCostEvent } = await import('../usageCostEvents.js');
const { createSupabaseAdminClient } = await import('../../supabase.js');

const mockedCreateSupabaseAdminClient = createSupabaseAdminClient as jest.MockedFunction<typeof createSupabaseAdminClient>;

describe('recordUsageCostEvent', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    callCount = 0;
    mockedCreateSupabaseAdminClient.mockReturnValue(mockSupabaseClient as any);
  });

  it('writes usage cost event with current organization', async () => {
    mockMaybeSingle.mockResolvedValue({ data: { organization: 'Eastlake DECA' }, error: null });
    mockInsert.mockResolvedValue({ error: null });

    await recordUsageCostEvent({
      userId: 'user-123',
      source: 'gemini_coach',
      estimatedCostUsd: 0.123456,
    });

    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 'user-123',
        source: 'gemini_coach',
        estimated_cost_usd: 0.123456,
        organization: 'Eastlake DECA',
      })
    );
  });

  it('handles missing organization gracefully', async () => {
    mockMaybeSingle.mockResolvedValue({ data: null, error: null });
    mockInsert.mockResolvedValue({ error: null });

    await recordUsageCostEvent({
      userId: 'user-456',
      source: 'assemblyai_prerecorded',
      estimatedCostUsd: 0.05,
    });

    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 'user-456',
        organization: null,
      })
    );
  });

  it('throws when supabase client is unavailable', async () => {
    mockedCreateSupabaseAdminClient.mockReturnValue(null);
    await expect(
      recordUsageCostEvent({
        userId: 'user-123',
        source: 'gemini_coach',
        estimatedCostUsd: 0.1,
      })
    ).rejects.toThrow('Database unavailable');
  });
});
