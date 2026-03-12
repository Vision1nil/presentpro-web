import { Router } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth.js';
import { defaultLimiter, readLimiter } from '../middleware/rateLimit.js';
import type { AuthenticatedRequest } from '../types/api.js';
import {
  getGeneratedDrill,
  listGeneratedDrills,
  touchGeneratedDrillLastOpened,
} from '../services/generatedDrills.js';

export const generatedDrillsRouter = Router();

const GeneratedDrillListQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

const GeneratedDrillIdParamsSchema = z.object({
  generatedDrillId: z.string().uuid(),
});

generatedDrillsRouter.get('/', authMiddleware, readLimiter, async (req, res, next) => {
  try {
    const parsed = GeneratedDrillListQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid query parameters' });
      return;
    }

    const userId = (req as AuthenticatedRequest).user.id;
    const result = await listGeneratedDrills({
      userId,
      limit: parsed.data.limit,
      offset: parsed.data.offset,
    });

    res.json(result);
  } catch (error) {
    console.error('[GeneratedDrills] Error listing drills:', error);
    next(error);
  }
});

generatedDrillsRouter.get('/:generatedDrillId', authMiddleware, readLimiter, async (req, res, next) => {
  try {
    const parsed = GeneratedDrillIdParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid generated drill ID' });
      return;
    }

    const userId = (req as AuthenticatedRequest).user.id;
    const drill = await getGeneratedDrill({
      userId,
      generatedDrillId: parsed.data.generatedDrillId,
    });

    if (!drill) {
      res.status(404).json({ error: 'Generated drill not found' });
      return;
    }

    res.json(drill);
  } catch (error) {
    console.error('[GeneratedDrills] Error fetching drill:', error);
    next(error);
  }
});

generatedDrillsRouter.patch('/:generatedDrillId/last-opened', authMiddleware, defaultLimiter, async (req, res, next) => {
  try {
    const parsed = GeneratedDrillIdParamsSchema.safeParse(req.params);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid generated drill ID' });
      return;
    }

    const userId = (req as AuthenticatedRequest).user.id;
    const updated = await touchGeneratedDrillLastOpened({
      userId,
      generatedDrillId: parsed.data.generatedDrillId,
    });

    if (!updated) {
      res.status(404).json({ error: 'Generated drill not found' });
      return;
    }

    res.json({ success: true });
  } catch (error) {
    console.error('[GeneratedDrills] Error updating last opened:', error);
    next(error);
  }
});
