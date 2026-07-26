import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.js';
import { readLimiter } from '../middleware/rateLimit.js';
import type { AuthenticatedRequest } from '../types/api.js';
import { generateText, hasTextGenerationProvider } from '../services/aiProvider.js';
import { recordGeminiUsageCost } from '../services/geminiUsageCost.js';
import { recordOpenAIUsageCost } from '../services/openaiUsageCost.js';

export const sessionLabelRouter = Router();

// SECURITY: Rate limit AI-powered endpoint to prevent abuse of Gemini API
sessionLabelRouter.post('/', authMiddleware, readLimiter, async (req, res, next) => {
  try {
    const { prompt } = req.body;
    const userId = (req as AuthenticatedRequest).user.id;

    if (!prompt || typeof prompt !== 'string') {
      res.status(400).json({ error: 'Prompt is required' });
      return;
    }

    if (!hasTextGenerationProvider()) {
      res.json({ label: 'Practice Session' });
      return;
    }

    const result = await generateText({
      task: 'session-label',
      geminiModel: 'gemini-2.5-flash',
      contents: `Create a brief, descriptive title (maximum 20 words) for a presentation practice session based on this topic description. Return only the title, no quotes or extra formatting.

Topic: ${prompt.slice(0, 2000)}`
    });
    try {
      if (result.provider === 'gemini') {
        await recordGeminiUsageCost({
          userId,
          source: 'gemini_session_label',
          model: result.model,
          usageMetadata: result.usageMetadata,
          meta: {
            promptLength: prompt.length,
          },
        });
      } else {
        await recordOpenAIUsageCost({
          userId,
          source: 'openai_session_label_fallback',
          model: result.model,
          usageMetadata: result.usageMetadata,
          meta: {
            promptLength: prompt.length,
          },
        });
      }
    } catch (err) {
      console.error('[GenerateSessionLabel] Failed to record usage cost event:', err);
    }

    let label = (result.text || '').trim() || 'Practice Session';

    const words = label.split(/\s+/);
    if (words.length > 20) {
      label = words.slice(0, 20).join(' ');
    }

    label = label.replace(/^["']|["']$/g, '');

    res.json({ label });
  } catch (error) {
    console.error('[GenerateSessionLabel] Error:', error);
    res.json({ label: 'Practice Session' });
  }
});
