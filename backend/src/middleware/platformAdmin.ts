import type { Request, Response, NextFunction } from 'express';
import type { AuthenticatedRequest } from '../types/api.js';
import { createSupabaseAdminClient } from '../supabase.js';

export async function requirePlatformAdmin(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  const userId = (req as AuthenticatedRequest).user?.id;
  const supabase = createSupabaseAdminClient();

  if (!userId || !supabase) {
    res.status(500).json({ error: 'Internal server error' });
    return;
  }

  const { data, error } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    res.status(500).json({ error: 'Internal server error' });
    return;
  }

  if (data?.role !== 'platform_admin') {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }

  next();
}
