import { beforeEach, describe, expect, it, jest } from '@jest/globals';

type MockFn = jest.Mock<(...args: any[]) => any>;

const mockSelect = jest.fn() as MockFn;
const mockNot = jest.fn() as MockFn;
const mockDelete = jest.fn() as MockFn;
const mockFrom = jest.fn() as MockFn;
const mockCreateSupabaseAdminClient = jest.fn() as MockFn;

jest.unstable_mockModule('../aiScenarioGeneration.js', () => ({
  generateAIScenario: jest.fn(),
}));

jest.unstable_mockModule('../../config/decaRoleplaySeeds.js', () => ({
  DECA_EVENT_METADATA: {
    ASM: { eventCode: 'ASM', eventName: 'Automotive Services Marketing', cluster: 'marketing' },
  },
  getDecaEventMetadata: () => ({ eventCode: 'ASM', eventName: 'Automotive Services Marketing', cluster: 'marketing' }),
  listDecaSeedsByEvent: () => [],
  listSupportedDecaSeedEvents: () => [],
}));

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: mockCreateSupabaseAdminClient,
}));

const { deleteAllDecaCatalogScenarios } = await import('../decaCatalogGeneration.js');

describe('decaCatalogGeneration delete-all default store', () => {
  beforeEach(() => {
    jest.clearAllMocks();

    mockSelect.mockResolvedValue({
      data: [{ id: 'scenario-1' }, { id: 'scenario-2' }],
      error: null,
    });
    mockNot.mockReturnValue({
      select: mockSelect,
    });
    mockDelete.mockReturnValue({
      not: mockNot,
    });
    mockFrom.mockReturnValue({
      delete: mockDelete,
    });
    mockCreateSupabaseAdminClient.mockReturnValue({
      from: mockFrom,
    });
  });

  it('adds an explicit where-clause-compatible filter before deleting all catalog scenarios', async () => {
    const result = await deleteAllDecaCatalogScenarios();

    expect(mockFrom).toHaveBeenCalledWith('generated_deca_catalog');
    expect(mockDelete).toHaveBeenCalledTimes(1);
    expect(mockNot).toHaveBeenCalledWith('id', 'is', null);
    expect(mockSelect).toHaveBeenCalledWith('id');
    expect(result).toEqual({ deletedCount: 2 });
  });
});
