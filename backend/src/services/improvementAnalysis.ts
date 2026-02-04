/**
 * Improvement Analysis Service
 * Handles session summarization and aggregation pipeline
 */

import { getGeminiClient } from '../gemini.js';
import { createSupabaseAdminClient } from '../supabase.js';
import { buildSessionSummaryPrompt, buildAggregationPrompt } from '../prompts/improvementSummary.js';
import type { ImprovementMode, TopIssue, IMPROVEMENT_LIMITS } from '../types/improvements.js';

interface SessionData {
  id: string;
  created_at: string;
  transcript: string;
  duration_seconds: number;
  word_count: number;
  filler_word_count: number;
  avg_wpm: number;
  mode: string;
  deca_cluster: string | null;
  interview_cluster: string | null;
}

interface CoachNoteData {
  session_id: string;
  notes: string;
}

export async function generateImprovementAnalysis(
  userId: string,
  mode: ImprovementMode,
  limits: typeof IMPROVEMENT_LIMITS
): Promise<{ topIssues: TopIssue[]; sessionsUsed: string[] }> {
  const genAI = getGeminiClient();
  if (!genAI) {
    throw new Error('Gemini client not configured');
  }

  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    throw new Error('Database not configured');
  }

  // Fetch last N sessions for this mode
  const dbMode = mode === 'interview' ? 'jobInterviewPrep' : 'deca';
  const { data: sessions, error: sessionsError } = await supabase
    .from('practice_sessions')
    .select('id, created_at, transcript, duration_seconds, word_count, filler_word_count, avg_wpm, mode, deca_cluster, interview_cluster')
    .eq('user_id', userId)
    .eq('mode', dbMode)
    .not('transcript', 'is', null)
    .order('created_at', { ascending: false })
    .limit(limits.MAX_SESSIONS);

  if (sessionsError) {
    throw new Error('Failed to fetch sessions');
  }

  if (!sessions || sessions.length < limits.MIN_SESSIONS) {
    throw new Error(`Need at least ${limits.MIN_SESSIONS} sessions for analysis`);
  }

  const typedSessions = sessions as SessionData[];

  // Fetch coach notes for these sessions
  const sessionIds = typedSessions.map(s => s.id);
  const { data: coachNotes, error: notesError } = await supabase
    .from('llm_coach_notes')
    .select('session_id, notes')
    .in('session_id', sessionIds);

  if (notesError) {
    console.error('[ImprovementAnalysis] Failed to fetch coach notes:', notesError);
  }

  const notesMap = new Map<string, string>();
  (coachNotes as CoachNoteData[] || []).forEach(note => {
    notesMap.set(note.session_id, note.notes);
  });

  // Stage 1: Summarize each session with Flash 2.0
  const summaryModel = genAI.getGenerativeModel({
    model: 'gemini-2.0-flash',
    generationConfig: { maxOutputTokens: 300 },
  });

  const summaries: Array<{ sessionDate: string; mode: ImprovementMode; summary: string }> = [];

  // Process sessions in reverse order (oldest first) for proper recency scoring
  const orderedSessions = [...typedSessions].reverse();

  for (const session of orderedSessions) {
    const prompt = buildSessionSummaryPrompt({
      transcript: session.transcript || '',
      mode,
      cluster: session.deca_cluster || session.interview_cluster || undefined,
      durationSeconds: session.duration_seconds,
      speechStats: {
        wordCount: session.word_count || 0,
        fillerWordCount: session.filler_word_count || 0,
        averageWPM: session.avg_wpm || 0,
      },
      coachNotes: notesMap.get(session.id) || 'No coach notes available.',
    });

    try {
      const result = await summaryModel.generateContent(prompt);
      summaries.push({
        sessionDate: new Date(session.created_at).toLocaleDateString(),
        mode,
        summary: result.response.text(),
      });
    } catch (err) {
      console.error(`[ImprovementAnalysis] Failed to summarize session ${session.id}:`, err);
    }
  }

  if (summaries.length < limits.MIN_SESSIONS) {
    throw new Error('Failed to summarize enough sessions');
  }

  // Stage 2: Aggregate summaries with Flash 3.0 Preview
  const aggregationModel = genAI.getGenerativeModel({
    model: 'gemini-3.0-flash-preview',
    generationConfig: { maxOutputTokens: 800 },
  });

  const aggregationPrompt = buildAggregationPrompt({ summaries, mode });
  const aggregationResult = await aggregationModel.generateContent(aggregationPrompt);
  const aggregationText = aggregationResult.response.text();

  // Parse JSON response
  let topIssues: TopIssue[];
  try {
    const parsed = JSON.parse(aggregationText);
    topIssues = parsed.topIssues;

    if (!Array.isArray(topIssues) || topIssues.length === 0) {
      throw new Error('Invalid response structure');
    }

    topIssues = topIssues.slice(0, 3).map(issue => ({
      // Limit ID length to prevent oversized values from AI
      id: (issue.id || issue.title.toLowerCase().replace(/\s+/g, '-')).slice(0, 100),
      title: String(issue.title || '').slice(0, 200),
      description: String(issue.description || '').slice(0, 1000),
      evidence: (issue.evidence || []).slice(0, 5).map((e: string) => String(e).slice(0, 500)),
      score: Math.max(1, Math.min(100, Number(issue.score) || 50)),
    }));
  } catch (parseError) {
    console.error('[ImprovementAnalysis] Failed to parse aggregation response:', aggregationText);
    throw new Error('Failed to analyze improvement areas');
  }

  return { topIssues, sessionsUsed: sessionIds };
}

export async function getLatestSessionTimestamp(
  userId: string,
  mode: ImprovementMode
): Promise<string | null> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) return null;

  const dbMode = mode === 'interview' ? 'jobInterviewPrep' : 'deca';
  const { data } = await supabase
    .from('practice_sessions')
    .select('created_at')
    .eq('user_id', userId)
    .eq('mode', dbMode)
    .order('created_at', { ascending: false })
    .limit(1)
    .single();

  return data?.created_at || null;
}

export async function getSessionCount(
  userId: string,
  mode: ImprovementMode
): Promise<number> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) return 0;

  const dbMode = mode === 'interview' ? 'jobInterviewPrep' : 'deca';
  const { count } = await supabase
    .from('practice_sessions')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('mode', dbMode)
    .not('transcript', 'is', null);

  return count || 0;
}
