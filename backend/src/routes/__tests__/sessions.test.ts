import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

// Type definitions for mocks
type MockFn = jest.Mock<(...args: any[]) => any>;

// Mock the supabase client
const mockFrom = jest.fn() as MockFn;
const mockSelect = jest.fn() as MockFn;
const mockEq = jest.fn() as MockFn;
const mockOrder = jest.fn() as MockFn;
const mockRange = jest.fn() as MockFn;
const mockGte = jest.fn() as MockFn;
const mockLte = jest.fn() as MockFn;
const mockInsert = jest.fn() as MockFn;
const mockSingle = jest.fn() as MockFn;

const mockSupabaseClient = {
  from: mockFrom,
};

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

// Mock the auth middleware to inject test user
jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: any, _res: any, next: any) => {
    req.user = { id: 'test-user-id' };
    next();
  }),
}));

// Dynamic imports after mock setup
const { sessionsRouter } = await import('../sessions.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');
const { createSupabaseAdminClient } = await import('../../supabase.js');

const mockedCreateSupabaseAdminClient = createSupabaseAdminClient as jest.MockedFunction<typeof createSupabaseAdminClient>;

describe('Sessions Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/sessions', sessionsRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();

    // Setup chain mocks
    mockFrom.mockReturnValue({ select: mockSelect });
    mockSelect.mockReturnValue({ eq: mockEq, count: 'exact' });
    mockEq.mockReturnValue({ order: mockOrder });
    mockOrder.mockReturnValue({ range: mockRange });
    mockRange.mockReturnValue({ gte: mockGte, lte: mockLte });
    mockGte.mockReturnValue({ lte: mockLte });
    mockLte.mockReturnValue(mockRange);
    mockInsert.mockReturnValue({ select: mockSelect });
    mockSelect.mockReturnValue({ single: mockSingle });

    // Reset to return the mock client by default
    mockedCreateSupabaseAdminClient.mockReturnValue(mockSupabaseClient as any);
  });

  describe('GET /v1/sessions', () => {
    it('returns paginated sessions', async () => {
      // Setup the full chain for GET
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValue({ order: mockOrder });
      mockOrder.mockReturnValue({ range: mockRange });
      mockRange.mockResolvedValue({
        data: [{ id: 'session-1', mode: 'deca' }],
        error: null,
        count: 1,
      });

      const res = await request(app).get('/v1/sessions');
      expect(res.status).toBe(200);
      expect(res.body.sessions).toHaveLength(1);
      expect(res.body.total).toBe(1);
    });

    it('validates query parameters - invalid limit', async () => {
      const res = await request(app).get('/v1/sessions').query({ limit: 'invalid' });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid query parameters');
    });

    it('validates query parameters - limit too large', async () => {
      const res = await request(app).get('/v1/sessions').query({ limit: 200 });
      expect(res.status).toBe(400);
    });

    it('returns 500 when database is unavailable', async () => {
      mockedCreateSupabaseAdminClient.mockReturnValue(null);

      const res = await request(app).get('/v1/sessions');
      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Database unavailable');
    });

    it('returns 500 when query fails', async () => {
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValue({ order: mockOrder });
      mockOrder.mockReturnValue({ range: mockRange });
      mockRange.mockResolvedValue({
        data: null,
        error: { message: 'Database error' },
        count: null,
      });

      const res = await request(app).get('/v1/sessions');
      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Failed to fetch sessions');
    });
  });

  describe('POST /v1/sessions', () => {
    it('creates a session', async () => {
      mockFrom.mockReturnValue({ insert: mockInsert });
      mockInsert.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ single: mockSingle });
      mockSingle.mockResolvedValue({
        data: { id: 'new-id', created_at: '2026-01-30T12:00:00Z' },
        error: null,
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'deca', durationSeconds: 300 });

      expect(res.status).toBe(201);
      expect(res.body.id).toBe('new-id');
      expect(res.body.createdAt).toBe('2026-01-30T12:00:00Z');
    });

    it('validates required fields - missing mode', async () => {
      const res = await request(app).post('/v1/sessions').send({ durationSeconds: 300 });
      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid request body');
    });

    it('validates required fields - missing durationSeconds', async () => {
      const res = await request(app).post('/v1/sessions').send({ mode: 'deca' });
      expect(res.status).toBe(400);
    });

    it('validates required fields - empty body', async () => {
      const res = await request(app).post('/v1/sessions').send({});
      expect(res.status).toBe(400);
    });

    it('accepts optional speechStats', async () => {
      mockFrom.mockReturnValue({ insert: mockInsert });
      mockInsert.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ single: mockSingle });
      mockSingle.mockResolvedValue({
        data: { id: 'new-id', created_at: '2026-01-30T12:00:00Z' },
        error: null,
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({
          mode: 'deca',
          durationSeconds: 300,
          speechStats: {
            wordCount: 150,
            fillerWordCount: 5,
            avgWpm: 120,
          },
        });

      expect(res.status).toBe(201);
    });

    it('returns 500 when database is unavailable', async () => {
      mockedCreateSupabaseAdminClient.mockReturnValue(null);

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'deca', durationSeconds: 300 });

      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Database unavailable');
    });

    it('returns 500 when insert fails', async () => {
      mockFrom.mockReturnValue({ insert: mockInsert });
      mockInsert.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ single: mockSingle });
      mockSingle.mockResolvedValue({
        data: null,
        error: { message: 'Insert failed' },
      });

      const res = await request(app)
        .post('/v1/sessions')
        .send({ mode: 'deca', durationSeconds: 300 });

      expect(res.status).toBe(500);
      expect(res.body.error).toBe('Failed to create session');
    });
  });
});
