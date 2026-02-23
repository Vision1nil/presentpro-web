import { Router } from 'express';
import multer from 'multer';
import { PDFParse } from 'pdf-parse';
import { z } from 'zod';
import { env } from '../env.js';
import { authMiddleware } from '../middleware/auth.js';
import { pdfLimiter } from '../middleware/rateLimit.js';
import { getGeminiClient } from '../gemini.js';
import type { AuthenticatedRequest } from '../types/api.js';
import { isPdfBuffer } from '../security/fileSignatures.js';
import { validateUrlForSSRF } from '../security/ssrf.js';
import { recordGeminiUsageCost } from '../services/geminiUsageCost.js';

export const pdfRouter = Router();
export const ocrRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

pdfRouter.post(
  '/',
  authMiddleware,
  pdfLimiter,
  upload.single('file'),
  async (req, res, next) => {
    try {
      const e = env();
      const userId = (req as AuthenticatedRequest).user.id;

      if (!req.file) {
        res.status(400).json({ error: 'No PDF file provided' });
        return;
      }

      if (req.file.mimetype !== 'application/pdf') {
        res.status(400).json({ error: 'File must be a PDF' });
        return;
      }

      if (!isPdfBuffer(req.file.buffer)) {
        res.status(400).json({ error: 'File must be a valid PDF' });
        return;
      }

      const MAX_SIZE = 10 * 1024 * 1024;
      if (req.file.size > MAX_SIZE) {
        res.status(400).json({
          error: 'File too large. Maximum size is 10MB. Try removing images from your PDF.',
        });
        return;
      }

      const buffer = req.file.buffer;
      let extractedText = '';
      let usedFallback = false;

      try {
        const parser = new PDFParse({ data: buffer });
        const textResult = await parser.getText({ first: 10 });
        await parser.destroy();

        extractedText = textResult.text.trim();

        const wordCount = extractedText.split(/\s+/).filter((w: string) => w.length > 0).length;

        if (wordCount < 10) {
          throw new Error('Insufficient text extracted, falling back to Gemini');
        }
      } catch (pdfError) {
        console.log('[ExtractPDF] pdf-parse failed or insufficient text, using Gemini fallback:', pdfError);
        usedFallback = true;

        const genAI = getGeminiClient();
        if (!genAI) {
          res.status(422).json({
            error: 'Could not extract text from PDF. The file may contain mostly images. Please enter text manually.',
          });
          return;
        }

        const base64Pdf = buffer.toString('base64');

        const result = await genAI.models.generateContent({
          model: 'gemini-2.0-flash',
          contents: [
            {
              inlineData: {
                mimeType: 'application/pdf',
                data: base64Pdf,
              },
            },
            {
              text: 'Extract all text content from this PDF. Return only the extracted text, no commentary or formatting. If there are images with text, include that text as well. Maximum 10 pages.',
            },
          ],
        });
        try {
          await recordGeminiUsageCost({
            userId,
            source: 'gemini_pdf_extract_fallback',
            model: 'gemini-2.0-flash',
            usageMetadata: result.usageMetadata,
            meta: {
              route: 'extract-pdf',
              fileSizeBytes: req.file.size,
            },
          });
        } catch (err) {
          console.error('[ExtractPDF] Failed to record Gemini usage cost event:', err);
        }

        extractedText = (result.text || '').trim();

        if (!extractedText) {
          res.status(422).json({
            error: 'Could not extract text from PDF. The file may be corrupted or contain only images without readable text.',
          });
          return;
        }
      }

      res.json({
        text: extractedText,
        wordCount: extractedText.split(/\s+/).filter((w: string) => w.length > 0).length,
        usedFallback,
      });
    } catch (error) {
      console.error('[ExtractPDF] Error:', error);
      next(error);
    }
  }
);

const OcrExtractSchema = z.object({
  pdfUrl: z.string().url().max(2000),
});

/**
 * Extract text from a PDF URL using Gemini
 */
ocrRouter.post('/', authMiddleware, pdfLimiter, async (req, res, next) => {
  try {
    const userId = (req as AuthenticatedRequest).user.id;
    const parsed = OcrExtractSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request. Please provide a valid PDF URL.' });
      return;
    }

    const { pdfUrl } = parsed.data;

    const urlValidation = await validateUrlForSSRF(pdfUrl);
    if (!urlValidation.valid) {
      res.status(400).json({ error: urlValidation.error });
      return;
    }

    // Fetch the PDF
    let pdfResponse: Response;
    try {
      pdfResponse = await fetch(pdfUrl, {
        headers: {
          'User-Agent': 'PresentPro/1.0',
        },
        redirect: 'error',
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      res.status(422).json({ error: 'Failed to fetch PDF from URL' });
      return;
    }

    if (!pdfResponse.ok) {
      res.status(422).json({ error: 'Failed to fetch PDF from URL' });
      return;
    }

    const contentType = pdfResponse.headers.get('content-type') || '';
    if (!contentType.includes('pdf')) {
      res.status(400).json({ error: 'URL does not point to a PDF file' });
      return;
    }

    // Check size
    const MAX_SIZE = 10 * 1024 * 1024;
    const contentLength = Number(pdfResponse.headers.get('content-length') || '0');
    if (contentLength && contentLength > MAX_SIZE) {
      res.status(400).json({ error: 'PDF too large. Maximum size is 10MB.' });
      return;
    }

    const reader = pdfResponse.body?.getReader();
    if (!reader) {
      res.status(422).json({ error: 'Failed to read PDF content' });
      return;
    }

    const chunks: Uint8Array[] = [];
    let received = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      received += value.byteLength;
      if (received > MAX_SIZE) {
        res.status(400).json({ error: 'PDF too large. Maximum size is 10MB.' });
        return;
      }
      chunks.push(value);
    }

    const buffer = Buffer.concat(chunks.map((c) => Buffer.from(c)));

    if (!isPdfBuffer(buffer)) {
      res.status(400).json({ error: 'URL does not point to a valid PDF file' });
      return;
    }

    let extractedText = '';
    let source = 'pdf-parse';

    // Try pdf-parse first
    try {
      const parser = new PDFParse({ data: buffer });
      const textResult = await parser.getText({ first: 10 });
      await parser.destroy();

      extractedText = textResult.text.trim();
      const wordCount = extractedText.split(/\s+/).filter((w: string) => w.length > 0).length;

      if (wordCount < 10) {
        throw new Error('Insufficient text extracted');
      }
    } catch (pdfError) {
      console.log('[OcrExtract] pdf-parse failed, using Gemini:', pdfError);
      source = 'gemini';

      const genAI = getGeminiClient();
      if (!genAI) {
        res.status(422).json({
          error: 'Could not extract text from PDF. Please try again later.',
        });
        return;
      }

      const base64Pdf = buffer.toString('base64');

      const result = await genAI.models.generateContent({
        model: 'gemini-2.0-flash',
        contents: [
          {
            inlineData: {
              mimeType: 'application/pdf',
              data: base64Pdf,
            },
          },
          {
            text: 'Extract all text content from this PDF document. Return only the extracted text exactly as it appears, with no commentary, headers, or formatting changes. Preserve paragraph breaks.',
          },
        ],
      });
      try {
        await recordGeminiUsageCost({
          userId,
          source: 'gemini_ocr_extract_fallback',
          model: 'gemini-2.0-flash',
          usageMetadata: result.usageMetadata,
          meta: {
            route: 'ocr-extract',
            pdfUrl,
            fileSizeBytes: buffer.length,
          },
        });
      } catch (err) {
        console.error('[OcrExtract] Failed to record Gemini usage cost event:', err);
      }

      extractedText = (result.text || '').trim();

      if (!extractedText) {
        res.status(422).json({
          error: 'Could not extract text from PDF.',
        });
        return;
      }
    }

    res.json({
      text: extractedText,
      wordCount: extractedText.split(/\s+/).filter((w: string) => w.length > 0).length,
      source,
    });
  } catch (error) {
    console.error('[OcrExtract] Error:', error);
    next(error);
  }
});
