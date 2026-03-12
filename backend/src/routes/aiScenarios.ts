import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { coachLimiter } from '../middleware/rateLimit.js';
import type { AuthenticatedRequest } from '../types/api.js';
import { hasTextGenerationProvider } from '../services/aiProvider.js';
import {
  GenerateAIScenarioRequestSchema,
  generateAIScenario,
} from '../services/aiScenarioGeneration.js';
import { createGeneratedDrill } from '../services/generatedDrills.js';

export const aiScenariosRouter = Router();

aiScenariosRouter.post('/generate', authMiddleware, coachLimiter, async (req, res, next) => {
  try {
    const parsed = GenerateAIScenarioRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    if (!hasTextGenerationProvider()) {
      res.status(501).json({ error: 'AI scenario generation not configured' });
      return;
    }

    const userId = (req as AuthenticatedRequest).user.id;
    const scenario = await generateAIScenario({
      userId,
      request: parsed.data,
    });
    const generatedDrill = await createGeneratedDrill({
      userId,
      scenario,
    });

    res.json({
      generatedDrillId: generatedDrill.id,
      scenario,
    });
  } catch (error) {
    console.error('[AIScenarios] Error:', error);
    next(error);
  }
});
