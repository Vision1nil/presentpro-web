import rateLimit from 'express-rate-limit';
import type { Request } from 'express';
import type { AuthenticatedRequest } from '../types/api.js';

const keyGenerator = (req: Request): string => {
  const authReq = req as AuthenticatedRequest;
  return authReq.user?.id ?? req.ip ?? 'anonymous';
};

export const transcriptionLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  keyGenerator,
  message: { error: 'Too many transcription requests, try again later' },
});

export const coachLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  keyGenerator,
  message: { error: 'Too many coach requests, try again later' },
});

export const defaultLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 100,
  keyGenerator: (req) => req.ip ?? 'anonymous',
  message: { error: 'Too many requests, try again later' },
});
