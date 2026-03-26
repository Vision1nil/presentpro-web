import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { coachLimiter } from '../middleware/rateLimit.js';
import type { AuthenticatedRequest } from '../types/api.js';
import { hasTextGenerationProvider } from '../services/aiProvider.js';
import {
  consumeFeatureUsageWithinLimit,
  getBillingStatus,
  releaseFeatureUsageConsumption,
} from '../services/billingUsage.js';
import {
  GenerateAIScenarioRequestSchema,
  generateAIScenario,
} from '../services/aiScenarioGeneration.js';
import { createGeneratedDrill } from '../services/generatedDrills.js';

export const aiScenariosRouter = Router();

const AI_SCENARIO_FEATURE_KEY = 'ai_scenario_generate' as const;

function getAIScenarioUnitCost(type: 'interview' | 'deca'): number {
  return type === 'deca' ? 2 : 1;
}

aiScenariosRouter.post('/generate', authMiddleware, coachLimiter, async (req, res, next) => {
  let shouldReleaseUsage = false;
  let usageUnits = 0;
  let usagePeriodStart: string | undefined;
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
    const billing = await getBillingStatus(userId);
    const isPremium = ['premium', 'lifetime'].includes(billing.entitlement.accessLevel);

    if (!isPremium) {
      res.status(403).json({
        error: 'Premium subscription required',
        upgradeRequired: true,
        redirectTo: '/app/profile',
      });
      return;
    }

    usageUnits = getAIScenarioUnitCost(parsed.data.type);
    const usageLimit = billing.limits.aiScenarioUnitsPerWeek ?? 0;
    const usageConsumption = await consumeFeatureUsageWithinLimit(
      userId,
      AI_SCENARIO_FEATURE_KEY,
      'week',
      usageLimit,
      usageUnits
    );

    if (!usageConsumption.consumed) {
      res.status(429).json({
        error: 'Weekly AI scenario limit reached',
      });
      return;
    }

    shouldReleaseUsage = true;
    usagePeriodStart = usageConsumption.periodStart;

    const generationRequest = parsed.data.type === 'deca'
      ? (() => {
          const { selectedExamples: _selectedExamples, ...requestWithoutExamples } = parsed.data;
          return requestWithoutExamples;
        })()
      : parsed.data;

    const scenario = await generateAIScenario({
      userId,
      request: generationRequest,
    });
    const generatedDrill = await createGeneratedDrill({
      userId,
      scenario,
    });

    shouldReleaseUsage = false;
    res.json({
      generatedDrillId: generatedDrill.id,
      scenario,
    });
  } catch (error) {
    if (shouldReleaseUsage) {
      const userId = (req as AuthenticatedRequest).user.id;
      try {
        await releaseFeatureUsageConsumption(
          userId,
          AI_SCENARIO_FEATURE_KEY,
          'week',
          usageUnits,
          usagePeriodStart
        );
      } catch (releaseError) {
        console.error('[AIScenarios] Failed to release usage:', releaseError);
      }
    }
    console.error('[AIScenarios] Error:', error);
    next(error);
  }
});
