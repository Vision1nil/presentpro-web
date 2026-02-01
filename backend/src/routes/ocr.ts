import { Router } from 'express';
import { z } from 'zod';
import { PDFParse } from 'pdf-parse';
import { authMiddleware } from '../middleware/auth.js';
import { pdfLimiter } from '../middleware/rateLimit.js';

export const ocrRouter = Router();

// Request schema
const OcrRequestSchema = z.object({
  pdfUrl: z.string().url(),
});

export type OcrRequest = z.infer<typeof OcrRequestSchema>;

// POST / - Extract text from PDF URL using pdf-parse
ocrRouter.post('/', authMiddleware, pdfLimiter, async (req, res, next) => {
  let parser: PDFParse | null = null;

  try {
    const parsed = OcrRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request', details: parsed.error.issues });
      return;
    }

    const { pdfUrl } = parsed.data;

    console.log('[PDF] Extracting text from:', pdfUrl);

    // Use pdf-parse to extract text directly
    parser = new PDFParse({ url: pdfUrl });
    const result = await parser.getText();

    const extractedText = result.text?.trim() || '';

    if (!extractedText) {
      res.status(422).json({
        error: 'No text could be extracted from the PDF. The file may contain only images without readable text.',
      });
      return;
    }

    const wordCount = extractedText.split(/\s+/).filter((w) => w.length > 0).length;

    console.log('[PDF] Successfully extracted', wordCount, 'words');

    res.json({
      text: extractedText,
      wordCount,
      source: 'pdf-parse',
    });
  } catch (error) {
    console.error('[PDF] Error:', error);

    // Handle specific pdf-parse errors
    if (error instanceof Error) {
      if (error.message.includes('password') || error.name === 'PasswordException') {
        res.status(422).json({
          error: 'This PDF is password protected and cannot be processed.',
        });
        return;
      }
      if (error.message.includes('Invalid PDF') || error.name === 'InvalidPDFException') {
        res.status(422).json({
          error: 'Invalid or corrupted PDF file.',
        });
        return;
      }
    }

    next(error);
  } finally {
    // Always clean up the parser to free memory
    if (parser) {
      await parser.destroy().catch(() => {});
    }
  }
});
