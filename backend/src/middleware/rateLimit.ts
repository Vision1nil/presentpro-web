import rateLimit from 'express-rate-limit';
import type { Request } from 'express';
import type { AuthenticatedRequest } from '../types/api.js';

// Key generator that prefers user ID (for authenticated requests) over IP
const keyGenerator = (req: Request): string => {
  const authReq = req as AuthenticatedRequest;
  // Use user ID if authenticated, otherwise fall back to a static key
  // (IP-based limiting is handled separately by defaultLimiter)
  return authReq.user?.id ?? 'anonymous';
};

export const transcriptionLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  keyGenerator,
  message: { error: 'Too many transcription requests, try again later' },
  validate: { xForwardedForHeader: false },
});

export const coachLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  keyGenerator,
  message: { error: 'Too many coach requests, try again later' },
  validate: { xForwardedForHeader: false },
});

export const defaultLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  // Use default keyGenerator which handles IPv6 properly
  message: { error: 'Too many requests, try again later' },
});

export const pdfLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  keyGenerator,
  message: { error: 'Too many PDF extraction requests, please try again later' },
  validate: { xForwardedForHeader: false },
});

export const readLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  keyGenerator,
  message: { error: 'Too many requests, please try again later' },
  validate: { xForwardedForHeader: false },
});
