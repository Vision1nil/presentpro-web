import type { Request, Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '../types/api.js';
import { createSupabaseAdminClient } from '../supabase.js';

export async function authMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const token = authHeader.replace('Bearer ', '');
  const supabase = createSupabaseAdminClient();

  if (!supabase) {
    res.status(500).json({ error: 'Auth service unavailable' });
    return;
  }

  try {
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      res.status(401).json({ error: 'Invalid token' });
      return;
    }

    (req as AuthenticatedRequest).user = {
      id: user.id,
      email: user.email,
    };

    next();
  } catch (err) {
    console.error('[Auth] Error:', err);
    res.status(401).json({ error: 'Invalid token' });
  }
}
