/**
 * Improvement Analysis Service
 * Handles one-pass session analysis and issue normalization
 */

import { createSupabaseAdminClient } from '../supabase.js';
import { buildOnePassAnalysisPrompt } from '../prompts/improvementSummary.js';
import type { ImprovementMode, TopIssue, IMPROVEMENT_LIMITS } from '../types/improvements.js';
import { generateText, hasTextGenerationProvider } from './aiProvider.js';
import { recordGeminiUsageCost } from './geminiUsageCost.js';
import { recordOpenAIUsageCost } from './openaiUsageCost.js';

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
const ANALYSIS_THINKING_BUDGET = 2500;
const REPAIR_THINKING_BUDGET = 2500;
const ANALYSIS_MAX_OUTPUT_TOKENS = 5000;
const MIN_EVIDENCE_LENGTH = 24;
const MAX_EVIDENCE_ITEMS = 5;
const PLACEHOLDER_ISSUE_TITLE_PATTERNS = [
  /^unspecified(?:\s+\w+)?\s+(weakness|issue|problem)$/i,
  /^(general|generic|other|miscellaneous)\s+(weakness|issue|problem|feedback)$/i,
];
const EVIDENCE_BOILERPLATE_PATTERNS = [
  /^the (primary|main) weakness(?:es)? (demonstrated|shown|identified|was|is)\b/i,
  /^the main weakness\b/i,
  /^the primary weakness\b/i,
  /^the primary weaknesses\b/i,
  /^some sessions indicated\b/i,
];
const INCOMPLETE_ENDING_PATTERN = /\b(a|an|the|and|or|but|to|of|for|with|in|on|at|by|lack)\s*$/i;

function cleanJsonResponse(raw: string): string {
  return raw.replace(/```json\s*|\s*```/g, '').trim();
}

function getUsageSource(source: string, provider: 'gemini' | 'openai'): string {
  if (provider === 'gemini') {
    return source;
  }

  return source.replace(/^gemini_/, 'openai_').concat('_fallback');
}

async function generateModelText(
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
  const result = await generateText({
    task: 'improvement-analysis',
    geminiModel: params.model,
    contents: params.prompt,
    config: {
      maxOutputTokens: params.maxOutputTokens,
      ...(params.responseMimeType ? { responseMimeType: params.responseMimeType } : {}),
      ...(params.thinkingBudget !== undefined ? { thinkingBudget: params.thinkingBudget } : {}),
    },
  });

  if (params.usageContext) {
    try {
      if (result.provider === 'gemini') {
        await recordGeminiUsageCost({
          userId: params.usageContext.userId,
          source: params.usageContext.source,
          model: result.model,
          usageMetadata: result.usageMetadata,
          meta: params.usageContext.meta,
        });
      } else {
        await recordOpenAIUsageCost({
          userId: params.usageContext.userId,
          source: getUsageSource(params.usageContext.source, result.provider),
          model: result.model,
          usageMetadata: result.usageMetadata,
          meta: params.usageContext.meta,
        });
      }
    } catch (err) {
      console.error('[ImprovementAnalysis] Failed to record usage cost event:', err);
    }
  }

  return result.text.trim();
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

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function cleanList(values: unknown, maxItems: number, maxChars: number): string[] {
  if (!Array.isArray(values)) {
    return [];
  }

  return values
    .filter((value): value is string => typeof value === 'string')
    .map(value => normalizeWhitespace(value))
    .filter(Boolean)
    .map(value => value.slice(0, maxChars).trim())
    .filter(Boolean)
    .slice(0, maxItems);
}

function isPlaceholderIssueTitle(title: string): boolean {
  const normalized = normalizeWhitespace(title);
  if (!normalized) return true;
  return PLACEHOLDER_ISSUE_TITLE_PATTERNS.some(pattern => pattern.test(normalized));
}

function isLowQualityEvidence(evidence: string): boolean {
  const normalized = normalizeWhitespace(evidence);
  if (!normalized) return true;
  if (normalized.length < MIN_EVIDENCE_LENGTH) return true;
  if (EVIDENCE_BOILERPLATE_PATTERNS.some(pattern => pattern.test(normalized))) return true;
  if (INCOMPLETE_ENDING_PATTERN.test(normalized)) return true;
  return false;
}

function buildIssueId(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

function normalizeTopIssues(parsedTopIssues: TopIssue[]): TopIssue[] {
  const normalized: TopIssue[] = [];

  for (const issue of parsedTopIssues) {
    const title = normalizeWhitespace(String(issue.title || '')).slice(0, 200);
    const description = normalizeWhitespace(String(issue.description || '')).slice(0, 1000);
    const evidence = cleanList(issue.evidence, MAX_EVIDENCE_ITEMS, 500)
      .filter(item => !isLowQualityEvidence(item));

    if (!title || !description || isPlaceholderIssueTitle(title) || evidence.length === 0) {
      continue;
    }

    normalized.push({
      id: normalizeWhitespace(String(issue.id || '')).slice(0, 100) || buildIssueId(title),
      title,
      description,
      evidence,
      score: Math.max(1, Math.min(100, Number(issue.score) || 50)),
    });
  }

  return normalized.slice(0, 3);
}

export async function generateImprovementAnalysis(
  userId: string,
  mode: ImprovementMode,
  limits: typeof IMPROVEMENT_LIMITS
): Promise<{ topIssues: TopIssue[]; sessionsUsed: string[] }> {
  if (!hasTextGenerationProvider()) {
    throw new Error('AI client not configured');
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
    .eq('is_demo', false)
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

  const orderedSessions = [...typedSessions].reverse();
  const analysisPrompt = buildOnePassAnalysisPrompt({
    mode,
    sessions: orderedSessions.map(session => ({
      sessionDate: new Date(session.created_at).toLocaleDateString(),
      mode,
      cluster: session.deca_cluster || session.interview_cluster || undefined,
      durationSeconds: session.duration_seconds,
      speechStats: {
        wordCount: session.word_count || 0,
        fillerWordCount: session.filler_word_count || 0,
        averageWPM: session.avg_wpm || 0,
      },
      coachNotes: notesMap.get(session.id) || 'No coach notes available.',
      transcript: session.transcript || '',
    })),
  });

  const aggregationText = await generateModelText({
    model: IMPROVEMENT_ANALYSIS_MODEL,
    prompt: analysisPrompt,
    maxOutputTokens: ANALYSIS_MAX_OUTPUT_TOKENS,
    responseMimeType: 'application/json',
    thinkingBudget: ANALYSIS_THINKING_BUDGET,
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
If an issue is vague, placeholder, or supported only by truncated evidence, omit it instead of preserving it.

Input:
${aggregationText}`;

    repairedAggregationText = await generateModelText({
      model: IMPROVEMENT_ANALYSIS_MODEL,
      prompt: repairPrompt,
      maxOutputTokens: ANALYSIS_MAX_OUTPUT_TOKENS,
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

  const topIssues = normalizeTopIssues(parsedTopIssues);
  if (topIssues.length === 0) {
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

  let latestSessionQuery = supabase
    .from('practice_sessions')
    .select('created_at')
    .eq('user_id', userId)
    .eq('is_demo', false)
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
    .eq('is_demo', false)
    .not('transcript', 'is', null);

  countQuery = mode === 'interview'
    ? countQuery.in('mode', INTERVIEW_SESSION_MODES)
    : countQuery.eq('mode', 'deca');

  const { count } = await countQuery;

  return count || 0;
}
