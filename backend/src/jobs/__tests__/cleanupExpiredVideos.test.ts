import { beforeEach, describe, expect, it, jest } from '@jest/globals';

type MockFn = jest.Mock<(...args: any[]) => any>;

const mockFrom = jest.fn() as MockFn;
const mockDelete = jest.fn() as MockFn;
const mockDeleteEq = jest.fn() as MockFn;
const mockDeleteLte = jest.fn() as MockFn;
const mockUpdate = jest.fn() as MockFn;
const mockUpdateEq = jest.fn() as MockFn;
const mockUpdateLte = jest.fn() as MockFn;
const mockProfileUpdate = jest.fn() as MockFn;
const mockProfileUpdateLte = jest.fn() as MockFn;
const mockSelect = jest.fn() as MockFn;
const mockLt = jest.fn() as MockFn;
const mockRange = jest.fn() as MockFn;
const mockStorageFrom = jest.fn() as MockFn;
const mockStorageRemove = jest.fn() as MockFn;

const mockSupabaseClient = {
  from: mockFrom,
  storage: {
    from: mockStorageFrom,
  },
};

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

const { cleanupExpiredVideos } = await import('../cleanupExpiredVideos.js');

describe('cleanupExpiredVideos', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    mockDeleteLte.mockResolvedValue({ error: null });
    mockDeleteEq.mockReturnValue({ lte: mockDeleteLte });
    mockDelete.mockReturnValue({ eq: mockDeleteEq });

    mockUpdateLte.mockResolvedValue({ error: null });
    mockUpdateEq.mockReturnValue({ lte: mockUpdateLte });
    mockUpdate.mockReturnValue({ eq: mockUpdateEq });

    mockProfileUpdateLte.mockResolvedValue({ error: null });
    mockProfileUpdate.mockReturnValue({ lte: mockProfileUpdateLte });

    mockRange.mockResolvedValue({ data: [], error: null });
    mockLt.mockReturnValue({ range: mockRange });
    mockSelect.mockReturnValue({ lt: mockLt });

    mockStorageRemove.mockResolvedValue({ error: null });
    mockStorageFrom.mockReturnValue({ remove: mockStorageRemove });

    mockFrom.mockImplementation((table: unknown) => {
      const tableName = String(table);
      if (tableName === 'llm_coach_notes') {
        return { delete: mockDelete };
      }
      if (tableName === 'practice_sessions') {
        return { update: mockUpdate, select: mockSelect };
      }
      if (tableName === 'profiles') {
        return { update: mockProfileUpdate };
      }
      return {};
    });
  });

  it('removes expired demo notes and clears demo transcripts before video cleanup', async () => {
    await cleanupExpiredVideos();

    expect(mockFrom).toHaveBeenCalledWith('llm_coach_notes');
    expect(mockDelete).toHaveBeenCalled();
    expect(mockDeleteEq).toHaveBeenCalledWith('is_demo', true);
    expect(mockDeleteLte).toHaveBeenCalledWith('demo_retention_expires_at', expect.any(String));

    expect(mockFrom).toHaveBeenCalledWith('practice_sessions');
    expect(mockUpdate).toHaveBeenCalledWith(expect.objectContaining({
      transcript: null,
    }));
    expect(mockUpdateEq).toHaveBeenCalledWith('is_demo', true);
    expect(mockUpdateLte).toHaveBeenCalledWith('demo_retention_expires_at', expect.any(String));

    expect(mockFrom).toHaveBeenCalledWith('profiles');
    expect(mockProfileUpdate).toHaveBeenCalledWith(expect.objectContaining({
      demo_status: 'expired',
    }));
    expect(mockProfileUpdateLte).toHaveBeenCalledWith('demo_expires_at', expect.any(String));

    expect(mockSelect).toHaveBeenCalledWith('id, user_id');
    expect(mockLt).toHaveBeenCalledWith('created_at', expect.any(String));
    expect(mockRange).toHaveBeenCalledWith(0, 99);
  });
});
