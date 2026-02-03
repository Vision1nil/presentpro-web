import { Router } from 'express';
import multer from 'multer';
import { PDFParse } from 'pdf-parse';
import { z } from 'zod';
import { env } from '../env.js';
import { authMiddleware } from '../middleware/auth.js';
import { pdfLimiter } from '../middleware/rateLimit.js';
import { getGeminiClient } from '../gemini.js';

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

      if (!req.file) {
        res.status(400).json({ error: 'No PDF file provided' });
        return;
      }

      if (req.file.mimetype !== 'application/pdf') {
        res.status(400).json({ error: 'File must be a PDF' });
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

        const model = genAI.getGenerativeModel({
          model: 'gemini-2.0-flash',
        });

        const base64Pdf = buffer.toString('base64');

        const result = await model.generateContent([
          {
            inlineData: {
              mimeType: 'application/pdf',
              data: base64Pdf,
            },
          },
          {
            text: 'Extract all text content from this PDF. Return only the extracted text, no commentary or formatting. If there are images with text, include that text as well. Maximum 10 pages.',
          },
        ]);

        extractedText = result.response.text().trim();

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

/**
 * SSRF protection: validate URL is not internal
 */
function validateUrlForSSRF(urlString: string): boolean {
  try {
    const url = new URL(urlString);

    // Only allow http/https
    if (!['http:', 'https:'].includes(url.protocol)) {
      return false;
    }

    const hostname = url.hostname.toLowerCase();

    // Block internal IPs and localhost
    const blockedPatterns = [
      /^localhost$/i,
      /^127\./,
      /^10\./,
      /^172\.(1[6-9]|2[0-9]|3[0-1])\./,
      /^192\.168\./,
      /^169\.254\./,  // Link-local
      /^0\./,
      /^\[::1\]$/,    // IPv6 localhost
      /^\[fe80:/i,    // IPv6 link-local
    ];

    for (const pattern of blockedPatterns) {
      if (pattern.test(hostname)) {
        return false;
      }
    }

    return true;
  } catch {
    return false;
  }
}

const OcrExtractSchema = z.object({
  pdfUrl: z.string().url().max(2000),
});

/**
 * Extract text from a PDF URL using Gemini
 */
ocrRouter.post('/', authMiddleware, pdfLimiter, async (req, res, next) => {
  try {
    const parsed = OcrExtractSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request. Please provide a valid PDF URL.' });
      return;
    }

    const { pdfUrl } = parsed.data;

    // SSRF protection
    if (!validateUrlForSSRF(pdfUrl)) {
      res.status(400).json({ error: 'Invalid URL' });
      return;
    }

    // Fetch the PDF
    const pdfResponse = await fetch(pdfUrl, {
      headers: {
        'User-Agent': 'PresentPro/1.0',
      },
    });

    if (!pdfResponse.ok) {
      res.status(422).json({ error: 'Failed to fetch PDF from URL' });
      return;
    }

    const contentType = pdfResponse.headers.get('content-type') || '';
    if (!contentType.includes('pdf')) {
      res.status(400).json({ error: 'URL does not point to a PDF file' });
      return;
    }

    const arrayBuffer = await pdfResponse.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Check size
    const MAX_SIZE = 10 * 1024 * 1024;
    if (buffer.length > MAX_SIZE) {
      res.status(400).json({ error: 'PDF too large. Maximum size is 10MB.' });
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

      const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
      const base64Pdf = buffer.toString('base64');

      const result = await model.generateContent([
        {
          inlineData: {
            mimeType: 'application/pdf',
            data: base64Pdf,
          },
        },
        {
          text: 'Extract all text content from this PDF document. Return only the extracted text exactly as it appears, with no commentary, headers, or formatting changes. Preserve paragraph breaks.',
        },
      ]);

      extractedText = result.response.text().trim();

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
