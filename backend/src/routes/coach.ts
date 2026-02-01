import { Router } from 'express';
import { z } from 'zod';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { env } from '../env.js';
import { authMiddleware } from '../middleware/auth.js';
import { coachLimiter } from '../middleware/rateLimit.js';
import { buildCoachPrompt, type PracticeMode, type DecaCluster, type InterviewCluster } from '../prompts/index.js';
import { buildTranscriptContextPrompt } from '../prompts/transcriptContext.js';
import type { TranscriptContext } from '../types/coach.js';

export const coachRouter = Router();

export const CoachNotesRequestSchema = z.object({
  sessionId: z.string(),
  userId: z.string().optional(),
  transcript: z.string(),
  durationSeconds: z.number(),
  mode: z.enum(['jobInterviewPrep', 'classPresentation', 'publicSpeaking', 'deca']).optional(),
  decaCluster: z.enum(['marketing', 'finance', 'hospitalityTourism', 'businessManagementAdmin', 'entrepreneurship']).optional(),
  interviewCluster: z.enum(['general', 'finance', 'consulting', 'technical']).optional(),
  speechStats: z.object({
    wordCount: z.number(),
    fillerWordCount: z.number(),
    weakLanguageCount: z.number(),
    averageWPM: z.number(),
  }).optional(),
  postureStats: z.object({
    goodSeconds: z.number(),
    armsCrossedSeconds: z.number(),
    handsHiddenSeconds: z.number(),
    slouchingSeconds: z.number(),
  }).optional(),
  subject: z.string().optional(),
});

export type CoachNotesRequest = z.infer<typeof CoachNotesRequestSchema>;

coachRouter.post('/', authMiddleware, coachLimiter, async (req, res, next) => {
  try {
    const e = env();
    const apiKey = e.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(501).json({
        error: 'Coach notes not configured. Set GEMINI_API_KEY environment variable.',
      });
      return;
    }

    const parsed = CoachNotesRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid request body',
        details: parsed.error.issues,
      });
      return;
    }

    const { transcript, durationSeconds, speechStats, postureStats, subject, mode, decaCluster, interviewCluster } = parsed.data;

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: e.GEMINI_COACH_MODEL ?? 'gemini-2.0-flash',
    });

    const contextParts: string[] = [];

    if (subject) {
      contextParts.push(`Topic: ${subject.substring(0, 200)}...`);
    }
    contextParts.push(`Duration: ${Math.round(durationSeconds / 60)} minutes`);

    if (speechStats) {
      contextParts.push(`Speech: ${speechStats.wordCount} words, ${speechStats.averageWPM} WPM avg`);
      if (speechStats.fillerWordCount > 0) {
        contextParts.push(`Filler words: ${speechStats.fillerWordCount}`);
      }
      if (speechStats.weakLanguageCount > 0) {
        contextParts.push(`Weak language phrases: ${speechStats.weakLanguageCount}`);
      }
    }

    if (postureStats) {
      const totalPostureTime = postureStats.goodSeconds + postureStats.armsCrossedSeconds +
                               postureStats.handsHiddenSeconds + postureStats.slouchingSeconds;
      if (totalPostureTime > 0) {
        const goodPercent = Math.round((postureStats.goodSeconds / totalPostureTime) * 100);
        contextParts.push(`Good posture: ${goodPercent}% of session`);
        if (postureStats.armsCrossedSeconds > 5) {
          contextParts.push(`Arms crossed: ${Math.round(postureStats.armsCrossedSeconds)}s`);
        }
        if (postureStats.handsHiddenSeconds > 5) {
          contextParts.push(`Hands hidden: ${Math.round(postureStats.handsHiddenSeconds)}s`);
        }
      }
    }

    const prompt = buildCoachPrompt({
      mode: (mode as PracticeMode) || 'publicSpeaking',
      decaCluster: decaCluster as DecaCluster | undefined,
      interviewCluster: interviewCluster as InterviewCluster | undefined,
      sessionContext: contextParts.join('\n'),
      subject: subject || '',
      transcript: transcript,
    });

    const result = await model.generateContent(prompt);
    const response = result.response;
    const coachNotes = response.text();

    // Generate transcript context for follow-up chats
    let transcriptContext: TranscriptContext | null = null;
    try {
      const contextPrompt = buildTranscriptContextPrompt({
        transcript,
        subject: subject || '',
        mode: (mode as PracticeMode) || 'publicSpeaking',
        decaCluster: decaCluster as DecaCluster | undefined,
        interviewCluster: interviewCluster as InterviewCluster | undefined,
        durationSeconds,
      });

      const contextResult = await model.generateContent(contextPrompt);
      const contextText = contextResult.response.text();

      // Parse JSON response
      const cleanedJson = contextText.replace(/```json\n?|\n?```/g, '').trim();
      transcriptContext = JSON.parse(cleanedJson) as TranscriptContext;
    } catch (contextError) {
      console.error('[CoachNotes] Failed to generate transcript context:', contextError);
      // Continue without transcript context - chat will have limited context
    }

    res.json({
      notes: coachNotes,
      transcriptContext,
    });
  } catch (error) {
    console.error('[CoachNotes] Error:', error);
    next(error);
  }
});
