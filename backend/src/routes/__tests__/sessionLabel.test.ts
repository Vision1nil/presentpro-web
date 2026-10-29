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

const mockGenerateText = jest.fn() as MockFn;
const mockHasTextGenerationProvider = jest.fn() as MockFn;

jest.unstable_mockModule('../../services/aiProvider.js', () => ({
  generateText: mockGenerateText,
  hasTextGenerationProvider: mockHasTextGenerationProvider,
}));

const mockRecordGeminiUsageCost = jest.fn() as MockFn;
jest.unstable_mockModule('../../services/geminiUsageCost.js', () => ({
  recordGeminiUsageCost: mockRecordGeminiUsageCost,
}));

const mockRecordOpenAIUsageCost = jest.fn() as MockFn;
jest.unstable_mockModule('../../services/openaiUsageCost.js', () => ({
  recordOpenAIUsageCost: mockRecordOpenAIUsageCost,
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
    mockHasTextGenerationProvider.mockReturnValue(true);
    mockGenerateText.mockResolvedValue({
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      text: 'Marketing Strategy Overview',
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 },
    });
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
      mockHasTextGenerationProvider.mockReturnValueOnce(false);

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'My presentation topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Practice Session');
    });

    it('generates session label from prompt', async () => {
      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'A presentation about marketing strategies for Q1' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Marketing Strategy Overview');
      expect(mockRecordGeminiUsageCost).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'test-user-id',
          source: 'gemini_session_label',
          model: 'gemini-2.5-flash',
        })
      );
    });

    it('truncates label to 20 words', async () => {
      const longLabel = Array(25).fill('word').join(' ');
      mockGenerateText.mockResolvedValue({
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        text: longLabel,
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'Some topic' });

      expect(res.status).toBe(200);
      expect(res.body.label.split(/\s+/).length).toBeLessThanOrEqual(20);
    });

    it('strips leading quotes from label', async () => {
      mockGenerateText.mockResolvedValue({
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        text: '"Quoted Label"',
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Quoted Label');
    });

    it('strips single quotes from label', async () => {
      mockGenerateText.mockResolvedValue({
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        text: "'Single Quoted'",
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Single Quoted');
    });

    it('trims whitespace from label', async () => {
      mockGenerateText.mockResolvedValue({
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        text: '  Whitespace Padded Label  ',
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Whitespace Padded Label');
    });

    it('returns default label on API error', async () => {
      mockGenerateText.mockRejectedValue(new Error('API Error'));

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Practice Session');
    });

    it('returns default label when Gemini returns empty string', async () => {
      mockGenerateText.mockResolvedValue({
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        text: '',
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Practice Session');
    });

    it('returns default label when Gemini returns whitespace only', async () => {
      mockGenerateText.mockResolvedValue({
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        text: '   ',
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Practice Session');
    });

    it('handles long prompts by truncating to 2000 characters', async () => {
      const longPrompt = 'a'.repeat(3000);
      mockGenerateText.mockResolvedValue({
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        text: 'Generated Label',
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: longPrompt });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Generated Label');
      expect(mockGenerateText).toHaveBeenCalled();
    });

    it('handles network timeout errors gracefully', async () => {
      const timeoutError = new Error('network timeout');
      (timeoutError as any).code = 'ETIMEDOUT';
      mockGenerateText.mockRejectedValue(timeoutError);

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Practice Session');
    });

    it('handles rate limit errors gracefully', async () => {
      const rateLimitError = new Error('Rate limit exceeded');
      (rateLimitError as any).status = 429;
      mockGenerateText.mockRejectedValue(rateLimitError);

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Practice Session');
    });

    it('handles special characters in prompt', async () => {
      mockGenerateText.mockResolvedValue({
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        text: 'Special Characters Label',
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'Test with <script>alert("xss")</script> & special chars' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Special Characters Label');
    });

    it('handles unicode characters in prompt', async () => {
      mockGenerateText.mockResolvedValue({
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        text: 'Unicode Label',
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'Presentation about caf\u00e9 culture' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Unicode Label');
    });

    it('handles unicode characters in generated label', async () => {
      mockGenerateText.mockResolvedValue({
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        text: 'Caf\u00e9 Culture Overview',
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('Caf\u00e9 Culture Overview');
    });

    it('uses OpenAI as backup when Gemini is unavailable', async () => {
      mockGenerateText.mockResolvedValue({
        provider: 'openai',
        model: 'gpt-5-mini',
        text: 'OpenAI Backup Label',
        usageMetadata: { prompt_tokens: 10, completion_tokens: 5 },
      });

      const res = await request(app)
        .post('/v1/generate-session-label')
        .send({ prompt: 'topic' });

      expect(res.status).toBe(200);
      expect(res.body.label).toBe('OpenAI Backup Label');
      expect(mockRecordOpenAIUsageCost).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'test-user-id',
          source: 'openai_session_label_fallback',
          model: 'gpt-5-mini',
        })
      );
    });
  });
});
