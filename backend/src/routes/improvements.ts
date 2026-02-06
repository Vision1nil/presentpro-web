/**
 * Improvements Router
 *
 * SECURITY ARCHITECTURE:
 * - All routes use authMiddleware to authenticate the user via JWT token
 * - User ID is obtained from req.user.id (set by middleware after token validation)
 * - ALL database queries include user_id filter to ensure users can only access their own data
 */

import { Router } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth.js';
import { coachLimiter, readLimiter } from '../middleware/rateLimit.js';
import { createSupabaseAdminClient } from '../supabase.js';
import { getGeminiClient } from '../gemini.js';
import {
  generateImprovementAnalysis,
  getLatestSessionTimestamp,
  getSessionCount,
} from '../services/improvementAnalysis.js';
import {
  buildTopicChatSystemPrompt,
  buildPlanChatSystemPrompt,
} from '../prompts/improvementChat.js';
import type { AuthenticatedRequest } from '../types/api.js';
import type {
  ImprovementMode,
  ImprovementRow,
  TopIssue,
  AnalysisResponse,
  ChatMessage,
  TopicChatContext,
  PlanChatContext,
} from '../types/improvements.js';
import { IMPROVEMENT_LIMITS } from '../types/improvements.js';

export const improvementsRouter = Router();

// Schemas
const RefreshAnalysisSchema = z.object({
  mode: z.enum(['deca', 'interview']),
});

const ChatRequestSchema = z.object({
  mode: z.enum(['deca', 'interview']),
  chatType: z.enum(['topic', 'plan']),
  topicId: z.string().max(100).optional(),
  message: z.string().max(IMPROVEMENT_LIMITS.MAX_MESSAGE_CHARS).optional(),
});

/**
 * Helper: Generate rolling summary for chat messages
 */
async function generateRollingSummary(
  messages: ChatMessage[],
  existingSummary: string | null
): Promise<string> {
  const genAI = getGeminiClient();
  if (!genAI) {
    throw new Error('Gemini client not configured');
  }

  const model = genAI.getGenerativeModel({
    model: 'gemini-2.0-flash',
    generationConfig: { maxOutputTokens: 150 },
  });

  const conversationText = messages
    .map(m => `${m.role}: ${m.content}`)
    .join('\n');

  const prompt = existingSummary
    ? `Existing summary:\n${existingSummary}\n\nNew messages:\n${conversationText}\n\nCreate a consolidated summary (3-4 sentences) that merges old and new information.`
    : `Summarize this coaching conversation in 3-4 sentences:\n${conversationText}`;

  const result = await model.generateContent(prompt);
  return result.response.text();
}

/**
 * GET /v1/improvements/analysis
 * Returns cached analysis for user's mode(s), triggers generation if stale/missing
 */
improvementsRouter.get('/analysis', authMiddleware, coachLimiter, async (req, res, next) => {
  try {
    const userId = (req as AuthenticatedRequest).user.id;
    const supabase = createSupabaseAdminClient();

    if (!supabase) {
      res.status(500).json({ error: 'Database not configured' });
      return;
    }

    const response: AnalysisResponse = {
      deca: null,
      interview: null,
      minimumSessionsRequired: IMPROVEMENT_LIMITS.MIN_SESSIONS,
    };

    const [decaCount, interviewCount] = await Promise.all([
      getSessionCount(userId, 'deca'),
      getSessionCount(userId, 'interview'),
    ]);

    for (const mode of ['deca', 'interview'] as ImprovementMode[]) {
      const sessionCount = mode === 'deca' ? decaCount : interviewCount;

      if (sessionCount < IMPROVEMENT_LIMITS.MIN_SESSIONS) {
        continue;
      }

      const now = new Date();
      const { data: cached } = await supabase
        .from('improvements')
        .select('*')
        .eq('user_id', userId)
        .eq('mode', mode)
        .eq('type', 'analysis')
        .gt('expires_at', now.toISOString())
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (cached) {
        const row = cached as ImprovementRow;
        const latestSession = await getLatestSessionTimestamp(userId, mode);
        const hasNewSessions = latestSession
          ? new Date(latestSession) > new Date(row.created_at)
          : false;

        response[mode] = {
          topIssues: row.top_issues || [],
          generatedAt: row.created_at,
          hasNewSessions,
          sessionCount,
        };
      } else {
        try {
          const { topIssues, sessionsUsed } = await generateImprovementAnalysis(
            userId,
            mode,
            IMPROVEMENT_LIMITS
          );

          const expiresAt = new Date(now.getTime() + IMPROVEMENT_LIMITS.ANALYSIS_EXPIRY_HOURS * 60 * 60 * 1000);

          // Insert both analysis and history records in a single batch
          const { error: insertError } = await supabase.from('improvements').insert([
            {
              user_id: userId,
              mode,
              type: 'analysis',
              top_issues: topIssues,
              sessions_used: sessionsUsed,
              expires_at: expiresAt.toISOString(),
            },
            {
              user_id: userId,
              mode,
              type: 'history',
              top_issues: topIssues,
              sessions_used: sessionsUsed,
              expires_at: null,
            },
          ]);

          if (insertError) {
            console.error(`[Improvements] Failed to save analysis for ${mode}:`, insertError);
          }

          response[mode] = {
            topIssues,
            generatedAt: now.toISOString(),
            hasNewSessions: false,
            sessionCount,
          };
        } catch (analysisError) {
          console.error(`[Improvements] Analysis failed for ${mode}:`, analysisError);
        }
      }
    }

    res.json(response);
  } catch (error) {
    console.error('[Improvements] Error fetching analysis:', error);
    next(error);
  }
});

/**
 * POST /v1/improvements/analysis/refresh
 */
improvementsRouter.post('/analysis/refresh', authMiddleware, coachLimiter, async (req, res, next) => {
  try {
    const parsed = RefreshAnalysisSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const { mode } = parsed.data;
    const userId = (req as AuthenticatedRequest).user.id;
    const supabase = createSupabaseAdminClient();

    if (!supabase) {
      res.status(500).json({ error: 'Database not configured' });
      return;
    }

    const sessionCount = await getSessionCount(userId, mode);
    if (sessionCount < IMPROVEMENT_LIMITS.MIN_SESSIONS) {
      res.status(400).json({
        error: `Need at least ${IMPROVEMENT_LIMITS.MIN_SESSIONS} sessions for analysis`,
        sessionCount,
        minimumRequired: IMPROVEMENT_LIMITS.MIN_SESSIONS,
      });
      return;
    }

    const { topIssues, sessionsUsed } = await generateImprovementAnalysis(
      userId,
      mode,
      IMPROVEMENT_LIMITS
    );

    const now = new Date();
    const expiresAt = new Date(now.getTime() + IMPROVEMENT_LIMITS.ANALYSIS_EXPIRY_HOURS * 60 * 60 * 1000);

    await supabase
      .from('improvements')
      .delete()
      .eq('user_id', userId)
      .eq('mode', mode)
      .eq('type', 'analysis');

    // Insert both analysis and history records in a single batch
    const { error: insertError } = await supabase.from('improvements').insert([
      {
        user_id: userId,
        mode,
        type: 'analysis',
        top_issues: topIssues,
        sessions_used: sessionsUsed,
        expires_at: expiresAt.toISOString(),
      },
      {
        user_id: userId,
        mode,
        type: 'history',
        top_issues: topIssues,
        sessions_used: sessionsUsed,
        expires_at: null,
      },
    ]);

    if (insertError) {
      console.error('[Improvements] Failed to save refreshed analysis:', insertError);
    }

    res.json({
      topIssues,
      generatedAt: now.toISOString(),
      hasNewSessions: false,
      sessionCount,
    });
  } catch (error) {
    console.error('[Improvements] Error refreshing analysis:', error);
    next(error);
  }
});

/**
 * GET /v1/improvements/chat/:chatId
 */
improvementsRouter.get('/chat/:chatId', authMiddleware, readLimiter, async (req, res, next) => {
  try {
    const userId = (req as AuthenticatedRequest).user.id;
    const { chatId } = req.params;

    // Validate chatId is a valid UUID
    if (!z.string().uuid().safeParse(chatId).success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const supabase = createSupabaseAdminClient();

    if (!supabase) {
      res.status(500).json({ error: 'Database not configured' });
      return;
    }

    const { data: chat, error } = await supabase
      .from('improvements')
      .select('*')
      .eq('id', chatId)
      .eq('user_id', userId)
      .in('type', ['topic_chat', 'plan_chat'])
      .single();

    if (error || !chat) {
      res.status(404).json({ error: 'Chat not found' });
      return;
    }

    const row = chat as ImprovementRow;

    if (row.expires_at && new Date(row.expires_at) < new Date()) {
      res.status(410).json({ error: 'This conversation has expired' });
      return;
    }

    res.json({
      chatId: row.id,
      mode: row.mode,
      chatType: row.type === 'topic_chat' ? 'topic' : 'plan',
      topicId: row.topic_id,
      messages: row.messages || [],
      messageCount: (row.messages || []).length,
      context: row.context,
      expiresAt: row.expires_at,
    });
  } catch (error) {
    console.error('[Improvements] Error fetching chat:', error);
    next(error);
  }
});

/**
 * POST /v1/improvements/chat
 */
improvementsRouter.post('/chat', authMiddleware, coachLimiter, async (req, res, next) => {
  try {
    const genAI = getGeminiClient();
    if (!genAI) {
      res.status(501).json({ error: 'Chat not configured' });
      return;
    }

    const parsed = ChatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const { mode, chatType, topicId, message } = parsed.data;
    const userId = (req as AuthenticatedRequest).user.id;
    const supabase = createSupabaseAdminClient();

    if (!supabase) {
      res.status(500).json({ error: 'Database not configured' });
      return;
    }

    if (chatType === 'topic' && !topicId) {
      res.status(400).json({ error: 'topicId required for topic chats' });
      return;
    }

    // Find existing chat
    let existingChatQuery = supabase
      .from('improvements')
      .select('*')
      .eq('user_id', userId)
      .eq('mode', mode)
      .eq('type', chatType === 'topic' ? 'topic_chat' : 'plan_chat')
      .gt('expires_at', new Date().toISOString());

    if (chatType === 'topic') {
      existingChatQuery = existingChatQuery.eq('topic_id', topicId);
    }

    const { data: existingChat } = await existingChatQuery
      .order('created_at', { ascending: false })
      .limit(1)
      .single();

    let chatRow: ImprovementRow;
    let isNewChat = false;

    if (existingChat && !message) {
      chatRow = existingChat as ImprovementRow;
    } else if (!existingChat || !message) {
      isNewChat = true;

      const { data: analysis } = await supabase
        .from('improvements')
        .select('*')
        .eq('user_id', userId)
        .eq('mode', mode)
        .eq('type', 'analysis')
        .order('created_at', { ascending: false })
        .limit(1)
        .single();

      if (!analysis) {
        res.status(400).json({ error: 'No analysis available. Generate analysis first.' });
        return;
      }

      const analysisRow = analysis as ImprovementRow;
      const topIssues = analysisRow.top_issues || [];

      let context: TopicChatContext | PlanChatContext;
      let systemPrompt: string;

      if (chatType === 'topic') {
        const topic = topIssues.find(t => t.id === topicId);
        if (!topic) {
          res.status(404).json({ error: 'Topic not found in analysis' });
          return;
        }

        context = {
          topic,
          evidence: topic.evidence,
          profile: {
            mode,
            otherIssues: topIssues.filter(t => t.id !== topicId).map(t => t.title),
            sessionCount: (analysisRow.sessions_used || []).length,
          },
        };

        systemPrompt = buildTopicChatSystemPrompt({
          context: context as TopicChatContext,
          isFirstMessage: true,
        });
      } else {
        const [decaCount, interviewCount] = await Promise.all([
          getSessionCount(userId, 'deca'),
          getSessionCount(userId, 'interview'),
        ]);
        const hasBothModes = decaCount >= IMPROVEMENT_LIMITS.MIN_SESSIONS && interviewCount >= IMPROVEMENT_LIMITS.MIN_SESSIONS;

        context = {
          topIssues,
          mode,
          sessionCount: (analysisRow.sessions_used || []).length,
          hasBothModes,
        };

        systemPrompt = buildPlanChatSystemPrompt({
          context: context as PlanChatContext,
          isFirstMessage: true,
          shouldAskAboutMode: hasBothModes,
        });
      }

      const model = genAI.getGenerativeModel({
        model: 'gemini-3.0-flash-preview',
        generationConfig: { maxOutputTokens: 500 },
      });

      const result = await model.generateContent(systemPrompt + '\n\nGenerate your opening message now.');
      const openingMessage = result.response.text();

      const now = new Date();
      const expiresAt = new Date(now.getTime() + IMPROVEMENT_LIMITS.CHAT_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

      const newChat = {
        user_id: userId,
        mode,
        type: chatType === 'topic' ? 'topic_chat' : 'plan_chat',
        topic_id: topicId || null,
        messages: [{ role: 'assistant' as const, content: openingMessage, created_at: now.toISOString() }],
        message_summary: null,
        context,
        expires_at: expiresAt.toISOString(),
        update_version: 0,
      };

      const { data: inserted, error: insertError } = await supabase
        .from('improvements')
        .insert(newChat)
        .select()
        .single();

      if (insertError || !inserted) {
        console.error('[Improvements] Failed to create chat:', insertError);
        res.status(500).json({ error: 'Failed to create chat' });
        return;
      }

      chatRow = inserted as ImprovementRow;

      if (!message) {
        res.json({
          chatId: chatRow.id,
          reply: openingMessage,
          messageCount: 1,
          isNewChat: true,
        });
        return;
      }
    } else {
      chatRow = existingChat as ImprovementRow;
    }

    // Handle sending a message
    if (message) {
      const existingMessages = chatRow.messages || [];

      if (existingMessages.length >= IMPROVEMENT_LIMITS.MAX_MESSAGES) {
        res.status(400).json({
          error: 'Conversation limit reached',
          messageCount: existingMessages.length,
        });
        return;
      }

      const messageCount = existingMessages.length;
      const shouldSummarize = messageCount > 0 &&
        messageCount % IMPROVEMENT_LIMITS.SUMMARIZE_EVERY === 0 &&
        messageCount >= IMPROVEMENT_LIMITS.ROLLING_WINDOW_SIZE;

      let messageSummary = chatRow.message_summary;
      let messagesToSend: ChatMessage[] = [];

      if (shouldSummarize) {
        const messagesToSummarize = existingMessages.slice(
          messageSummary?.covers_through_index ?? 0,
          messageCount - IMPROVEMENT_LIMITS.ROLLING_WINDOW_SIZE
        );

        if (messagesToSummarize.length > 0) {
          const newSummary = await generateRollingSummary(
            messagesToSummarize,
            messageSummary?.content || null
          );

          messageSummary = {
            content: newSummary,
            covers_through_index: messageCount - IMPROVEMENT_LIMITS.ROLLING_WINDOW_SIZE,
          };
        }
      }

      messagesToSend = existingMessages.slice(-IMPROVEMENT_LIMITS.ROLLING_WINDOW_SIZE);

      const systemPrompt = chatRow.type === 'topic_chat'
        ? buildTopicChatSystemPrompt({
            context: chatRow.context as TopicChatContext,
            messageSummary: messageSummary?.content,
            isFirstMessage: false,
          })
        : buildPlanChatSystemPrompt({
            context: chatRow.context as PlanChatContext,
            messageSummary: messageSummary?.content,
            isFirstMessage: false,
            shouldAskAboutMode: false,
          });

      while (messagesToSend.length > 0 && messagesToSend[0].role === 'assistant') {
        messagesToSend = messagesToSend.slice(1);
      }

      const geminiMessages = [
        { role: 'user' as const, parts: [{ text: systemPrompt }] },
        ...messagesToSend.map(m => ({
          role: m.role === 'user' ? 'user' as const : 'model' as const,
          parts: [{ text: m.content }],
        })),
        { role: 'user' as const, parts: [{ text: message }] },
      ];

      const model = genAI.getGenerativeModel({
        model: 'gemini-3.0-flash-preview',
        generationConfig: { maxOutputTokens: 500 },
      });

      const chat = model.startChat({
        history: geminiMessages.slice(0, -1),
      });

      const response = await chat.sendMessage(message);
      const responseText = response.response.text();

      const now = new Date().toISOString();
      const newUserMessage: ChatMessage = { role: 'user', content: message, created_at: now };
      const newAssistantMessage: ChatMessage = { role: 'assistant', content: responseText, created_at: now };

      const updatedMessages = [...existingMessages, newUserMessage, newAssistantMessage];

      const updateData: Record<string, unknown> = {
        messages: updatedMessages,
        update_version: (chatRow.update_version || 0) + 1,
      };

      if (messageSummary && (
        !chatRow.message_summary ||
        messageSummary.covers_through_index !== chatRow.message_summary.covers_through_index
      )) {
        updateData.message_summary = messageSummary;
      }

      // Use optimistic locking: only update if version hasn't changed
      const { data: updateResult, error: updateError } = await supabase
        .from('improvements')
        .update(updateData)
        .eq('id', chatRow.id)
        .eq('user_id', userId)
        .eq('update_version', chatRow.update_version || 0)
        .select('id')
        .single();

      if (updateError || !updateResult) {
        // Version mismatch - another request updated the chat
        console.error('[Improvements] Optimistic lock conflict:', updateError);
        res.status(409).json({
          error: 'Chat was updated by another request. Please refresh and try again.',
        });
        return;
      }

      res.json({
        chatId: chatRow.id,
        reply: responseText,
        messageCount: updatedMessages.length,
        isNewChat,
      });
    }
  } catch (error) {
    console.error('[Improvements] Error in chat:', error);
    next(error);
  }
});

/**
 * DELETE /v1/improvements/chat/:chatId
 */
improvementsRouter.delete('/chat/:chatId', authMiddleware, async (req, res, next) => {
  try {
    const userId = (req as AuthenticatedRequest).user.id;
    const { chatId } = req.params;

    // Validate chatId is a valid UUID
    if (!z.string().uuid().safeParse(chatId).success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    const supabase = createSupabaseAdminClient();

    if (!supabase) {
      res.status(500).json({ error: 'Database not configured' });
      return;
    }

    const { error } = await supabase
      .from('improvements')
      .update({ expires_at: new Date().toISOString() })
      .eq('id', chatId)
      .eq('user_id', userId)
      .in('type', ['topic_chat', 'plan_chat']);

    if (error) {
      res.status(500).json({ error: 'Failed to delete chat' });
      return;
    }

    res.json({ success: true });
  } catch (error) {
    console.error('[Improvements] Error deleting chat:', error);
    next(error);
  }
});
