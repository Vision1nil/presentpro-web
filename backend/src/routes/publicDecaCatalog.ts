import { Router } from 'express';
import { z } from 'zod';
import { readLimiter } from '../middleware/rateLimit.js';
import { DECA_EVENT_METADATA, type DecaEvent } from '../config/decaRoleplaySeeds.js';
import { listPublicDecaCatalogEntries } from '../services/decaCatalogRead.js';

export const publicDecaCatalogRouter = Router();

const DecaEventSchema = z.enum(Object.keys(DECA_EVENT_METADATA) as [DecaEvent, ...DecaEvent[]]);
const PublicDecaCatalogQuerySchema = z.object({
  q: z.string().trim().min(1).max(200).optional(),
  search: z.string().trim().min(1).max(200).optional(),
});

publicDecaCatalogRouter.get('/:eventCode', readLimiter, async (req, res, next) => {
  try {
    const paramsResult = DecaEventSchema.safeParse(req.params.eventCode);
    if (!paramsResult.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const queryResult = PublicDecaCatalogQuerySchema.safeParse(req.query);
    if (!queryResult.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const searchQuery = queryResult.data.q ?? queryResult.data.search;
    const catalog = await listPublicDecaCatalogEntries({
      eventCode: paramsResult.data,
      searchQuery,
    });

    res.json(catalog);
  } catch (error) {
    console.error('[PublicDecaCatalog] Error:', error);
    next(error);
  }
});
