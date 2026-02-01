import { Router } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth.js';
import { pdfLimiter } from '../middleware/rateLimit.js';
import { env } from '../env.js';

export const ocrRouter = Router();

// Request schema
const OcrRequestSchema = z.object({
  pdfUrl: z.string().url(),
});

export type OcrRequest = z.infer<typeof OcrRequestSchema>;

// OCR.space API response types
interface OcrSpaceParsedResult {
  ParsedText: string;
  ErrorMessage?: string;
  ErrorDetails?: string;
}

interface OcrSpaceResponse {
  ParsedResults?: OcrSpaceParsedResult[];
  OCRExitCode: number;
  IsErroredOnProcessing: boolean;
  ErrorMessage?: string[];
  ErrorDetails?: string;
}

// POST / - Extract text from PDF URL using OCR.space API
ocrRouter.post('/', authMiddleware, pdfLimiter, async (req, res, next) => {
  try {
    const parsed = OcrRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request', details: parsed.error.issues });
      return;
    }

    const { pdfUrl } = parsed.data;
    const e = env();

    const apiKey = e.OCR_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'OCR service not configured. Please contact support.',
      });
      return;
    }

    // Call OCR.space API
    const formData = new URLSearchParams();
    formData.append('url', pdfUrl);
    formData.append('apikey', apiKey);
    formData.append('OCREngine', '2'); // Engine 2 for better PDF handling
    formData.append('isTable', 'true');
    formData.append('scale', 'true');

    const ocrResponse = await fetch('https://api.ocr.space/parse/image', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
    });

    if (!ocrResponse.ok) {
      console.error('[OCR] API request failed:', ocrResponse.status, ocrResponse.statusText);
      res.status(502).json({
        error: 'OCR service request failed. Please try again.',
      });
      return;
    }

    const ocrData = (await ocrResponse.json()) as OcrSpaceResponse;

    // Log full response for debugging
    console.log('[OCR] Full API response:', JSON.stringify(ocrData, null, 2));

    // Check for processing errors
    // OCRExitCode: 1 = full success, 4 = partial success (page limit reached)
    // We accept partial success and return what we got
    const isFullError = ocrData.OCRExitCode !== 1 && ocrData.OCRExitCode !== 4;
    if (isFullError) {
      console.error('[OCR] Processing error:', JSON.stringify(ocrData, null, 2));
      res.status(422).json({
        error: 'Could not extract text from PDF. The file may be corrupted or inaccessible.',
        details: ocrData.ErrorMessage?.join(', ') || ocrData.ErrorDetails,
      });
      return;
    }

    const isPartialSuccess = ocrData.OCRExitCode === 4;
    if (isPartialSuccess) {
      console.log('[OCR] Partial success - page limit reached, returning extracted content');
    }

    // Combine parsed results
    const parsedResults = ocrData.ParsedResults || [];
    const extractedText = parsedResults
      .map((result) => result.ParsedText || '')
      .join('\n\n')
      .trim();

    if (!extractedText) {
      res.status(422).json({
        error: 'No text could be extracted from the PDF. The file may contain only images without readable text.',
      });
      return;
    }

    const wordCount = extractedText.split(/\s+/).filter((w) => w.length > 0).length;

    res.json({
      text: extractedText,
      wordCount,
      source: 'ocr.space',
    });
  } catch (error) {
    console.error('[OCR] Error:', error);
    next(error);
  }
});
