import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import type { Request } from 'express';
import type { AuthenticatedRequest } from '../types/api.js';

// Key generator that prefers user ID (for authenticated requests) over IP
const keyGenerator = (req: Request): string => {
  const authReq = req as AuthenticatedRequest;
  if (authReq.user?.id) return authReq.user.id;
  return ipKeyGenerator(req.ip ?? 'unknown');
};

export const transcriptionLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  keyGenerator,
  message: { error: 'Too many transcription requests, try again later' },
});

export const coachLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 150,
  keyGenerator,
  message: { error: 'Too many coach requests, try again later' },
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
});

export const readLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  keyGenerator,
  message: { error: 'Too many requests, please try again later' },
});

export const streamTokenLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  keyGenerator,
  message: { error: 'Too many stream token requests, try again later' },
});

export const transcriptCheckpointLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  keyGenerator,
  message: { error: 'Too many transcript checkpoint requests, try again later' },
});

export const videoUploadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  keyGenerator,
  message: { error: 'Too many video upload requests, try again later' },
});
