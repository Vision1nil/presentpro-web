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

const mockGenerateText = jest.fn() as any;
const mockHasTextGenerationProvider = jest.fn() as any;

jest.unstable_mockModule('../../services/aiProvider.js', () => ({
  generateText: mockGenerateText,
  hasTextGenerationProvider: mockHasTextGenerationProvider,
}));

const mockRecordGeminiUsageCost = jest.fn() as any;
jest.unstable_mockModule('../../services/geminiUsageCost.js', () => ({
  recordGeminiUsageCost: mockRecordGeminiUsageCost,
}));

const mockRecordOpenAIUsageCost = jest.fn() as any;
jest.unstable_mockModule('../../services/openaiUsageCost.js', () => ({
  recordOpenAIUsageCost: mockRecordOpenAIUsageCost,
}));

const { pdfRouter, ocrRouter } = await import('../pdf.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('PDF Routes', () => {
  let app: Application;
  const mockFetch = jest.fn<() => Promise<Response>>();
  const validPdfBuffer = Buffer.from('%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\n');

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/extract-pdf', pdfRouter);
    app.use('/v1/ocr-extract', ocrRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockEnv.mockReturnValue({ GEMINI_API_KEY: 'test-api-key' });
    mockDestroy.mockResolvedValue(undefined);
    mockHasTextGenerationProvider.mockReturnValue(true);
    mockGenerateText.mockResolvedValue({
      provider: 'gemini',
      model: 'gemini-2.5-flash',
      text: 'Extracted via Gemini with sufficient content for the test to pass properly',
      usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 },
    });

    (global as typeof globalThis & { fetch: typeof fetch }).fetch = mockFetch as unknown as typeof fetch;
    mockFetch.mockRejectedValue(new Error('test fetch failure'));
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
        .attach('file', validPdfBuffer, {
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

      const res = await request(app)
        .post('/v1/extract-pdf')
        .attach('file', validPdfBuffer, {
          filename: 'test.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(200);
      expect(res.body.usedFallback).toBe(true);
      expect(mockGenerateText).toHaveBeenCalledWith(expect.objectContaining({
        contents: [
          {
            inlineData: {
              mimeType: 'application/pdf',
              data: validPdfBuffer.toString('base64'),
            },
          },
          {
            text: expect.any(String),
          },
        ],
      }));
      expect(mockRecordGeminiUsageCost).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'test-user-id',
          source: 'gemini_pdf_extract_fallback',
          model: 'gemini-2.5-flash',
        })
      );
    });

    it('returns 422 when both pdf-parse and Gemini fail', async () => {
      mockGetText.mockResolvedValue({ text: 'short' });
      mockHasTextGenerationProvider.mockReturnValue(false);

      const res = await request(app)
        .post('/v1/extract-pdf')
        .attach('file', validPdfBuffer, {
          filename: 'test.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(422);
      expect(res.body.error).toContain('Could not extract text');
    });

    it('returns 422 when Gemini returns empty text', async () => {
      mockGetText.mockResolvedValue({ text: 'short' });
      mockGenerateText.mockResolvedValue({
        provider: 'gemini',
        model: 'gemini-2.5-flash',
        text: '',
      });

      const res = await request(app)
        .post('/v1/extract-pdf')
        .attach('file', validPdfBuffer, {
          filename: 'test.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(422);
    });

    it('uses OpenAI as backup when Gemini fallback fails', async () => {
      mockGetText.mockResolvedValue({ text: 'short' });
      mockGenerateText.mockResolvedValue({
        provider: 'openai',
        model: 'gpt-5-mini',
        text: 'Extracted via OpenAI with sufficient content for the test to pass properly',
        usageMetadata: { prompt_tokens: 10, completion_tokens: 5 },
      });

      const res = await request(app)
        .post('/v1/extract-pdf')
        .attach('file', validPdfBuffer, {
          filename: 'test.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(200);
      expect(res.body.usedFallback).toBe(true);
      expect(mockRecordOpenAIUsageCost).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'test-user-id',
          source: 'openai_pdf_extract_fallback',
          model: 'gpt-5-mini',
        })
      );
    });

    it('returns 400 when MIME type is PDF but file signature is invalid', async () => {
      const res = await request(app)
        .post('/v1/extract-pdf')
        .attach('file', Buffer.from('plain text disguised as PDF'), {
          filename: 'test.pdf',
          contentType: 'application/pdf',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toBe('File must be a valid PDF');
    });
  });

  describe('POST /v1/ocr-extract', () => {
    it('rejects localhost target URLs', async () => {
      const res = await request(app)
        .post('/v1/ocr-extract')
        .send({ pdfUrl: 'http://localhost:3000/file.pdf' });

      expect(res.status).toBe(400);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('rejects private IPv4 target URLs', async () => {
      const res = await request(app)
        .post('/v1/ocr-extract')
        .send({ pdfUrl: 'http://192.168.1.10/file.pdf' });

      expect(res.status).toBe(400);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('rejects link-local metadata target URLs', async () => {
      const res = await request(app)
        .post('/v1/ocr-extract')
        .send({ pdfUrl: 'http://169.254.169.254/latest/meta-data/' });

      expect(res.status).toBe(400);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it('uses OpenAI as OCR backup when pdf-parse fails on fetched PDF', async () => {
      mockGetText.mockResolvedValue({ text: 'short' });
      mockGenerateText.mockResolvedValue({
        provider: 'openai',
        model: 'gpt-5-mini',
        text: 'Fetched PDF extracted by OpenAI with enough words to satisfy validation',
        usageMetadata: { prompt_tokens: 20, completion_tokens: 5 },
      });
      mockFetch.mockResolvedValue(
        new Response(validPdfBuffer, {
          status: 200,
          headers: {
            'content-type': 'application/pdf',
            'content-length': String(validPdfBuffer.length),
          },
        })
      );

      const res = await request(app)
        .post('/v1/ocr-extract')
        .send({ pdfUrl: 'https://example.com/test.pdf' });

      expect(res.status).toBe(200);
      expect(res.body.source).toBe('openai');
      expect(mockGenerateText).toHaveBeenCalledWith(expect.objectContaining({
        contents: [
          {
            inlineData: {
              mimeType: 'application/pdf',
              data: validPdfBuffer.toString('base64'),
            },
          },
          {
            text: expect.any(String),
          },
        ],
      }));
      expect(mockRecordOpenAIUsageCost).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'test-user-id',
          source: 'openai_ocr_extract_fallback',
          model: 'gpt-5-mini',
        })
      );
    });
  });
});
