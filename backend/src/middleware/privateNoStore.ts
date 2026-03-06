import type { NextFunction, Request, Response } from 'express';

export function privateNoStore(_req: Request, res: Response, next: NextFunction) {
  res.set('Cache-Control', 'private, no-store, max-age=0, must-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
}
