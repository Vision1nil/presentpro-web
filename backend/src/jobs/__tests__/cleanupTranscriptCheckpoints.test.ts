import { describe, it, expect, jest, beforeEach } from '@jest/globals';

// Type definitions for mocks
type MockFn = jest.Mock<(...args: any[]) => any>;

// Setup mocks
const mockFrom = jest.fn() as MockFn;
const mockDelete = jest.fn() as MockFn;
const mockEq = jest.fn() as MockFn;
const mockLte = jest.fn() as MockFn;

const mockSupabaseClient = {
  from: mockFrom,
};

jest.unstable_mockModule('../../supabase.js', () => ({
  getSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

// Dynamic imports after mock setup
const { cleanupTranscriptCheckpoints } = await import('../cleanupTranscriptCheckpoints.js');

describe('cleanupTranscriptCheckpoints', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup the chain: from().delete().eq().lte()
    mockDelete.mockReturnValue({ eq: mockEq });
    mockEq.mockReturnValue({ lte: mockLte });
    mockLte.mockResolvedValue({ data: null, error: null, count: 5 });
    mockFrom.mockReturnValue({ delete: mockDelete });
  });

  it('deletes rows with purge_after <= now()', async () => {
    await cleanupTranscriptCheckpoints();
    
    expect(mockFrom).toHaveBeenCalledWith('session_transcript_checkpoints');
    expect(mockDelete).toHaveBeenCalledWith({ count: 'exact' });
    expect(mockEq).toHaveBeenCalledWith('is_final_flush', false);
    expect(mockLte).toHaveBeenCalledWith('purge_after', expect.any(String));
  });

  it('returns count of deleted rows', async () => {
    mockLte.mockResolvedValue({ data: null, error: null, count: 10 });
    
    const result = await cleanupTranscriptCheckpoints();
    
    expect(result).toBe(10);
  });

  it('handles errors gracefully', async () => {
    mockLte.mockResolvedValue({ data: null, error: new Error('DB error'), count: null });
    
    const result = await cleanupTranscriptCheckpoints();
    
    expect(result).toBe(0);
  });

  it('returns 0 when supabase client is unavailable', async () => {
    const { getSupabaseAdminClient } = await import('../../supabase.js');
    (getSupabaseAdminClient as jest.MockedFunction<typeof getSupabaseAdminClient>).mockReturnValueOnce(null);
    
    const result = await cleanupTranscriptCheckpoints();
    
    expect(result).toBe(0);
  });

  it('returns 0 when RUN_TRANSCRIPT_CLEANUP is false', async () => {
    const originalEnv = process.env.RUN_TRANSCRIPT_CLEANUP;
    process.env.RUN_TRANSCRIPT_CLEANUP = 'false';
    
    const result = await cleanupTranscriptCheckpoints();
    
    expect(result).toBe(0);
    expect(mockFrom).not.toHaveBeenCalled();
    
    process.env.RUN_TRANSCRIPT_CLEANUP = originalEnv;
  });
});
