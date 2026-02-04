# Improvements Page Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build an AI-powered improvements page that analyzes users' practice sessions to identify their top 3 areas for improvement, with dedicated topic chats and improvement plan generation.

**Architecture:** Two-stage AI pipeline (Flash 2.0 for summarization → 3.0 Flash Preview for aggregation/chats). Single `improvements` table stores analyses, chats, and history. 24-hour cache with smart refresh. Mode-separated analysis (DECA vs Interview) with adaptive UI.

**Tech Stack:** Next.js 14 (App Router), Express.js, Supabase (PostgreSQL), Google Gemini (Flash 2.0 + 3.0 Flash Preview), Zod validation, CSS Modules

---

## Task 1: Database Schema

**Files:**
- Create: `backend/supabase/migrations/20260203000000_improvements_table.sql`

**Step 1: Write the migration file**

```sql
-- Improvements table: stores analyses, topic chats, plan chats, and history
CREATE TABLE public.improvements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('deca', 'interview')),
  type text NOT NULL CHECK (type IN ('analysis', 'topic_chat', 'plan_chat', 'history')),

  -- For analysis & history types
  top_issues jsonb,
  sessions_used uuid[],

  -- For chat types (topic_chat, plan_chat)
  topic_id text,
  messages jsonb,
  message_summary jsonb,
  context jsonb,

  -- Common
  created_at timestamptz DEFAULT now() NOT NULL,
  expires_at timestamptz,

  -- Constraints
  CONSTRAINT valid_analysis CHECK (
    type != 'analysis' OR (top_issues IS NOT NULL AND sessions_used IS NOT NULL)
  ),
  CONSTRAINT valid_topic_chat CHECK (
    type != 'topic_chat' OR topic_id IS NOT NULL
  )
);

-- Indexes for common queries
CREATE INDEX idx_improvements_user_mode_type ON public.improvements(user_id, mode, type);
CREATE INDEX idx_improvements_user_type_expires ON public.improvements(user_id, type, expires_at);
CREATE INDEX idx_improvements_expires ON public.improvements(expires_at) WHERE expires_at IS NOT NULL;
CREATE INDEX idx_improvements_topic ON public.improvements(user_id, mode, topic_id) WHERE type = 'topic_chat';

-- Enable RLS
ALTER TABLE public.improvements ENABLE ROW LEVEL SECURITY;

-- RLS Policies (users can only access their own data)
CREATE POLICY "improvements_select_own" ON public.improvements
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "improvements_insert_own" ON public.improvements
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "improvements_update_own" ON public.improvements
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "improvements_delete_own" ON public.improvements
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- Comment for documentation
COMMENT ON TABLE public.improvements IS 'Stores improvement analyses, topic chats, plan chats, and analysis history. Types: analysis (24h cache), topic_chat (7 day expiry), plan_chat (7 day expiry), history (permanent).';
```

**Step 2: Apply migration in Supabase SQL Editor**

Run: Copy the SQL above and execute in Supabase Dashboard → SQL Editor

Expected: Table created with indexes and RLS policies

**Step 3: Commit**

```bash
git add backend/supabase/migrations/20260203000000_improvements_table.sql
git commit -m "feat: add improvements table for analysis and chats

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 2: Backend Types

**Files:**
- Create: `backend/src/types/improvements.ts`

**Step 1: Create the types file**

```typescript
/**
 * Improvements Types
 * Types for the improvements analysis and chat system
 */

export type ImprovementMode = 'deca' | 'interview';
export type ImprovementType = 'analysis' | 'topic_chat' | 'plan_chat' | 'history';

export interface TopIssue {
  id: string;           // slug like 'rambling-answers'
  title: string;        // "Rambling Answers"
  description: string;  // "Consistently exceeding time limits..."
  evidence: string[];   // Quotes from sessions
  score: number;        // Combined frequency × recency × impact
}

export interface ImprovementAnalysis {
  id: string;
  userId: string;
  mode: ImprovementMode;
  type: 'analysis';
  topIssues: TopIssue[];
  sessionsUsed: string[];
  createdAt: string;
  expiresAt: string;
}

export interface ImprovementHistory {
  id: string;
  userId: string;
  mode: ImprovementMode;
  type: 'history';
  topIssues: TopIssue[];
  sessionsUsed: string[];
  createdAt: string;
  expiresAt: null;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface TopicChatContext {
  topic: TopIssue;
  evidence: string[];
  profile: {
    mode: ImprovementMode;
    otherIssues: string[];
    sessionCount: number;
  };
}

export interface PlanChatContext {
  topIssues: TopIssue[];
  mode: ImprovementMode;
  sessionCount: number;
  hasBothModes: boolean;
}

export interface ImprovementChat {
  id: string;
  userId: string;
  mode: ImprovementMode;
  type: 'topic_chat' | 'plan_chat';
  topicId: string | null;
  messages: ChatMessage[];
  messageSummary: { content: string; covers_through_index: number } | null;
  context: TopicChatContext | PlanChatContext;
  createdAt: string;
  expiresAt: string;
}

export interface ImprovementRow {
  id: string;
  user_id: string;
  mode: ImprovementMode;
  type: ImprovementType;
  top_issues: TopIssue[] | null;
  sessions_used: string[] | null;
  topic_id: string | null;
  messages: ChatMessage[] | null;
  message_summary: { content: string; covers_through_index: number } | null;
  context: TopicChatContext | PlanChatContext | null;
  created_at: string;
  expires_at: string | null;
}

// API request/response types
export interface AnalysisResponse {
  deca: {
    topIssues: TopIssue[];
    generatedAt: string;
    hasNewSessions: boolean;
    sessionCount: number;
  } | null;
  interview: {
    topIssues: TopIssue[];
    generatedAt: string;
    hasNewSessions: boolean;
    sessionCount: number;
  } | null;
  minimumSessionsRequired: number;
}

export interface ChatRequest {
  mode: ImprovementMode;
  chatType: 'topic' | 'plan';
  topicId?: string;
  message?: string;
}

export interface ChatResponse {
  chatId: string;
  reply: string;
  messageCount: number;
  isNewChat: boolean;
}

// Constants
export const IMPROVEMENT_LIMITS = {
  MIN_SESSIONS: 3,
  MAX_SESSIONS: 5,
  ANALYSIS_EXPIRY_HOURS: 24,
  CHAT_EXPIRY_DAYS: 7,
  MAX_MESSAGE_CHARS: 1500,
  MAX_MESSAGES: 30,
  ROLLING_WINDOW_SIZE: 5,
  SUMMARIZE_EVERY: 6,
} as const;
```

**Step 2: Commit**

```bash
git add backend/src/types/improvements.ts
git commit -m "feat: add improvement types for analysis and chat system

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 3: AI Prompts for Session Summarization

**Files:**
- Create: `backend/src/prompts/improvementSummary.ts`

**Step 1: Create the prompts file**

```typescript
/**
 * Improvement Summary Prompts
 * Used to summarize individual sessions for improvement analysis
 */

export function buildSessionSummaryPrompt(params: {
  transcript: string;
  mode: 'deca' | 'interview';
  cluster?: string;
  durationSeconds: number;
  speechStats: {
    wordCount: number;
    fillerWordCount: number;
    averageWPM: number;
  };
  coachNotes: string;
}): string {
  const { transcript, mode, cluster, durationSeconds, speechStats, coachNotes } = params;

  const modeContext = mode === 'deca'
    ? `This was a DECA competitive event practice${cluster ? ` in the ${cluster} cluster` : ''}.`
    : `This was a job interview practice session${cluster ? ` for ${cluster}` : ''}.`;

  return `You are analyzing a practice presentation session to identify areas for improvement.

${modeContext}

Session stats:
- Duration: ${Math.round(durationSeconds / 60)} minutes
- Word count: ${speechStats.wordCount}
- Filler words: ${speechStats.fillerWordCount}
- Average WPM: ${speechStats.averageWPM}

Coach feedback from this session:
${coachNotes}

Transcript excerpt (first 3000 chars):
${transcript.slice(0, 3000)}

---

Provide a concise summary (100-150 words) identifying:
1. The main weaknesses shown in this session
2. Specific examples from the transcript/feedback
3. What skills need improvement

Focus on actionable improvement areas. Be specific, not generic.
Do NOT include praise or strengths - only areas needing work.

Format as plain text, no headers or bullets.`;
}

export function buildAggregationPrompt(params: {
  summaries: Array<{
    sessionDate: string;
    mode: 'deca' | 'interview';
    summary: string;
  }>;
  mode: 'deca' | 'interview';
}): string {
  const { summaries, mode } = params;

  const modeLabel = mode === 'deca' ? 'DECA competitive events' : 'job interviews';

  const summaryList = summaries
    .map((s, i) => `Session ${i + 1} (${s.sessionDate}):\n${s.summary}`)
    .join('\n\n');

  return `You are analyzing ${summaries.length} practice sessions for ${modeLabel} to identify the top 3 improvement areas.

${summaryList}

---

Identify the TOP 3 areas this person needs to improve, scored by:
- Frequency: How often does this issue appear across sessions?
- Recency: Did it appear in recent sessions? (Session 1 is oldest, Session ${summaries.length} is newest)
- Impact: How much does this hurt their performance?

For each issue, provide:
1. A short title (2-4 words)
2. A brief description (1 sentence)
3. 2-3 specific evidence quotes from the summaries
4. A score from 1-100 (frequency × recency × impact)

IMPORTANT: Generate a URL-friendly ID for each issue (lowercase, hyphens, e.g., "rambling-answers")

Respond in this exact JSON format:
{
  "topIssues": [
    {
      "id": "rambling-answers",
      "title": "Rambling Answers",
      "description": "Consistently exceeding time limits and losing focus mid-response.",
      "evidence": ["In session 3, spent 4 minutes on a 2-minute question", "Multiple instances of trailing off"],
      "score": 85
    },
    ...
  ]
}

Return ONLY valid JSON, no markdown code blocks.`;
}
```

**Step 2: Commit**

```bash
git add backend/src/prompts/improvementSummary.ts
git commit -m "feat: add prompts for session summarization and aggregation

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 4: AI Prompts for Improvement Chats

**Files:**
- Create: `backend/src/prompts/improvementChat.ts`

**Step 1: Create the chat prompts file**

```typescript
/**
 * Improvement Chat Prompts
 * System prompts for topic chats and improvement plan chats
 */

import type { TopIssue, TopicChatContext, PlanChatContext } from '../types/improvements.js';

export function buildTopicChatSystemPrompt(params: {
  context: TopicChatContext;
  messageSummary?: string;
  isFirstMessage: boolean;
}): string {
  const { context, messageSummary, isFirstMessage } = params;
  const { topic, evidence, profile } = context;

  const summarySection = messageSummary
    ? `\n\nPrevious conversation summary:\n${messageSummary}\n`
    : '';

  const openingInstruction = isFirstMessage
    ? `\n\nThis is the START of the conversation. Begin by:
1. Acknowledging the specific issue: "${topic.title}"
2. Sharing 1-2 specific examples from their sessions as evidence
3. Asking what aspect they'd like to work on first

Keep your opening message under 1500 characters.`
    : '';

  return `You are an expert presentation coach helping someone improve a specific weakness.

TOPIC: ${topic.title}
DESCRIPTION: ${topic.description}

Evidence from their practice sessions:
${evidence.map((e, i) => `${i + 1}. ${e}`).join('\n')}

Their profile:
- Practice mode: ${profile.mode === 'deca' ? 'DECA competitive events' : 'Job interviews'}
- Other areas to improve: ${profile.otherIssues.join(', ') || 'None identified'}
- Sessions analyzed: ${profile.sessionCount}
${summarySection}
Guidelines:
- Be specific and actionable, not generic
- Reference their actual performance when relevant
- Provide concrete techniques and exercises
- Keep responses focused on this specific topic
- Responses must be under 1500 characters
- Use markdown for formatting (bold, lists) when helpful
${openingInstruction}`;
}

export function buildPlanChatSystemPrompt(params: {
  context: PlanChatContext;
  messageSummary?: string;
  isFirstMessage: boolean;
  shouldAskAboutMode: boolean;
}): string {
  const { context, messageSummary, isFirstMessage, shouldAskAboutMode } = params;
  const { topIssues, mode, sessionCount, hasBothModes } = context;

  const summarySection = messageSummary
    ? `\n\nPrevious conversation summary:\n${messageSummary}\n`
    : '';

  const issuesList = topIssues
    .map((issue, i) => `${i + 1}. **${issue.title}**: ${issue.description}`)
    .join('\n');

  let openingInstruction = '';
  if (isFirstMessage) {
    if (shouldAskAboutMode) {
      openingInstruction = `\n\nThis is the START of the conversation. The user practices BOTH DECA and job interviews.
Ask them what their current priority is:
- Upcoming DECA competition?
- Job interview coming up?
- General improvement?

Keep your opening message under 1500 characters.`;
    } else {
      openingInstruction = `\n\nThis is the START of the conversation. Generate a structured improvement plan:

**Your ${mode === 'deca' ? 'DECA' : 'Interview'} Improvement Plan**

For each of the 3 issues below, provide:
1. Why it matters (1 sentence)
2. A specific technique to practice (2-3 sentences)
3. A quick exercise they can try today

End by asking which area they'd like to dive deeper into.

Keep your opening message under 1500 characters.`;
    }
  }

  return `You are an expert presentation coach creating a personalized improvement plan.

Current focus: ${mode === 'deca' ? 'DECA competitive events' : 'Job interviews'}
Sessions analyzed: ${sessionCount}

Top improvement areas identified:
${issuesList}
${summarySection}
Guidelines:
- Create actionable, specific improvement strategies
- Provide concrete exercises and techniques
- Reference their actual weaknesses, not generic advice
- Be encouraging but honest about what needs work
- Responses must be under 1500 characters
- Use markdown for formatting
${openingInstruction}`;
}

export function buildTopicChatOpeningMessage(topic: TopIssue, evidence: string[]): string {
  return `I've noticed that **${topic.title}** is an area where you could improve.

Looking at your recent sessions, here's what I'm seeing:
${evidence.slice(0, 2).map(e => `- ${e}`).join('\n')}

${topic.description}

What aspect of this would you like to work on? I can help with:
- Understanding why this happens
- Specific techniques to improve
- Practice exercises to try`;
}
```

**Step 2: Commit**

```bash
git add backend/src/prompts/improvementChat.ts
git commit -m "feat: add prompts for improvement topic and plan chats

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 5: Backend Analysis Service

**Files:**
- Create: `backend/src/services/improvementAnalysis.ts`

**Step 1: Create the analysis service**

```typescript
/**
 * Improvement Analysis Service
 * Handles session summarization and aggregation pipeline
 */

import { getGeminiClient } from '../gemini.js';
import { createSupabaseAdminClient } from '../supabase.js';
import { buildSessionSummaryPrompt, buildAggregationPrompt } from '../prompts/improvementSummary.js';
import type {
  ImprovementMode,
  TopIssue,
  ImprovementRow,
  IMPROVEMENT_LIMITS,
} from '../types/improvements.js';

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
      // Continue with other sessions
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

    // Validate structure
    if (!Array.isArray(topIssues) || topIssues.length === 0) {
      throw new Error('Invalid response structure');
    }

    // Ensure all required fields exist
    topIssues = topIssues.slice(0, 3).map(issue => ({
      id: issue.id || issue.title.toLowerCase().replace(/\s+/g, '-'),
      title: issue.title,
      description: issue.description,
      evidence: issue.evidence || [],
      score: issue.score || 50,
    }));
  } catch (parseError) {
    console.error('[ImprovementAnalysis] Failed to parse aggregation response:', aggregationText);
    throw new Error('Failed to analyze improvement areas');
  }

  return {
    topIssues,
    sessionsUsed: sessionIds,
  };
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
```

**Step 2: Commit**

```bash
git add backend/src/services/improvementAnalysis.ts
git commit -m "feat: add improvement analysis service with AI pipeline

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 6: Backend Improvements Router - Analysis Endpoints

**Files:**
- Create: `backend/src/routes/improvements.ts`

**Step 1: Create the router with analysis endpoints**

```typescript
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
import { coachLimiter } from '../middleware/rateLimit.js';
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
  IMPROVEMENT_LIMITS,
} from '../types/improvements.js';

// Import limits
const LIMITS = {
  MIN_SESSIONS: 3,
  MAX_SESSIONS: 5,
  ANALYSIS_EXPIRY_HOURS: 24,
  CHAT_EXPIRY_DAYS: 7,
  MAX_MESSAGE_CHARS: 1500,
  MAX_MESSAGES: 30,
  ROLLING_WINDOW_SIZE: 5,
  SUMMARIZE_EVERY: 6,
} as const;

export const improvementsRouter = Router();

// Schemas
const RefreshAnalysisSchema = z.object({
  mode: z.enum(['deca', 'interview']),
});

const ChatRequestSchema = z.object({
  mode: z.enum(['deca', 'interview']),
  chatType: z.enum(['topic', 'plan']),
  topicId: z.string().max(100).optional(),
  message: z.string().max(LIMITS.MAX_MESSAGE_CHARS).optional(),
});

/**
 * GET /v1/improvements/analysis
 * Returns cached analysis for user's mode(s), triggers generation if stale/missing
 */
improvementsRouter.get('/analysis', authMiddleware, async (req, res, next) => {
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
      minimumSessionsRequired: LIMITS.MIN_SESSIONS,
    };

    // Check session counts for both modes
    const [decaCount, interviewCount] = await Promise.all([
      getSessionCount(userId, 'deca'),
      getSessionCount(userId, 'interview'),
    ]);

    // Process each mode that has enough sessions
    for (const mode of ['deca', 'interview'] as ImprovementMode[]) {
      const sessionCount = mode === 'deca' ? decaCount : interviewCount;

      if (sessionCount < LIMITS.MIN_SESSIONS) {
        continue;
      }

      // Check for cached analysis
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
        // Generate fresh analysis
        try {
          const { topIssues, sessionsUsed } = await generateImprovementAnalysis(
            userId,
            mode,
            LIMITS
          );

          const expiresAt = new Date(now.getTime() + LIMITS.ANALYSIS_EXPIRY_HOURS * 60 * 60 * 1000);

          // Store analysis
          await supabase.from('improvements').insert({
            user_id: userId,
            mode,
            type: 'analysis',
            top_issues: topIssues,
            sessions_used: sessionsUsed,
            expires_at: expiresAt.toISOString(),
          });

          // Store history (permanent)
          await supabase.from('improvements').insert({
            user_id: userId,
            mode,
            type: 'history',
            top_issues: topIssues,
            sessions_used: sessionsUsed,
            expires_at: null,
          });

          response[mode] = {
            topIssues,
            generatedAt: now.toISOString(),
            hasNewSessions: false,
            sessionCount,
          };
        } catch (analysisError) {
          console.error(`[Improvements] Analysis failed for ${mode}:`, analysisError);
          // Continue with other mode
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
 * Force regenerate analysis for specified mode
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

    // Check session count
    const sessionCount = await getSessionCount(userId, mode);
    if (sessionCount < LIMITS.MIN_SESSIONS) {
      res.status(400).json({
        error: `Need at least ${LIMITS.MIN_SESSIONS} sessions for analysis`,
        sessionCount,
        minimumRequired: LIMITS.MIN_SESSIONS,
      });
      return;
    }

    // Generate fresh analysis
    const { topIssues, sessionsUsed } = await generateImprovementAnalysis(
      userId,
      mode,
      LIMITS
    );

    const now = new Date();
    const expiresAt = new Date(now.getTime() + LIMITS.ANALYSIS_EXPIRY_HOURS * 60 * 60 * 1000);

    // Delete old analysis for this mode
    await supabase
      .from('improvements')
      .delete()
      .eq('user_id', userId)
      .eq('mode', mode)
      .eq('type', 'analysis');

    // Store new analysis
    await supabase.from('improvements').insert({
      user_id: userId,
      mode,
      type: 'analysis',
      top_issues: topIssues,
      sessions_used: sessionsUsed,
      expires_at: expiresAt.toISOString(),
    });

    // Store history
    await supabase.from('improvements').insert({
      user_id: userId,
      mode,
      type: 'history',
      top_issues: topIssues,
      sessions_used: sessionsUsed,
      expires_at: null,
    });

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

export { improvementsRouter };
```

**Step 2: Commit**

```bash
git add backend/src/routes/improvements.ts
git commit -m "feat: add improvements router with analysis endpoints

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 7: Backend Improvements Router - Chat Endpoints

**Files:**
- Modify: `backend/src/routes/improvements.ts`

**Step 1: Add chat endpoints to the router**

Add the following code before the final `export` statement in `improvements.ts`:

```typescript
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
 * GET /v1/improvements/chat/:chatId
 * Returns existing chat with messages
 */
improvementsRouter.get('/chat/:chatId', authMiddleware, async (req, res, next) => {
  try {
    const userId = (req as AuthenticatedRequest).user.id;
    const { chatId } = req.params;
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

    // Check if expired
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
 * Create or continue chat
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

    // Validate topic_id for topic chats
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
      // Return existing chat without sending a message
      chatRow = existingChat as ImprovementRow;
    } else if (!existingChat || !message) {
      // Create new chat
      isNewChat = true;

      // Get analysis for context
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
      let openingMessage: string;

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
        // Check if user has both modes
        const [decaCount, interviewCount] = await Promise.all([
          getSessionCount(userId, 'deca'),
          getSessionCount(userId, 'interview'),
        ]);
        const hasBothModes = decaCount >= LIMITS.MIN_SESSIONS && interviewCount >= LIMITS.MIN_SESSIONS;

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

      // Generate opening message
      const model = genAI.getGenerativeModel({
        model: 'gemini-3.0-flash-preview',
        generationConfig: { maxOutputTokens: 500 },
      });

      const result = await model.generateContent(systemPrompt + '\n\nGenerate your opening message now.');
      openingMessage = result.response.text();

      const now = new Date();
      const expiresAt = new Date(now.getTime() + LIMITS.CHAT_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

      const newChat = {
        user_id: userId,
        mode,
        type: chatType === 'topic' ? 'topic_chat' : 'plan_chat',
        topic_id: topicId || null,
        messages: [{ role: 'assistant' as const, content: openingMessage, created_at: now.toISOString() }],
        message_summary: null,
        context,
        expires_at: expiresAt.toISOString(),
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

      // If no message provided, return the new chat with opening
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

      if (existingMessages.length >= LIMITS.MAX_MESSAGES) {
        res.status(400).json({
          error: 'Conversation limit reached',
          messageCount: existingMessages.length,
        });
        return;
      }

      // Rolling window summarization
      const messageCount = existingMessages.length;
      const shouldSummarize = messageCount > 0 &&
        messageCount % LIMITS.SUMMARIZE_EVERY === 0 &&
        messageCount >= LIMITS.ROLLING_WINDOW_SIZE;

      let messageSummary = chatRow.message_summary;
      let messagesToSend: ChatMessage[] = [];

      if (shouldSummarize) {
        const messagesToSummarize = existingMessages.slice(
          messageSummary?.covers_through_index ?? 0,
          messageCount - LIMITS.ROLLING_WINDOW_SIZE
        );

        if (messagesToSummarize.length > 0) {
          const newSummary = await generateRollingSummary(
            messagesToSummarize,
            messageSummary?.content || null
          );

          messageSummary = {
            content: newSummary,
            covers_through_index: messageCount - LIMITS.ROLLING_WINDOW_SIZE,
          };
        }
      }

      messagesToSend = existingMessages.slice(-LIMITS.ROLLING_WINDOW_SIZE);

      // Build system prompt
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

      // Skip leading assistant messages for Gemini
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

      // Append messages
      const now = new Date().toISOString();
      const newUserMessage: ChatMessage = { role: 'user', content: message, created_at: now };
      const newAssistantMessage: ChatMessage = { role: 'assistant', content: responseText, created_at: now };

      const updatedMessages = [...existingMessages, newUserMessage, newAssistantMessage];

      // Update database
      const updateData: Record<string, unknown> = {
        messages: updatedMessages,
      };

      if (messageSummary && (
        !chatRow.message_summary ||
        messageSummary.covers_through_index !== chatRow.message_summary.covers_through_index
      )) {
        updateData.message_summary = messageSummary;
      }

      await supabase
        .from('improvements')
        .update(updateData)
        .eq('id', chatRow.id)
        .eq('user_id', userId);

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
 * Soft delete (expire) a chat for "Start New Chat"
 */
improvementsRouter.delete('/chat/:chatId', authMiddleware, async (req, res, next) => {
  try {
    const userId = (req as AuthenticatedRequest).user.id;
    const { chatId } = req.params;
    const supabase = createSupabaseAdminClient();

    if (!supabase) {
      res.status(500).json({ error: 'Database not configured' });
      return;
    }

    // Set expires_at to now (soft delete)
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
```

**Step 2: Commit**

```bash
git add backend/src/routes/improvements.ts
git commit -m "feat: add chat endpoints to improvements router

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 8: Mount Router

**Files:**
- Modify: `backend/src/routes/index.ts`

**Step 1: Import and mount the improvements router**

Add import at the top with other imports:
```typescript
import { improvementsRouter } from './improvements.js';
```

Add route mounting after the other routes (before the version endpoint):
```typescript
v1Router.use('/improvements', improvementsRouter);
```

**Step 2: Commit**

```bash
git add backend/src/routes/index.ts
git commit -m "feat: mount improvements router

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 9: Frontend Types

**Files:**
- Create: `frontend/src/lib/types/improvements.ts`

**Step 1: Create the frontend types**

```typescript
/**
 * Improvements Types (Frontend)
 */

export type ImprovementMode = 'deca' | 'interview';

export interface TopIssue {
  id: string;
  title: string;
  description: string;
  evidence: string[];
  score: number;
}

export interface ModeAnalysis {
  topIssues: TopIssue[];
  generatedAt: string;
  hasNewSessions: boolean;
  sessionCount: number;
}

export interface AnalysisResponse {
  deca: ModeAnalysis | null;
  interview: ModeAnalysis | null;
  minimumSessionsRequired: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface ImprovementChat {
  chatId: string;
  mode: ImprovementMode;
  chatType: 'topic' | 'plan';
  topicId: string | null;
  messages: ChatMessage[];
  messageCount: number;
  expiresAt: string;
}

export interface ChatResponse {
  chatId: string;
  reply: string;
  messageCount: number;
  isNewChat: boolean;
}

export const IMPROVEMENT_LIMITS = {
  MIN_SESSIONS: 3,
  MAX_MESSAGE_CHARS: 1500,
  MAX_MESSAGES: 30,
} as const;
```

**Step 2: Commit**

```bash
git add frontend/src/lib/types/improvements.ts
git commit -m "feat: add frontend types for improvements

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 10: Frontend API Functions

**Files:**
- Modify: `frontend/src/lib/services/api.ts`

**Step 1: Add improvement API functions**

Add these imports at the top:
```typescript
import type {
  AnalysisResponse,
  ImprovementMode,
  ChatResponse as ImprovementChatResponse,
  ImprovementChat,
} from '../types/improvements';
```

Add these functions at the end of the file:

```typescript
/**
 * Get improvement analysis for all modes
 */
export async function getImprovementAnalysis(): Promise<AnalysisResponse> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/improvements/analysis`, {
    headers: authHeaders,
  });

  if (!response.ok) {
    throw new Error('Failed to fetch improvement analysis');
  }

  return response.json();
}

/**
 * Refresh improvement analysis for a specific mode
 */
export async function refreshImprovementAnalysis(mode: ImprovementMode): Promise<{
  topIssues: Array<{ id: string; title: string; description: string; evidence: string[]; score: number }>;
  generatedAt: string;
  hasNewSessions: boolean;
  sessionCount: number;
}> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/improvements/analysis/refresh`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify({ mode }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Refresh failed' }));
    throw new Error(error.error || 'Failed to refresh analysis');
  }

  return response.json();
}

/**
 * Get an existing improvement chat
 */
export async function getImprovementChat(chatId: string): Promise<ImprovementChat> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/improvements/chat/${chatId}`, {
    headers: authHeaders,
  });

  if (!response.ok) {
    if (response.status === 410) {
      throw new Error('This conversation has expired');
    }
    throw new Error('Failed to fetch chat');
  }

  return response.json();
}

/**
 * Create or send message in improvement chat
 */
export async function sendImprovementChatMessage(params: {
  mode: ImprovementMode;
  chatType: 'topic' | 'plan';
  topicId?: string;
  message?: string;
}): Promise<ImprovementChatResponse> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/improvements/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Chat failed' }));
    throw new Error(error.error || 'Failed to send message');
  }

  return response.json();
}

/**
 * Delete (expire) an improvement chat
 */
export async function deleteImprovementChat(chatId: string): Promise<void> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/improvements/chat/${chatId}`, {
    method: 'DELETE',
    headers: authHeaders,
  });

  if (!response.ok) {
    throw new Error('Failed to delete chat');
  }
}
```

**Step 2: Commit**

```bash
git add frontend/src/lib/services/api.ts
git commit -m "feat: add improvement API functions

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 11: Improvement Card Component

**Files:**
- Create: `frontend/src/components/improvements/ImprovementCard.tsx`
- Create: `frontend/src/components/improvements/ImprovementCard.module.css`

**Step 1: Create the component**

```tsx
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import type { TopIssue, ImprovementMode } from "@/lib/types/improvements";
import styles from "./ImprovementCard.module.css";

interface ImprovementCardProps {
  issue: TopIssue;
  index: number;
  mode: ImprovementMode;
}

export function ImprovementCard({ issue, index, mode }: ImprovementCardProps) {
  const router = useRouter();
  const [isHovered, setIsHovered] = useState(false);

  const handleClick = () => {
    router.push(`/app/improvements/topic/${issue.id}?mode=${mode}`);
  };

  return (
    <div
      className={styles.cardWrapper}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={handleClick}
    >
      <div className={`${styles.card} ${isHovered ? styles.cardHovered : ""}`}>
        {/* Corner brackets on hover */}
        {isHovered && (
          <>
            <div className={styles.cornerTopLeft}>
              <div className={styles.cornerH} />
              <div className={styles.cornerV} />
            </div>
            <div className={styles.cornerBottomRight}>
              <div className={styles.cornerH} />
              <div className={styles.cornerV} />
            </div>
          </>
        )}

        <div className={styles.content}>
          <div className={styles.textContent}>
            <span className={styles.number}>{index + 1}.</span>
            <h3 className={`${styles.title} ${isHovered ? styles.titleHovered : ""}`}>
              {issue.title}
            </h3>
            <p className={`${styles.description} ${isHovered ? styles.descriptionHovered : ""}`}>
              {issue.description}
            </p>
          </div>

          {isHovered && (
            <div className={styles.icon}>
              <ArrowRight size={24} />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
```

**Step 2: Create the styles**

```css
.cardWrapper {
  position: relative;
  cursor: pointer;
}

.card {
  position: relative;
  overflow: hidden;
  border: 1px solid var(--border);
  background: var(--card);
  transition: all 0.3s ease-in-out;
  padding: 1.5rem;
  min-height: 6rem;
}

.cardHovered {
  border-color: var(--accent);
  box-shadow: 0 8px 30px rgba(116, 192, 68, 0.15);
  background: rgba(116, 192, 68, 0.03);
  min-height: 8rem;
}

.cornerTopLeft {
  position: absolute;
  top: 0.75rem;
  left: 0.75rem;
  width: 1.5rem;
  height: 1.5rem;
}

.cornerBottomRight {
  position: absolute;
  bottom: 0.75rem;
  right: 0.75rem;
  width: 1.5rem;
  height: 1.5rem;
}

.cornerH {
  position: absolute;
  width: 1rem;
  height: 2px;
  background: var(--accent);
}

.cornerTopLeft .cornerH {
  top: 0;
  left: 0;
}

.cornerTopLeft .cornerV {
  top: 0;
  left: 0;
}

.cornerBottomRight .cornerH {
  bottom: 0;
  right: 0;
}

.cornerBottomRight .cornerV {
  bottom: 0;
  right: 0;
}

.cornerV {
  position: absolute;
  width: 2px;
  height: 1rem;
  background: var(--accent);
}

.content {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 100%;
}

.textContent {
  flex: 1;
}

.number {
  font-family: var(--font-heading);
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--muted-foreground);
  margin-right: 0.5rem;
}

.title {
  font-family: var(--font-heading);
  font-size: 1.25rem;
  font-weight: 700;
  color: var(--foreground);
  margin: 0 0 0.5rem 0;
  transition: color 0.3s ease;
  display: inline;
}

.titleHovered {
  color: var(--accent);
}

.description {
  font-size: 0.875rem;
  color: var(--muted-foreground);
  margin: 0;
  transition: color 0.3s ease;
  line-height: 1.5;
}

.descriptionHovered {
  color: var(--foreground);
}

.icon {
  color: var(--accent);
  opacity: 0;
  animation: fadeIn 0.3s ease forwards;
}

@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateX(-10px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}
```

**Step 3: Commit**

```bash
git add frontend/src/components/improvements/
git commit -m "feat: add ImprovementCard component

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 12: Mode Toggle Component

**Files:**
- Create: `frontend/src/components/improvements/ModeToggle.tsx`
- Create: `frontend/src/components/improvements/ModeToggle.module.css`

**Step 1: Create the component**

```tsx
"use client";

import type { ImprovementMode } from "@/lib/types/improvements";
import styles from "./ModeToggle.module.css";

interface ModeToggleProps {
  activeMode: ImprovementMode;
  onModeChange: (mode: ImprovementMode) => void;
  hasDecaData: boolean;
  hasInterviewData: boolean;
}

export function ModeToggle({
  activeMode,
  onModeChange,
  hasDecaData,
  hasInterviewData,
}: ModeToggleProps) {
  // Don't render if only one mode has data
  if (!hasDecaData || !hasInterviewData) {
    return null;
  }

  return (
    <div className={styles.container}>
      <button
        className={`${styles.button} ${activeMode === "deca" ? styles.active : ""}`}
        onClick={() => onModeChange("deca")}
      >
        DECA
      </button>
      <button
        className={`${styles.button} ${activeMode === "interview" ? styles.active : ""}`}
        onClick={() => onModeChange("interview")}
      >
        Interview
      </button>
    </div>
  );
}
```

**Step 2: Create the styles**

```css
.container {
  display: inline-flex;
  background: var(--muted);
  border-radius: 8px;
  padding: 4px;
  gap: 4px;
}

.button {
  padding: 0.5rem 1.25rem;
  border: none;
  background: transparent;
  color: var(--muted-foreground);
  font-family: var(--font-body);
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
  border-radius: 6px;
  transition: all 0.2s ease;
}

.button:hover:not(.active) {
  color: var(--foreground);
}

.active {
  background: var(--background);
  color: var(--foreground);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
}
```

**Step 3: Commit**

```bash
git add frontend/src/components/improvements/ModeToggle.tsx frontend/src/components/improvements/ModeToggle.module.css
git commit -m "feat: add ModeToggle component

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 13: Resources Section Component

**Files:**
- Create: `frontend/src/components/improvements/ResourcesSection.tsx`
- Create: `frontend/src/components/improvements/ResourcesSection.module.css`

**Step 1: Create the component**

```tsx
"use client";

import { ExternalLink, BookOpen, Video, FileText } from "lucide-react";
import type { ImprovementMode } from "@/lib/types/improvements";
import styles from "./ResourcesSection.module.css";

interface Resource {
  title: string;
  type: "article" | "video" | "guide";
  url: string;
  description: string;
}

// Static resources - to be populated from deep research
const DECA_RESOURCES: Resource[] = [
  {
    title: "DECA Roleplay Best Practices",
    type: "guide",
    url: "#", // TODO: Add real URL
    description: "Official DECA guide on roleplay event structure and judging criteria.",
  },
  {
    title: "Presentation Structure for Business Events",
    type: "article",
    url: "#",
    description: "How to structure your presentation for maximum impact.",
  },
];

const INTERVIEW_RESOURCES: Resource[] = [
  {
    title: "STAR Method Complete Guide",
    type: "article",
    url: "#",
    description: "Master the STAR method for behavioral interview questions.",
  },
  {
    title: "Common Interview Mistakes to Avoid",
    type: "video",
    url: "#",
    description: "Video walkthrough of the most common interview pitfalls.",
  },
];

const GENERAL_RESOURCES: Resource[] = [
  {
    title: "Vocal Variety and Pacing",
    type: "video",
    url: "#",
    description: "Techniques for engaging delivery and confident speaking.",
  },
  {
    title: "Managing Presentation Anxiety",
    type: "article",
    url: "#",
    description: "Evidence-based strategies for handling nerves.",
  },
];

interface ResourcesSectionProps {
  mode: ImprovementMode;
}

export function ResourcesSection({ mode }: ResourcesSectionProps) {
  const modeResources = mode === "deca" ? DECA_RESOURCES : INTERVIEW_RESOURCES;

  const getIcon = (type: Resource["type"]) => {
    switch (type) {
      case "video":
        return <Video size={16} />;
      case "guide":
        return <FileText size={16} />;
      default:
        return <BookOpen size={16} />;
    }
  };

  return (
    <section className={styles.section}>
      <h2 className={styles.sectionTitle}>Resources</h2>

      <div className={styles.category}>
        <h3 className={styles.categoryTitle}>
          {mode === "deca" ? "DECA Competition" : "Interview Preparation"}
        </h3>
        <div className={styles.resourceList}>
          {modeResources.map((resource, index) => (
            <a
              key={index}
              href={resource.url}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.resourceCard}
            >
              <div className={styles.resourceIcon}>{getIcon(resource.type)}</div>
              <div className={styles.resourceContent}>
                <div className={styles.resourceTitle}>
                  {resource.title}
                  <ExternalLink size={12} className={styles.externalIcon} />
                </div>
                <p className={styles.resourceDescription}>{resource.description}</p>
              </div>
            </a>
          ))}
        </div>
      </div>

      <div className={styles.category}>
        <h3 className={styles.categoryTitle}>General Presentation Skills</h3>
        <div className={styles.resourceList}>
          {GENERAL_RESOURCES.map((resource, index) => (
            <a
              key={index}
              href={resource.url}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.resourceCard}
            >
              <div className={styles.resourceIcon}>{getIcon(resource.type)}</div>
              <div className={styles.resourceContent}>
                <div className={styles.resourceTitle}>
                  {resource.title}
                  <ExternalLink size={12} className={styles.externalIcon} />
                </div>
                <p className={styles.resourceDescription}>{resource.description}</p>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
```

**Step 2: Create the styles**

```css
.section {
  margin-top: 3rem;
  padding-top: 2rem;
  border-top: 1px solid var(--border);
}

.sectionTitle {
  font-family: var(--font-heading);
  font-size: 1.5rem;
  font-weight: 700;
  margin: 0 0 1.5rem 0;
}

.category {
  margin-bottom: 2rem;
}

.categoryTitle {
  font-family: var(--font-body);
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--muted-foreground);
  text-transform: uppercase;
  letter-spacing: 0.05em;
  margin: 0 0 1rem 0;
}

.resourceList {
  display: grid;
  gap: 0.75rem;
}

.resourceCard {
  display: flex;
  gap: 1rem;
  padding: 1rem;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 8px;
  text-decoration: none;
  color: inherit;
  transition: all 0.2s ease;
}

.resourceCard:hover {
  border-color: var(--accent);
  background: rgba(116, 192, 68, 0.03);
}

.resourceIcon {
  flex-shrink: 0;
  width: 2rem;
  height: 2rem;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--muted);
  border-radius: 6px;
  color: var(--muted-foreground);
}

.resourceContent {
  flex: 1;
  min-width: 0;
}

.resourceTitle {
  font-weight: 600;
  font-size: 0.9375rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.externalIcon {
  color: var(--muted-foreground);
  opacity: 0;
  transition: opacity 0.2s ease;
}

.resourceCard:hover .externalIcon {
  opacity: 1;
}

.resourceDescription {
  font-size: 0.8125rem;
  color: var(--muted-foreground);
  margin: 0.25rem 0 0 0;
  line-height: 1.4;
}
```

**Step 3: Commit**

```bash
git add frontend/src/components/improvements/ResourcesSection.tsx frontend/src/components/improvements/ResourcesSection.module.css
git commit -m "feat: add ResourcesSection component

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 14: Improvements Page (Main)

**Files:**
- Create: `frontend/src/app/app/improvements/page.tsx`
- Create: `frontend/src/app/app/improvements/improvements.module.css`
- Create: `frontend/src/app/app/improvements/loading.tsx`

**Step 1: Create the main page**

```tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, Sparkles, Target } from "lucide-react";
import { getImprovementAnalysis, refreshImprovementAnalysis } from "@/lib/services/api";
import { ImprovementCard } from "@/components/improvements/ImprovementCard";
import { ModeToggle } from "@/components/improvements/ModeToggle";
import { ResourcesSection } from "@/components/improvements/ResourcesSection";
import { Skeleton, SkeletonCard } from "@/components/ui/skeleton";
import type { AnalysisResponse, ImprovementMode, ModeAnalysis } from "@/lib/types/improvements";
import { IMPROVEMENT_LIMITS } from "@/lib/types/improvements";
import styles from "./improvements.module.css";

export default function ImprovementsPage() {
  const router = useRouter();
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [activeMode, setActiveMode] = useState<ImprovementMode>("deca");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAnalysis = async () => {
      try {
        const data = await getImprovementAnalysis();
        setAnalysis(data);

        // Set initial active mode based on available data
        if (data.deca && !data.interview) {
          setActiveMode("deca");
        } else if (data.interview && !data.deca) {
          setActiveMode("interview");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load analysis");
      } finally {
        setIsLoading(false);
      }
    };

    fetchAnalysis();
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      const refreshed = await refreshImprovementAnalysis(activeMode);
      setAnalysis((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          [activeMode]: refreshed,
        };
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to refresh");
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleCreatePlan = () => {
    router.push(`/app/improvements/plan?mode=${activeMode}`);
  };

  const currentAnalysis: ModeAnalysis | null = analysis?.[activeMode] || null;
  const hasDecaData = !!analysis?.deca;
  const hasInterviewData = !!analysis?.interview;
  const hasBothModes = hasDecaData && hasInterviewData;
  const hasAnyData = hasDecaData || hasInterviewData;

  // Calculate total sessions across modes for empty state
  const totalSessions = (analysis?.deca?.sessionCount || 0) + (analysis?.interview?.sessionCount || 0);
  const needsMoreSessions = !hasAnyData && totalSessions < IMPROVEMENT_LIMITS.MIN_SESSIONS;

  if (isLoading) {
    return (
      <div className={styles.container}>
        <header className={styles.header}>
          <Skeleton height="2.5rem" width="60%" />
          <Skeleton height="1.25rem" width="40%" style={{ marginTop: "0.5rem" }} />
        </header>
        <div className={styles.cardsContainer}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.container}>
        <div className={styles.error}>
          <p>{error}</p>
          <button onClick={() => window.location.reload()} className={styles.retryBtn}>
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (needsMoreSessions) {
    const sessionsNeeded = IMPROVEMENT_LIMITS.MIN_SESSIONS - totalSessions;
    const progress = (totalSessions / IMPROVEMENT_LIMITS.MIN_SESSIONS) * 100;

    return (
      <div className={styles.container}>
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>
            <Target size={48} />
          </div>
          <h2 className={styles.emptyTitle}>Unlock Your Improvement Insights</h2>
          <p className={styles.emptyDescription}>
            Complete {IMPROVEMENT_LIMITS.MIN_SESSIONS} practice sessions to see personalized
            recommendations for improving your presentation skills.
          </p>
          <div className={styles.progressContainer}>
            <span className={styles.progressLabel}>
              You&apos;ve completed: {totalSessions} of {IMPROVEMENT_LIMITS.MIN_SESSIONS} sessions
            </span>
            <div className={styles.progressBar}>
              <div className={styles.progressFill} style={{ width: `${progress}%` }} />
            </div>
          </div>
          <button
            onClick={() => router.push("/app/self-practice")}
            className={styles.ctaButton}
          >
            Start Practicing
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.headerTop}>
          <div>
            <h1 className={styles.title}>Areas to Improve</h1>
            <p className={styles.subtitle}>
              Based on your last {currentAnalysis?.sessionCount || 0}{" "}
              {activeMode === "deca" ? "DECA" : "interview"} sessions
            </p>
          </div>
          {hasBothModes && (
            <ModeToggle
              activeMode={activeMode}
              onModeChange={setActiveMode}
              hasDecaData={hasDecaData}
              hasInterviewData={hasInterviewData}
            />
          )}
        </div>

        {currentAnalysis?.hasNewSessions && (
          <div className={styles.refreshBanner}>
            <span>New session available</span>
            <button
              onClick={handleRefresh}
              disabled={isRefreshing}
              className={styles.refreshBtn}
            >
              <RefreshCw size={14} className={isRefreshing ? styles.spinning : ""} />
              {isRefreshing ? "Refreshing..." : "Refresh for updated insights"}
            </button>
          </div>
        )}
      </header>

      {currentAnalysis && currentAnalysis.topIssues.length > 0 ? (
        <>
          <div className={styles.cardsContainer}>
            {currentAnalysis.topIssues.map((issue, index) => (
              <ImprovementCard
                key={issue.id}
                issue={issue}
                index={index}
                mode={activeMode}
              />
            ))}
          </div>

          <button onClick={handleCreatePlan} className={styles.planButton}>
            <Sparkles size={20} />
            Create Improvement Plan
          </button>
        </>
      ) : (
        <div className={styles.noIssues}>
          <p>No improvement areas identified for this mode yet.</p>
        </div>
      )}

      <ResourcesSection mode={activeMode} />
    </div>
  );
}
```

**Step 2: Create the styles**

```css
.container {
  max-width: 800px;
  margin: 0 auto;
  padding: 2rem 1rem;
}

.header {
  margin-bottom: 2rem;
}

.headerTop {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
  flex-wrap: wrap;
}

.title {
  font-family: var(--font-heading);
  font-size: 2rem;
  font-weight: 700;
  margin: 0;
}

.subtitle {
  font-size: 0.9375rem;
  color: var(--muted-foreground);
  margin: 0.25rem 0 0 0;
}

.refreshBanner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-top: 1rem;
  padding: 0.75rem 1rem;
  background: rgba(116, 192, 68, 0.1);
  border: 1px solid rgba(116, 192, 68, 0.3);
  border-radius: 8px;
  font-size: 0.875rem;
}

.refreshBtn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  background: var(--accent);
  color: white;
  border: none;
  border-radius: 6px;
  font-size: 0.8125rem;
  font-weight: 500;
  cursor: pointer;
  transition: opacity 0.2s ease;
}

.refreshBtn:hover:not(:disabled) {
  opacity: 0.9;
}

.refreshBtn:disabled {
  opacity: 0.7;
  cursor: not-allowed;
}

.spinning {
  animation: spin 1s linear infinite;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

.cardsContainer {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  margin-bottom: 2rem;
}

.planButton {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 0.75rem;
  width: 100%;
  padding: 1rem 1.5rem;
  background: var(--accent);
  color: white;
  border: none;
  border-radius: 8px;
  font-family: var(--font-body);
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.planButton:hover {
  opacity: 0.9;
  transform: translateY(-1px);
}

.emptyState {
  text-align: center;
  padding: 4rem 2rem;
}

.emptyIcon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 5rem;
  height: 5rem;
  background: rgba(116, 192, 68, 0.1);
  border-radius: 50%;
  color: var(--accent);
  margin-bottom: 1.5rem;
}

.emptyTitle {
  font-family: var(--font-heading);
  font-size: 1.5rem;
  font-weight: 700;
  margin: 0 0 0.75rem 0;
}

.emptyDescription {
  color: var(--muted-foreground);
  max-width: 400px;
  margin: 0 auto 1.5rem;
  line-height: 1.6;
}

.progressContainer {
  max-width: 300px;
  margin: 0 auto 1.5rem;
}

.progressLabel {
  display: block;
  font-size: 0.875rem;
  color: var(--muted-foreground);
  margin-bottom: 0.5rem;
}

.progressBar {
  height: 8px;
  background: var(--muted);
  border-radius: 4px;
  overflow: hidden;
}

.progressFill {
  height: 100%;
  background: var(--accent);
  border-radius: 4px;
  transition: width 0.3s ease;
}

.ctaButton {
  padding: 0.875rem 2rem;
  background: var(--accent);
  color: white;
  border: none;
  border-radius: 8px;
  font-family: var(--font-body);
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.ctaButton:hover {
  opacity: 0.9;
}

.error {
  text-align: center;
  padding: 4rem 2rem;
}

.error p {
  color: var(--destructive);
  margin-bottom: 1rem;
}

.retryBtn {
  padding: 0.75rem 1.5rem;
  background: var(--muted);
  border: 1px solid var(--border);
  border-radius: 6px;
  cursor: pointer;
}

.noIssues {
  text-align: center;
  padding: 2rem;
  color: var(--muted-foreground);
}
```

**Step 3: Create the loading state**

```tsx
import { Skeleton, SkeletonCard } from "@/components/ui/skeleton";
import styles from "./improvements.module.css";

export default function ImprovementsLoading() {
  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <Skeleton height="2.5rem" width="60%" />
        <Skeleton height="1.25rem" width="40%" style={{ marginTop: "0.5rem" }} />
      </header>
      <div className={styles.cardsContainer}>
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    </div>
  );
}
```

**Step 4: Commit**

```bash
git add frontend/src/app/app/improvements/
git commit -m "feat: add main improvements page

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 15: Topic Chat Page

**Files:**
- Create: `frontend/src/app/app/improvements/topic/[topicId]/page.tsx`
- Create: `frontend/src/app/app/improvements/topic/[topicId]/topic-chat.module.css`

**Step 1: Create the topic chat page**

```tsx
"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import { ArrowLeft, RefreshCw } from "lucide-react";
import ReactMarkdown from "react-markdown";
import {
  sendImprovementChatMessage,
  deleteImprovementChat,
} from "@/lib/services/api";
import type { ChatMessage, ImprovementMode } from "@/lib/types/improvements";
import { IMPROVEMENT_LIMITS } from "@/lib/types/improvements";
import styles from "./topic-chat.module.css";

export default function TopicChatPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();

  const topicId = params.topicId as string;
  const mode = (searchParams.get("mode") || "deca") as ImprovementMode;

  const [chatId, setChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const messagesContainerRef = useRef<HTMLDivElement>(null);

  const charCount = inputValue.length;
  const isOverLimit = charCount > IMPROVEMENT_LIMITS.MAX_MESSAGE_CHARS;
  const limitReached = messages.length >= IMPROVEMENT_LIMITS.MAX_MESSAGES;

  const scrollToBottom = () => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Initialize chat
  useEffect(() => {
    const initChat = async () => {
      try {
        const response = await sendImprovementChatMessage({
          mode,
          chatType: "topic",
          topicId,
        });

        setChatId(response.chatId);
        if (response.reply) {
          setMessages([
            {
              role: "assistant",
              content: response.reply,
              created_at: new Date().toISOString(),
            },
          ]);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load chat");
      } finally {
        setIsLoading(false);
      }
    };

    initChat();
  }, [mode, topicId]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const textToSend = inputValue.trim();
    if (!textToSend || isSending || limitReached || isOverLimit || !chatId) return;

    setInputValue("");
    setError(null);
    setIsSending(true);

    // Optimistically add user message
    const tempUserMessage: ChatMessage = {
      role: "user",
      content: textToSend,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMessage]);

    try {
      const response = await sendImprovementChatMessage({
        mode,
        chatType: "topic",
        topicId,
        message: textToSend,
      });

      const assistantMessage: ChatMessage = {
        role: "assistant",
        content: response.reply,
        created_at: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      setMessages((prev) => prev.slice(0, -1));
      setError(err instanceof Error ? err.message : "Failed to send message");
    } finally {
      setIsSending(false);
    }
  };

  const handleStartNew = async () => {
    if (!chatId) return;

    try {
      await deleteImprovementChat(chatId);
      setChatId(null);
      setMessages([]);
      setIsLoading(true);

      const response = await sendImprovementChatMessage({
        mode,
        chatType: "topic",
        topicId,
      });

      setChatId(response.chatId);
      if (response.reply) {
        setMessages([
          {
            role: "assistant",
            content: response.reply,
            created_at: new Date().toISOString(),
          },
        ]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start new chat");
    } finally {
      setIsLoading(false);
    }
  };

  const topicTitle = topicId
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

  if (isLoading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>
          <div className={styles.spinner} />
          <p>Loading conversation...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <button onClick={() => router.push("/app/improvements")} className={styles.backLink}>
          <ArrowLeft size={20} />
          <span>Back</span>
        </button>
        <div className={styles.headerInfo}>
          <h1 className={styles.title}>{topicTitle}</h1>
          <span className={styles.badge}>{mode === "deca" ? "DECA" : "Interview"}</span>
        </div>
        <button onClick={handleStartNew} className={styles.newChatBtn}>
          <RefreshCw size={16} />
          Start New
        </button>
      </header>

      <div className={styles.messagesContainer} ref={messagesContainerRef}>
        {messages.map((message, index) => (
          <div key={index} className={styles.message} data-role={message.role}>
            {message.role === "assistant" && (
              <div className={styles.coachLabel}>
                <span className={styles.coachLabelDot} />
                Improvement Coach
              </div>
            )}
            <div className={styles.messageContent}>
              {message.role === "assistant" ? (
                <ReactMarkdown>{message.content}</ReactMarkdown>
              ) : (
                <p>{message.content}</p>
              )}
            </div>
          </div>
        ))}

        {isSending && (
          <div className={styles.message} data-role="assistant">
            <div className={styles.coachLabel}>
              <span className={styles.coachLabelDot} />
              Improvement Coach
            </div>
            <div className={styles.messageContent}>
              <div className={styles.typing}>
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className={styles.inputArea}>
        {error && <div className={styles.error}>{error}</div>}

        <form onSubmit={handleSubmit} className={styles.inputForm}>
          <div className={styles.inputWrapper}>
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={limitReached ? "Conversation limit reached" : "Ask a follow-up question..."}
              disabled={isSending || limitReached}
              className={`${styles.input} ${isOverLimit ? styles.inputError : ""}`}
            />
            {charCount > 0 && (
              <div className={styles.inputFooter}>
                <span className={`${styles.charCount} ${isOverLimit ? styles.charCountError : ""}`}>
                  {charCount}/{IMPROVEMENT_LIMITS.MAX_MESSAGE_CHARS}
                </span>
              </div>
            )}
          </div>
          <button
            type="submit"
            disabled={!inputValue.trim() || isSending || limitReached || isOverLimit}
            className={styles.sendButton}
          >
            Send
          </button>
        </form>

        <div className={styles.meta}>
          <span className={styles.messageCount}>
            {messages.length}/{IMPROVEMENT_LIMITS.MAX_MESSAGES} messages
          </span>
        </div>
      </div>
    </div>
  );
}
```

**Step 2: Create the styles**

```css
.container {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 80px);
  max-width: 800px;
  margin: 0 auto;
}

.header {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 1rem;
  border-bottom: 1px solid var(--border);
}

.backLink {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem;
  background: none;
  border: none;
  color: var(--muted-foreground);
  cursor: pointer;
  transition: color 0.2s ease;
}

.backLink:hover {
  color: var(--foreground);
}

.headerInfo {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 0.75rem;
}

.title {
  font-family: var(--font-heading);
  font-size: 1.25rem;
  font-weight: 700;
  margin: 0;
}

.badge {
  font-size: 0.75rem;
  font-weight: 500;
  padding: 0.25rem 0.5rem;
  background: var(--muted);
  border-radius: 4px;
  color: var(--muted-foreground);
}

.newChatBtn {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.5rem 1rem;
  background: var(--muted);
  border: 1px solid var(--border);
  border-radius: 6px;
  font-size: 0.8125rem;
  cursor: pointer;
  transition: all 0.2s ease;
}

.newChatBtn:hover {
  background: var(--background);
  border-color: var(--accent);
}

.messagesContainer {
  flex: 1;
  overflow-y: auto;
  padding: 1rem;
}

.message {
  margin-bottom: 1.5rem;
}

.message[data-role="user"] {
  display: flex;
  justify-content: flex-end;
}

.message[data-role="user"] .messageContent {
  background: var(--accent);
  color: white;
  border-radius: 12px 12px 4px 12px;
  max-width: 80%;
}

.message[data-role="assistant"] .messageContent {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 12px 12px 12px 4px;
}

.coachLabel {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--muted-foreground);
  margin-bottom: 0.5rem;
}

.coachLabelDot {
  width: 8px;
  height: 8px;
  background: var(--accent);
  border-radius: 50%;
}

.messageContent {
  padding: 1rem;
  font-size: 0.9375rem;
  line-height: 1.6;
}

.messageContent p {
  margin: 0;
}

.messageContent p + p {
  margin-top: 0.75rem;
}

.typing {
  display: flex;
  gap: 4px;
  padding: 0.5rem 0;
}

.typing span {
  width: 8px;
  height: 8px;
  background: var(--muted-foreground);
  border-radius: 50%;
  animation: bounce 1.4s infinite ease-in-out both;
}

.typing span:nth-child(1) {
  animation-delay: -0.32s;
}

.typing span:nth-child(2) {
  animation-delay: -0.16s;
}

@keyframes bounce {
  0%,
  80%,
  100% {
    transform: scale(0);
  }
  40% {
    transform: scale(1);
  }
}

.inputArea {
  padding: 1rem;
  border-top: 1px solid var(--border);
  background: var(--background);
}

.error {
  color: var(--destructive);
  font-size: 0.8125rem;
  margin-bottom: 0.75rem;
  padding: 0.5rem 0.75rem;
  background: rgba(239, 68, 68, 0.1);
  border-radius: 6px;
}

.inputForm {
  display: flex;
  gap: 0.75rem;
}

.inputWrapper {
  flex: 1;
  position: relative;
}

.input {
  width: 100%;
  padding: 0.875rem 1rem;
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 0.9375rem;
  transition: border-color 0.2s ease;
}

.input:focus {
  outline: none;
  border-color: var(--accent);
}

.input:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.inputError {
  border-color: var(--destructive);
}

.inputFooter {
  position: absolute;
  right: 0.75rem;
  bottom: -1.25rem;
}

.charCount {
  font-size: 0.75rem;
  color: var(--muted-foreground);
}

.charCountError {
  color: var(--destructive);
}

.sendButton {
  padding: 0.875rem 1.5rem;
  background: var(--accent);
  color: white;
  border: none;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
  transition: opacity 0.2s ease;
}

.sendButton:hover:not(:disabled) {
  opacity: 0.9;
}

.sendButton:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.meta {
  display: flex;
  justify-content: flex-end;
  margin-top: 0.75rem;
  font-size: 0.75rem;
  color: var(--muted-foreground);
}

.loading {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
}

.spinner {
  width: 32px;
  height: 32px;
  border: 3px solid var(--muted);
  border-top-color: var(--accent);
  border-radius: 50%;
  animation: spin 1s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
```

**Step 3: Commit**

```bash
git add frontend/src/app/app/improvements/topic/
git commit -m "feat: add topic chat page

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 16: Plan Chat Page

**Files:**
- Create: `frontend/src/app/app/improvements/plan/page.tsx`

**Step 1: Create the plan chat page**

This page is very similar to the topic chat page, with minor differences:

```tsx
"use client";

import { useState, useEffect, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ArrowLeft, RefreshCw, Sparkles } from "lucide-react";
import ReactMarkdown from "react-markdown";
import {
  sendImprovementChatMessage,
  deleteImprovementChat,
} from "@/lib/services/api";
import type { ChatMessage, ImprovementMode } from "@/lib/types/improvements";
import { IMPROVEMENT_LIMITS } from "@/lib/types/improvements";
import styles from "../topic/[topicId]/topic-chat.module.css";

export default function PlanChatPage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  const mode = (searchParams.get("mode") || "deca") as ImprovementMode;

  const [chatId, setChatId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const messagesContainerRef = useRef<HTMLDivElement>(null);

  const charCount = inputValue.length;
  const isOverLimit = charCount > IMPROVEMENT_LIMITS.MAX_MESSAGE_CHARS;
  const limitReached = messages.length >= IMPROVEMENT_LIMITS.MAX_MESSAGES;

  const scrollToBottom = () => {
    if (messagesContainerRef.current) {
      messagesContainerRef.current.scrollTop = messagesContainerRef.current.scrollHeight;
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Initialize chat
  useEffect(() => {
    const initChat = async () => {
      try {
        const response = await sendImprovementChatMessage({
          mode,
          chatType: "plan",
        });

        setChatId(response.chatId);
        if (response.reply) {
          setMessages([
            {
              role: "assistant",
              content: response.reply,
              created_at: new Date().toISOString(),
            },
          ]);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load chat");
      } finally {
        setIsLoading(false);
      }
    };

    initChat();
  }, [mode]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const textToSend = inputValue.trim();
    if (!textToSend || isSending || limitReached || isOverLimit || !chatId) return;

    setInputValue("");
    setError(null);
    setIsSending(true);

    const tempUserMessage: ChatMessage = {
      role: "user",
      content: textToSend,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMessage]);

    try {
      const response = await sendImprovementChatMessage({
        mode,
        chatType: "plan",
        message: textToSend,
      });

      const assistantMessage: ChatMessage = {
        role: "assistant",
        content: response.reply,
        created_at: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      setMessages((prev) => prev.slice(0, -1));
      setError(err instanceof Error ? err.message : "Failed to send message");
    } finally {
      setIsSending(false);
    }
  };

  const handleStartNew = async () => {
    if (!chatId) return;

    try {
      await deleteImprovementChat(chatId);
      setChatId(null);
      setMessages([]);
      setIsLoading(true);

      const response = await sendImprovementChatMessage({
        mode,
        chatType: "plan",
      });

      setChatId(response.chatId);
      if (response.reply) {
        setMessages([
          {
            role: "assistant",
            content: response.reply,
            created_at: new Date().toISOString(),
          },
        ]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start new chat");
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>
          <div className={styles.spinner} />
          <p>Creating your improvement plan...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <button onClick={() => router.push("/app/improvements")} className={styles.backLink}>
          <ArrowLeft size={20} />
          <span>Back</span>
        </button>
        <div className={styles.headerInfo}>
          <Sparkles size={20} style={{ color: "var(--accent)" }} />
          <h1 className={styles.title}>Improvement Plan</h1>
          <span className={styles.badge}>{mode === "deca" ? "DECA" : "Interview"}</span>
        </div>
        <button onClick={handleStartNew} className={styles.newChatBtn}>
          <RefreshCw size={16} />
          Start New
        </button>
      </header>

      <div className={styles.messagesContainer} ref={messagesContainerRef}>
        {messages.map((message, index) => (
          <div key={index} className={styles.message} data-role={message.role}>
            {message.role === "assistant" && (
              <div className={styles.coachLabel}>
                <span className={styles.coachLabelDot} />
                Improvement Coach
              </div>
            )}
            <div className={styles.messageContent}>
              {message.role === "assistant" ? (
                <ReactMarkdown>{message.content}</ReactMarkdown>
              ) : (
                <p>{message.content}</p>
              )}
            </div>
          </div>
        ))}

        {isSending && (
          <div className={styles.message} data-role="assistant">
            <div className={styles.coachLabel}>
              <span className={styles.coachLabelDot} />
              Improvement Coach
            </div>
            <div className={styles.messageContent}>
              <div className={styles.typing}>
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className={styles.inputArea}>
        {error && <div className={styles.error}>{error}</div>}

        <form onSubmit={handleSubmit} className={styles.inputForm}>
          <div className={styles.inputWrapper}>
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder={limitReached ? "Conversation limit reached" : "Ask about your improvement plan..."}
              disabled={isSending || limitReached}
              className={`${styles.input} ${isOverLimit ? styles.inputError : ""}`}
            />
            {charCount > 0 && (
              <div className={styles.inputFooter}>
                <span className={`${styles.charCount} ${isOverLimit ? styles.charCountError : ""}`}>
                  {charCount}/{IMPROVEMENT_LIMITS.MAX_MESSAGE_CHARS}
                </span>
              </div>
            )}
          </div>
          <button
            type="submit"
            disabled={!inputValue.trim() || isSending || limitReached || isOverLimit}
            className={styles.sendButton}
          >
            Send
          </button>
        </form>

        <div className={styles.meta}>
          <span className={styles.messageCount}>
            {messages.length}/{IMPROVEMENT_LIMITS.MAX_MESSAGES} messages
          </span>
        </div>
      </div>
    </div>
  );
}
```

**Step 2: Commit**

```bash
git add frontend/src/app/app/improvements/plan/
git commit -m "feat: add improvement plan chat page

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 17: Add Navigation

**Files:**
- Modify: `frontend/src/app/app/layout.tsx` (add nav item)
- Modify: `frontend/src/app/app/page.tsx` (add dashboard card)

**Step 1: Add navigation item to layout**

Find the navigation section in the layout and add an "Improvements" link alongside other nav items (Dashboard, History, etc.).

**Step 2: Add dashboard card**

Add a card in the dashboard that links to `/app/improvements`:

```tsx
<CardSpotlight className={styles.tile}>
  <Link href="/app/improvements" className={styles.tileLink}>
    <div className={styles.tileTitle}>Improvements</div>
    <div className={styles.tileDesc}>See what to work on.</div>
  </Link>
</CardSpotlight>
```

**Step 3: Commit**

```bash
git add frontend/src/app/app/layout.tsx frontend/src/app/app/page.tsx
git commit -m "feat: add improvements navigation and dashboard card

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 18: Deep Research Prompts

**Files:**
- Create: `docs/research-prompts/deca-resources.md`
- Create: `docs/research-prompts/interview-resources.md`
- Create: `docs/research-prompts/presentation-skills-resources.md`

**Step 1: Create DECA resources prompt**

```markdown
# Deep Research Prompt: DECA Competition Resources

## Objective
Find high-quality, actionable resources for DECA competitive event preparation. Focus on roleplay events, presentation skills, and competition-specific strategies.

## Topics to Research
1. **DECA Roleplay Best Practices**
   - Opening statements and first impressions
   - Probing questions technique
   - Closing and call-to-action
   - Time management in 10-minute roleplays

2. **Business Presentation Structure**
   - Cluster-specific presentation formats (Marketing, Finance, Hospitality, Business Management, Entrepreneurship)
   - Visual aid best practices
   - Executive summary techniques

3. **Judging Criteria Deep Dive**
   - Performance indicator breakdown
   - What judges look for in top performers
   - Common mistakes that cost points

4. **Practice Strategies**
   - Solo practice techniques
   - Partner practice formats
   - Mock competition setup

5. **Mental Preparation**
   - Competition day strategies
   - Handling unexpected questions
   - Recovering from mistakes

## Output Format
Please provide resources in this table format:

| Link | Topic | Type | Difficulty | Summary |
|------|-------|------|------------|---------|
| [Full URL] | [Specific topic] | [Article/Video/Guide/PDF] | [Beginner/Intermediate/Advanced] | [2-3 sentence summary of what this resource covers] |

## Requirements
- Prefer free resources (note if paid)
- Include mix of formats: articles, videos, official DECA materials, practice exercises
- Prioritize recent/updated content (2023-2026)
- Include at least 15-20 resources total
- Must be directly applicable to DECA competition preparation
```

**Step 2: Create interview resources prompt**

```markdown
# Deep Research Prompt: Job Interview Resources

## Objective
Find high-quality, actionable resources for job interview preparation across industries. Focus on behavioral interviews, technical preparation, and interview-specific communication skills.

## Topics to Research
1. **Behavioral Interview Techniques**
   - STAR method mastery
   - CAR (Challenge-Action-Result) framework
   - Handling "Tell me about a time when..." questions
   - Weakness questions strategy

2. **Industry-Specific Preparation**
   - Finance/Banking interviews
   - Consulting case interviews
   - Technical/Engineering interviews
   - General/Cross-industry preparation

3. **Communication Skills**
   - Concise answer structuring
   - Active listening in interviews
   - Asking good questions to interviewers
   - Following up professionally

4. **Common Interview Mistakes**
   - Red flags to avoid
   - Body language errors
   - Answer length and rambling
   - Preparation gaps

5. **Practical Preparation**
   - Research techniques (company, role, interviewer)
   - Mock interview best practices
   - Day-of preparation checklist

## Output Format
Please provide resources in this table format:

| Link | Topic | Type | Difficulty | Summary |
|------|-------|------|------------|---------|
| [Full URL] | [Specific topic] | [Article/Video/Guide/Course] | [Beginner/Intermediate/Advanced] | [2-3 sentence summary of what this resource covers] |

## Requirements
- Prefer free resources (note if paid)
- Include mix of formats: articles, videos, interactive tools, practice platforms
- Prioritize recent/updated content (2023-2026)
- Include at least 15-20 resources total
- Must be directly applicable to interview preparation
```

**Step 3: Create general presentation skills prompt**

```markdown
# Deep Research Prompt: General Presentation Skills Resources

## Objective
Find high-quality, actionable resources for improving general presentation and public speaking skills. Focus on techniques applicable across contexts (interviews, competitions, professional settings).

## Topics to Research
1. **Vocal Delivery**
   - Vocal variety and pacing
   - Eliminating filler words (um, uh, like)
   - Volume and projection
   - Pausing for impact

2. **Body Language**
   - Eye contact techniques
   - Hand gestures
   - Posture and movement
   - Managing nervous habits

3. **Content Structure**
   - Opening hooks
   - Organizing ideas clearly
   - Transitions between points
   - Memorable closings

4. **Managing Nerves**
   - Pre-presentation anxiety techniques
   - Breathing exercises
   - Reframing nervousness
   - Recovery from mistakes

5. **Handling Q&A**
   - Buying time to think
   - Structuring impromptu answers
   - Handling difficult questions
   - Admitting when you don't know

6. **Practice Methods**
   - Recording and self-review
   - Progressive exposure
   - Feedback incorporation

## Output Format
Please provide resources in this table format:

| Link | Topic | Type | Difficulty | Summary |
|------|-------|------|------------|---------|
| [Full URL] | [Specific topic] | [Article/Video/Guide/Exercise] | [Beginner/Intermediate/Advanced] | [2-3 sentence summary of what this resource covers] |

## Requirements
- Prefer free resources (note if paid)
- Include mix of formats: articles, videos, TED talks, exercises, apps
- Prioritize recent/updated content (2023-2026)
- Include at least 15-20 resources total
- Focus on practical, actionable techniques
```

**Step 4: Commit**

```bash
git add docs/research-prompts/
git commit -m "docs: add deep research prompts for resources

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 19: Backend Tests

**Files:**
- Create: `backend/src/__tests__/improvements.test.ts`

**Step 1: Write tests for the improvements endpoints**

```typescript
import request from 'supertest';
import { app } from '../app';

// Mock auth middleware for tests
jest.mock('../middleware/auth', () => ({
  authMiddleware: (req: any, _res: any, next: any) => {
    req.user = { id: 'test-user-id' };
    next();
  },
}));

describe('Improvements API', () => {
  describe('GET /v1/improvements/analysis', () => {
    it('should return analysis response structure', async () => {
      const response = await request(app)
        .get('/v1/improvements/analysis')
        .expect(200);

      expect(response.body).toHaveProperty('deca');
      expect(response.body).toHaveProperty('interview');
      expect(response.body).toHaveProperty('minimumSessionsRequired');
    });
  });

  describe('POST /v1/improvements/analysis/refresh', () => {
    it('should reject invalid mode', async () => {
      const response = await request(app)
        .post('/v1/improvements/analysis/refresh')
        .send({ mode: 'invalid' })
        .expect(400);

      expect(response.body.error).toBe('Invalid request');
    });
  });

  describe('POST /v1/improvements/chat', () => {
    it('should reject missing topicId for topic chats', async () => {
      const response = await request(app)
        .post('/v1/improvements/chat')
        .send({ mode: 'deca', chatType: 'topic' })
        .expect(400);

      expect(response.body.error).toBe('topicId required for topic chats');
    });

    it('should reject messages over character limit', async () => {
      const response = await request(app)
        .post('/v1/improvements/chat')
        .send({
          mode: 'deca',
          chatType: 'plan',
          message: 'a'.repeat(1501),
        })
        .expect(400);

      expect(response.body.error).toBe('Invalid request');
    });
  });
});
```

**Step 2: Run tests**

```bash
cd backend && npm test
```

Expected: Tests pass (some may need mocking adjustments based on actual test setup)

**Step 3: Commit**

```bash
git add backend/src/__tests__/improvements.test.ts
git commit -m "test: add improvements API tests

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Task 20: Final Integration Test

**Step 1: Start the dev servers**

```bash
./scripts/dev
```

**Step 2: Manual testing checklist**

- [ ] Navigate to `/app/improvements` - should show empty state if < 3 sessions
- [ ] Complete 3+ practice sessions in one mode
- [ ] Revisit improvements page - should show loading skeleton, then analysis
- [ ] Click on an improvement card - should open topic chat
- [ ] Send messages in topic chat
- [ ] Click "Start New" - should reset chat
- [ ] Go back, click "Create Improvement Plan"
- [ ] Verify plan chat opens and generates plan
- [ ] Check mode toggle appears if both modes have data
- [ ] Verify refresh banner appears after new session
- [ ] Check resources section displays

**Step 3: Commit any fixes**

```bash
git add -A
git commit -m "fix: integration fixes from testing

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Summary

This plan implements the full improvements feature:

1. **Database**: Single `improvements` table for all data types
2. **Backend**: Analysis generation, caching, and chat endpoints
3. **AI Pipeline**: Flash 2.0 summarization → 3.0 Flash Preview aggregation
4. **Frontend**: Main page, topic chats, plan chats, resources section
5. **Navigation**: Added to sidebar and dashboard

**V2 items** (not included):
- AI recommending specific resources in chat
- Progress tracking over time
