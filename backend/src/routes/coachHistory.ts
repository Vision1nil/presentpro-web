import { Router } from 'express';
import { z } from 'zod';
import { createSupabaseAdminClient } from '../supabase.js';
import { authMiddleware } from '../middleware/auth.js';
import { defaultLimiter } from '../middleware/rateLimit.js';
import type { AuthenticatedRequest } from '../types/api.js';
import { CHAT_LIMITS } from '../types/coach.js';

export const coachHistoryRouter = Router();

const HistoryQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(50).default(20),
  offset: z.coerce.number().min(0).default(0),
});

// GET /v1/coach-history - List all conversations
coachHistoryRouter.get('/', authMiddleware, defaultLimiter, async (req, res, next) => {
  try {
    const userId = (req as AuthenticatedRequest).user.id;

    const parsed = HistoryQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid query parameters', details: parsed.error.issues });
      return;
    }

    const { limit, offset } = parsed.data;

    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database service unavailable' });
      return;
    }

    // Get total count
    const { count } = await supabase
      .from('llm_coach_notes')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .gt('expires_at', new Date().toISOString());

    // Get conversations with session info
    const { data: notes, error } = await supabase
      .from('llm_coach_notes')
      .select(`
        id,
        session_id,
        notes,
        messages,
        expires_at,
        created_at,
        practice_sessions (
          title,
          subject,
          mode,
          deca_cluster,
          interview_cluster,
          duration_seconds
        )
      `)
      .eq('user_id', userId)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) {
      console.error('[CoachHistory] Error fetching history:', error);
      res.status(500).json({ error: 'Failed to fetch history' });
      return;
    }

    const conversations = (notes || []).map((note) => {
      const session = note.practice_sessions as {
        title?: string;
        subject?: string;
        mode?: string;
        deca_cluster?: string;
        interview_cluster?: string;
        duration_seconds?: number;
      } | null;

      const messages = (note.messages as Array<{ role: string; content: string }>) || [];

      return {
        sessionId: note.session_id,
        title: session?.title || session?.subject || 'Practice Session',
        mode: session?.mode || 'publicSpeaking',
        cluster: session?.deca_cluster || session?.interview_cluster || null,
        date: note.created_at,
        durationSeconds: session?.duration_seconds || 0,
        messageCount: messages.length,
        coachSnippet: note.notes.slice(0, 100) + (note.notes.length > 100 ? '...' : ''),
        expiresAt: note.expires_at,
      };
    });

    res.json({
      conversations,
      total: count || 0,
      limit,
      offset,
    });
  } catch (error) {
    console.error('[CoachHistory] Error:', error);
    next(error);
  }
});

// GET /v1/coach-history/:sessionId - Get full conversation
coachHistoryRouter.get('/:sessionId', authMiddleware, defaultLimiter, async (req, res, next) => {
  try {
    const userId = (req as AuthenticatedRequest).user.id;
    const { sessionId } = req.params;

    if (!sessionId || !z.string().uuid().safeParse(sessionId).success) {
      res.status(400).json({ error: 'Invalid session ID' });
      return;
    }

    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Database service unavailable' });
      return;
    }

    const { data: note, error } = await supabase
      .from('llm_coach_notes')
      .select(`
        id,
        session_id,
        notes,
        messages,
        transcript_context,
        expires_at,
        created_at,
        practice_sessions (
          title,
          subject,
          mode,
          deca_cluster,
          interview_cluster,
          duration_seconds
        )
      `)
      .eq('session_id', sessionId)
      .eq('user_id', userId)
      .single();

    if (error || !note) {
      res.status(404).json({ error: 'Conversation not found' });
      return;
    }

    // Check if expired
    if (new Date(note.expires_at) < new Date()) {
      res.status(410).json({ error: 'This conversation has expired' });
      return;
    }

    const session = note.practice_sessions as {
      title?: string;
      subject?: string;
      mode?: string;
      deca_cluster?: string;
      interview_cluster?: string;
      duration_seconds?: number;
    } | null;

    const messages = (note.messages as Array<{ role: string; content: string; created_at: string }>) || [];

    res.json({
      sessionId: note.session_id,
      title: session?.title || session?.subject || 'Practice Session',
      mode: session?.mode || 'publicSpeaking',
      cluster: session?.deca_cluster || session?.interview_cluster || null,
      date: note.created_at,
      durationSeconds: session?.duration_seconds || 0,
      notes: note.notes,
      messages,
      messageCount: messages.length,
      limitReached: messages.length >= CHAT_LIMITS.MAX_MESSAGES,
      expiresAt: note.expires_at,
    });
  } catch (error) {
    console.error('[CoachHistory] Error:', error);
    next(error);
  }
});
