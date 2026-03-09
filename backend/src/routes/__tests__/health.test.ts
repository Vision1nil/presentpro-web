import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

// Type definitions for mocks
type MockFn = jest.Mock<(...args: any[]) => any>;

// Mock env
jest.unstable_mockModule('../../env.js', () => ({
  env: jest.fn(() => ({
    GEMINI_API_KEY: 'test-key',
    OPENAI_API_KEY: 'openai-test-key',
    ASSEMBLY_AI_API_KEY: 'assembly-test-key',
  })),
}));

// Mock supabase
const mockSelect = jest.fn() as MockFn;
const mockLimit = jest.fn() as MockFn;
const mockFrom = jest.fn(() => ({ select: mockSelect })) as MockFn;
const mockSupabaseClient = { from: mockFrom };

jest.unstable_mockModule('../../supabase.js', () => ({
  createSupabaseAdminClient: jest.fn(() => mockSupabaseClient),
}));

const { healthRouter } = await import('../health.js');
const { createSupabaseAdminClient } = await import('../../supabase.js');
const { env } = await import('../../env.js');

const mockedCreateSupabaseAdminClient = createSupabaseAdminClient as jest.MockedFunction<typeof createSupabaseAdminClient>;
const mockedEnv = env as jest.MockedFunction<typeof env>;

describe('Health Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use('/health', healthRouter);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockSelect.mockReturnValue({ limit: mockLimit });
    mockLimit.mockResolvedValue({ error: null });
    mockedCreateSupabaseAdminClient.mockReturnValue(mockSupabaseClient as any);
    mockedEnv.mockReturnValue({
      GEMINI_API_KEY: 'test-key',
      OPENAI_API_KEY: 'openai-test-key',
      ASSEMBLY_AI_API_KEY: 'assembly-test-key',
    } as any);
  });

  describe('GET /health', () => {
    it('returns ok when all services are up', async () => {
      const res = await request(app).get('/health');

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.body.services.database).toBe('up');
      expect(res.body.services.gemini).toBe('up');
      expect(res.body.services.openai).toBe('up');
      expect(res.body.services.assemblyai).toBe('up');
      expect(res.body.version).toBe('0.1.0');
      expect(res.body.timestamp).toBeDefined();
    });

    it('returns degraded when database is down', async () => {
      mockLimit.mockResolvedValue({ error: { message: 'connection failed' } });

      const res = await request(app).get('/health');

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('degraded');
      expect(res.body.services.database).toBe('down');
    });

    it('returns unconfigured when Supabase client is null', async () => {
      mockedCreateSupabaseAdminClient.mockReturnValue(null);

      const res = await request(app).get('/health');

      expect(res.status).toBe(200);
      expect(res.body.services.database).toBe('unconfigured');
    });

    it('returns unconfigured when Gemini key is missing', async () => {
      mockedEnv.mockReturnValue({} as any);

      const res = await request(app).get('/health');

      expect(res.status).toBe(200);
      expect(res.body.services.gemini).toBe('unconfigured');
      expect(res.body.services.openai).toBe('unconfigured');
      expect(res.body.services.assemblyai).toBe('unconfigured');
    });

    it('handles database query exception', async () => {
      mockSelect.mockImplementation(() => {
        throw new Error('unexpected error');
      });

      const res = await request(app).get('/health');

      expect(res.status).toBe(200);
      expect(res.body.services.database).toBe('down');
    });
  });
});
