import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application, Request, Response, NextFunction } from 'express';

type MockFn = jest.Mock<(...args: any[]) => any>;

const TEST_USER_ID = '550e8400-e29b-41d4-a716-446655440000';
const TEST_EMAIL = 'test@example.com';

jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: Request, _res: Response, next: NextFunction) => {
    (req as any).user = { id: TEST_USER_ID, email: TEST_EMAIL };
    next();
  }),
}));

const mockFrom = jest.fn() as MockFn;
const mockSelect = jest.fn() as MockFn;
const mockEq = jest.fn() as MockFn;
const mockMaybeSingle = jest.fn() as MockFn;
const mockUpsert = jest.fn() as MockFn;

const mockSupabaseClient = { from: mockFrom };

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

const { profileRouter } = await import('../profile.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');
const { createSupabaseAdminClient } = await import('../../supabase.js');

const mockedCreateSupabaseAdminClient =
  createSupabaseAdminClient as jest.MockedFunction<typeof createSupabaseAdminClient>;

describe('Profile Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/profile', profileRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockedCreateSupabaseAdminClient.mockReturnValue(mockSupabaseClient as any);
  });

  describe('GET /v1/profile', () => {
    it('returns existing profile', async () => {
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValue({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValue({
        data: {
          id: TEST_USER_ID,
          email: TEST_EMAIL,
          first_name: 'Test',
          last_name: 'User',
          date_of_birth: null,
          save_practice_videos: true,
          posthog_analytics_enabled: true,
          created_at: '2026-01-01T00:00:00.000Z',
          updated_at: '2026-01-01T00:00:00.000Z',
        },
        error: null,
      });

      const res = await request(app).get('/v1/profile').set('Authorization', 'Bearer token');
      expect(res.status).toBe(200);
      expect(res.body.profile.id).toBe(TEST_USER_ID);
      expect(res.body.profile.first_name).toBe('Test');
    });

    it('returns fallback profile when profile row does not exist', async () => {
      mockFrom.mockReturnValue({ select: mockSelect });
      mockSelect.mockReturnValue({ eq: mockEq });
      mockEq.mockReturnValue({ maybeSingle: mockMaybeSingle });
      mockMaybeSingle.mockResolvedValue({
        data: null,
        error: null,
      });

      const res = await request(app).get('/v1/profile').set('Authorization', 'Bearer token');
      expect(res.status).toBe(200);
      expect(res.body.profile.id).toBe(TEST_USER_ID);
      expect(res.body.profile.email).toBe(TEST_EMAIL);
      expect(res.body.profile.save_practice_videos).toBe(true);
      expect(res.body.profile.posthog_analytics_enabled).toBe(true);
    });
  });

  describe('PATCH /v1/profile', () => {
    it('updates profile fields', async () => {
      mockFrom.mockReturnValue({ upsert: mockUpsert });
      mockUpsert.mockResolvedValue({ error: null });

      const res = await request(app)
        .patch('/v1/profile')
        .set('Authorization', 'Bearer token')
        .send({
          first_name: 'Harshit',
          last_name: 'K',
          date_of_birth: '2000-01-01',
          save_practice_videos: false,
          posthog_analytics_enabled: false,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('validates request body', async () => {
      const res = await request(app)
        .patch('/v1/profile')
        .set('Authorization', 'Bearer token')
        .send({ save_practice_videos: 'nope', posthog_analytics_enabled: 'nope' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Invalid request body');
    });
  });
});
