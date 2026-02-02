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

/**
 * SSRF Protection: Validates that a URL is safe to fetch server-side.
 * Blocks private IPs, localhost, link-local addresses (cloud metadata),
 * and non-HTTP(S) protocols to prevent Server-Side Request Forgery attacks.
 */
function validateUrlForSSRF(urlString: string): { valid: boolean; error?: string } {
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(urlString);
  } catch {
    return { valid: false, error: 'Invalid URL format' };
  }

  // Only allow HTTP and HTTPS protocols
  // Blocks file://, ftp://, data://, gopher://, etc.
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    return { valid: false, error: 'Only HTTP and HTTPS protocols are allowed' };
  }

  const hostname = parsedUrl.hostname.toLowerCase();

  // Block localhost and loopback addresses
  if (
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '::1' ||
    hostname === '[::1]' ||
    hostname === '0.0.0.0'
  ) {
    return { valid: false, error: 'Localhost URLs are not allowed' };
  }

  // Block private IP ranges and special addresses
  // This prevents access to internal networks and cloud metadata endpoints
  const ipv4Match = hostname.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b, c, d] = ipv4Match.map(Number);

    // 10.0.0.0/8 - Private network (Class A)
    if (a === 10) {
      return { valid: false, error: 'Private IP addresses are not allowed' };
    }

    // 172.16.0.0/12 - Private network (Class B)
    if (a === 172 && b >= 16 && b <= 31) {
      return { valid: false, error: 'Private IP addresses are not allowed' };
    }

    // 192.168.0.0/16 - Private network (Class C)
    if (a === 192 && b === 168) {
      return { valid: false, error: 'Private IP addresses are not allowed' };
    }

    // 127.0.0.0/8 - Loopback
    if (a === 127) {
      return { valid: false, error: 'Loopback addresses are not allowed' };
    }

    // 169.254.0.0/16 - Link-local (AWS/GCP/Azure metadata endpoint)
    // This is CRITICAL: blocks access to cloud instance metadata
    if (a === 169 && b === 254) {
      return { valid: false, error: 'Link-local addresses are not allowed' };
    }

    // 0.0.0.0/8 - Current network
    if (a === 0) {
      return { valid: false, error: 'Invalid IP address' };
    }

    // 100.64.0.0/10 - Carrier-grade NAT
    if (a === 100 && b >= 64 && b <= 127) {
      return { valid: false, error: 'Private IP addresses are not allowed' };
    }

    // 192.0.0.0/24 - IETF Protocol Assignments
    if (a === 192 && b === 0 && c === 0) {
      return { valid: false, error: 'Reserved IP addresses are not allowed' };
    }

    // 192.0.2.0/24, 198.51.100.0/24, 203.0.113.0/24 - Documentation ranges
    if (
      (a === 192 && b === 0 && c === 2) ||
      (a === 198 && b === 51 && c === 100) ||
      (a === 203 && b === 0 && c === 113)
    ) {
      return { valid: false, error: 'Reserved IP addresses are not allowed' };
    }

    // 224.0.0.0/4 - Multicast
    if (a >= 224 && a <= 239) {
      return { valid: false, error: 'Multicast addresses are not allowed' };
    }

    // 240.0.0.0/4 - Reserved for future use
    if (a >= 240) {
      return { valid: false, error: 'Reserved IP addresses are not allowed' };
    }
  }

  // Block common cloud metadata hostnames
  const metadataHostnames = [
    'metadata.google.internal',
    'metadata.goog',
    'metadata',
    'instance-data',
  ];
  if (metadataHostnames.includes(hostname)) {
    return { valid: false, error: 'Cloud metadata endpoints are not allowed' };
  }

  return { valid: true };
}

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

    // SECURITY: Validate URL to prevent SSRF attacks
    const urlValidation = validateUrlForSSRF(pdfUrl);
    if (!urlValidation.valid) {
      res.status(400).json({ error: urlValidation.error });
      return;
    }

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
