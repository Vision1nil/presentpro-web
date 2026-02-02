import { Router } from 'express';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { env } from '../env.js';
import { authMiddleware } from '../middleware/auth.js';
import { coachLimiter } from '../middleware/rateLimit.js';

export const sessionLabelRouter = Router();

// SECURITY: Rate limit AI-powered endpoint to prevent abuse of Gemini API
sessionLabelRouter.post('/', authMiddleware, coachLimiter, async (req, res, next) => {
  try {
    const e = env();
    const apiKey = e.GEMINI_API_KEY;

    const { prompt } = req.body;

    if (!prompt || typeof prompt !== 'string') {
      res.status(400).json({ error: 'Prompt is required' });
      return;
    }

    if (!apiKey) {
      res.json({ label: 'Practice Session' });
      return;
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.0-flash',
    });

    const result = await model.generateContent(
      `Create a brief, descriptive title (maximum 20 words) for a presentation practice session based on this topic description. Return only the title, no quotes or extra formatting.

Topic: ${prompt.slice(0, 2000)}`
    );

    let label = result.response.text().trim() || 'Practice Session';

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
