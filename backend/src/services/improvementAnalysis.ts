/**
 * Improvement Analysis Service
 * Handles session summarization and aggregation pipeline
 */

import type { GoogleGenAI } from '@google/genai';
import { getGeminiClient } from '../gemini.js';
import { createSupabaseAdminClient } from '../supabase.js';
import { buildSessionSummaryPrompt, buildAggregationPrompt } from '../prompts/improvementSummary.js';
import type { ImprovementMode, TopIssue, IMPROVEMENT_LIMITS } from '../types/improvements.js';
import { recordGeminiUsageCost } from './geminiUsageCost.js';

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

const INTERVIEW_SESSION_MODES = ['jobInterviewPrep', 'interview'];
const IMPROVEMENT_ANALYSIS_MODEL = 'gemini-2.5-flash-lite';
const SUMMARY_THINKING_BUDGET = 512;
const AGGREGATION_THINKING_BUDGET = 512;
const REPAIR_THINKING_BUDGET = 512;

function cleanJsonResponse(raw: string): string {
  return raw.replace(/```json\s*|\s*```/g, '').trim();
}

async function generateModelText(
  genAI: GoogleGenAI,
  params: {
    model: string;
    prompt: string;
    maxOutputTokens: number;
    responseMimeType?: 'application/json';
    thinkingBudget?: number;
    usageContext?: {
      userId: string;
      source: string;
      meta?: Record<string, unknown>;
    };
  }
): Promise<string> {
  const result = await genAI.models.generateContent({
    model: params.model,
    contents: params.prompt,
    config: {
      maxOutputTokens: params.maxOutputTokens,
      ...(params.responseMimeType ? { responseMimeType: params.responseMimeType } : {}),
      ...(params.thinkingBudget !== undefined
        ? {
            thinkingConfig: {
              thinkingBudget: params.thinkingBudget,
            },
          }
        : {}),
    },
  });

  if (params.usageContext) {
    try {
      await recordGeminiUsageCost({
        userId: params.usageContext.userId,
        source: params.usageContext.source,
        model: params.model,
        usageMetadata: result.usageMetadata,
        meta: params.usageContext.meta,
      });
    } catch (err) {
      console.error('[ImprovementAnalysis] Failed to record Gemini usage cost event:', err);
    }
  }

  return (result.text || '').trim();
}

function extractBalancedJson(raw: string): string | null {
  const start = raw.indexOf('{');
  if (start < 0) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < raw.length; i += 1) {
    const ch = raw[i];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
      continue;
    }

    if (ch === '{') depth += 1;
    if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        return raw.slice(start, i + 1);
      }
    }
  }

  return null;
}

function parseTopIssuesResponse(raw: string): TopIssue[] | null {
  const cleaned = cleanJsonResponse(raw);
  const candidates = [cleaned];
  const balanced = extractBalancedJson(cleaned);
  if (balanced && balanced !== cleaned) {
    candidates.push(balanced);
  }

  for (const candidate of candidates) {
    try {
      const parsed = JSON.parse(candidate);
      const topIssues = parsed.topIssues;
      if (Array.isArray(topIssues) && topIssues.length > 0) {
        return topIssues as TopIssue[];
      }
    } catch {
      // Try the next parse strategy.
    }
  }

  return null;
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
  let sessionsQuery = supabase
    .from('practice_sessions')
    .select('id, created_at, transcript, duration_seconds, word_count, filler_word_count, avg_wpm, mode, deca_cluster, interview_cluster')
    .eq('user_id', userId)
    .not('transcript', 'is', null)
    .order('created_at', { ascending: false });

  sessionsQuery = mode === 'interview'
    ? sessionsQuery.in('mode', INTERVIEW_SESSION_MODES)
    : sessionsQuery.eq('mode', 'deca');

  const { data: sessions, error: sessionsError } = await sessionsQuery.limit(limits.MAX_SESSIONS);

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

  const summaries: Array<{ sessionDate: string; mode: ImprovementMode; summary: string }> = [];

  // Process sessions in reverse order (oldest first) for proper recency scoring.
  // Run summarization calls concurrently to reduce end-to-end latency.
  const orderedSessions = [...typedSessions].reverse();
  const summaryResults = await Promise.allSettled(
    orderedSessions.map(async (session) => {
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

      const summaryText = await generateModelText(genAI, {
        model: IMPROVEMENT_ANALYSIS_MODEL,
        prompt,
        maxOutputTokens: 300,
        thinkingBudget: SUMMARY_THINKING_BUDGET,
        usageContext: {
          userId,
          source: 'gemini_improvement_analysis_summary',
          meta: { mode, sessionId: session.id },
        },
      });

      return {
        sessionDate: new Date(session.created_at).toLocaleDateString(),
        mode,
        summary: summaryText,
      };
    })
  );

  summaryResults.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      summaries.push(result.value);
      return;
    }
    console.error(
      `[ImprovementAnalysis] Failed to summarize session ${orderedSessions[index].id}:`,
      result.reason
    );
  });

  if (summaries.length < limits.MIN_SESSIONS) {
    throw new Error('Failed to summarize enough sessions');
  }

  // Stage 2: Aggregate summaries
  const aggregationPrompt = buildAggregationPrompt({ summaries, mode });
  const aggregationText = await generateModelText(genAI, {
    model: IMPROVEMENT_ANALYSIS_MODEL,
    prompt: aggregationPrompt,
    maxOutputTokens: 1400,
    responseMimeType: 'application/json',
    thinkingBudget: AGGREGATION_THINKING_BUDGET,
    usageContext: {
      userId,
      source: 'gemini_improvement_analysis_aggregation',
      meta: { mode },
    },
  });

  // Parse JSON response
  let parsedTopIssues = parseTopIssuesResponse(aggregationText);
  let repairedAggregationText: string | null = null;

  if (!parsedTopIssues) {
    const repairPrompt = `The following text was intended to be JSON with shape {"topIssues":[{"id":"...","title":"...","description":"...","evidence":["..."],"score":85}]}, but it may be truncated or malformed.

Repair it into valid JSON that matches that exact shape. Return only valid JSON and preserve the intended content as much as possible.

Input:
${aggregationText}`;

    repairedAggregationText = await generateModelText(genAI, {
      model: IMPROVEMENT_ANALYSIS_MODEL,
      prompt: repairPrompt,
      maxOutputTokens: 1400,
      responseMimeType: 'application/json',
      thinkingBudget: REPAIR_THINKING_BUDGET,
      usageContext: {
        userId,
        source: 'gemini_improvement_analysis_repair',
        meta: { mode },
      },
    });

    parsedTopIssues = parseTopIssuesResponse(repairedAggregationText);
  }

  if (!parsedTopIssues) {
    console.error('[ImprovementAnalysis] Failed to parse aggregation response:', aggregationText);
    if (repairedAggregationText) {
      console.error('[ImprovementAnalysis] Failed to parse repaired aggregation response:', repairedAggregationText);
    }
    throw new Error('Failed to analyze improvement areas');
  }

  const topIssues = parsedTopIssues.slice(0, 3).map(issue => ({
    // Limit ID length to prevent oversized values from AI
    id: (issue.id || issue.title.toLowerCase().replace(/\s+/g, '-')).slice(0, 100),
    title: String(issue.title || '').slice(0, 200),
    description: String(issue.description || '').slice(0, 1000),
    evidence: (issue.evidence || []).slice(0, 5).map((e: string) => String(e).slice(0, 500)),
    score: Math.max(1, Math.min(100, Number(issue.score) || 50)),
  }));

  return { topIssues, sessionsUsed: sessionIds };
}

export async function getLatestSessionTimestamp(
  userId: string,
  mode: ImprovementMode
): Promise<string | null> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) return null;

  let latestSessionQuery = supabase
    .from('practice_sessions')
    .select('created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  latestSessionQuery = mode === 'interview'
    ? latestSessionQuery.in('mode', INTERVIEW_SESSION_MODES)
    : latestSessionQuery.eq('mode', 'deca');

  const { data } = await latestSessionQuery.limit(1).single();

  return data?.created_at || null;
}

export async function getSessionCount(
  userId: string,
  mode: ImprovementMode
): Promise<number> {
  const supabase = createSupabaseAdminClient();
  if (!supabase) return 0;

  let countQuery = supabase
    .from('practice_sessions')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .not('transcript', 'is', null);

  countQuery = mode === 'interview'
    ? countQuery.in('mode', INTERVIEW_SESSION_MODES)
    : countQuery.eq('mode', 'deca');

  const { count } = await countQuery;

  return count || 0;
}
