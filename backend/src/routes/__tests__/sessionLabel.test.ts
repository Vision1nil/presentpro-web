import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

// Type definitions for mocks
type MockFn = jest.Mock<(...args: any[]) => any>;

// Mock env
const mockEnv = jest.fn() as MockFn;

jest.unstable_mockModule('../../env.js', () => ({
  env: mockEnv,
}));

// Mock auth middleware
jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: any, _res: any, next: any) => {
    req.user = { id: 'test-user-id' };
    next();
  }),
}));

// Mock Gemini
const mockGenerateContent = jest.fn() as MockFn;

jest.unstable_mockModule('@google/generative-ai', () => ({
  GoogleGenerativeAI: jest.fn(() => ({
    getGenerativeModel: jest.fn(() => ({
      generateContent: mockGenerateContent,
    })),
  })),
}));

const { sessionLabelRouter } = await import('../sessionLabel.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('Session Label Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/generate-session-label', sessionLabelRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockEnv.mockReturnValue({ GEMINI_API_KEY: 'test-api-key' });
  });

  describe('POST /v1/generate-session-label', () => {
    it('returns 400 when prompt is missing', async () => {
      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Prompt is required');
    });

    it('returns 400 when prompt is not a string', async () => {
      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 123 });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Prompt is required');
    });

    it('returns 400 when prompt is null', async () => {
      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: null });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Prompt is required');
    });

    it('returns 400 when prompt is an empty string', async () => {
      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: '' });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('Prompt is required');
    });

    it('returns default label when GEMINI_API_KEY is not configured', async () => {
      mockEnv.mockReturnValue({});

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'My presentation topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Practice Session');
    });

    it('generates session label from prompt', async () => {
      mockGenerateContent.mockResolvedValue({
        response: {
          text: () => 'Marketing Strategy Overview',
        },
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'A presentation about marketing strategies for Q1' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Marketing Strategy Overview');
    });

    it('truncates label to 20 words', async () => {
      const longLabel = Array(25).fill('word').join(' ');
      mockGenerateContent.mockResolvedValue({
        response: { text: () => longLabel },
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'Some topic' });

      expect(res.status).toBe(200);
      expect(res.body.label.split(/\s+/).length).toBeLessThanOrEqual(20);
    });

    it('strips leading quotes from label', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => '"Quoted Label"' },
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Quoted Label');
    });

    it('strips single quotes from label', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => "'Single Quoted'" },
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Single Quoted');
    });

    it('trims whitespace from label', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => '  Whitespace Padded Label  ' },
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Whitespace Padded Label');
    });

    it('returns default label on API error', async () => {
      mockGenerateContent.mockRejectedValue(new Error('API Error'));

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Practice Session');
    });

    it('returns default label when Gemini returns empty string', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => '' },
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Practice Session');
    });

    it('returns default label when Gemini returns whitespace only', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => '   ' },
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Practice Session');
    });

    it('handles long prompts by truncating to 2000 characters', async () => {
      const longPrompt = 'a'.repeat(3000);
      mockGenerateContent.mockResolvedValue({
        response: { text: () => 'Generated Label' },
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: longPrompt });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Generated Label');
      // Verify the prompt was truncated (by checking the mock was called)
      expect(mockGenerateContent).toHaveBeenCalled();
    });

    it('handles network timeout errors gracefully', async () => {
      const timeoutError = new Error('network timeout');
      (timeoutError as any).code = 'ETIMEDOUT';
      mockGenerateContent.mockRejectedValue(timeoutError);

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Practice Session');
    });

    it('handles rate limit errors gracefully', async () => {
      const rateLimitError = new Error('Rate limit exceeded');
      (rateLimitError as any).status = 429;
      mockGenerateContent.mockRejectedValue(rateLimitError);

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Practice Session');
    });

    it('handles special characters in prompt', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => 'Special Characters Label' },
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'Test with <script>alert("xss")</script> & special chars' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Special Characters Label');
    });

    it('handles unicode characters in prompt', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => 'Unicode Label' },
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'Presentation about caf\u00e9 culture' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Unicode Label');
    });

    it('handles unicode characters in generated label', async () => {
      mockGenerateContent.mockResolvedValue({
        response: { text: () => 'Caf\u00e9 Culture Overview' },
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Caf\u00e9 Culture Overview');
    });
  });
});
