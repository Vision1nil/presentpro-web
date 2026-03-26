import { Router } from 'express';
import { z } from 'zod';
import { readLimiter } from '../middleware/rateLimit.js';
import { DECA_EVENT_METADATA, type DecaEvent } from '../config/decaRoleplaySeeds.js';
import {
  getPublicDecaCatalogScenario,
  getPublicDecaCatalogSummary,
  getPublicDecaCatalogTopics,
  listPublicDecaCatalogEntries,
} from '../services/decaCatalogRead.js';

export const publicDecaCatalogRouter = Router();

const DecaEventSchema = z.enum(Object.keys(DECA_EVENT_METADATA) as [DecaEvent, ...DecaEvent[]]);
const CatalogScenarioIdParamsSchema = z.object({
  catalogScenarioId: z.string().uuid(),
});
const PublicDecaCatalogQuerySchema = z.object({
  q: z.string().trim().min(1).max(200).optional(),
  search: z.string().trim().min(1).max(200).optional(),
});

publicDecaCatalogRouter.get('/scenarios/:catalogScenarioId', readLimiter, async (req, res, next) => {
  try {
    const paramsResult = CatalogScenarioIdParamsSchema.safeParse(req.params);
    if (!paramsResult.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const scenario = await getPublicDecaCatalogScenario({
      catalogScenarioId: paramsResult.data.catalogScenarioId,
    });

    res.json(scenario);
  } catch (error) {
    if (error instanceof Error && error.message === 'DECA catalog scenario not found') {
      res.status(404).json({ error: 'DECA catalog scenario not found' });
      return;
    }

    console.error('[PublicDecaCatalog] Error loading scenario:', error);
    next(error);
  }
});

publicDecaCatalogRouter.get('/summary', readLimiter, async (_req, res, next) => {
  try {
    const summary = await getPublicDecaCatalogSummary();
    res.json(summary);
  } catch (error) {
    console.error('[PublicDecaCatalog] Error loading summary:', error);
    next(error);
  }
});

publicDecaCatalogRouter.get('/topics/:eventCode', readLimiter, async (req, res, next) => {
  try {
    const paramsResult = DecaEventSchema.safeParse(req.params.eventCode);
    if (!paramsResult.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const topics = getPublicDecaCatalogTopics({
      eventCode: paramsResult.data,
    });
    res.json(topics);
  } catch (error) {
    console.error('[PublicDecaCatalog] Error loading topics:', error);
    next(error);
  }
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
