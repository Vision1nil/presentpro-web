import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

type MockFn = jest.Mock<(...args: any[]) => any>;

const mockFrom = jest.fn() as MockFn;
const mockInsert = jest.fn() as MockFn;

const mockSupabaseClient = {
  from: mockFrom,
};

jest.unstable_mockModule('../../supabase.js', () => ({
  getSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

const { contactRouter } = await import('../contact.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');
const { getSupabaseAdminClient } = await import('../../supabase.js');

const mockedGetSupabaseAdminClient =
  getSupabaseAdminClient as jest.MockedFunction<typeof getSupabaseAdminClient>;

describe('contact routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/contact', contactRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockFrom.mockReturnValue({ insert: mockInsert });
    mockInsert.mockResolvedValue({ error: null });
    mockedGetSupabaseAdminClient.mockReturnValue(mockSupabaseClient as any);
  });

  it('captures a contact inquiry with required fields', async () => {
    const res = await request(app)
      .post('/v1/contact')
      .send({
        name: 'Harshit Kumar',
        email: 'Harshit@Example.com',
        topic: 'feedback',
        pageContext: 'pricing',
        subject: 'Pricing table clarity',
        message: 'The annual/monthly comparison is a little hard to parse quickly.',
        desiredOutcome: 'A compact comparison row near the plan names.',
        source: 'public_contact_page',
      });

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(mockFrom).toHaveBeenCalledWith('contact_inquiries');
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Harshit Kumar',
        email: 'harshit@example.com',
        topic: 'feedback',
        page_context: 'pricing',
      })
    );
  });

  it('rejects invalid payloads', async () => {
    const res = await request(app).post('/v1/contact').send({
      name: '',
      email: 'not-an-email',
      topic: 'invalid',
      message: '',
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Invalid request');
  });

  it('returns 500 when database client is unavailable', async () => {
    mockedGetSupabaseAdminClient.mockReturnValue(null);

    const res = await request(app).post('/v1/contact').send({
      name: 'Harshit Kumar',
      email: 'harshit@example.com',
      topic: 'support',
      message: 'Need help logging in.',
    });

    expect(res.status).toBe(500);
    expect(res.body.error).toBe('Internal server error');
  });
});
