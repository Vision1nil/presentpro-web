import { beforeEach, describe, expect, it, jest } from '@jest/globals';

type MockFn = jest.Mock<(...args: any[]) => any>;

const mockGenerateAIScenario = jest.fn() as MockFn;

jest.unstable_mockModule('../aiScenarioGeneration.js', () => ({
  generateAIScenario: mockGenerateAIScenario,
}));

jest.unstable_mockModule('../../config/decaRoleplaySeeds.js', () => {
  const asmSeeds = [
    {
      id: 'asm-1',
      eventCode: 'ASM',
      cluster: 'marketing',
      title: 'ASM Selling One',
      topic: 'Selling',
      description: 'Selling seed one',
      pdfUrl: 'https://example.com/asm-1.pdf',
    },
    {
      id: 'asm-2',
      eventCode: 'ASM',
      cluster: 'marketing',
      title: 'ASM Selling Two',
      topic: 'Selling',
      description: 'Selling seed two',
      pdfUrl: 'https://example.com/asm-2.pdf',
    },
    {
      id: 'asm-3',
      eventCode: 'ASM',
      cluster: 'marketing',
      title: 'ASM Customer Relations One',
      topic: 'Customer Relations',
      description: 'Customer relations seed one',
      pdfUrl: 'https://example.com/asm-3.pdf',
    },
    {
      id: 'asm-4',
      eventCode: 'ASM',
      cluster: 'marketing',
      title: 'ASM Customer Relations Two',
      topic: 'Customer Relations',
      description: 'Customer relations seed two',
      pdfUrl: 'https://example.com/asm-4.pdf',
    },
  ];

  const hrmSeeds = [
    {
      id: 'hrm-1',
      eventCode: 'HRM',
      cluster: 'businessManagementAdmin',
      title: 'HRM Employee Relations One',
      topic: 'Employee Relations',
      description: 'Employee relations seed one',
      pdfUrl: 'https://example.com/hrm-1.pdf',
    },
    {
      id: 'hrm-2',
      eventCode: 'HRM',
      cluster: 'businessManagementAdmin',
      title: 'HRM Team Management One',
      topic: 'Team Management',
      description: 'Team management seed one',
      pdfUrl: 'https://example.com/hrm-2.pdf',
    },
  ];

  return {
    DECA_EVENT_METADATA: {
      ASM: { eventCode: 'ASM', eventName: 'Automotive Services Marketing', cluster: 'marketing' },
      HRM: { eventCode: 'HRM', eventName: 'Human Resources Management', cluster: 'businessManagementAdmin' },
    },
    DECA_ROLEPLAY_SEEDS: [...asmSeeds, ...hrmSeeds],
    getDecaEventMetadata: (eventCode: 'ASM' | 'HRM') => {
      return eventCode === 'ASM'
        ? { eventCode: 'ASM', eventName: 'Automotive Services Marketing', cluster: 'marketing' }
        : { eventCode: 'HRM', eventName: 'Human Resources Management', cluster: 'businessManagementAdmin' };
    },
    listDecaSeedsByEvent: (eventCode: 'ASM' | 'HRM') => {
      return eventCode === 'ASM' ? asmSeeds : hrmSeeds;
    },
    listSupportedDecaSeedEvents: () => [
      { eventCode: 'ASM', eventName: 'Automotive Services Marketing', cluster: 'marketing', seedCount: asmSeeds.length },
      { eventCode: 'HRM', eventName: 'Human Resources Management', cluster: 'businessManagementAdmin', seedCount: hrmSeeds.length },
    ],
  };
});

const {
  ADMIN_DECA_GENERATION_MODELS,
  createDecaCatalogBatch,
  deleteAllDecaCatalogScenarios,
  enqueueDecaCatalogBatchGeneration,
  runDecaCatalogGenerationBatch,
} = await import('../decaCatalogGeneration.js');

describe('decaCatalogGeneration', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('exposes the admin DECA model whitelist', () => {
    expect(ADMIN_DECA_GENERATION_MODELS.map((model: { key: string }) => model.key)).toEqual([
      'gemini-3-flash-preview',
      'gemini-3.1-pro',
      'gemini-3.1-flash-lite-preview',
      'gpt-5.4-mini',
      'gpt-5.4-nano',
    ]);
  });

  it('rolls back the batch if creating a per-event row fails', async () => {
    const deleteBatch = jest.fn();
    const createBatchEvent: any = jest.fn();
    createBatchEvent.mockResolvedValueOnce({ id: 'asm-event' });
    createBatchEvent.mockRejectedValueOnce(new Error('failed to create second event'));

    await expect(createDecaCatalogBatch({
      createdByUserId: 'user-123',
      selectedEventCodes: ['ASM', 'HRM'],
      countPerEvent: 2,
      modelKey: 'gpt-5.4-mini',
    }, {
      now: () => new Date('2026-03-24T12:00:00.000Z'),
      store: {
        createBatch: async () => ({ id: 'batch-rollback' }),
        createBatchEvent,
        deleteBatch,
        updateBatch: async () => {},
        updateBatchEvent: async () => {},
        createCatalogScenario: async () => ({ id: 'scenario-1' }),
        publishBatchEventScenarios: async () => {},
      } as any,
    })).rejects.toThrow('failed to create second event');

    expect(deleteBatch).toHaveBeenCalledWith('batch-rollback');
  });

  it('runs selected events with topic-aware seed rotation, shared model selection, and delayed publishing', async () => {
    const callLog: string[] = [];

    mockGenerateAIScenario
      .mockImplementationOnce(async (params: { request: { eventCode: string; selectedExamples: Array<{ topic: string }> }; modelOverride?: string }) => {
        callLog.push(`generate:${params.request.eventCode}:${params.request.selectedExamples[0].topic}:${params.modelOverride}`);
        return {
          type: 'deca',
          title: 'ASM Scenario 1',
          eventCode: 'ASM',
          eventName: 'Automotive Services Marketing',
          cluster: 'marketing',
          participantInstructions: ['PI 1'],
          twentyFirstCenturySkills: ['Skill 1', 'Skill 2', 'Skill 3', 'Skill 4'],
          performanceIndicators: ['Selling PI'],
          eventSituation: {
            role: 'Role',
            organization: 'Org',
            context: ['Context 1'],
            task: 'Task 1',
            presentationSetup: 'Presentation 1',
          },
          judgeRolePlay: {
            role: 'Judge',
            motivation: 'Motivation',
            openingLine: 'Opening',
            followUpQuestions: ['Q1', 'Q2'],
            closingLine: 'Closing',
          },
        };
      })
      .mockImplementationOnce(async (params: { request: { eventCode: string; selectedExamples: Array<{ topic: string }> }; modelOverride?: string }) => {
        callLog.push(`generate:${params.request.eventCode}:${params.request.selectedExamples[0].topic}:${params.modelOverride}`);
        return {
          type: 'deca',
          title: 'HRM Scenario 3',
          eventCode: 'HRM',
          eventName: 'Human Resources Management',
          cluster: 'businessManagementAdmin',
          participantInstructions: ['PI 1'],
          twentyFirstCenturySkills: ['Skill 1', 'Skill 2', 'Skill 3', 'Skill 4'],
          performanceIndicators: ['Policy PI'],
          eventSituation: {
            role: 'Role',
            organization: 'Org',
            context: ['Context 5'],
            task: 'Task 5',
            presentationSetup: 'Presentation 5',
          },
          judgeRolePlay: {
            role: 'Judge',
            motivation: 'Motivation',
            openingLine: 'Opening',
            followUpQuestions: ['Q1', 'Q2'],
            closingLine: 'Closing',
          },
        };
      })
      .mockImplementationOnce(async (params: { request: { eventCode: string; selectedExamples: Array<{ topic: string }> }; modelOverride?: string }) => {
        callLog.push(`generate:${params.request.eventCode}:${params.request.selectedExamples[0].topic}:${params.modelOverride}`);
        return {
          type: 'deca',
          title: 'ASM Scenario 2',
          eventCode: 'ASM',
          eventName: 'Automotive Services Marketing',
          cluster: 'marketing',
          participantInstructions: ['PI 1'],
          twentyFirstCenturySkills: ['Skill 1', 'Skill 2', 'Skill 3', 'Skill 4'],
          performanceIndicators: ['Customer PI'],
          eventSituation: {
            role: 'Role',
            organization: 'Org',
            context: ['Context 2'],
            task: 'Task 2',
            presentationSetup: 'Presentation 2',
          },
          judgeRolePlay: {
            role: 'Judge',
            motivation: 'Motivation',
            openingLine: 'Opening',
            followUpQuestions: ['Q1', 'Q2'],
            closingLine: 'Closing',
          },
        };
      })
      .mockRejectedValueOnce(new Error('ASM generation failed'))
      .mockImplementationOnce(async (params: { request: { eventCode: string; selectedExamples: Array<{ topic: string }> }; modelOverride?: string }) => {
        callLog.push(`generate:${params.request.eventCode}:${params.request.selectedExamples[0].topic}:${params.modelOverride}`);
        return {
          type: 'deca',
          title: 'HRM Scenario 1',
          eventCode: 'HRM',
          eventName: 'Human Resources Management',
          cluster: 'businessManagementAdmin',
          participantInstructions: ['PI 1'],
          twentyFirstCenturySkills: ['Skill 1', 'Skill 2', 'Skill 3', 'Skill 4'],
          performanceIndicators: ['Employee PI'],
          eventSituation: {
            role: 'Role',
            organization: 'Org',
            context: ['Context 3'],
            task: 'Task 3',
            presentationSetup: 'Presentation 3',
          },
          judgeRolePlay: {
            role: 'Judge',
            motivation: 'Motivation',
            openingLine: 'Opening',
            followUpQuestions: ['Q1', 'Q2'],
            closingLine: 'Closing',
          },
        };
      })
      .mockImplementationOnce(async (params: { request: { eventCode: string; selectedExamples: Array<{ topic: string }> }; modelOverride?: string }) => {
        callLog.push(`generate:${params.request.eventCode}:${params.request.selectedExamples[0].topic}:${params.modelOverride}`);
        return {
          type: 'deca',
          title: 'HRM Scenario 2',
          eventCode: 'HRM',
          eventName: 'Human Resources Management',
          cluster: 'businessManagementAdmin',
          participantInstructions: ['PI 1'],
          twentyFirstCenturySkills: ['Skill 1', 'Skill 2', 'Skill 3', 'Skill 4'],
          performanceIndicators: ['Team PI'],
          eventSituation: {
            role: 'Role',
            organization: 'Org',
            context: ['Context 4'],
            task: 'Task 4',
            presentationSetup: 'Presentation 4',
          },
          judgeRolePlay: {
            role: 'Judge',
            motivation: 'Motivation',
            openingLine: 'Opening',
            followUpQuestions: ['Q1', 'Q2'],
            closingLine: 'Closing',
          },
        };
      });

    const result = await runDecaCatalogGenerationBatch({
      createdByUserId: 'user-123',
      selectedEventCodes: ['ASM', 'HRM'],
      requestedCountPerEvent: 3,
      modelKey: 'gpt-5.4-mini',
    }, {
      now: () => new Date('2026-03-24T12:00:00.000Z'),
      store: {
        createBatch: async (input: { modelKey: string }) => {
          callLog.push(`batch:create:${input.modelKey}`);
          return { id: 'batch-1' };
        },
        createBatchEvent: async (input: { eventCode: string }) => {
          callLog.push(`event:create:${input.eventCode}`);
          return { id: `${input.eventCode.toLowerCase()}-event` };
        },
        updateBatchEvent: async (batchEventId: string, updates: { status?: string }) => {
          if (updates.status) {
            callLog.push(`event:update:${batchEventId}:${updates.status}`);
          }
        },
        createCatalogScenario: async (input: { eventCode: string; title: string; isPublished: boolean }) => {
          callLog.push(`scenario:create:${input.eventCode}:${input.isPublished}`);
          return { id: `${input.eventCode.toLowerCase()}-${input.title}` };
        },
        publishBatchEventScenarios: async (batchEventId: string) => {
          callLog.push(`event:publish:${batchEventId}`);
        },
        updateBatch: async (_batchId: string, updates: { status?: string }) => {
          if (updates.status) {
            callLog.push(`batch:update:${updates.status}`);
          }
        },
      },
    });

    expect(result.batchId).toBe('batch-1');
    expect(result.status).toBe('completed_partial');
    expect(result.totalRequested).toBe(6);
    expect(result.totalSucceeded).toBe(5);
    expect(result.totalFailed).toBe(1);

    expect(mockGenerateAIScenario).toHaveBeenCalledTimes(6);
    expect(mockGenerateAIScenario.mock.calls.every(([options]) => options.modelOverride === 'gpt-5.4-mini')).toBe(true);
    expect(mockGenerateAIScenario.mock.calls.slice(0, 3).map(([options]) => options.request.selectedExamples[0].topic)).toEqual([
      'Customer Relations',
      'Selling',
      'Customer Relations',
    ]);
    expect(mockGenerateAIScenario.mock.calls.slice(3).map(([options]) => options.request.selectedExamples[0].topic)).toEqual([
      'Employee Relations',
      'Team Management',
      'Employee Relations',
    ]);

    expect(callLog).toEqual([
      'batch:create:gpt-5.4-mini',
      'batch:update:running',
      'event:create:ASM',
      'event:update:asm-event:running',
      'generate:ASM:Customer Relations:gpt-5.4-mini',
      'scenario:create:ASM:false',
      'generate:ASM:Selling:gpt-5.4-mini',
      'scenario:create:ASM:false',
      'generate:ASM:Customer Relations:gpt-5.4-mini',
      'scenario:create:ASM:false',
      'event:publish:asm-event',
      'event:update:asm-event:published',
      'event:create:HRM',
      'event:update:hrm-event:running',
      'generate:HRM:Team Management:gpt-5.4-mini',
      'scenario:create:HRM:false',
      'generate:HRM:Employee Relations:gpt-5.4-mini',
      'scenario:create:HRM:false',
      'event:publish:hrm-event',
      'event:update:hrm-event:published_partial',
      'batch:update:completed_partial',
    ]);
  });

  it('marks the batch failed if background execution aborts outside per-seed retries', async () => {
    const updateBatch: any = jest.fn(async () => {});
    const updateBatchEvent: any = jest.fn(async () => {});
    const listBatchEvents: any = jest.fn()
      .mockImplementationOnce(async () => ([
        {
          batchEventId: 'asm-event',
          batchId: 'batch-existing',
          eventCode: 'ASM',
          eventName: 'Automotive Services Marketing',
          cluster: 'marketing',
          requestedCount: 1,
          succeededCount: 0,
          failedCount: 0,
          status: 'queued',
          startedAt: null,
          finishedAt: null,
          createdAt: '2026-03-24T12:00:00.000Z',
          updatedAt: '2026-03-24T12:00:00.000Z',
        },
      ]))
      .mockImplementationOnce(async () => ([
        {
          batchEventId: 'asm-event',
          batchId: 'batch-existing',
          eventCode: 'ASM',
          eventName: 'Automotive Services Marketing',
          cluster: 'marketing',
          requestedCount: 1,
          succeededCount: 1,
          failedCount: 0,
          status: 'running',
          startedAt: '2026-03-24T12:00:00.000Z',
          finishedAt: null,
          createdAt: '2026-03-24T12:00:00.000Z',
          updatedAt: '2026-03-24T12:00:00.000Z',
        },
      ]));

    mockGenerateAIScenario.mockResolvedValue({
      type: 'deca',
      title: 'ASM Scenario 1',
      eventCode: 'ASM',
      eventName: 'Automotive Services Marketing',
      cluster: 'marketing',
      participantInstructions: ['PI 1'],
      twentyFirstCenturySkills: ['Skill 1', 'Skill 2', 'Skill 3', 'Skill 4'],
      performanceIndicators: ['Selling PI'],
      eventSituation: {
        role: 'Role',
        organization: 'Org',
        context: ['Context 1'],
        task: 'Task 1',
        presentationSetup: 'Presentation 1',
      },
      judgeRolePlay: {
        role: 'Judge',
        motivation: 'Motivation',
        openingLine: 'Opening',
        followUpQuestions: ['Q1', 'Q2'],
        closingLine: 'Closing',
      },
    });

    await expect(enqueueDecaCatalogBatchGeneration({
      batchId: 'batch-existing',
    }, {
      now: () => new Date('2026-03-24T12:00:00.000Z'),
      store: {
        getBatch: async () => ({
          batchId: 'batch-existing',
          createdByUserId: 'user-123',
          modelKey: 'gpt-5.4-mini',
          requestedCountPerEvent: 1,
          selectedEventCodes: ['ASM'],
          status: 'queued',
          totalRequested: 0,
          totalSucceeded: 0,
          totalFailed: 0,
          startedAt: null,
          finishedAt: null,
          lastHeartbeatAt: null,
          createdAt: '2026-03-24T12:00:00.000Z',
          updatedAt: '2026-03-24T12:00:00.000Z',
        }),
        listBatchEvents,
        updateBatch,
        updateBatchEvent,
        createBatch: async () => ({ id: 'unused' }),
        createBatchEvent: async () => ({ id: 'unused' }),
        createCatalogScenario: async () => ({ id: 'scenario-1' }),
        publishBatchEventScenarios: async () => {
          throw new Error('publish failed');
        },
      } as any,
    })).rejects.toThrow('publish failed');

    expect(updateBatch).toHaveBeenCalledWith('batch-existing', expect.objectContaining({
      status: 'running',
    }));
    expect(updateBatch).toHaveBeenCalledWith('batch-existing', expect.objectContaining({
      status: 'failed',
      finishedAt: '2026-03-24T12:00:00.000Z',
    }));
    expect(updateBatchEvent).toHaveBeenCalledWith('asm-event', expect.objectContaining({
      status: 'failed',
      finishedAt: '2026-03-24T12:00:00.000Z',
    }));
  });

  it('deletes all generated catalog scenarios and returns the deleted count', async () => {
    const deleteAllCatalogScenarios = jest.fn(async () => ({ deletedCount: 14 }));

    const result = await deleteAllDecaCatalogScenarios({
      store: {
        deleteAllCatalogScenarios,
      } as any,
    });

    expect(result).toEqual({
      deletedCount: 14,
    });
    expect(deleteAllCatalogScenarios).toHaveBeenCalledTimes(1);
  });
});
