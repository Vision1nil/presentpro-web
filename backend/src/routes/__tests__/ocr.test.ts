import { describe, it, expect, jest, beforeEach, beforeAll, afterEach } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import type { Application } from 'express';

// Mock env
const mockEnv = jest.fn<() => { OCR_API_KEY?: string }>(() => ({
  OCR_API_KEY: 'test-ocr-api-key',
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

// Mock global fetch
const mockFetch = jest.fn<typeof fetch>();
global.fetch = mockFetch as typeof fetch;

const { ocrRouter } = await import('../ocr.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('OCR Routes', () => {
  let app: Application;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/ocr', ocrRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockEnv.mockReturnValue({ OCR_API_KEY: 'test-ocr-api-key' });
  });

  afterEach(() => {
    mockFetch.mockReset();
  });

  describe('POST /v1/ocr', () => {
    describe('Input validation', () => {
      it('returns 400 when pdfUrl is missing', async () => {
        const res = await request(app).post('/v1/ocr').send({});

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Invalid request');
      });

      it('returns 400 when pdfUrl is not a valid URL', async () => {
        const res = await request(app).post('/v1/ocr').send({ pdfUrl: 'not-a-url' });

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Invalid request');
      });
    });

    describe('SSRF protection', () => {
      it('returns 403 for non-DECA domain URLs', async () => {
        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'https://evil.com/malicious.pdf' });

        expect(res.status).toBe(403);
        expect(res.body.error).toContain('URL not allowed');
      });

      it('returns 403 for HTTP URLs (non-HTTPS)', async () => {
        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'http://www.deca.org/document.pdf' });

        expect(res.status).toBe(403);
        expect(res.body.error).toContain('URL not allowed');
      });

      it('returns 403 for localhost URLs', async () => {
        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'https://localhost/internal.pdf' });

        expect(res.status).toBe(403);
        expect(res.body.error).toContain('URL not allowed');
      });

      it('returns 403 for internal IP addresses', async () => {
        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'https://192.168.1.1/internal.pdf' });

        expect(res.status).toBe(403);
        expect(res.body.error).toContain('URL not allowed');
      });

      it('accepts URLs from www.deca.org', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            ParsedResults: [{ ParsedText: 'Extracted text from DECA document' }],
            OCRExitCode: 1,
            IsErroredOnProcessing: false,
          }),
        } as Response);

        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'https://www.deca.org/documents/roleplay.pdf' });

        expect(res.status).toBe(200);
        expect(mockFetch).toHaveBeenCalled();
      });

      it('accepts URLs from deca.org without www', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            ParsedResults: [{ ParsedText: 'Extracted text' }],
            OCRExitCode: 1,
            IsErroredOnProcessing: false,
          }),
        } as Response);

        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'https://deca.org/documents/roleplay.pdf' });

        expect(res.status).toBe(200);
      });

      it('accepts URLs from decadirect.org', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            ParsedResults: [{ ParsedText: 'Extracted text' }],
            OCRExitCode: 1,
            IsErroredOnProcessing: false,
          }),
        } as Response);

        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'https://decadirect.org/materials/event.pdf' });

        expect(res.status).toBe(200);
      });
    });

    describe('OCR service configuration', () => {
      it('returns 503 when OCR_API_KEY is not configured', async () => {
        mockEnv.mockReturnValue({});

        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'https://www.deca.org/document.pdf' });

        expect(res.status).toBe(503);
        expect(res.body.error).toContain('OCR service not configured');
      });
    });

    describe('OCR API interaction', () => {
      it('returns 502 when OCR.space API request fails', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: false,
          status: 500,
          statusText: 'Internal Server Error',
        } as Response);

        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'https://www.deca.org/document.pdf' });

        expect(res.status).toBe(502);
        expect(res.body.error).toContain('OCR service request failed');
      });

      it('returns 422 when OCR processing fails', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            IsErroredOnProcessing: true,
            OCRExitCode: 2,
            ErrorMessage: ['Unable to process the file'],
          }),
        } as Response);

        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'https://www.deca.org/document.pdf' });

        expect(res.status).toBe(422);
        expect(res.body.error).toContain('Could not extract text');
      });

      it('returns 422 when no text is extracted', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            ParsedResults: [{ ParsedText: '' }],
            OCRExitCode: 1,
            IsErroredOnProcessing: false,
          }),
        } as Response);

        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'https://www.deca.org/document.pdf' });

        expect(res.status).toBe(422);
        expect(res.body.error).toContain('No text could be extracted');
      });

      it('successfully extracts text from allowed URL', async () => {
        const extractedText = 'This is the extracted text from the DECA roleplay PDF document.';

        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            ParsedResults: [{ ParsedText: extractedText }],
            OCRExitCode: 1,
            IsErroredOnProcessing: false,
          }),
        } as Response);

        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'https://www.deca.org/documents/roleplay.pdf' });

        expect(res.status).toBe(200);
        expect(res.body.text).toBe(extractedText);
        expect(res.body.wordCount).toBe(11);
        expect(res.body.source).toBe('ocr.space');
      });

      it('combines multiple parsed results', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            ParsedResults: [
              { ParsedText: 'First page content.' },
              { ParsedText: 'Second page content.' },
            ],
            OCRExitCode: 1,
            IsErroredOnProcessing: false,
          }),
        } as Response);

        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'https://www.deca.org/document.pdf' });

        expect(res.status).toBe(200);
        expect(res.body.text).toBe('First page content.\n\nSecond page content.');
      });

      it('calls OCR.space API with correct parameters', async () => {
        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            ParsedResults: [{ ParsedText: 'Test content' }],
            OCRExitCode: 1,
            IsErroredOnProcessing: false,
          }),
        } as Response);

        await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'https://www.deca.org/document.pdf' });

        expect(mockFetch).toHaveBeenCalledWith(
          'https://api.ocr.space/parse/image',
          expect.objectContaining({
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          })
        );

        // Verify the body contains expected parameters
        const callArgs = mockFetch.mock.calls[0];
        const body = (callArgs[1] as RequestInit).body as string;
        expect(body).toContain('url=https%3A%2F%2Fwww.deca.org%2Fdocument.pdf');
        expect(body).toContain('apikey=test-ocr-api-key');
        expect(body).toContain('OCREngine=2');
        expect(body).toContain('isTable=true');
        expect(body).toContain('scale=true');
      });
    });
  });
});
