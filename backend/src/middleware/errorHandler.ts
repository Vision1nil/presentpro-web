import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export interface AppError extends Error {
  statusCode?: number;
  code?: string;
}

export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  console.error('[Error]', err);

  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation error',
      details: err.errors,
    });
    return;
  }

  const appError = err as AppError;
  const statusCode = appError.statusCode ?? 500;
  const code = appError.code;

  if (process.env.NODE_ENV === 'production' && statusCode >= 500) {
    res.status(500).json({ error: 'Internal server error' });
    return;
  }

  res.status(statusCode).json({
    error: err.message,
    ...(code && { code }),
  });
}
