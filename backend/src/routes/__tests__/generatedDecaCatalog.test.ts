import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

const mockListPublicDecaCatalogEntries = jest.fn() as jest.MockedFunction<(...args: any[]) => Promise<any>>;

jest.unstable_mockModule('../../services/decaCatalogRead.js', () => ({
  listPublicDecaCatalogEntries: mockListPublicDecaCatalogEntries,
}));

const { publicDecaCatalogRouter } = await import('../publicDecaCatalog.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('Generated DECA Catalog Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/deca-catalog', publicDecaCatalogRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('passes the supported search alias through to the public catalog service', async () => {
    mockListPublicDecaCatalogEntries.mockResolvedValue({
      eventCode: 'ASM',
      eventName: 'Automotive Services Marketing',
      cluster: 'marketing',
      total: 1,
      scenarios: [
        {
          id: '11111111-1111-4111-8111-111111111111',
          title: 'Quick Service Upsell',
          topic: 'Customer Retention',
          createdAt: '2026-03-24T10:00:00.000Z',
          batchId: '22222222-2222-4222-8222-222222222222',
        },
      ],
    });

    const res = await request(app).get('/v1/deca-catalog/ASM?search=repair');

    expect(res.status).toBe(200);
    expect(res.body).toEqual(expect.objectContaining({
      eventCode: 'ASM',
      eventName: 'Automotive Services Marketing',
      cluster: 'marketing',
      total: 1,
    }));
    expect(res.body.scenarios).toHaveLength(1);
    expect(mockListPublicDecaCatalogEntries).toHaveBeenCalledWith({
      eventCode: 'ASM',
      searchQuery: 'repair',
    });
  });

  it('rejects unsupported DECA event codes', async () => {
    const res = await request(app).get('/v1/deca-catalog/ZZZ');

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid request');
    expect(mockListPublicDecaCatalogEntries).not.toHaveBeenCalled();
  });
});
