import { Router } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth.js';
import { coachLimiter } from '../middleware/rateLimit.js';
import { getGeminiClient } from '../gemini.js';

export const interviewQuestionsRouter = Router();

const TweakQuestionsSchema = z.object({
  questions: z.array(z.object({
    text: z.string().max(500),
    type: z.string(),
  })).max(10),
  interviewerRole: z.string().max(50).optional(),
  interviewingFor: z.string().max(50).optional(),
});

interviewQuestionsRouter.post('/tweak', authMiddleware, coachLimiter, async (req, res, next) => {
  try {
    const parsed = TweakQuestionsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const { questions, interviewerRole, interviewingFor } = parsed.data;

    // If no context provided, return original questions
    if (!interviewerRole && !interviewingFor) {
      res.json({ questions });
      return;
    }

    const genAI = getGeminiClient();
    if (!genAI) {
      // Fallback: return original questions if Gemini not configured
      res.json({ questions });
      return;
    }

    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

    const contextParts: string[] = [];
    if (interviewerRole) {
      contextParts.push(`Interviewer's role: ${interviewerRole}`);
    }
    if (interviewingFor) {
      contextParts.push(`Candidate is interviewing for: ${interviewingFor}`);
    }

    const prompt = `You are helping personalize interview questions based on context.

Context:
${contextParts.join('\n')}

Original questions:
${questions.map((q, i) => `${i + 1}. ${q.text}`).join('\n')}

Instructions:
- Make SUBTLE tweaks to questions where it would sound more natural given the context
- Replace generic placeholders like "this career", "this field", "this industry" with specific terms
- Do NOT change every question - only modify where it clearly benefits from context
- Keep the same question structure and intent
- Do NOT add new questions or remove any
- Return ONLY valid JSON array with the same structure

Return JSON array:
[{"text": "tweaked question text", "type": "original type"}]`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    try {
      const cleanedJson = responseText.replace(/```json\n?|\n?```/g, '').trim();
      const tweakedQuestions = JSON.parse(cleanedJson);
      res.json({ questions: tweakedQuestions });
    } catch {
      // If parsing fails, return original questions
      res.json({ questions });
    }
  } catch (error) {
    console.error('[InterviewQuestions] Error:', error);
    next(error);
  }
});
