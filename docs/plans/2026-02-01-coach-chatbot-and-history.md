# Coach Chatbot & History Page Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Transform one-shot coach notes into a conversational chatbot that users can continue chatting with, accessible via a new History page with modal-based conversation view.

**Architecture:**
- Expand `llm_coach_notes` table with `messages` JSONB array, `transcript_context` JSONB (structured extraction), `message_summary` JSONB, and `expires_at` timestamp
- Add new API endpoints: `POST /v1/coach-chat` for conversation, `GET /v1/coach-history` for listing, `GET /v1/coach-conversation/:sessionId` for full conversation
- Modify existing `POST /v1/coach-notes` to also generate and return `transcript_context`
- Implement summarize-and-slide token optimization after every 5 messages
- Create History page (`/app/history`) with navbar integration and modal-based conversation view
- Integrate inline chat interface on transcript page post-session

**Tech Stack:** TypeScript (backend), Next.js 14 App Router (frontend), Supabase (Postgres), Gemini 2.0 Flash (LLM), Zod (validation)

**Key Constraints:**
- Max 10 messages per conversation (configurable for tiers)
- Max 1000 characters per user message
- Max 3500 tokens for transcript_context
- Conversations expire after 1 month
- Soft guardrails via system prompt (keep conversations on-topic)

---

## Task 1: Database Migration - Expand llm_coach_notes Table

**Files:**
- Create: `backend/supabase/migrations/20260201120000_coach_chat_expansion.sql`

**Step 1: Create the migration file**

Create `backend/supabase/migrations/20260201120000_coach_chat_expansion.sql`:

```sql
-- Coach Chat Expansion: Add conversation support to llm_coach_notes

-- Add new columns for chat functionality
ALTER TABLE public.llm_coach_notes
ADD COLUMN IF NOT EXISTS messages JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS transcript_context JSONB,
ADD COLUMN IF NOT EXISTS message_summary JSONB,
ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ DEFAULT (now() + interval '1 month');

-- Add index for efficient expiration cleanup
CREATE INDEX IF NOT EXISTS idx_coach_notes_expires_at
ON public.llm_coach_notes (expires_at);

-- Add update policy for chat messages (users need to update their own notes)
DROP POLICY IF EXISTS "llm_coach_notes_update_own" ON public.llm_coach_notes;
CREATE POLICY "llm_coach_notes_update_own"
ON public.llm_coach_notes
FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Comment on new columns
COMMENT ON COLUMN public.llm_coach_notes.messages IS 'Array of chat messages: [{role, content, created_at}, ...]';
COMMENT ON COLUMN public.llm_coach_notes.transcript_context IS 'Structured extraction from transcript for context in follow-up chats';
COMMENT ON COLUMN public.llm_coach_notes.message_summary IS 'Summary of older messages for token optimization: {content, covers_through_index}';
COMMENT ON COLUMN public.llm_coach_notes.expires_at IS 'Auto-expiration timestamp, default 1 month from creation';
```

**Step 2: Verify migration syntax**

Run: `cd /Users/harshit/coding/presentpro-web/backend && cat supabase/migrations/20260201120000_coach_chat_expansion.sql`
Expected: File contents displayed without syntax errors

**Step 3: Commit**

```bash
git add backend/supabase/migrations/20260201120000_coach_chat_expansion.sql
git commit -m "$(cat <<'EOF'
feat(db): add chat columns to llm_coach_notes table

Adds messages, transcript_context, message_summary, and expires_at
columns to support conversational coach chatbot feature.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 2: Backend Types - Define Chat and Transcript Context Types

**Files:**
- Create: `backend/src/types/coach.ts`

**Step 1: Create the types file**

Create `backend/src/types/coach.ts`:

```typescript
/**
 * Coach Chat Types
 * Types for the conversational coaching feature
 */

export interface ChatMessage {
  role: 'assistant' | 'user';
  content: string;
  created_at: string; // ISO timestamp
}

export interface TranscriptContext {
  // Overview
  summary: string; // 50 words max
  scenario: string; // The prompt/situation they practiced

  // Content analysis
  keyPoints: string[]; // 3-5 main arguments/points made
  notableQuotes: string[]; // 2-3 verbatim snippets
  structure: string; // How they organized their response

  // Performance
  strengths: string[]; // 2-3 things done well
  identifiedIssues: string[]; // 2-3 areas for improvement
  deliveryNotes: string; // Tone, pacing observations

  // Mode-specific (nullable)
  questionsAsked: string[] | null; // Interview mode - questions responded to
  keyTerminology: string[] | null; // Domain terms used (DECA/technical)

  // Competition-specific (DECA, FBLA, etc.)
  rubricGrading: RubricItem[] | null;
}

export interface RubricItem {
  criteria: string; // e.g., "Knowledge of business concepts"
  score: string; // e.g., "Meets expectations" or "3/5"
  notes: string; // Brief explanation
}

export interface MessageSummary {
  content: string;
  covers_through_index: number; // 0-indexed, which messages this summary covers
}

export interface CoachNoteRow {
  id: string;
  session_id: string;
  user_id: string;
  notes: string;
  messages: ChatMessage[];
  transcript_context: TranscriptContext | null;
  message_summary: MessageSummary | null;
  expires_at: string;
  created_at: string;
}

// Constants (easily configurable for tiers)
export const CHAT_LIMITS = {
  MAX_MESSAGES: 10,
  MAX_MESSAGE_CHARS: 1000,
  SUMMARIZE_AFTER_MESSAGES: 5,
  MAX_TRANSCRIPT_CONTEXT_TOKENS: 3500,
} as const;
```

**Step 2: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npx tsc --noEmit`
Expected: No type errors

**Step 3: Commit**

```bash
git add backend/src/types/coach.ts
git commit -m "$(cat <<'EOF'
feat(types): add coach chat and transcript context types

Defines ChatMessage, TranscriptContext, MessageSummary interfaces
and CHAT_LIMITS constants for the conversational coaching feature.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 3: Backend Prompts - Create Transcript Context Extraction Prompt

**Files:**
- Create: `backend/src/prompts/transcriptContext.ts`

**Step 1: Create the extraction prompt file**

Create `backend/src/prompts/transcriptContext.ts`:

```typescript
/**
 * Transcript Context Extraction Prompt
 * Extracts structured context from a transcript for use in follow-up conversations
 */

import type { PracticeMode, DecaCluster, InterviewCluster } from './index.js';

export interface TranscriptContextExtractionInput {
  transcript: string;
  subject: string;
  mode: PracticeMode;
  decaCluster?: DecaCluster;
  interviewCluster?: InterviewCluster;
  durationSeconds: number;
}

export function buildTranscriptContextPrompt(input: TranscriptContextExtractionInput): string {
  const { transcript, subject, mode, decaCluster, interviewCluster, durationSeconds } = input;

  const isCompetition = mode === 'deca';
  const isInterview = mode === 'jobInterviewPrep';

  const rubricSection = isCompetition ? `
- "rubricGrading": Array of 3-5 rubric items, each with:
  - "criteria": The evaluation criterion (e.g., "Knowledge of business concepts")
  - "score": Rating (e.g., "Exceeds expectations", "Meets expectations", "Needs improvement")
  - "notes": Brief explanation of the rating` : '';

  const interviewSection = isInterview ? `
- "questionsAsked": Array of questions they were responding to (infer from context)` : '';

  const terminologySection = (isCompetition || isInterview) ? `
- "keyTerminology": Array of domain-specific terms they used correctly` : '';

  return `You are extracting structured context from a practice session transcript. This context will be used in follow-up coaching conversations.

SESSION INFO:
- Topic/Subject: ${subject || 'General practice'}
- Mode: ${mode}${decaCluster ? ` (DECA: ${decaCluster})` : ''}${interviewCluster ? ` (Interview: ${interviewCluster})` : ''}
- Duration: ${Math.round(durationSeconds / 60)} minutes

TRANSCRIPT:
${transcript}

---

Extract the following as JSON. Be concise but specific. Total output must stay under 3500 tokens.

{
  "summary": "50-word max overview of what they presented/discussed",
  "scenario": "The specific situation/prompt they were practicing for",
  "keyPoints": ["3-5 main arguments or points they made"],
  "notableQuotes": ["2-3 verbatim snippets worth discussing in follow-up"],
  "structure": "How they organized their response (e.g., 'Started with personal story, listed 3 benefits, weak conclusion')",
  "strengths": ["2-3 things they did well"],
  "identifiedIssues": ["2-3 areas for improvement"],
  "deliveryNotes": "Observations about tone, pacing, confidence (e.g., 'Confident opening, rushed through middle')"${interviewSection}${terminologySection}${rubricSection}
}

Respond ONLY with valid JSON, no markdown code blocks or explanation.`;
}
```

**Step 2: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npx tsc --noEmit`
Expected: No type errors

**Step 3: Commit**

```bash
git add backend/src/prompts/transcriptContext.ts
git commit -m "$(cat <<'EOF'
feat(prompts): add transcript context extraction prompt

Creates structured extraction prompt for generating transcript_context
from user transcripts. Supports mode-specific fields for DECA and interviews.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 4: Backend Prompts - Create Coach Chat System Prompt

**Files:**
- Create: `backend/src/prompts/coachChat.ts`

**Step 1: Create the chat system prompt file**

Create `backend/src/prompts/coachChat.ts`:

```typescript
/**
 * Coach Chat System Prompt
 * System prompt for conversational follow-up with the AI coach
 */

import type { TranscriptContext, MessageSummary } from '../types/coach.js';

export interface CoachChatPromptInput {
  transcriptContext: TranscriptContext;
  initialCoachNotes: string;
  messageSummary: MessageSummary | null;
}

export function buildCoachChatSystemPrompt(input: CoachChatPromptInput): string {
  const { transcriptContext, initialCoachNotes, messageSummary } = input;

  const contextSection = formatTranscriptContext(transcriptContext);
  const summarySection = messageSummary
    ? `\nCONVERSATION SUMMARY (covers earlier messages):\n${messageSummary.content}`
    : '';

  return `You are a presentation and communication coach helping a student improve their skills.

CONTEXT:
You've already provided initial feedback on their practice session. The student is now asking follow-up questions.

YOUR ROLE:
- Clarify your feedback when asked ("What did you mean by...?")
- Provide deeper analysis of specific parts of their performance
- Roleplay as an interviewer/judge if they want to practice more
- Give actionable, specific advice

BOUNDARIES:
- Keep all responses focused on their presentation, speech, or interview performance
- If asked about unrelated topics, gently redirect: "I'm here to help with your presentation skills. Want to revisit [specific aspect of their session]?"
- Don't provide advice on topics outside communication/presentation (no homework help, personal advice, etc.)

STYLE:
- Be encouraging but honest
- Keep responses concise (2-3 paragraphs max unless they ask for detail)
- Use specific examples from their transcript when relevant
- For roleplay, stay in character as the interviewer/judge

---

SESSION CONTEXT:
${contextSection}

YOUR INITIAL FEEDBACK:
${initialCoachNotes}
${summarySection}`;
}

function formatTranscriptContext(ctx: TranscriptContext): string {
  const parts: string[] = [];

  parts.push(`Topic: ${ctx.scenario}`);
  parts.push(`Summary: ${ctx.summary}`);
  parts.push(`Structure: ${ctx.structure}`);
  parts.push(`Delivery: ${ctx.deliveryNotes}`);

  if (ctx.keyPoints.length > 0) {
    parts.push(`Key points made:\n${ctx.keyPoints.map(p => `  - ${p}`).join('\n')}`);
  }

  if (ctx.strengths.length > 0) {
    parts.push(`Strengths:\n${ctx.strengths.map(s => `  - ${s}`).join('\n')}`);
  }

  if (ctx.identifiedIssues.length > 0) {
    parts.push(`Areas for improvement:\n${ctx.identifiedIssues.map(i => `  - ${i}`).join('\n')}`);
  }

  if (ctx.notableQuotes.length > 0) {
    parts.push(`Notable quotes:\n${ctx.notableQuotes.map(q => `  - "${q}"`).join('\n')}`);
  }

  if (ctx.questionsAsked && ctx.questionsAsked.length > 0) {
    parts.push(`Questions responded to:\n${ctx.questionsAsked.map(q => `  - ${q}`).join('\n')}`);
  }

  if (ctx.keyTerminology && ctx.keyTerminology.length > 0) {
    parts.push(`Key terminology used: ${ctx.keyTerminology.join(', ')}`);
  }

  if (ctx.rubricGrading && ctx.rubricGrading.length > 0) {
    parts.push(`Rubric assessment:\n${ctx.rubricGrading.map(r => `  - ${r.criteria}: ${r.score} - ${r.notes}`).join('\n')}`);
  }

  return parts.join('\n\n');
}
```

**Step 2: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npx tsc --noEmit`
Expected: No type errors

**Step 3: Commit**

```bash
git add backend/src/prompts/coachChat.ts
git commit -m "$(cat <<'EOF'
feat(prompts): add coach chat system prompt

Creates system prompt builder for follow-up conversations with soft
guardrails to keep discussions on-topic. Includes transcript context
and initial feedback in the prompt.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 5: Backend - Modify Coach Notes Endpoint to Generate Transcript Context

**Files:**
- Modify: `backend/src/routes/coach.ts`

**Step 1: Read the current coach.ts file**

Already read above. The file is at `backend/src/routes/coach.ts`.

**Step 2: Update coach.ts to generate transcript context**

Modify `backend/src/routes/coach.ts` to add transcript context generation:

```typescript
import { Router } from 'express';
import { z } from 'zod';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { env } from '../env.js';
import { authMiddleware } from '../middleware/auth.js';
import { coachLimiter } from '../middleware/rateLimit.js';
import { buildCoachPrompt, type PracticeMode, type DecaCluster, type InterviewCluster } from '../prompts/index.js';
import { buildTranscriptContextPrompt } from '../prompts/transcriptContext.js';
import type { TranscriptContext, ChatMessage } from '../types/coach.js';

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

    // Generate coach notes
    const prompt = buildCoachPrompt({
      mode: (mode as PracticeMode) || 'publicSpeaking',
      decaCluster: decaCluster as DecaCluster | undefined,
      interviewCluster: interviewCluster as InterviewCluster | undefined,
      sessionContext: contextParts.join('\n'),
      subject: subject || '',
      transcript: transcript,
    });

    const notesResult = await model.generateContent(prompt);
    const coachNotes = notesResult.response.text();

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
```

**Step 3: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npx tsc --noEmit`
Expected: No type errors

**Step 4: Commit**

```bash
git add backend/src/routes/coach.ts
git commit -m "$(cat <<'EOF'
feat(api): generate transcript_context alongside coach notes

POST /v1/coach-notes now returns both notes and transcriptContext.
The transcript context is extracted in parallel for use in follow-up
chat conversations.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 6: Backend - Create Coach Chat Endpoint

**Files:**
- Create: `backend/src/routes/coachChat.ts`

**Step 1: Create the coach chat route file**

Create `backend/src/routes/coachChat.ts`:

```typescript
import { Router } from 'express';
import { z } from 'zod';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { createClient } from '@supabase/supabase-js';
import { env } from '../env.js';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/auth.js';
import { coachLimiter } from '../middleware/rateLimit.js';
import { buildCoachChatSystemPrompt } from '../prompts/coachChat.js';
import type { ChatMessage, CoachNoteRow, MessageSummary, TranscriptContext, CHAT_LIMITS } from '../types/coach.js';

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
    const supabase = createClient(e.SUPABASE_URL, e.SUPABASE_SECRET_KEY);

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

    // Add new user message
    conversationHistory.push({
      role: 'user',
      parts: [{ text: message }],
    });

    // Call LLM
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: e.GEMINI_COACH_MODEL ?? 'gemini-2.0-flash',
      systemInstruction: systemPrompt,
    });

    const chat = model.startChat({ history: conversationHistory.slice(0, -1) });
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
      .eq('id', coachNote.id);

    if (updateError) {
      console.error('[CoachChat] Failed to save messages:', updateError);
      // Still return the reply even if save fails
    }

    res.json({
      reply,
      messageCount: updatedMessages.length,
      limitReached: updatedMessages.length >= LIMITS.MAX_MESSAGES,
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
```

**Step 2: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npx tsc --noEmit`
Expected: No type errors

**Step 3: Commit**

```bash
git add backend/src/routes/coachChat.ts
git commit -m "$(cat <<'EOF'
feat(api): add POST /v1/coach-chat endpoint

Implements conversational follow-up with AI coach. Features:
- Message limit enforcement (10 max)
- Character limit validation (1000 max)
- Summarize-and-slide token optimization after 5 messages
- Persists conversation to llm_coach_notes table

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 7: Backend - Create Coach History Endpoints

**Files:**
- Create: `backend/src/routes/coachHistory.ts`

**Step 1: Create the history routes file**

Create `backend/src/routes/coachHistory.ts`:

```typescript
import { Router } from 'express';
import { z } from 'zod';
import { createClient } from '@supabase/supabase-js';
import { env } from '../env.js';
import { authMiddleware, type AuthenticatedRequest } from '../middleware/auth.js';
import type { CoachNoteRow } from '../types/coach.js';

export const coachHistoryRouter = Router();

const HistoryQuerySchema = z.object({
  limit: z.coerce.number().min(1).max(50).default(20),
  offset: z.coerce.number().min(0).default(0),
});

// GET /v1/coach-history - List all conversations
coachHistoryRouter.get('/', authMiddleware, async (req, res, next) => {
  try {
    const e = env();
    const userId = (req as AuthenticatedRequest).user.id;

    const parsed = HistoryQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid query parameters', details: parsed.error.issues });
      return;
    }

    const { limit, offset } = parsed.data;

    const supabase = createClient(e.SUPABASE_URL, e.SUPABASE_SECRET_KEY);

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

// GET /v1/coach-conversation/:sessionId - Get full conversation
coachHistoryRouter.get('/:sessionId', authMiddleware, async (req, res, next) => {
  try {
    const e = env();
    const userId = (req as AuthenticatedRequest).user.id;
    const { sessionId } = req.params;

    if (!sessionId || !z.string().uuid().safeParse(sessionId).success) {
      res.status(400).json({ error: 'Invalid session ID' });
      return;
    }

    const supabase = createClient(e.SUPABASE_URL, e.SUPABASE_SECRET_KEY);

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
      limitReached: messages.length >= 10,
      expiresAt: note.expires_at,
    });
  } catch (error) {
    console.error('[CoachHistory] Error:', error);
    next(error);
  }
});
```

**Step 2: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npx tsc --noEmit`
Expected: No type errors

**Step 3: Commit**

```bash
git add backend/src/routes/coachHistory.ts
git commit -m "$(cat <<'EOF'
feat(api): add coach history endpoints

GET /v1/coach-history - List all conversations with metadata
GET /v1/coach-conversation/:sessionId - Get full conversation

Includes pagination, expiration filtering, and session metadata.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 8: Backend - Mount New Routes

**Files:**
- Modify: `backend/src/routes/index.ts`

**Step 1: Read the current routes/index.ts**

Run: `cat /Users/harshit/coding/presentpro-web/backend/src/routes/index.ts`

**Step 2: Add new route imports and mounting**

Add to `backend/src/routes/index.ts`:

```typescript
// Add imports at top
import { coachChatRouter } from './coachChat.js';
import { coachHistoryRouter } from './coachHistory.js';

// Add route mounting (after existing v1Router.use lines)
v1Router.use('/coach-chat', coachChatRouter);
v1Router.use('/coach-history', coachHistoryRouter);
v1Router.use('/coach-conversation', coachHistoryRouter);
```

**Step 3: Verify build succeeds**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm run build`
Expected: Build completes without errors

**Step 4: Commit**

```bash
git add backend/src/routes/index.ts
git commit -m "$(cat <<'EOF'
feat(api): mount coach chat and history routes

Adds /v1/coach-chat, /v1/coach-history, and /v1/coach-conversation
endpoints to the API router.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 9: Backend Tests - Coach Chat Endpoint Tests

**Files:**
- Create: `backend/src/routes/__tests__/coachChat.test.ts`

**Step 1: Create the test file**

Create `backend/src/routes/__tests__/coachChat.test.ts`:

```typescript
import { describe, it, expect, jest, beforeEach, beforeAll } from '@jest/globals';
import request from 'supertest';
import express from 'express';

// Mock dependencies
jest.unstable_mockModule('../../middleware/auth.js', () => ({
  authMiddleware: jest.fn((req: any, _res: any, next: any) => {
    req.user = { id: 'test-user-id' };
    next();
  }),
}));

jest.unstable_mockModule('../../middleware/rateLimit.js', () => ({
  coachLimiter: jest.fn((_req: any, _res: any, next: any) => next()),
}));

jest.unstable_mockModule('../../env.js', () => ({
  env: () => ({
    GEMINI_API_KEY: 'test-key',
    GEMINI_COACH_MODEL: 'gemini-2.0-flash',
    SUPABASE_URL: 'https://test.supabase.co',
    SUPABASE_SECRET_KEY: 'test-secret',
  }),
}));

const mockSupabaseFrom = jest.fn();
jest.unstable_mockModule('@supabase/supabase-js', () => ({
  createClient: () => ({
    from: mockSupabaseFrom,
  }),
}));

jest.unstable_mockModule('@google/generative-ai', () => ({
  GoogleGenerativeAI: jest.fn().mockImplementation(() => ({
    getGenerativeModel: () => ({
      startChat: () => ({
        sendMessage: async () => ({
          response: { text: () => 'Test coach reply' },
        }),
      }),
    }),
  })),
}));

const { coachChatRouter } = await import('../coachChat.js');
const { errorHandler } = await import('../../middleware/errorHandler.js');

describe('Coach Chat Routes', () => {
  let app: express.Express;

  beforeAll(() => {
    app = express();
    app.use(express.json());
    app.use('/v1/coach-chat', coachChatRouter);
    app.use(errorHandler);
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /v1/coach-chat', () => {
    it('returns 400 for invalid session ID', async () => {
      const res = await request(app)
        .post('/v1/coach-chat')
        .send({ sessionId: 'not-a-uuid', message: 'Hello' });

      expect(res.status).toBe(400);
    });

    it('returns 400 for message exceeding character limit', async () => {
      const res = await request(app)
        .post('/v1/coach-chat')
        .send({
          sessionId: '123e4567-e89b-12d3-a456-426614174000',
          message: 'a'.repeat(1001),
        });

      expect(res.status).toBe(400);
    });

    it('returns 404 when coach notes not found', async () => {
      mockSupabaseFrom.mockReturnValue({
        select: () => ({
          eq: () => ({
            eq: () => ({
              single: async () => ({ data: null, error: { message: 'Not found' } }),
            }),
          }),
        }),
      });

      const res = await request(app)
        .post('/v1/coach-chat')
        .send({
          sessionId: '123e4567-e89b-12d3-a456-426614174000',
          message: 'Hello coach',
        });

      expect(res.status).toBe(404);
    });

    it('returns 400 when message limit reached', async () => {
      mockSupabaseFrom.mockReturnValue({
        select: () => ({
          eq: () => ({
            eq: () => ({
              single: async () => ({
                data: {
                  id: 'note-id',
                  messages: Array(10).fill({ role: 'user', content: 'test', created_at: new Date().toISOString() }),
                  transcript_context: { summary: 'test' },
                  notes: 'Initial notes',
                },
                error: null,
              }),
            }),
          }),
        }),
      });

      const res = await request(app)
        .post('/v1/coach-chat')
        .send({
          sessionId: '123e4567-e89b-12d3-a456-426614174000',
          message: 'Hello coach',
        });

      expect(res.status).toBe(400);
      expect(res.body.limitReached).toBe(true);
    });
  });
});
```

**Step 2: Run the tests**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test -- --testPathPattern=coachChat`
Expected: All tests pass

**Step 3: Commit**

```bash
git add backend/src/routes/__tests__/coachChat.test.ts
git commit -m "$(cat <<'EOF'
test(api): add coach chat endpoint tests

Tests validation, 404 handling, and message limit enforcement.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 10: Frontend Types - Add Chat Types

**Files:**
- Modify: `frontend/src/lib/types/profile.ts` or create `frontend/src/lib/types/coach.ts`

**Step 1: Create frontend coach types file**

Create `frontend/src/lib/types/coach.ts`:

```typescript
/**
 * Coach Chat Types (Frontend)
 */

export interface ChatMessage {
  role: 'assistant' | 'user';
  content: string;
  created_at: string;
}

export interface TranscriptContext {
  summary: string;
  scenario: string;
  keyPoints: string[];
  notableQuotes: string[];
  structure: string;
  strengths: string[];
  identifiedIssues: string[];
  deliveryNotes: string;
  questionsAsked: string[] | null;
  keyTerminology: string[] | null;
  rubricGrading: {
    criteria: string;
    score: string;
    notes: string;
  }[] | null;
}

export interface ConversationListItem {
  sessionId: string;
  title: string;
  mode: string;
  cluster: string | null;
  date: string;
  durationSeconds: number;
  messageCount: number;
  coachSnippet: string;
  expiresAt: string;
}

export interface FullConversation {
  sessionId: string;
  title: string;
  mode: string;
  cluster: string | null;
  date: string;
  durationSeconds: number;
  notes: string;
  messages: ChatMessage[];
  messageCount: number;
  limitReached: boolean;
  expiresAt: string;
}

export interface ChatResponse {
  reply: string;
  messageCount: number;
  limitReached: boolean;
}

export interface CoachNotesResponse {
  notes: string;
  transcriptContext: TranscriptContext | null;
}

export const CHAT_LIMITS = {
  MAX_MESSAGES: 10,
  MAX_MESSAGE_CHARS: 1000,
} as const;
```

**Step 2: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npx tsc --noEmit`
Expected: No type errors

**Step 3: Commit**

```bash
git add frontend/src/lib/types/coach.ts
git commit -m "$(cat <<'EOF'
feat(types): add frontend coach chat types

Defines ChatMessage, ConversationListItem, FullConversation, and
ChatResponse types for the conversational coaching feature.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 11: Frontend API - Add Chat and History API Functions

**Files:**
- Modify: `frontend/src/lib/services/api.ts`

**Step 1: Read the current api.ts file**

Run: `cat /Users/harshit/coding/presentpro-web/frontend/src/lib/services/api.ts`

**Step 2: Add new API functions**

Add to `frontend/src/lib/services/api.ts`:

```typescript
import type {
  ChatResponse,
  ConversationListItem,
  FullConversation,
  CoachNotesResponse,
} from '../types/coach';

// Update existing getCoachNotes return type
export async function getCoachNotes(request: CoachNotesRequest): Promise<CoachNotesResponse> {
  // ... existing implementation, response now includes transcriptContext
}

// Send a chat message
export async function sendCoachMessage(
  sessionId: string,
  message: string
): Promise<ChatResponse> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/coach-chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify({ sessionId, message }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(error.error || 'Failed to send message');
  }

  return response.json();
}

// Get conversation history list
export async function getCoachHistory(
  limit = 20,
  offset = 0
): Promise<{ conversations: ConversationListItem[]; total: number }> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(
    `${API_BASE_URL}/v1/coach-history?limit=${limit}&offset=${offset}`,
    {
      headers: authHeaders,
    }
  );

  if (!response.ok) {
    throw new Error('Failed to fetch history');
  }

  return response.json();
}

// Get full conversation for a session
export async function getCoachConversation(sessionId: string): Promise<FullConversation> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/coach-conversation/${sessionId}`, {
    headers: authHeaders,
  });

  if (!response.ok) {
    if (response.status === 410) {
      throw new Error('This conversation has expired');
    }
    throw new Error('Failed to fetch conversation');
  }

  return response.json();
}
```

**Step 3: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npx tsc --noEmit`
Expected: No type errors

**Step 4: Commit**

```bash
git add frontend/src/lib/services/api.ts
git commit -m "$(cat <<'EOF'
feat(api): add coach chat and history API functions

Adds sendCoachMessage, getCoachHistory, and getCoachConversation
functions for the conversational coaching feature.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 12: Frontend Component - Create ChatInterface Component

**Files:**
- Create: `frontend/src/components/coach/ChatInterface.tsx`
- Create: `frontend/src/components/coach/ChatInterface.module.css`

**Step 1: Create the component directory**

Run: `mkdir -p /Users/harshit/coding/presentpro-web/frontend/src/components/coach`

**Step 2: Create the ChatInterface component**

Create `frontend/src/components/coach/ChatInterface.tsx`:

```typescript
"use client";

import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import type { ChatMessage } from "@/lib/types/coach";
import { sendCoachMessage } from "@/lib/services/api";
import { CHAT_LIMITS } from "@/lib/types/coach";
import styles from "./ChatInterface.module.css";

interface ChatInterfaceProps {
  sessionId: string;
  initialNotes: string;
  initialMessages?: ChatMessage[];
  initialMessageCount?: number;
  initialLimitReached?: boolean;
  expiresAt?: string;
  onMessageSent?: (messages: ChatMessage[]) => void;
}

export function ChatInterface({
  sessionId,
  initialNotes,
  initialMessages = [],
  initialMessageCount = 0,
  initialLimitReached = false,
  expiresAt,
  onMessageSent,
}: ChatInterfaceProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [messageCount, setMessageCount] = useState(initialMessageCount);
  const [limitReached, setLimitReached] = useState(initialLimitReached);
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim() || isLoading || limitReached) return;

    const userMessage = inputValue.trim();
    if (userMessage.length > CHAT_LIMITS.MAX_MESSAGE_CHARS) {
      setError(`Message must be under ${CHAT_LIMITS.MAX_MESSAGE_CHARS} characters`);
      return;
    }

    setInputValue("");
    setError(null);
    setIsLoading(true);

    // Optimistically add user message
    const tempUserMessage: ChatMessage = {
      role: "user",
      content: userMessage,
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMessage]);

    try {
      const response = await sendCoachMessage(sessionId, userMessage);

      const assistantMessage: ChatMessage = {
        role: "assistant",
        content: response.reply,
        created_at: new Date().toISOString(),
      };

      setMessages((prev) => [...prev, assistantMessage]);
      setMessageCount(response.messageCount);
      setLimitReached(response.limitReached);

      if (onMessageSent) {
        onMessageSent([...messages, tempUserMessage, assistantMessage]);
      }
    } catch (err) {
      // Remove optimistic message on error
      setMessages((prev) => prev.slice(0, -1));
      setError(err instanceof Error ? err.message : "Failed to send message");
    } finally {
      setIsLoading(false);
    }
  };

  const daysUntilExpiry = expiresAt
    ? Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
    : null;

  return (
    <div className={styles.container}>
      <div className={styles.messagesContainer}>
        {/* Initial coach notes as first message */}
        <div className={styles.message} data-role="assistant">
          <div className={styles.messageAvatar}>AI</div>
          <div className={styles.messageContent}>
            <ReactMarkdown>{initialNotes}</ReactMarkdown>
          </div>
        </div>

        {/* Chat messages */}
        {messages.map((message, index) => (
          <div key={index} className={styles.message} data-role={message.role}>
            <div className={styles.messageAvatar}>
              {message.role === "assistant" ? "AI" : "You"}
            </div>
            <div className={styles.messageContent}>
              {message.role === "assistant" ? (
                <ReactMarkdown>{message.content}</ReactMarkdown>
              ) : (
                <p>{message.content}</p>
              )}
            </div>
          </div>
        ))}

        {isLoading && (
          <div className={styles.message} data-role="assistant">
            <div className={styles.messageAvatar}>AI</div>
            <div className={styles.messageContent}>
              <div className={styles.typing}>
                <span></span>
                <span></span>
                <span></span>
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      <div className={styles.inputArea}>
        {error && <div className={styles.error}>{error}</div>}

        <form onSubmit={handleSubmit} className={styles.inputForm}>
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder={limitReached ? "Conversation limit reached" : "Type a follow-up question..."}
            disabled={isLoading || limitReached}
            maxLength={CHAT_LIMITS.MAX_MESSAGE_CHARS}
            className={styles.input}
          />
          <button
            type="submit"
            disabled={!inputValue.trim() || isLoading || limitReached}
            className={styles.sendButton}
          >
            Send
          </button>
        </form>

        <div className={styles.meta}>
          <span>
            {messageCount}/{CHAT_LIMITS.MAX_MESSAGES} messages
          </span>
          {daysUntilExpiry !== null && (
            <span>Expires in {daysUntilExpiry} days</span>
          )}
        </div>
      </div>
    </div>
  );
}
```

**Step 3: Create the CSS module**

Create `frontend/src/components/coach/ChatInterface.module.css`:

```css
.container {
  display: flex;
  flex-direction: column;
  height: 100%;
  max-height: 600px;
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  background: var(--surface);
  overflow: hidden;
}

.messagesContainer {
  flex: 1;
  overflow-y: auto;
  padding: 1rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.message {
  display: flex;
  gap: 0.75rem;
  max-width: 85%;
}

.message[data-role="user"] {
  align-self: flex-end;
  flex-direction: row-reverse;
}

.message[data-role="assistant"] {
  align-self: flex-start;
}

.messageAvatar {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: var(--muted);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 1rem;
}

.messageContent {
  padding: 0.75rem 1rem;
  border-radius: var(--radius-md);
  line-height: 1.5;
}

.message[data-role="assistant"] .messageContent {
  background: var(--muted);
  color: var(--foreground);
}

.message[data-role="user"] .messageContent {
  background: var(--primary);
  color: var(--primary-foreground);
}

.messageContent p {
  margin: 0;
}

.messageContent p + p {
  margin-top: 0.5rem;
}

.typing {
  display: flex;
  gap: 4px;
  padding: 4px 0;
}

.typing span {
  width: 8px;
  height: 8px;
  background: var(--muted-foreground);
  border-radius: 50%;
  animation: typing 1.4s infinite ease-in-out;
}

.typing span:nth-child(2) {
  animation-delay: 0.2s;
}

.typing span:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes typing {
  0%, 80%, 100% {
    transform: scale(0.6);
    opacity: 0.5;
  }
  40% {
    transform: scale(1);
    opacity: 1;
  }
}

.inputArea {
  border-top: 1px solid var(--border);
  padding: 1rem;
  background: var(--background);
}

.error {
  color: var(--destructive);
  font-size: 0.875rem;
  margin-bottom: 0.5rem;
}

.inputForm {
  display: flex;
  gap: 0.5rem;
}

.input {
  flex: 1;
  padding: 0.75rem 1rem;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--foreground);
  font-size: 0.9375rem;
}

.input:focus {
  outline: none;
  border-color: var(--primary);
}

.input:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.sendButton {
  padding: 0.75rem 1.25rem;
  background: var(--primary);
  color: var(--primary-foreground);
  border: none;
  border-radius: var(--radius-md);
  font-weight: 500;
  cursor: pointer;
  transition: opacity 0.2s;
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
  justify-content: space-between;
  margin-top: 0.5rem;
  font-size: 0.8125rem;
  color: var(--muted-foreground);
}
```

**Step 4: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npx tsc --noEmit`
Expected: No type errors

**Step 5: Commit**

```bash
git add frontend/src/components/coach/ChatInterface.tsx frontend/src/components/coach/ChatInterface.module.css
git commit -m "$(cat <<'EOF'
feat(ui): add ChatInterface component

Reusable chat interface for conversational coaching with:
- Message display with markdown support
- Input with character limit
- Loading states and error handling
- Message count and expiration display

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 13: Frontend Component - Create ConversationModal Component

**Files:**
- Create: `frontend/src/components/history/ConversationModal.tsx`
- Create: `frontend/src/components/history/ConversationModal.module.css`

**Step 1: Create the history component directory**

Run: `mkdir -p /Users/harshit/coding/presentpro-web/frontend/src/components/history`

**Step 2: Create the ConversationModal component**

Create `frontend/src/components/history/ConversationModal.tsx`:

```typescript
"use client";

import { useEffect, useState } from "react";
import { ChatInterface } from "@/components/coach/ChatInterface";
import { getCoachConversation } from "@/lib/services/api";
import type { FullConversation } from "@/lib/types/coach";
import styles from "./ConversationModal.module.css";

interface ConversationModalProps {
  sessionId: string;
  onClose: () => void;
}

export function ConversationModal({ sessionId, onClose }: ConversationModalProps) {
  const [conversation, setConversation] = useState<FullConversation | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchConversation = async () => {
      try {
        const data = await getCoachConversation(sessionId);
        setConversation(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load conversation");
      } finally {
        setIsLoading(false);
      }
    };

    fetchConversation();
  }, [sessionId]);

  // Close on escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    return mins > 0 ? `${mins} min` : `${seconds}s`;
  };

  const formatMode = (mode: string) => {
    const modeLabels: Record<string, string> = {
      jobInterviewPrep: "Interview Prep",
      classPresentation: "Class Presentation",
      publicSpeaking: "Public Speaking",
      deca: "DECA",
    };
    return modeLabels[mode] || mode;
  };

  return (
    <div className={styles.overlay} onClick={onClose} role="dialog" aria-modal="true">
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <div className={styles.headerContent}>
            {conversation ? (
              <>
                <h2 className={styles.title}>{conversation.title}</h2>
                <div className={styles.meta}>
                  <span>{formatMode(conversation.mode)}</span>
                  {conversation.cluster && <span>{conversation.cluster}</span>}
                  <span>{formatDate(conversation.date)}</span>
                  <span>{formatDuration(conversation.durationSeconds)}</span>
                </div>
              </>
            ) : (
              <h2 className={styles.title}>Loading...</h2>
            )}
          </div>
          <button className={styles.closeButton} onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className={styles.body}>
          {isLoading && (
            <div className={styles.placeholder}>
              <div className={styles.spinner} />
              <p>Loading conversation...</p>
            </div>
          )}

          {error && (
            <div className={styles.placeholder}>
              <p className={styles.error}>{error}</p>
            </div>
          )}

          {conversation && !isLoading && !error && (
            <ChatInterface
              sessionId={sessionId}
              initialNotes={conversation.notes}
              initialMessages={conversation.messages}
              initialMessageCount={conversation.messageCount}
              initialLimitReached={conversation.limitReached}
              expiresAt={conversation.expiresAt}
            />
          )}
        </div>
      </div>
    </div>
  );
}
```

**Step 3: Create the CSS module**

Create `frontend/src/components/history/ConversationModal.module.css`:

```css
.overlay {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.5);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
  padding: 1rem;
}

.modal {
  width: 100%;
  max-width: 700px;
  max-height: 90vh;
  background: var(--background);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-lg);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid var(--border);
  background: var(--surface);
}

.headerContent {
  flex: 1;
  min-width: 0;
}

.title {
  font-size: 1.125rem;
  font-weight: 600;
  margin: 0;
  color: var(--foreground);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 0.375rem;
  font-size: 0.8125rem;
  color: var(--muted-foreground);
}

.meta span:not(:last-child)::after {
  content: "·";
  margin-left: 0.5rem;
}

.closeButton {
  flex-shrink: 0;
  width: 32px;
  height: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  border-radius: var(--radius-sm);
  color: var(--muted-foreground);
  font-size: 1.5rem;
  cursor: pointer;
  transition: background 0.2s, color 0.2s;
}

.closeButton:hover {
  background: var(--muted);
  color: var(--foreground);
}

.body {
  flex: 1;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.placeholder {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1rem;
  padding: 2rem;
  color: var(--muted-foreground);
}

.spinner {
  width: 32px;
  height: 32px;
  border: 3px solid var(--muted);
  border-top-color: var(--primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.error {
  color: var(--destructive);
}
```

**Step 4: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npx tsc --noEmit`
Expected: No type errors

**Step 5: Commit**

```bash
git add frontend/src/components/history/ConversationModal.tsx frontend/src/components/history/ConversationModal.module.css
git commit -m "$(cat <<'EOF'
feat(ui): add ConversationModal component

Modal overlay for viewing and continuing past coaching conversations.
Includes loading states, error handling, and escape key to close.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 14: Frontend Page - Create History Page

**Files:**
- Create: `frontend/src/app/app/history/page.tsx`
- Create: `frontend/src/app/app/history/history.module.css`

**Step 1: Create the history page**

Create `frontend/src/app/app/history/page.tsx`:

```typescript
"use client";

import { useState, useEffect } from "react";
import { getCoachHistory } from "@/lib/services/api";
import { ConversationModal } from "@/components/history/ConversationModal";
import type { ConversationListItem } from "@/lib/types/coach";
import styles from "./history.module.css";

export default function HistoryPage() {
  const [conversations, setConversations] = useState<ConversationListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const data = await getCoachHistory(20, 0);
        setConversations(data.conversations);
        setTotal(data.total);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load history");
      } finally {
        setIsLoading(false);
      }
    };

    fetchHistory();
  }, []);

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    return mins > 0 ? `${mins} min` : `${seconds}s`;
  };

  const formatMode = (mode: string) => {
    const modeLabels: Record<string, string> = {
      jobInterviewPrep: "Interview Prep",
      classPresentation: "Class Presentation",
      publicSpeaking: "Public Speaking",
      deca: "DECA",
    };
    return modeLabels[mode] || mode;
  };

  const daysUntilExpiry = (expiresAt: string) => {
    return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>Practice History</h1>
        <p className={styles.subtitle}>
          Review and continue your coaching conversations. Conversations expire after 30 days.
        </p>
      </header>

      {isLoading && (
        <div className={styles.placeholder}>
          <div className={styles.spinner} />
          <p>Loading history...</p>
        </div>
      )}

      {error && (
        <div className={styles.placeholder}>
          <p className={styles.error}>{error}</p>
        </div>
      )}

      {!isLoading && !error && conversations.length === 0 && (
        <div className={styles.placeholder}>
          <div className={styles.emptyIcon}>Notes</div>
          <h2>No coaching conversations yet</h2>
          <p>Complete a practice session with AI coaching to see your history here.</p>
        </div>
      )}

      {!isLoading && !error && conversations.length > 0 && (
        <>
          <div className={styles.list}>
            {conversations.map((conv) => (
              <button
                key={conv.sessionId}
                className={styles.card}
                onClick={() => setSelectedSessionId(conv.sessionId)}
              >
                <div className={styles.cardHeader}>
                  <h3 className={styles.cardTitle}>{conv.title}</h3>
                  <span className={styles.badge}>{formatMode(conv.mode)}</span>
                </div>

                <div className={styles.cardMeta}>
                  {conv.cluster && <span>{conv.cluster}</span>}
                  <span>{formatDuration(conv.durationSeconds)}</span>
                  <span>{formatDate(conv.date)}</span>
                  <span>{conv.messageCount} messages</span>
                </div>

                <p className={styles.cardSnippet}>{conv.coachSnippet}</p>

                <div className={styles.cardFooter}>
                  <span className={styles.expiry}>
                    Expires in {daysUntilExpiry(conv.expiresAt)} days
                  </span>
                  {conv.messageCount >= 10 && (
                    <span className={styles.limitBadge}>Limit reached</span>
                  )}
                </div>
              </button>
            ))}
          </div>

          {total > conversations.length && (
            <div className={styles.loadMore}>
              <p className={styles.muted}>
                Showing {conversations.length} of {total} conversations
              </p>
            </div>
          )}
        </>
      )}

      {selectedSessionId && (
        <ConversationModal
          sessionId={selectedSessionId}
          onClose={() => setSelectedSessionId(null)}
        />
      )}
    </div>
  );
}
```

**Step 2: Create the CSS module**

Create `frontend/src/app/app/history/history.module.css`:

```css
.container {
  max-width: 800px;
  margin: 0 auto;
  padding: 2rem 0;
}

.header {
  margin-bottom: 2rem;
}

.title {
  font-family: var(--font-heading);
  font-size: 1.75rem;
  font-weight: 600;
  color: var(--foreground);
  margin: 0 0 0.5rem;
}

.subtitle {
  color: var(--muted-foreground);
  margin: 0;
}

.placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 4rem 2rem;
  text-align: center;
  color: var(--muted-foreground);
}

.spinner {
  width: 32px;
  height: 32px;
  border: 3px solid var(--muted);
  border-top-color: var(--primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
  margin-bottom: 1rem;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}

.emptyIcon {
  font-size: 3rem;
  margin-bottom: 1rem;
}

.error {
  color: var(--destructive);
}

.list {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.card {
  display: block;
  width: 100%;
  padding: 1.25rem;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  text-align: left;
  cursor: pointer;
  transition: border-color 0.2s, box-shadow 0.2s;
}

.card:hover {
  border-color: var(--primary);
  box-shadow: 0 0 0 1px var(--primary);
}

.cardHeader {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  margin-bottom: 0.5rem;
}

.cardTitle {
  font-size: 1rem;
  font-weight: 600;
  color: var(--foreground);
  margin: 0;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.badge {
  flex-shrink: 0;
  padding: 0.25rem 0.625rem;
  background: var(--muted);
  color: var(--muted-foreground);
  font-size: 0.75rem;
  font-weight: 500;
  border-radius: var(--radius-sm);
}

.cardMeta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
  margin-bottom: 0.75rem;
  font-size: 0.8125rem;
  color: var(--muted-foreground);
}

.cardMeta span:not(:last-child)::after {
  content: "·";
  margin-left: 0.375rem;
}

.cardSnippet {
  font-size: 0.875rem;
  color: var(--foreground);
  line-height: 1.5;
  margin: 0 0 0.75rem;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.cardFooter {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.expiry {
  font-size: 0.75rem;
  color: var(--muted-foreground);
}

.limitBadge {
  padding: 0.125rem 0.5rem;
  background: var(--warning-muted, #fef3c7);
  color: var(--warning, #92400e);
  font-size: 0.6875rem;
  font-weight: 500;
  border-radius: var(--radius-sm);
}

.loadMore {
  margin-top: 1.5rem;
  text-align: center;
}

.muted {
  color: var(--muted-foreground);
  font-size: 0.875rem;
}
```

**Step 3: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npx tsc --noEmit`
Expected: No type errors

**Step 4: Commit**

```bash
git add frontend/src/app/app/history/page.tsx frontend/src/app/app/history/history.module.css
git commit -m "$(cat <<'EOF'
feat(ui): add History page

New /app/history page showing all coaching conversations with:
- Rich metadata display (title, mode, cluster, duration, date)
- Coach feedback snippet preview
- Message count and expiration info
- Modal opens on card click

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 15: Frontend - Add History to Navigation

**Files:**
- Modify: `frontend/src/app/app/layout.tsx`

**Step 1: Update the navbar links**

In `frontend/src/app/app/layout.tsx`, update the `navLinks` array:

```typescript
const navLinks = [
  { href: "/app", label: "Dashboard" },
  { href: "/app/self-practice", label: "Self Practice" },
  { href: "/app/drills", label: "Drills" },
  { href: "/app/history", label: "History" },
  { href: "/app/profile", label: "Profile" }
];
```

**Step 2: Verify the app builds**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npm run build`
Expected: Build succeeds

**Step 3: Commit**

```bash
git add frontend/src/app/app/layout.tsx
git commit -m "$(cat <<'EOF'
feat(nav): add History link to app navigation

Adds History page to the main app navbar between Drills and Profile.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 16: Frontend - Integrate Chat on Transcript Page

**Files:**
- Modify: `frontend/src/app/app/self-practice/transcript/page.tsx`

**Step 1: Update the transcript page to use ChatInterface after generating notes**

This is a larger modification. The key changes:

1. Import `ChatInterface` and `TranscriptContext` type
2. Store `transcriptContext` from the API response
3. After saving coach notes, show the `ChatInterface` instead of static notes display
4. Update `trySaveCoachNote` to also save `transcript_context` and initialize `messages`

The transcript page currently shows static notes after generation. We need to:
- Update the save function to include transcript context
- Replace the static notes display with the ChatInterface component
- Pass the saved note data to enable chat

**Key code changes in transcript/page.tsx:**

```typescript
// Add imports
import { ChatInterface } from "@/components/coach/ChatInterface";
import type { TranscriptContext } from "@/lib/types/coach";

// Add state for transcript context
const [transcriptContext, setTranscriptContext] = useState<TranscriptContext | null>(null);

// Update handleGenerateCoachNotes to store transcript context
const handleGenerateCoachNotes = useCallback(async () => {
  // ... existing code ...
  const response = await getCoachNotes({...});
  setCoachNotesState({ status: "complete", notes: response.notes });
  setTranscriptContext(response.transcriptContext || null);
  // ... rest of existing code ...
}, [session, transcriptState]);

// Update trySaveCoachNote to include transcript_context and initialize messages
async function trySaveCoachNote(
  sessionId: string,
  notes: string,
  transcriptContext: TranscriptContext | null
): Promise<SavedCoachNote | null> {
  // ... existing auth checks ...
  const { data, error } = await supabase
    .from("llm_coach_notes")
    .insert({
      session_id: sessionId,
      user_id: user.id,
      notes,
      transcript_context: transcriptContext,
      messages: [],
    })
    .select("id, notes, created_at")
    .single();
  // ... rest of existing code ...
}

// In the render, after notes are saved, show ChatInterface instead of static display
{coachSaveState.status === "saved" && savedCoachNote && transcriptContext && (
  <ChatInterface
    sessionId={session.sessionId}
    initialNotes={savedCoachNote.notes}
    initialMessages={[]}
    initialMessageCount={0}
    initialLimitReached={false}
  />
)}
```

**Step 2: Verify the app builds**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npm run build`
Expected: Build succeeds

**Step 3: Commit**

```bash
git add frontend/src/app/app/self-practice/transcript/page.tsx
git commit -m "$(cat <<'EOF'
feat(ui): integrate ChatInterface on transcript page

After saving coach notes, displays the ChatInterface component
allowing users to continue chatting with the AI coach immediately.
Saves transcript_context alongside notes for follow-up context.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 17: Database Cleanup - Add Scheduled Expiration Job

**Files:**
- Create: `backend/supabase/migrations/20260201130000_coach_notes_cleanup_cron.sql`

**Step 1: Create the cron job migration**

Create `backend/supabase/migrations/20260201130000_coach_notes_cleanup_cron.sql`:

```sql
-- Enable pg_cron extension if not already enabled
-- Note: This requires the pg_cron extension to be enabled in your Supabase project
-- Go to Database > Extensions in Supabase dashboard and enable pg_cron

-- Schedule daily cleanup of expired coach notes at 3 AM UTC
SELECT cron.schedule(
  'cleanup-expired-coach-notes',
  '0 3 * * *',
  $$DELETE FROM public.llm_coach_notes WHERE expires_at < NOW()$$
);

-- Add comment for documentation
COMMENT ON FUNCTION cron.schedule IS 'Scheduled job to clean up expired coach notes daily at 3 AM UTC';
```

**Step 2: Document the manual step**

Note: pg_cron must be enabled in Supabase dashboard before running this migration.

**Step 3: Commit**

```bash
git add backend/supabase/migrations/20260201130000_coach_notes_cleanup_cron.sql
git commit -m "$(cat <<'EOF'
feat(db): add scheduled cleanup for expired coach notes

Adds pg_cron job to delete expired conversations daily at 3 AM UTC.
Note: Requires pg_cron extension enabled in Supabase dashboard.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 18: Final Integration Testing

**Files:**
- None (manual testing)

**Step 1: Run the backend**

Run: `cd /Users/harshit/coding/presentpro-web && ./scripts/dev`
Expected: Both frontend and backend start without errors

**Step 2: Test the flow manually**

1. Complete a practice session
2. Generate coach notes → verify transcript context is returned
3. Save notes → verify ChatInterface appears
4. Send a follow-up message → verify response received
5. Navigate to History page → verify conversation appears
6. Click conversation card → verify modal opens with full chat
7. Continue chatting in modal → verify messages persist

**Step 3: Run linting**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npm run lint`
Expected: No lint errors

**Step 4: Final commit**

```bash
git add -A
git commit -m "$(cat <<'EOF'
chore: final cleanup and integration verification

Verified full coach chatbot flow works end-to-end:
- Coach notes generation with transcript context
- Inline chat on transcript page
- History page with conversation list
- Modal-based conversation continuation
- Message limits and token optimization

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Summary

This plan implements a conversational coaching feature with:

1. **Database expansion** — New columns on `llm_coach_notes` for messages, transcript context, summaries, and expiration
2. **Backend APIs** — Modified coach notes endpoint + new chat and history endpoints
3. **Token optimization** — Summarize-and-slide after 5 messages
4. **Frontend components** — Reusable ChatInterface and ConversationModal
5. **History page** — New `/app/history` with navbar integration
6. **Transcript page integration** — Inline chat after generating notes
7. **Automatic cleanup** — pg_cron job for expired conversations

All tasks follow TDD principles where applicable, with frequent commits for easy rollback.
