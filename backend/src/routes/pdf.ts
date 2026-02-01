import { Router } from 'express';
import multer from 'multer';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { PDFParse } from 'pdf-parse';
import { env } from '../env.js';
import { authMiddleware } from '../middleware/auth.js';
import { pdfLimiter } from '../middleware/rateLimit.js';

export const pdfRouter = Router();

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

        const apiKey = e.GEMINI_API_KEY;
        if (!apiKey) {
          res.status(422).json({
            error: 'Could not extract text from PDF. The file may contain mostly images. Please enter text manually.',
          });
          return;
        }

        const genAI = new GoogleGenerativeAI(apiKey);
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
