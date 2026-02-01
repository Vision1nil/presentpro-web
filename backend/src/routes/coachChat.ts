import { Router } from 'express';
import { z } from 'zod';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { env } from '../env.js';
import { authMiddleware } from '../middleware/auth.js';
import { coachLimiter } from '../middleware/rateLimit.js';
import { buildCoachChatSystemPrompt } from '../prompts/coachChat.js';
import { createSupabaseAdminClient } from '../supabase.js';
import type { AuthenticatedRequest } from '../types/api.js';
import type { ChatMessage, CoachNoteRow, MessageSummary } from '../types/coach.js';

export const coachChatRouter = Router();

const ChatRequestSchema = z.object({
  sessionId: z.string().uuid(),
  message: z.string().min(1).max(1000),
});

const LIMITS = {
  MAX_MESSAGES: 10,
  SUMMARIZE_AFTER_MESSAGES: 5,
} as const;

// POST /v1/coach-chat - Send a message and get a response
coachChatRouter.post('/', authMiddleware, coachLimiter, async (req, res, next) => {
  try {
    const e = env();
    const apiKey = e.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(501).json({ error: 'Coach chat not configured.' });
      return;
    }

    const parsed = ChatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request', details: parsed.error.issues });
      return;
    }

    const { sessionId, message } = parsed.data;
    const userId = (req as AuthenticatedRequest).user.id;

    // Get Supabase client
    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database not configured' });
      return;
    }

    // Fetch the coach note row
    const { data: noteRow, error: fetchError } = await supabase
      .from('llm_coach_notes')
      .select('*')
      .eq('session_id', sessionId)
      .eq('user_id', userId)
      .single();

    if (fetchError || !noteRow) {
      res.status(404).json({ error: 'Coach notes not found for this session' });
      return;
    }

    const coachNote = noteRow as CoachNoteRow;
    const messages: ChatMessage[] = coachNote.messages || [];

    // Check message limit
    if (messages.length >= LIMITS.MAX_MESSAGES) {
      res.status(400).json({
        error: 'Conversation limit reached',
        limitReached: true,
        messageCount: messages.length,
      });
      return;
    }

    // Check if we need to summarize older messages
    let messageSummary = coachNote.message_summary;
    if (messages.length >= LIMITS.SUMMARIZE_AFTER_MESSAGES && !messageSummary) {
      messageSummary = await generateMessageSummary(
        messages.slice(0, LIMITS.SUMMARIZE_AFTER_MESSAGES),
        apiKey,
        e.GEMINI_COACH_MODEL
      );
    }

    // Build context for LLM
    if (!coachNote.transcript_context) {
      res.status(400).json({ error: 'No transcript context available for chat' });
      return;
    }

    const systemPrompt = buildCoachChatSystemPrompt({
      transcriptContext: coachNote.transcript_context,
      initialCoachNotes: coachNote.notes,
      messageSummary,
    });

    // Get recent messages (after summary cutoff if summarized)
    const startIndex = messageSummary ? messageSummary.covers_through_index + 1 : 0;
    const recentMessages = messages.slice(startIndex);

    // Build conversation for LLM
    const conversationHistory = recentMessages.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    // Call LLM
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: e.GEMINI_COACH_MODEL ?? 'gemini-2.0-flash',
      systemInstruction: systemPrompt,
    });

    const chat = model.startChat({ history: conversationHistory });
    const result = await chat.sendMessage(message);
    const reply = result.response.text();

    // Append messages
    const now = new Date().toISOString();
    const newUserMessage: ChatMessage = { role: 'user', content: message, created_at: now };
    const newAssistantMessage: ChatMessage = { role: 'assistant', content: reply, created_at: now };

    const updatedMessages = [...messages, newUserMessage, newAssistantMessage];

    // Update database
    const updateData: Record<string, unknown> = {
      messages: updatedMessages,
    };

    if (messageSummary && !coachNote.message_summary) {
      updateData.message_summary = messageSummary;
    }

    const { error: updateError } = await supabase
      .from('llm_coach_notes')
      .update(updateData)
      .eq('id', coachNote.id)
      .eq('user_id', userId); // Defense-in-depth: verify ownership

    if (updateError) {
      console.error('[CoachChat] Failed to save messages:', updateError);
    }

    res.json({
      reply,
      messageCount: updatedMessages.length,
      limitReached: updatedMessages.length >= LIMITS.MAX_MESSAGES,
      persistenceError: !!updateError, // Let frontend know if save failed
    });
  } catch (error) {
    console.error('[CoachChat] Error:', error);
    next(error);
  }
});

async function generateMessageSummary(
  messages: ChatMessage[],
  apiKey: string,
  modelName?: string
): Promise<MessageSummary> {
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: modelName ?? 'gemini-2.0-flash',
  });

  const conversationText = messages
    .map(m => `${m.role === 'assistant' ? 'Coach' : 'Student'}: ${m.content}`)
    .join('\n\n');

  const prompt = `Summarize this coaching conversation in 2-3 sentences. Focus on: questions asked, advice given, topics covered.

CONVERSATION:
${conversationText}

SUMMARY:`;

  const result = await model.generateContent(prompt);
  const summary = result.response.text();

  return {
    content: summary,
    covers_through_index: messages.length - 1,
  };
}
