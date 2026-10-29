import { Router } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth.js';
import { coachLimiter } from '../middleware/rateLimit.js';
import type { AuthenticatedRequest } from '../types/api.js';
import { generateText, hasTextGenerationProvider } from '../services/aiProvider.js';
import { recordGeminiUsageCost } from '../services/geminiUsageCost.js';
import { recordOpenAIUsageCost } from '../services/openaiUsageCost.js';

export const interviewQuestionsRouter = Router();

const QUESTION_TYPES = ['behavioral', 'technical', 'motivational', 'situational', 'general'] as const;
type QuestionType = (typeof QUESTION_TYPES)[number];

const QuestionTypeSchema = z.enum(QUESTION_TYPES);
const QuestionSchema = z.object({
  text: z.string().max(500),
  type: QuestionTypeSchema,
});

const TweakQuestionsSchema = z.object({
  questions: z.array(QuestionSchema).max(10),
  interviewerRole: z.string().max(50).optional(),
  interviewingFor: z.string().max(50).optional(),
});

function normalizeQuestionType(value: unknown, fallback: QuestionType): QuestionType {
  if (typeof value !== 'string') return fallback;
  const normalized = value.trim().toLowerCase();
  if (QUESTION_TYPES.includes(normalized as QuestionType)) {
    return normalized as QuestionType;
  }
  if (normalized.includes('behavior')) return 'behavioral';
  if (normalized.includes('tech')) return 'technical';
  if (normalized.includes('motivat')) return 'motivational';
  if (normalized.includes('situat') || normalized.includes('scenario')) return 'situational';
  if (normalized.includes('general')) return 'general';
  return fallback;
}

function sanitizeTweakedQuestions(
  candidate: unknown,
  originalQuestions: Array<{ text: string; type: QuestionType }>
): Array<{ text: string; type: QuestionType }> | null {
  if (!Array.isArray(candidate) || candidate.length !== originalQuestions.length) {
    return null;
  }

  return candidate.map((rawQuestion, index) => {
    const original = originalQuestions[index];
    if (!rawQuestion || typeof rawQuestion !== 'object') {
      return original;
    }

    const candidateText = typeof (rawQuestion as { text?: unknown }).text === 'string'
      ? (rawQuestion as { text: string }).text.trim()
      : '';
    const text = candidateText.length > 0
      ? candidateText.slice(0, 500)
      : original.text;
    const type = normalizeQuestionType((rawQuestion as { type?: unknown }).type, original.type);

    return { text, type };
  });
}

interviewQuestionsRouter.post('/tweak', authMiddleware, coachLimiter, async (req, res, next) => {
  try {
    const parsed = TweakQuestionsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const { questions, interviewerRole, interviewingFor } = parsed.data;
    const userId = (req as AuthenticatedRequest).user.id;

    // If no context provided, return original questions
    if (!interviewerRole && !interviewingFor) {
      res.json({ questions });
      return;
    }

    if (!hasTextGenerationProvider()) {
      res.json({ questions });
      return;
    }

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

    const result = await generateText({
      task: 'interview-question-tweak',
      geminiModel: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseJsonShape: 'array',
      },
    });
    try {
      if (result.provider === 'gemini') {
        await recordGeminiUsageCost({
          userId,
          source: 'gemini_interview_questions_tweak',
          model: result.model,
          usageMetadata: result.usageMetadata,
          meta: {
            questionCount: questions.length,
            hasInterviewerRole: Boolean(interviewerRole),
            hasInterviewingFor: Boolean(interviewingFor),
          },
        });
      } else {
        await recordOpenAIUsageCost({
          userId,
          source: 'openai_interview_questions_fallback',
          model: result.model,
          usageMetadata: result.usageMetadata,
          meta: {
            questionCount: questions.length,
            hasInterviewerRole: Boolean(interviewerRole),
            hasInterviewingFor: Boolean(interviewingFor),
          },
        });
      }
    } catch (err) {
      console.error('[InterviewQuestions] Failed to record usage cost event:', err);
    }
    const responseText = result.text || '';

    try {
      const cleanedJson = responseText.replace(/```json\n?|\n?```/g, '').trim();
      const parsedQuestions = JSON.parse(cleanedJson);
      const sanitizedQuestions = sanitizeTweakedQuestions(parsedQuestions, questions);
      res.json({ questions: sanitizedQuestions ?? questions });
    } catch {
      // If parsing fails, return original questions
      res.json({ questions });
    }
  } catch (error) {
    console.error('[InterviewQuestions] Error:', error);
    next(error);
  }
});
