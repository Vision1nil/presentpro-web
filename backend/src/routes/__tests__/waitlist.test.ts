import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

type MockFn = jest.Mock<(...args: any[]) => any>;

const mockFrom = jest.fn() as MockFn;
const mockUpsert = jest.fn() as MockFn;

const mockSupabaseClient = {
  from: mockFrom,
};

jest.unstable_mockModule('../../supabase.js', () => ({
  getSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

const { waitlistRouter } = await import('../waitlist.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');
const { getSupabaseAdminClient } = await import('../../supabase.js');

const mockedGetSupabaseAdminClient =
  getSupabaseAdminClient as jest.MockedFunction<typeof getSupabaseAdminClient>;

describe('waitlist routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/waitlist', waitlistRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockFrom.mockReturnValue({ upsert: mockUpsert });
    mockUpsert.mockResolvedValue({ error: null });
    mockedGetSupabaseAdminClient.mockReturnValue(mockSupabaseClient as any);
  });

  it('captures a waitlist entry with required fields', async () => {
    const res = await request(app)
      .post('/v1/waitlist')
      .send({
        firstName: 'Harshit',
        lastName: 'Kumar',
        email: 'Harshit@Example.com',
        intendedUse: 'Practice investor pitches',
        comments: 'Excited for launch',
        source: 'pricing_page',
        selectedPlanCode: 'premium_annual',
      });

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(mockFrom).toHaveBeenCalledWith('waitlist_entries');
    expect(mockUpsert).toHaveBeenCalledWith(
      expect.objectContaining({
        first_name: 'Harshit',
        last_name: 'Kumar',
        email: 'harshit@example.com',
      }),
      expect.objectContaining({
        onConflict: 'email',
      })
    );
  });

  it('rejects invalid payloads', async () => {
    const res = await request(app).post('/v1/waitlist').send({
      firstName: '',
      lastName: 'Kumar',
      email: 'not-an-email',
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid request');
  });

  it('returns 500 when database client is unavailable', async () => {
    mockedGetSupabaseAdminClient.mockReturnValue(null);

    const res = await request(app).post('/v1/waitlist').send({
      firstName: 'Harshit',
      lastName: 'Kumar',
      email: 'harshit@example.com',
    });

    expect(res.status).toBe(500);
    expect(res.body.error).toBe('Internal server error');
  });
});
