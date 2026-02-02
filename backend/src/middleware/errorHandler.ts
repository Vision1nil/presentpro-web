import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export interface AppError extends Error {
  statusCode?: number;
  code?: string;
}

/**
 * SECURITY: Centralized error handler that sanitizes error responses
 * to prevent information leakage to clients.
 * - Zod validation errors: Return generic message, don't expose schema structure
 * - 4xx errors: Return generic client error message
 * - 5xx errors: Return generic server error message
 * - Full error details are logged server-side only
 */
export function errorHandler(
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  // Log full error details server-side for debugging
  console.error('[Error]', err);

  // SECURITY: Don't expose Zod schema structure to clients
  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation error',
      // Only expose field count, not detailed schema information
      message: `Invalid request: ${err.errors.length} field(s) failed validation`,
    });
    return;
  }

  const appError = err as AppError;
  const statusCode = appError.statusCode ?? 500;

  // SECURITY: Return generic error messages to clients, regardless of environment
  // Full error details are logged server-side above
  if (statusCode >= 500) {
    res.status(500).json({ error: 'Internal server error' });
    return;
  }

  // SECURITY: For 4xx errors, return generic messages based on status code
  // Don't expose internal error messages that could reveal implementation details
  const genericMessages: Record<number, string> = {
    400: 'Bad request',
    401: 'Unauthorized',
    403: 'Forbidden',
    404: 'Not found',
    405: 'Method not allowed',
    409: 'Conflict',
    422: 'Unprocessable entity',
    429: 'Too many requests',
  };

  res.status(statusCode).json({
    error: genericMessages[statusCode] || 'Request failed',
  });
}
