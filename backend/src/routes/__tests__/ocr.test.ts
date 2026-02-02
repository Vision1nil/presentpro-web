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
      it('blocks localhost URLs', async () => {
        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'http://localhost/secret.pdf' });

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Localhost URLs are not allowed');
      });

      it('blocks 127.0.0.1 loopback', async () => {
        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'http://127.0.0.1/secret.pdf' });

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Localhost URLs are not allowed');
      });

      it('blocks private IP 10.x.x.x range', async () => {
        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'http://10.0.0.1/internal.pdf' });

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Private IP addresses are not allowed');
      });

      it('blocks private IP 172.16.x.x range', async () => {
        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'http://172.16.0.1/internal.pdf' });

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Private IP addresses are not allowed');
      });

      it('blocks private IP 192.168.x.x range', async () => {
        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'http://192.168.1.1/internal.pdf' });

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Private IP addresses are not allowed');
      });

      it('blocks AWS/cloud metadata endpoint 169.254.169.254', async () => {
        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'http://169.254.169.254/latest/meta-data/' });

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Link-local addresses are not allowed');
      });

      it('blocks cloud metadata hostnames', async () => {
        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'http://metadata.google.internal/computeMetadata/v1/' });

        expect(res.status).toBe(400);
        expect(res.body.error).toBe('Cloud metadata endpoints are not allowed');
      });

      it('blocks file:// protocol', async () => {
        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'file:///etc/passwd' });

        expect(res.status).toBe(400);
        // Zod validation fails first for non-http URLs
        expect(res.body.error).toBeDefined();
      });

      it('blocks ftp:// protocol', async () => {
        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'ftp://internal-server/file.pdf' });

        expect(res.status).toBe(400);
        expect(res.body.error).toBeDefined();
      });

      it('allows valid public HTTPS URLs', async () => {
        // This test verifies the URL passes SSRF validation
        // The actual request may fail due to network/mock issues, but that's expected
        const res = await request(app)
          .post('/v1/ocr')
          .send({ pdfUrl: 'https://example.com/document.pdf' });

        // Should not be blocked by SSRF protection
        expect(res.body.error).not.toBe('Private IP addresses are not allowed');
        expect(res.body.error).not.toBe('Localhost URLs are not allowed');
        expect(res.body.error).not.toBe('Link-local addresses are not allowed');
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

      it('successfully extracts text from valid URL', async () => {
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
