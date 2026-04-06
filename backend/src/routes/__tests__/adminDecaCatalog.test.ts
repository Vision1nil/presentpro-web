import { beforeEach, describe, expect, it, jest, beforeAll } from '@jest/globals';
import express from 'express';
import request from 'supertest';
import type { Application, Request, Response, NextFunction } from 'express';

type MockFn = jest.Mock<(...args: any[]) => any>;

let platformAdminAllowed = true;

jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: Request, _res: Response, next: NextFunction) => {
    (req as any).user = { id: 'admin-user-123' };
    next();
  }),
}));

jest.unstable_mockModule('../../middleware/platformAdmin.js', () => ({
  requirePlatformAdmin: jest.fn((req: Request, res: Response, next: NextFunction) => {
    if (!platformAdminAllowed) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    next();
  }),
}));

jest.unstable_mockModule('../../middleware/rateLimit.js', () => ({
  defaultLimiter: jest.fn((_req: Request, _res: Response, next: NextFunction) => next()),
  readLimiter: jest.fn((_req: Request, _res: Response, next: NextFunction) => next()),
}));

const mockCreateDecaCatalogBatch = jest.fn() as MockFn;
const mockEnqueueDecaCatalogBatchGeneration = jest.fn() as MockFn;
const mockGetDecaCatalogBatch = jest.fn() as MockFn;
const mockGetDecaCatalogSummary = jest.fn() as MockFn;
const mockDeleteAllDecaCatalogScenarios = jest.fn() as MockFn;

jest.unstable_mockModule('../../services/decaCatalogGeneration.js', () => ({
  ADMIN_DECA_GENERATION_MODELS: [
    { key: 'gemini-3-flash-preview', label: 'Gemini 3 Flash' },
    { key: 'gemini-3.1-pro', label: 'Gemini 3.1 Pro' },
    { key: 'gemini-3.1-flash-lite-preview', label: 'Gemini 3.1 Flash-Lite Preview' },
    { key: 'gpt-5.4-mini', label: 'GPT-5.4 Mini' },
    { key: 'gpt-5.4-nano', label: 'GPT-5.4 Nano' },
  ] as const,
  createDecaCatalogBatch: mockCreateDecaCatalogBatch,
  enqueueDecaCatalogBatchGeneration: mockEnqueueDecaCatalogBatchGeneration,
  deleteAllDecaCatalogScenarios: mockDeleteAllDecaCatalogScenarios,
  getDecaCatalogBatch: mockGetDecaCatalogBatch,
  getDecaCatalogSummary: mockGetDecaCatalogSummary,
}));

const { adminRouter } = await import('../admin.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('admin deca catalog routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/admin', adminRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    platformAdminAllowed = true;
  });

  it('returns 202 and a batch id when a platform admin starts a batch', async () => {
    mockCreateDecaCatalogBatch.mockResolvedValue({
      batchId: 'batch-123',
      selectedEventCodes: ['ASM', 'HRM'],
    });

    const res = await request(app)
      .post('/v1/admin/deca-catalog/batches')
      .send({
        eventCodes: ['ASM', 'HRM'],
        countPerEvent: 3,
        modelKey: 'gpt-5.4-mini',
      });

    expect(res.status).toBe(202);
    expect(res.body).toEqual({
      batchId: 'batch-123',
      status: 'queued',
    });
    expect(mockCreateDecaCatalogBatch).toHaveBeenCalledWith({
      createdByUserId: 'admin-user-123',
      selectedEventCodes: ['ASM', 'HRM'],
      countPerEvent: 3,
      modelKey: 'gpt-5.4-mini',
    });
    expect(mockEnqueueDecaCatalogBatchGeneration).toHaveBeenCalledWith({
      batchId: 'batch-123',
    });
  });

  it('rejects invalid event codes, counts, and model keys', async () => {
    const invalidPayloads = [
      {
        eventCodes: ['NOT_REAL'],
        countPerEvent: 3,
        modelKey: 'gpt-5.4-mini',
      },
      {
        eventCodes: ['ASM'],
        countPerEvent: 0,
        modelKey: 'gpt-5.4-mini',
      },
      {
        eventCodes: ['ASM'],
        countPerEvent: 3,
        modelKey: 'not-a-model',
      },
    ];

    for (const payload of invalidPayloads) {
      const res = await request(app)
        .post('/v1/admin/deca-catalog/batches')
        .send(payload);

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid request');
    }
  });

  it('returns 403 for non-admin users', async () => {
    platformAdminAllowed = false;

    const res = await request(app)
      .post('/v1/admin/deca-catalog/batches')
      .send({
        eventCodes: ['ASM'],
        countPerEvent: 3,
        modelKey: 'gpt-5.4-mini',
      });

    expect(res.status).toBe(403);
    expect(res.body.error).toBe('Forbidden');
  });

  it('deletes all DECA catalog scenarios for a platform admin', async () => {
    mockDeleteAllDecaCatalogScenarios.mockResolvedValue({
      deletedCount: 14,
    });

    const res = await request(app)
      .delete('/v1/admin/deca-catalog/scenarios')
      .send();

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      deletedCount: 14,
    });
    expect(mockDeleteAllDecaCatalogScenarios).toHaveBeenCalledWith();
  });

  it('rejects delete-all requests from non-admin users', async () => {
    platformAdminAllowed = false;

    const res = await request(app)
      .delete('/v1/admin/deca-catalog/scenarios')
      .send();

    expect(res.status).toBe(403);
    expect(res.body.error).toBe('Forbidden');
    expect(mockDeleteAllDecaCatalogScenarios).not.toHaveBeenCalled();
  });

  it('returns batch progress by id', async () => {
    mockGetDecaCatalogBatch.mockResolvedValue({
      batchId: '11111111-1111-4111-8111-111111111111',
      modelKey: 'gpt-5.4-mini',
      status: 'running',
      totalRequested: 6,
      totalSucceeded: 4,
      totalFailed: 2,
      events: [
        {
          batchEventId: 'event-1',
          eventCode: 'ASM',
          eventName: 'Automotive Services Marketing',
          cluster: 'marketing',
          requestedCount: 3,
          succeededCount: 3,
          failedCount: 0,
          status: 'published',
        },
        {
          batchEventId: 'event-2',
          eventCode: 'HRM',
          eventName: 'Human Resources Management',
          cluster: 'businessManagementAdmin',
          requestedCount: 3,
          succeededCount: 1,
          failedCount: 2,
          status: 'running',
        },
      ],
    });

    const res = await request(app).get('/v1/admin/deca-catalog/batches/11111111-1111-4111-8111-111111111111');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({
        batchId: '11111111-1111-4111-8111-111111111111',
        status: 'running',
        totalRequested: 6,
        totalSucceeded: 4,
        totalFailed: 2,
      })
    );
    expect(res.body.events).toHaveLength(2);
    expect(mockGetDecaCatalogBatch).toHaveBeenCalledWith({
      batchId: '11111111-1111-4111-8111-111111111111',
    });
  });

  it('returns published counts by event in the summary route', async () => {
    mockGetDecaCatalogSummary.mockResolvedValue({
      supportedEvents: [
        {
          eventCode: 'ASM',
          eventName: 'Automotive Services Marketing',
          cluster: 'marketing',
          seedCount: 10,
          publishedCount: 4,
        },
        {
          eventCode: 'HRM',
          eventName: 'Human Resources Management',
          cluster: 'businessManagementAdmin',
          seedCount: 10,
          publishedCount: 0,
        },
      ],
      totals: {
        published: 4,
        supportedEvents: 2,
        emptyEvents: 1,
      },
    });

    const res = await request(app).get('/v1/admin/deca-catalog/summary');

    expect(res.status).toBe(200);
    expect(res.body.totals).toEqual({
      published: 4,
      supportedEvents: 2,
      emptyEvents: 1,
    });
    expect(res.body.supportedEvents[0]).toEqual(
      expect.objectContaining({
        eventCode: 'ASM',
        publishedCount: 4,
      })
    );
    expect(mockGetDecaCatalogSummary).toHaveBeenCalledWith();
  });
});
