import { describe, it, expect, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

const { v1Router } = await import('../index.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('Generated DECA Catalog Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1', v1Router);
    app.use(errorHandler);
  });

  it('returns only published ASM scenarios', async () => {
    const res = await request(app).get('/v1/deca-catalog/ASM');

    expect(res.status).toBe(200);
    expect(res.body.eventCode).toBe('ASM');
    expect(res.body.eventName).toBe('Automotive Services Marketing');
    expect(res.body.cluster).toBe('marketing');
    expect(Array.isArray(res.body.scenarios)).toBe(true);
    expect(res.body.scenarios.every((scenario: { batchId?: string; createdAt?: string }) => (
      typeof scenario.batchId === 'string' && typeof scenario.createdAt === 'string'
    ))).toBe(true);
  });

  it('hides unpublished ASM scenarios while a batch is running', async () => {
    const res = await request(app).get('/v1/deca-catalog/ASM?batchStatus=running');

    expect(res.status).toBe(200);
    expect(res.body.eventCode).toBe('ASM');
    expect(res.body.total).toBe(0);
    expect(res.body.scenarios).toEqual([]);
  });

  it('returns published partial ASM scenarios only', async () => {
    const res = await request(app).get('/v1/deca-catalog/ASM?batchStatus=published_partial');

    expect(res.status).toBe(200);
    expect(res.body.eventCode).toBe('ASM');
    expect(res.body.total).toBeGreaterThan(0);
    expect(res.body.scenarios.every((scenario: { title?: string; topic?: string }) => (
      typeof scenario.title === 'string' && typeof scenario.topic === 'string'
    ))).toBe(true);
  });
});
