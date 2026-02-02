import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

// Mock env
const mockEnv = jest.fn<() => { GEMINI_API_KEY?: string }>(() => ({
  GEMINI_API_KEY: 'test-api-key',
}));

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

// Mock rate limiter
jest.unstable_mockModule('../../middleware/rateLimit.js', () => ({
  pdfLimiter: jest.fn((_req: any, _res: any, next: any) => next()),
}));

// Mock pdf-parse
const mockGetText = jest.fn<() => Promise<{ text: string }>>();
const mockDestroy = jest.fn<() => Promise<void>>();

jest.unstable_mockModule('pdf-parse', () => ({
  PDFParse: jest.fn().mockImplementation(() => ({
    getText: mockGetText,
    destroy: mockDestroy,
  })),
}));

// Mock Gemini singleton
const mockGenerateContent = jest.fn<() => Promise<{ response: { text: () => string } }>>();
const mockGetGeminiClient = jest.fn<() => { getGenerativeModel: () => { generateContent: typeof mockGenerateContent } } | null>();

jest.unstable_mockModule('../../gemini.js', () => ({
  getGeminiClient: mockGetGeminiClient,
}));

// Also mock @google/generative-ai for any direct usage
jest.unstable_mockModule('@google/generative-ai', () => ({
  GoogleGenerativeAI: jest.fn(() => ({
    getGenerativeModel: jest.fn(() => ({
      generateContent: mockGenerateContent,
    })),
  })),
}));

const { pdfRouter } = await import('../pdf.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('PDF Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/extract-pdf', pdfRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockEnv.mockReturnValue({ GEMINI_API_KEY: 'test-api-key' });
    mockDestroy.mockResolvedValue(undefined);
    // Default: Gemini client available
    mockGetGeminiClient.mockReturnValue({
      getGenerativeModel: () => ({
        generateContent: mockGenerateContent,
      }),
    });
  });

  describe('POST /v1/extract-pdf', () => {
    it('returns 400 when no file is provided', async () => {
      const res = await request(app).post('/v1/extract-pdf');

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('No PDF file provided');
    });

    it('returns 400 when file is not a PDF', async () => {
      const res = await request(app)
        .post('/v1/extract-pdf')
        .attach('file', Buffer.from('not a pdf'), {
          filename: 'test.txt',
          contentType: 'text/plain',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('File must be a PDF');
    });

    it('extracts text from PDF using pdf-parse', async () => {
      mockGetText.mockResolvedValue({
        text: 'This is extracted text from the PDF document with enough words to pass validation',
      });

      const res = await request(app)
        .post('/v1/extract-pdf')
        .attach('file', Buffer.from('fake-pdf-content'), {
          filename: 'test.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(200);
      expect(res.body.text).toContain('This is extracted text');
      expect(res.body.wordCount).toBeGreaterThan(0);
      expect(res.body.usedFallback).toBe(false);
    });

    it('falls back to Gemini when pdf-parse returns insufficient text', async () => {
      mockGetText.mockResolvedValue({ text: 'short' });
      mockGenerateContent.mockResolvedValue({
        response: {
          text: () => 'Extracted via Gemini with sufficient content for the test to pass properly',
        },
      });

      const res = await request(app)
        .post('/v1/extract-pdf')
        .attach('file', Buffer.from('fake-pdf-content'), {
          filename: 'test.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(200);
      expect(res.body.usedFallback).toBe(true);
    });

    it('returns 422 when both pdf-parse and Gemini fail', async () => {
      mockGetText.mockResolvedValue({ text: 'short' });
      mockGetGeminiClient.mockReturnValue(null); // Simulate no Gemini client

      const res = await request(app)
        .post('/v1/extract-pdf')
        .attach('file', Buffer.from('fake-pdf-content'), {
          filename: 'test.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(422);
      expect(res.body.error).toContain('Could not extract text');
    });

    it('returns 422 when Gemini returns empty text', async () => {
      mockGetText.mockResolvedValue({ text: 'short' });
      mockGenerateContent.mockResolvedValue({
        response: { text: () => '' },
      });

      const res = await request(app)
        .post('/v1/extract-pdf')
        .attach('file', Buffer.from('fake-pdf-content'), {
          filename: 'test.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(422);
    });
  });
});
