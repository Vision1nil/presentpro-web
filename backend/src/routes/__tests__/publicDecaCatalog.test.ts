import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import type { Application } from 'express';

const TEST_EVENT_CODE = 'ASM';
const TEST_EVENT_NAME = 'Automotive Services Marketing';
const TEST_CLUSTER = 'marketing';

const mockOrder: any = jest.fn();
const mockEq: any = jest.fn();
const mockSelect: any = jest.fn();
const mockFrom: any = jest.fn();

const mockSupabaseClient = {
  from: mockFrom,
} as any;

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
  getSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

const { v1Router } = await import('../index.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');
const {
  getPublicDecaCatalogScenario,
  getPublicDecaCatalogSummary,
  getPublicDecaCatalogTopics,
  listPublicDecaCatalogEntries,
} = await import('../../services/decaCatalogRead.js');

function createQueryBuilder(rows: unknown[]): any {
  const queryBuilder = {
    eq: mockEq.mockReturnThis(),
    order: mockOrder.mockResolvedValue({ data: rows, error: null }),
  } as any;

  mockFrom.mockReturnValue({ select: mockSelect });
  mockSelect.mockReturnValue(queryBuilder);
  mockEq.mockReturnThis();
  mockOrder.mockResolvedValue({ data: rows, error: null });

  return queryBuilder;
}

describe('public deca catalog route', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1', v1Router);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns published ASM scenarios and hides unpublished rows', async () => {
    const rows = [
      {
        id: '11111111-1111-4111-8111-111111111111',
        batch_id: '22222222-2222-4222-8222-222222222222',
        title: 'Quick Service Upsell',
        source_topic: 'Customer Retention',
        payload: { summary: 'Recover loyalty after service slip' },
        created_at: '2026-03-24T10:00:00.000Z',
        is_published: true,
      },
      {
        id: '33333333-3333-4333-8333-333333333333',
        batch_id: '22222222-2222-4222-8222-222222222222',
        title: 'Brand Repair Sprint',
        source_topic: 'Crisis Communications',
        payload: { summary: 'Rebuild trust after complaint spike' },
        created_at: '2026-03-24T11:00:00.000Z',
        is_published: true,
      },
      {
        id: '44444444-4444-4444-8444-444444444444',
        batch_id: '22222222-2222-4222-8222-222222222222',
        title: 'Hidden Draft Scenario',
        source_topic: 'Should Not Leak',
        created_at: '2026-03-24T12:00:00.000Z',
        is_published: false,
      },
    ];

    createQueryBuilder(rows);

    const res = await request(app).get(`/v1/deca-catalog/${TEST_EVENT_CODE}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({
        eventCode: TEST_EVENT_CODE,
        eventName: TEST_EVENT_NAME,
        cluster: TEST_CLUSTER,
        total: 2,
      })
    );
    expect(res.body.scenarios).toHaveLength(2);
    expect(res.body.scenarios.map((scenario: { title: string }) => scenario.title)).toEqual([
      'Quick Service Upsell',
      'Brand Repair Sprint',
    ]);
    expect(res.body.scenarios.map((scenario: { summary: string }) => scenario.summary)).toEqual([
      'Recover loyalty after service slip',
      'Rebuild trust after complaint spike',
    ]);
    expect(res.body.scenarios.every((scenario: { topic: string }) => scenario.topic.length > 0)).toBe(true);
    expect(mockFrom).toHaveBeenCalledWith('generated_deca_catalog');
    expect(mockEq).toHaveBeenCalledWith('event_code', TEST_EVENT_CODE);
    expect(mockEq).toHaveBeenCalledWith('is_published', true);
  });

  it('filters by title or topic search', async () => {
    const rows = [
      {
        id: '11111111-1111-4111-8111-111111111111',
        batch_id: '22222222-2222-4222-8222-222222222222',
        title: 'Quick Service Upsell',
        source_topic: 'Customer Retention',
        payload: { summary: 'Recover loyalty after service slip' },
        created_at: '2026-03-24T10:00:00.000Z',
        is_published: true,
      },
      {
        id: '33333333-3333-4333-8333-333333333333',
        batch_id: '22222222-2222-4222-8222-222222222222',
        title: 'Brand Repair Sprint',
        source_topic: 'Crisis Communications',
        payload: { summary: 'Rebuild trust after complaint spike' },
        created_at: '2026-03-24T11:00:00.000Z',
        is_published: true,
      },
    ];

    createQueryBuilder(rows);

    const res = await request(app).get(`/v1/deca-catalog/${TEST_EVENT_CODE}?q=repair`);

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.scenarios).toHaveLength(1);
    expect(res.body.scenarios[0]).toEqual(
      expect.objectContaining({
        title: 'Brand Repair Sprint',
        topic: 'Crisis Communications',
        summary: 'Rebuild trust after complaint spike',
      })
    );
  });

  it('returns empty results cleanly when the search has no matches', async () => {
    createQueryBuilder([]);

    const res = await request(app).get(`/v1/deca-catalog/${TEST_EVENT_CODE}?q=not-found`);

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
    expect(res.body.scenarios).toEqual([]);
  });

  it('returns a published scenario payload by catalog scenario id', async () => {
    const mockMaybeSingle = jest.fn<any>().mockResolvedValue({
      data: {
        id: '11111111-1111-4111-8111-111111111111',
        payload: {
          type: 'deca',
          title: 'Quick Service Upsell',
          summary: 'Recover loyalty after service slip',
          eventCode: TEST_EVENT_CODE,
          eventName: TEST_EVENT_NAME,
          cluster: TEST_CLUSTER,
          participantInstructions: ['Review the event and prepare your response.'],
          twentyFirstCenturySkills: [
            'Reason effectively and use systems thinking.',
            'Make judgments and decisions, and solve problems.',
            'Communicate clearly.',
            'Show evidence of creativity.',
          ],
          performanceIndicators: ['Apply customer service techniques.'],
          eventSituation: {
            role: 'Assistant manager',
            organization: 'Northside Auto',
            context: ['Guest satisfaction scores dropped after a menu change.'],
            task: 'Recommend a service-recovery plan.',
            presentationSetup: 'Present your recommendation to the store manager.',
          },
          judgeRolePlay: {
            role: 'Store manager',
            motivation: 'You need a plan that recovers trust quickly.',
            openingLine: 'Walk me through what you would do first.',
            followUpQuestions: ['How would you measure success?', 'How would you train the team?'],
            closingLine: 'Thank you for your recommendation.',
          },
        },
        is_published: true,
      },
      error: null,
    });

    mockFrom.mockReturnValue({
      select: jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            maybeSingle: mockMaybeSingle,
          }),
        }),
      }),
    });

    const res = await request(app).get('/v1/deca-catalog/scenarios/11111111-1111-4111-8111-111111111111');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({
        type: 'deca',
        title: 'Quick Service Upsell',
        summary: 'Recover loyalty after service slip',
        eventCode: TEST_EVENT_CODE,
      })
    );
  });

  it('returns the live published DECA scenario total', async () => {
    const summaryEq = jest.fn<any>().mockResolvedValue({
      data: [
        { id: '11111111-1111-4111-8111-111111111111' },
        { id: '22222222-2222-4222-8222-222222222222' },
        { id: '33333333-3333-4333-8333-333333333333' },
      ],
      error: null,
    });

    mockFrom.mockReturnValue({
      select: jest.fn().mockReturnValue({
        eq: summaryEq,
      }),
    });

    const res = await request(app).get('/v1/deca-catalog/summary');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ total: 3 });
    expect(summaryEq).toHaveBeenCalledWith('is_published', true);
  });

  it('returns the backend seed topics for an event', async () => {
    const res = await request(app).get(`/v1/deca-catalog/topics/${TEST_EVENT_CODE}`);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      eventCode: TEST_EVENT_CODE,
      topics: expect.arrayContaining(['Communications', 'Economics']),
    });
  });
});

describe('decaCatalogRead service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns only published rows for the event code and ignores unpublished rows', async () => {
    const rows = [
      {
        id: '11111111-1111-4111-8111-111111111111',
        batch_id: '22222222-2222-4222-8222-222222222222',
        title: 'Quick Service Upsell',
        source_topic: 'Customer Retention',
        payload: { summary: 'Recover loyalty after service slip' },
        created_at: '2026-03-24T10:00:00.000Z',
        is_published: true,
      },
      {
        id: '44444444-4444-4444-8444-444444444444',
        batch_id: '22222222-2222-4222-8222-222222222222',
        title: 'Hidden Draft Scenario',
        source_topic: 'Should Not Leak',
        created_at: '2026-03-24T12:00:00.000Z',
        is_published: false,
      },
    ];

    createQueryBuilder(rows);

    const result = await listPublicDecaCatalogEntries({
      eventCode: TEST_EVENT_CODE as typeof TEST_EVENT_CODE,
    });

    expect(result).toEqual(
      expect.objectContaining({
        eventCode: TEST_EVENT_CODE,
        eventName: TEST_EVENT_NAME,
        cluster: TEST_CLUSTER,
        total: 1,
      })
    );
    expect(result.scenarios).toEqual([
      expect.objectContaining({
        title: 'Quick Service Upsell',
        topic: 'Customer Retention',
        summary: 'Recover loyalty after service slip',
        batchId: '22222222-2222-4222-8222-222222222222',
        createdAt: '2026-03-24T10:00:00.000Z',
      }),
    ]);
  });

  it('returns the full payload for a published catalog scenario', async () => {
    const mockMaybeSingle = jest.fn<any>().mockResolvedValue({
      data: {
        id: '11111111-1111-4111-8111-111111111111',
        payload: {
          type: 'deca',
          title: 'Quick Service Upsell',
          summary: 'Recover loyalty after service slip',
          eventCode: TEST_EVENT_CODE,
          eventName: TEST_EVENT_NAME,
          cluster: TEST_CLUSTER,
          participantInstructions: ['Review the event and prepare your response.'],
          twentyFirstCenturySkills: [
            'Reason effectively and use systems thinking.',
            'Make judgments and decisions, and solve problems.',
            'Communicate clearly.',
            'Show evidence of creativity.',
          ],
          performanceIndicators: ['Apply customer service techniques.'],
          eventSituation: {
            role: 'Assistant manager',
            organization: 'Northside Auto',
            context: ['Guest satisfaction scores dropped after a menu change.'],
            task: 'Recommend a service-recovery plan.',
            presentationSetup: 'Present your recommendation to the store manager.',
          },
          judgeRolePlay: {
            role: 'Store manager',
            motivation: 'You need a plan that recovers trust quickly.',
            openingLine: 'Walk me through what you would do first.',
            followUpQuestions: ['How would you measure success?', 'How would you train the team?'],
            closingLine: 'Thank you for your recommendation.',
          },
        },
        is_published: true,
      },
      error: null,
    });

    mockFrom.mockReturnValue({
      select: jest.fn().mockReturnValue({
        eq: jest.fn().mockReturnValue({
          eq: jest.fn().mockReturnValue({
            maybeSingle: mockMaybeSingle,
          }),
        }),
      }),
    });

    const scenario = await getPublicDecaCatalogScenario({
      catalogScenarioId: '11111111-1111-4111-8111-111111111111',
    });

    expect(scenario).toEqual(
      expect.objectContaining({
        type: 'deca',
        title: 'Quick Service Upsell',
        summary: 'Recover loyalty after service slip',
        eventCode: TEST_EVENT_CODE,
      })
    );
  });

  it('returns the total number of published catalog rows', async () => {
    const summaryEq = jest.fn<any>().mockResolvedValue({
      data: [
        { id: '11111111-1111-4111-8111-111111111111' },
        { id: '22222222-2222-4222-8222-222222222222' },
      ],
      error: null,
    });

    mockFrom.mockReturnValue({
      select: jest.fn().mockReturnValue({
        eq: summaryEq,
      }),
    });

    const result = await getPublicDecaCatalogSummary();

    expect(result).toEqual({ total: 2 });
    expect(summaryEq).toHaveBeenCalledWith('is_published', true);
  });

  it('returns the unique topic buckets for the event used by mass generation', async () => {
    const result = getPublicDecaCatalogTopics({
      eventCode: TEST_EVENT_CODE as typeof TEST_EVENT_CODE,
    });

    expect(result.eventCode).toBe(TEST_EVENT_CODE);
    expect(result.topics).toEqual(expect.arrayContaining(['Communications', 'Economics']));
    expect(new Set(result.topics).size).toBe(result.topics.length);
  });
});
