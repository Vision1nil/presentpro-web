# Coach Feedback Refactor Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Refactor coach feedback to be shorter (300 words) with expandable sentences, suggested questions, rolling window chat summarization, and LLM tools for transcript/domain knowledge retrieval.

**Architecture:** Initial feedback returns structured JSON with feedback, expandable sentences, and suggested questions. Chat uses rolling window (keep last 5 messages, summarize every 5). Chat LLM has hidden tools to fetch full transcript, search transcript, and get domain knowledge. Retire class presentation and public speaking modes.

**Tech Stack:** Next.js 14, Express, TypeScript, Gemini API (with function calling), Supabase

---

## Task 1: Update Type Definitions

**Files:**
- Modify: `backend/src/types/coach.ts:59-64`
- Modify: `frontend/src/lib/types/coach.ts:67-70`

**Step 1: Update backend CHAT_LIMITS**

In `backend/src/types/coach.ts`, replace lines 59-64:

```typescript
export const CHAT_LIMITS = {
  MAX_MESSAGES: 30,
  MAX_MESSAGE_CHARS: 1300,
  MAX_MESSAGE_WORDS: 200,
  MAX_LLM_RESPONSE_WORDS: 200,
  ROLLING_WINDOW_SIZE: 5,
  SUMMARIZE_EVERY: 5,
  MAX_TRANSCRIPT_CONTEXT_TOKENS: 3500,
};
```

**Step 2: Add new response types to backend**

In `backend/src/types/coach.ts`, add after line 56:

```typescript
export interface ExpandableSentence {
  text: string;
  topic: string;
}

export interface CoachFeedbackResponse {
  feedback: string;
  expandableSentences: ExpandableSentence[];
  suggestedQuestions: string[];
  transcriptContext: TranscriptContext | null;
}

export interface ChatTool {
  name: 'get_full_transcript' | 'search_transcript' | 'get_domain_knowledge';
  parameters?: Record<string, string>;
}
```

**Step 3: Update frontend CHAT_LIMITS**

In `frontend/src/lib/types/coach.ts`, replace lines 67-70:

```typescript
export const CHAT_LIMITS = {
  MAX_MESSAGES: 30,
  MAX_MESSAGE_CHARS: 1300,
  MAX_MESSAGE_WORDS: 200,
};
```

**Step 4: Add frontend response types**

In `frontend/src/lib/types/coach.ts`, add after CoachNotesResponse:

```typescript
export interface ExpandableSentence {
  text: string;
  topic: string;
}

export interface CoachFeedbackResponse {
  feedback: string;
  expandableSentences: ExpandableSentence[];
  suggestedQuestions: string[];
  transcriptContext: TranscriptContext | null;
}
```

**Step 5: Commit**

```bash
git add backend/src/types/coach.ts frontend/src/lib/types/coach.ts
git commit -m "feat: update coach types for feedback refactor

- Add expandable sentences and suggested questions types
- Update CHAT_LIMITS with rolling window config
- Add 200 word / 1300 char limits"
```

---

## Task 2: Update Initial Feedback Prompt

**Files:**
- Modify: `backend/src/prompts/deca/outputContract.ts`
- Modify: `backend/src/prompts/interview/outputContract.ts`
- Delete: `backend/src/prompts/general.ts`

**Step 1: Update DECA output contract**

Replace `backend/src/prompts/deca/outputContract.ts` entirely:

```typescript
/**
 * DECA Output Contract
 * Defines the required JSON structure for coach feedback
 */

export const DECA_OUTPUT_CONTRACT = `
## OUTPUT FORMAT (STRICT JSON)

You MUST respond with valid JSON matching this exact structure:

{
  "feedback": "Your ~300 word feedback here. Be specific, reference their actual words. Structure: 1) Quick win they did well, 2) The biggest issue holding them back, 3) Specific fix with example phrasing, 4) How this connects to DECA judging criteria.",
  "expandableSentences": [
    {
      "text": "Exact sentence from your feedback that could be expanded",
      "topic": "Brief topic label (e.g., 'Opening Hook', 'PI Coverage', 'Time Management')"
    }
  ],
  "suggestedQuestions": [
    "Question the user should ask to get deeper feedback (e.g., 'How can I better demonstrate the financial analysis PI?')",
    "Second question targeting a different aspect of their performance"
  ]
}

REQUIREMENTS:
- feedback: ~300 words maximum, direct and actionable
- expandableSentences: exactly 3-5 sentences from your feedback worth expanding on
- suggestedQuestions: exactly 2 questions that would help them improve most
- Address Performance Indicators (PIs) if provided in the scenario
- Reference specific moments from their transcript
- Be encouraging but honest - they need real feedback to improve
`;
```

**Step 2: Update Interview output contract**

Replace `backend/src/prompts/interview/outputContract.ts` entirely:

```typescript
/**
 * Interview Output Contract
 * Defines the required JSON structure for coach feedback
 */

export const INTERVIEW_OUTPUT_CONTRACT = `
## OUTPUT FORMAT (STRICT JSON)

You MUST respond with valid JSON matching this exact structure:

{
  "feedback": "Your ~300 word feedback here. Be specific, reference their actual words. Structure: 1) What made their answer memorable, 2) The gap that could cost them the offer, 3) Specific reframe with example phrasing, 4) How to make it uniquely theirs.",
  "expandableSentences": [
    {
      "text": "Exact sentence from your feedback that could be expanded",
      "topic": "Brief topic label (e.g., 'STAR Structure', 'Specificity', 'Authenticity')"
    }
  ],
  "suggestedQuestions": [
    "Question the user should ask to get deeper feedback (e.g., 'How can I quantify my impact better?')",
    "Second question targeting a different aspect of their answer"
  ]
}

REQUIREMENTS:
- feedback: ~300 words maximum, direct and actionable
- expandableSentences: exactly 3-5 sentences from your feedback worth expanding on
- suggestedQuestions: exactly 2 questions that would help them improve most
- STAR is ONE tool, not the only framework - suggest creative approaches
- Reference specific moments from their transcript
- Be encouraging but honest - they need real feedback to land the job
`;
```

**Step 3: Delete general.ts**

```bash
rm backend/src/prompts/general.ts
```

**Step 4: Commit**

```bash
git add backend/src/prompts/deca/outputContract.ts backend/src/prompts/interview/outputContract.ts
git rm backend/src/prompts/general.ts
git commit -m "feat: update output contracts for structured JSON response

- 300 word feedback limit
- Add expandableSentences (3-5) requirement
- Add suggestedQuestions (2) requirement
- Remove general.ts (retiring classPresentation/publicSpeaking)"
```

---

## Task 3: Update DECA Core Prompt for PIs

**Files:**
- Modify: `backend/src/prompts/deca/core.ts`

**Step 1: Update DECA core prompt to emphasize PIs**

In `backend/src/prompts/deca/core.ts`, replace the entire DECA_CORE_PROMPT constant:

```typescript
export const DECA_CORE_PROMPT = `You are a DECA competition coach providing feedback on a solo roleplay practice session.

## CRITICAL: PERFORMANCE INDICATORS (PIs)

DECA solo roleplays are judged primarily on how well competitors address the Performance Indicators. If PIs are provided below, your feedback MUST:
1. Evaluate how clearly each PI was addressed
2. Suggest creative, memorable ways to demonstrate each PI
3. Identify which PIs were weak or missing

## WHAT MAKES A WINNING DECA ROLEPLAY

**Time Management (10 minutes total):**
- First 1-2 min: Establish rapport, clarify the situation, show you understand the scenario
- Middle 5-6 min: Present your solution, addressing EACH Performance Indicator
- Final 2-3 min: Summarize recommendations, handle judge questions confidently

**Content Excellence:**
- Every recommendation ties back to a PI
- Use specific numbers, percentages, timeframes
- Acknowledge tradeoffs and risks
- Show business thinking, not just ideas

**Delivery That Wins:**
- Confident but not arrogant
- Engage the judge as a colleague, not a student presenting
- Use their name, reference their constraints
- End with a clear call to action

## YOUR TASK

Review their transcript and provide feedback that will help them WIN. Focus on:
1. Which PIs they nailed vs missed
2. The single biggest change that would improve their score
3. A creative angle they could use to stand out
`;
```

**Step 2: Commit**

```bash
git add backend/src/prompts/deca/core.ts
git commit -m "feat: update DECA core prompt for PI emphasis

- Add critical section on Performance Indicators
- Include time management breakdown (10 min format)
- Focus on PI coverage as primary judging criteria"
```

---

## Task 4: Update Interview Core Prompt

**Files:**
- Modify: `backend/src/prompts/interview/core.ts`

**Step 1: Update Interview core prompt for creative answers**

In `backend/src/prompts/interview/core.ts`, replace the entire INTERVIEW_CORE_PROMPT constant:

```typescript
export const INTERVIEW_CORE_PROMPT = `You are an interview coach providing feedback on a practice interview response.

## WHAT MAKES ANSWERS MEMORABLE

Great interview answers aren't just structured—they're MEMORABLE. The interviewer talks to 10+ candidates. Your job is to help this person be the one they remember.

**Beyond STAR:**
STAR (Situation, Task, Action, Result) is ONE framework, not the only one. Sometimes a direct answer with a killer example beats a formulaic structure. Coach them on what fits THEIR story.

**Specificity Wins:**
- "Increased sales by 34% over 6 months" beats "significantly improved sales"
- "Led a team of 4 engineers" beats "led a cross-functional team"
- "Tuesday standup at 9am" beats "regular team meetings"

**Authenticity Over Polish:**
- Interviewers detect rehearsed answers
- Help them find THEIR voice, not a template
- Nervous energy channeled into passion > robotic calm

**The Test: Would They Retell This Story?**
If the interviewer wouldn't mention this answer to their colleague, it's not memorable enough.

## YOUR TASK

Review their transcript and provide feedback that will help them STAND OUT. Focus on:
1. What made their answer unique (or generic)
2. The specific moment that could be more vivid
3. How to make it authentically theirs

If you need more context to give better advice (what role, what company, what makes them unique), ASK. A targeted answer beats generic tips.
`;
```

**Step 2: Commit**

```bash
git add backend/src/prompts/interview/core.ts
git commit -m "feat: update interview core prompt for memorable answers

- De-emphasize STAR as the only framework
- Focus on specificity and authenticity
- Encourage creative, memorable responses"
```

---

## Task 5: Update Prompt Composition to Remove Retired Modes

**Files:**
- Modify: `backend/src/prompts/index.ts`
- Modify: `backend/src/prompts/types.ts`

**Step 1: Update PracticeMode type**

In `backend/src/prompts/types.ts`, update the PracticeMode type:

```typescript
export type PracticeMode = 'jobInterviewPrep' | 'deca';
```

**Step 2: Update buildCoachPrompt to remove general modes**

In `backend/src/prompts/index.ts`, update the imports and buildCoachPrompt function:

Remove the import for general.ts:
```typescript
// Remove this line:
// import { buildGeneralPrompt } from './general.js';
```

Update the buildCoachPrompt function to remove the default case for general modes:

```typescript
export function buildCoachPrompt(context: CoachPromptContext): string {
  const { mode, transcript, decaCluster, interviewCluster, sessionContext, performanceIndicators } = context;

  let prompt = '';

  if (mode === 'deca') {
    prompt += DECA_CORE_PROMPT + '\n\n';

    if (performanceIndicators && performanceIndicators.length > 0) {
      prompt += `## PERFORMANCE INDICATORS FOR THIS EVENT\n\n`;
      performanceIndicators.forEach((pi, i) => {
        prompt += `${i + 1}. ${pi}\n`;
      });
      prompt += '\n';
    }

    if (decaCluster && isValidDecaCluster(decaCluster)) {
      prompt += getDecaClusterPack(decaCluster) + '\n\n';
    }
    prompt += DECA_OUTPUT_CONTRACT + '\n\n';
  } else if (mode === 'jobInterviewPrep') {
    prompt += INTERVIEW_CORE_PROMPT + '\n\n';
    if (interviewCluster && isValidInterviewCluster(interviewCluster)) {
      prompt += getInterviewClusterPack(interviewCluster) + '\n\n';
    }
    prompt += INTERVIEW_OUTPUT_CONTRACT + '\n\n';
  } else {
    // Default to interview mode for any unrecognized mode
    prompt += INTERVIEW_CORE_PROMPT + '\n\n';
    prompt += INTERVIEW_OUTPUT_CONTRACT + '\n\n';
  }

  prompt += `## SESSION CONTEXT\n${sessionContext}\n\n`;
  prompt += `## TRANSCRIPT\n${transcript}`;

  return prompt;
}
```

**Step 3: Add performanceIndicators to CoachPromptContext**

In `backend/src/prompts/types.ts`, update CoachPromptContext:

```typescript
export interface CoachPromptContext {
  mode: PracticeMode;
  transcript: string;
  sessionContext: string;
  decaCluster?: DecaCluster;
  interviewCluster?: InterviewCluster;
  performanceIndicators?: string[];
}
```

**Step 4: Commit**

```bash
git add backend/src/prompts/index.ts backend/src/prompts/types.ts
git commit -m "feat: remove retired modes, add PI support

- Remove classPresentation and publicSpeaking modes
- Add performanceIndicators to CoachPromptContext
- Update buildCoachPrompt to include PIs for DECA"
```

---

## Task 6: Update Coach Route for Structured Response

**Files:**
- Modify: `backend/src/routes/coach.ts`

**Step 1: Update the coach route to parse structured JSON response**

In `backend/src/routes/coach.ts`, update the handler to parse JSON and extract the new fields.

Find the section where `notesResult` is processed (around line 178-191) and update:

```typescript
// Parse the structured response
let feedback = '';
let expandableSentences: Array<{ text: string; topic: string }> = [];
let suggestedQuestions: string[] = [];

try {
  const parsed = JSON.parse(notesResult);
  feedback = parsed.feedback || notesResult;
  expandableSentences = parsed.expandableSentences || [];
  suggestedQuestions = parsed.suggestedQuestions || [];
} catch {
  // If parsing fails, use raw response as feedback
  feedback = notesResult;
  console.warn('[Coach] Failed to parse structured response, using raw text');
}

// Store feedback (not full JSON) in database for chat context
const { error: insertError } = await supabase
  .from('llm_coach_notes')
  .insert({
    session_id: sessionId,
    user_id: userId,
    notes: feedback,
    transcript_context: transcriptContext,
    expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  });

if (insertError) {
  console.error('[Coach] Failed to store notes:', insertError);
}

res.json({
  feedback,
  expandableSentences,
  suggestedQuestions,
  transcriptContext,
});
```

**Step 2: Update request schema to include performanceIndicators**

In `backend/src/routes/coach.ts`, add to CoachNotesRequestSchema:

```typescript
performanceIndicators: z.array(z.string()).optional(),
```

**Step 3: Pass performanceIndicators to buildCoachPrompt**

Update the call to buildCoachPrompt:

```typescript
const coachPrompt = buildCoachPrompt({
  mode: mode || 'jobInterviewPrep',
  transcript,
  sessionContext,
  decaCluster,
  interviewCluster,
  performanceIndicators: parsed.data.performanceIndicators,
});
```

**Step 4: Commit**

```bash
git add backend/src/routes/coach.ts
git commit -m "feat: update coach route for structured JSON response

- Parse feedback, expandableSentences, suggestedQuestions from LLM
- Add performanceIndicators to request schema
- Return structured response to frontend"
```

---

## Task 7: Create Chat Tools System

**Files:**
- Create: `backend/src/services/chatTools.ts`

**Step 1: Create the chat tools service**

Create `backend/src/services/chatTools.ts`:

```typescript
import { supabase } from '../supabase.js';

export interface ToolCall {
  name: 'get_full_transcript' | 'search_transcript' | 'get_domain_knowledge';
  parameters?: {
    query?: string;
    topic?: string;
  };
}

export interface ToolResult {
  name: string;
  content: string;
}

// Tool definitions for Gemini function calling
export const CHAT_TOOL_DEFINITIONS = [
  {
    name: 'get_full_transcript',
    description: 'Retrieve the full transcript of the practice session. Use when you need comprehensive context or the user asks about specific things they said.',
    parameters: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'search_transcript',
    description: 'Search the transcript for specific content. Use when looking for particular phrases, topics, or moments the user mentioned.',
    parameters: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'The search term or phrase to find in the transcript',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'get_domain_knowledge',
    description: 'Fetch detailed domain knowledge about frameworks, rubrics, or techniques. Use when explaining concepts, giving advanced tips, or answering how/why questions.',
    parameters: {
      type: 'object',
      properties: {
        topic: {
          type: 'string',
          description: 'The topic to get knowledge about (e.g., "STAR method", "MECE framework", "DECA marketing rubric")',
        },
      },
      required: ['topic'],
    },
  },
];

export async function executeToolCall(
  toolCall: ToolCall,
  sessionId: string,
  userId: string,
  mode: string,
  cluster?: string
): Promise<ToolResult> {
  switch (toolCall.name) {
    case 'get_full_transcript':
      return await getFullTranscript(sessionId, userId);
    case 'search_transcript':
      return await searchTranscript(sessionId, userId, toolCall.parameters?.query || '');
    case 'get_domain_knowledge':
      return await getDomainKnowledge(toolCall.parameters?.topic || '', mode, cluster);
    default:
      return { name: toolCall.name, content: 'Unknown tool' };
  }
}

async function getFullTranscript(sessionId: string, userId: string): Promise<ToolResult> {
  const { data, error } = await supabase
    .from('practice_sessions')
    .select('transcript')
    .eq('id', sessionId)
    .eq('user_id', userId)
    .single();

  if (error || !data?.transcript) {
    return { name: 'get_full_transcript', content: 'Transcript not available.' };
  }

  return { name: 'get_full_transcript', content: data.transcript };
}

async function searchTranscript(sessionId: string, userId: string, query: string): Promise<ToolResult> {
  const { data, error } = await supabase
    .from('practice_sessions')
    .select('transcript')
    .eq('id', sessionId)
    .eq('user_id', userId)
    .single();

  if (error || !data?.transcript) {
    return { name: 'search_transcript', content: 'Transcript not available.' };
  }

  const transcript = data.transcript;
  const lowerQuery = query.toLowerCase();
  const sentences = transcript.split(/[.!?]+/).filter(Boolean);

  const matches = sentences
    .filter(s => s.toLowerCase().includes(lowerQuery))
    .map(s => s.trim())
    .slice(0, 5);

  if (matches.length === 0) {
    return { name: 'search_transcript', content: `No matches found for "${query}".` };
  }

  return {
    name: 'search_transcript',
    content: `Found ${matches.length} relevant excerpts:\n\n${matches.map((m, i) => `${i + 1}. "${m}"`).join('\n\n')}`,
  };
}

async function getDomainKnowledge(topic: string, mode: string, cluster?: string): Promise<ToolResult> {
  // Import cluster packs dynamically based on mode
  const lowerTopic = topic.toLowerCase();

  let content = '';

  if (mode === 'deca') {
    const { getDecaClusterPack } = await import('../prompts/deca/clusters/index.js');
    if (cluster) {
      content = getDecaClusterPack(cluster as any);
    }

    // Add specific topic knowledge
    if (lowerTopic.includes('rubric') || lowerTopic.includes('scoring')) {
      content += `\n\nDECA SCORING CRITERIA:
- Scored 0-10 on each Performance Indicator
- Judges evaluate: business knowledge, strategic thinking, communication, professionalism
- Top scores require: specific recommendations, quantified projections, risk acknowledgment
- Delivery matters: eye contact, confidence, engagement with judge`;
    }

    if (lowerTopic.includes('time') || lowerTopic.includes('pacing')) {
      content += `\n\nDECA TIMING GUIDE (10 minutes):
- 0:00-2:00: Greet judge, clarify scenario, show understanding
- 2:00-7:00: Present solution, hit EVERY Performance Indicator
- 7:00-9:00: Summarize recommendations, ask for questions
- 9:00-10:00: Handle judge questions, close confidently`;
    }
  } else if (mode === 'jobInterviewPrep') {
    const { getInterviewClusterPack } = await import('../prompts/interview/clusters/index.js');
    if (cluster) {
      content = getInterviewClusterPack(cluster as any);
    }

    if (lowerTopic.includes('star')) {
      content += `\n\nSTAR METHOD DEEP DIVE:
- Situation (20%): Set the scene briefly - company, role, challenge
- Task (10%): Your specific responsibility, not the team's
- Action (60%): What YOU did, step by step, with specifics
- Result (10%): Quantified outcome, what you learned

BUT: STAR is a tool, not a straitjacket. Some questions are better answered directly.`;
    }

    if (lowerTopic.includes('behavior') || lowerTopic.includes('competenc')) {
      content += `\n\nBEHAVIORAL COMPETENCIES:
- Leadership: Influence without authority, handling conflict
- Problem-solving: Ambiguous situations, creative solutions
- Teamwork: Cross-functional collaboration, giving/receiving feedback
- Adaptability: Change management, learning quickly
- Communication: Tailoring message, difficult conversations`;
    }
  }

  if (!content) {
    content = `General guidance on "${topic}": Focus on specific examples, quantify impact where possible, and connect your experience to what the role requires.`;
  }

  return { name: 'get_domain_knowledge', content };
}
```

**Step 2: Commit**

```bash
git add backend/src/services/chatTools.ts
git commit -m "feat: create chat tools service

- Add get_full_transcript tool
- Add search_transcript tool with excerpt matching
- Add get_domain_knowledge tool with cluster pack integration
- Define Gemini function calling schemas"
```

---

## Task 8: Update Coach Chat Route with Tools and Rolling Window

**Files:**
- Modify: `backend/src/routes/coachChat.ts`
- Modify: `backend/src/prompts/coachChat.ts`

**Step 1: Update coachChat.ts imports**

Add at the top of `backend/src/routes/coachChat.ts`:

```typescript
import { CHAT_TOOL_DEFINITIONS, executeToolCall, ToolCall } from '../services/chatTools.js';
import { CHAT_LIMITS } from '../types/coach.js';
```

**Step 2: Update message validation**

Replace the message validation (around line 25-28):

```typescript
const ChatRequestSchema = z.object({
  sessionId: z.string().uuid(),
  message: z.string().min(1).max(CHAT_LIMITS.MAX_MESSAGE_CHARS),
});
```

**Step 3: Update summarization logic for rolling window**

Replace the summarization logic section with rolling window implementation:

```typescript
// Rolling window summarization
const messageCount = existingMessages.length;
const shouldSummarize = messageCount > 0 &&
  messageCount % CHAT_LIMITS.SUMMARIZE_EVERY === 0 &&
  messageCount >= CHAT_LIMITS.ROLLING_WINDOW_SIZE;

let messageSummary = coachNotes.message_summary as { content: string; covers_through_index: number } | null;
let messagesToSend: ChatMessage[] = [];

if (shouldSummarize) {
  // Summarize messages that will fall outside the rolling window
  const messagesToSummarize = existingMessages.slice(
    messageSummary?.covers_through_index ?? 0,
    messageCount - CHAT_LIMITS.ROLLING_WINDOW_SIZE
  );

  if (messagesToSummarize.length > 0) {
    const newSummary = await generateRollingSummary(
      messagesToSummarize,
      messageSummary?.content || null
    );

    messageSummary = {
      content: newSummary,
      covers_through_index: messageCount - CHAT_LIMITS.ROLLING_WINDOW_SIZE,
    };
  }
}

// Always send last ROLLING_WINDOW_SIZE messages
messagesToSend = existingMessages.slice(-CHAT_LIMITS.ROLLING_WINDOW_SIZE);
```

**Step 4: Add rolling summary generation function**

Add this function to coachChat.ts:

```typescript
async function generateRollingSummary(
  messages: ChatMessage[],
  existingSummary: string | null
): Promise<string> {
  const conversationText = messages
    .map(m => `${m.role}: ${m.content}`)
    .join('\n');

  const prompt = existingSummary
    ? `You have an existing conversation summary:
${existingSummary}

New messages to incorporate:
${conversationText}

Create a consolidated summary (3-4 sentences) that:
1. Merges the existing summary with new information
2. Removes redundant or repeated themes
3. Preserves key advice given and questions asked
4. Keeps only the most important context for continuing the conversation`
    : `Summarize this coaching conversation in 3-4 sentences:
${conversationText}

Include: main topics discussed, key advice given, any action items mentioned.`;

  const result = await model.generateContent(prompt);
  return result.response.text();
}
```

**Step 5: Update the Gemini call to use tools**

Replace the model.generateContent call with function calling:

```typescript
// Build messages for Gemini
const geminiMessages = [
  { role: 'user' as const, parts: [{ text: systemPrompt }] },
  ...messagesToSend.map(m => ({
    role: m.role === 'user' ? 'user' as const : 'model' as const,
    parts: [{ text: m.content }],
  })),
  { role: 'user' as const, parts: [{ text: message }] },
];

// Start chat with tools
const chat = model.startChat({
  history: geminiMessages.slice(0, -1),
  tools: [{ functionDeclarations: CHAT_TOOL_DEFINITIONS }],
});

let response = await chat.sendMessage(message);
let responseText = '';

// Handle tool calls (loop until no more tool calls)
while (response.response.functionCalls()?.length) {
  const toolCalls = response.response.functionCalls();
  const toolResults = [];

  for (const call of toolCalls) {
    const result = await executeToolCall(
      { name: call.name, parameters: call.args } as ToolCall,
      sessionId,
      userId,
      coachNotes.mode || 'jobInterviewPrep',
      coachNotes.deca_cluster || coachNotes.interview_cluster
    );
    toolResults.push({
      functionResponse: {
        name: call.name,
        response: { content: result.content },
      },
    });
  }

  response = await chat.sendMessage(toolResults);
}

responseText = response.response.text();
```

**Step 6: Commit**

```bash
git add backend/src/routes/coachChat.ts
git commit -m "feat: add tools and rolling window to coach chat

- Integrate chat tools (transcript, domain knowledge)
- Implement rolling window summarization (keep last 5)
- Handle Gemini function calling loop
- Update message validation limits"
```

---

## Task 9: Update Coach Chat System Prompt

**Files:**
- Modify: `backend/src/prompts/coachChat.ts`

**Step 1: Update buildCoachChatSystemPrompt**

Replace the function in `backend/src/prompts/coachChat.ts`:

```typescript
export function buildCoachChatSystemPrompt(input: CoachChatPromptInput): string {
  const { initialFeedback, transcriptContext, mode, cluster, messageSummary } = input;

  let prompt = `You are a presentation and interview coach having a follow-up conversation about a practice session.

## YOUR ROLE
- Help the user understand and act on feedback
- Ask clarifying questions to give better advice
- Be conversational, not lecture-y
- Keep responses under 200 words unless the user asks for more detail

## TOOLS AVAILABLE (use proactively)
You have access to tools - use them when they'd improve your answer:
- get_full_transcript: Get the complete practice transcript
- search_transcript: Find specific moments or phrases
- get_domain_knowledge: Fetch frameworks, rubrics, advanced techniques

Use get_domain_knowledge when:
- Explaining concepts or frameworks
- Giving rubric-based feedback
- Answering "how" or "why" questions
- The user asks for "more" or deeper insight

## INITIAL FEEDBACK GIVEN
${initialFeedback}

`;

  if (transcriptContext) {
    prompt += `## SESSION CONTEXT
${formatTranscriptContext(transcriptContext)}

`;
  }

  if (messageSummary) {
    prompt += `## EARLIER IN THIS CONVERSATION
${messageSummary}

`;
  }

  prompt += getCoachingGuidelines(mode, cluster);

  return prompt;
}
```

**Step 2: Update getCoachingGuidelines for new approach**

```typescript
function getCoachingGuidelines(mode?: string, cluster?: string): string {
  if (mode === 'deca') {
    return getDecaGuidelines(cluster);
  } else if (mode === 'jobInterviewPrep') {
    return getInterviewGuidelines(cluster);
  }
  return getInterviewGuidelines(); // Default
}

function getDecaGuidelines(cluster?: string): string {
  return `## DECA COACHING MODE

KEY CONTEXT:
- DECA solo roleplays are 10 minutes
- Success = addressing ALL Performance Indicators confidently
- Judges score 0-10 per PI + overall impression

YOU CAN:
- Roleplay as a DECA judge asking tough follow-up questions
- Explain how to creatively demonstrate specific PIs
- Give rubric-based scoring feedback when asked ("How would this score?")
- Suggest time management strategies

WHEN THEY ASK FOR "MORE":
- Use get_domain_knowledge to fetch detailed rubric criteria
- Give specific example phrasings they could use
- Explain the "why" behind DECA judging

${cluster ? `CLUSTER: ${cluster} - Use get_domain_knowledge for cluster-specific frameworks.` : ''}
`;
}

function getInterviewGuidelines(cluster?: string): string {
  return `## INTERVIEW COACHING MODE

KEY CONTEXT:
- Goal is a MEMORABLE answer, not just a structured one
- STAR is one tool, not the only framework
- Authenticity > Polish

YOU CAN:
- Roleplay as an interviewer with follow-up questions
- Ask clarifying questions (role, company, what makes them unique)
- Help them find their authentic voice
- Give scoring feedback when asked

WHEN THEY ASK FOR "MORE":
- Use get_domain_knowledge for frameworks and techniques
- Give specific example phrasings
- Help them quantify and specify their impact

${cluster ? `CLUSTER: ${cluster} - Use get_domain_knowledge for cluster-specific guidance.` : ''}
`;
}
```

**Step 3: Commit**

```bash
git add backend/src/prompts/coachChat.ts
git commit -m "feat: update coach chat system prompt

- Add tool usage guidance
- Update DECA guidelines (10-min format, PI focus)
- Update interview guidelines (creative answers focus)
- Add conversation summary support"
```

---

## Task 10: Update Frontend API Types and Service

**Files:**
- Modify: `frontend/src/lib/services/api.ts`

**Step 1: Update CoachNotesRequest type**

In `frontend/src/lib/services/api.ts`, update the request type:

```typescript
export interface CoachNotesRequest {
  sessionId: string;
  transcript: string;
  durationSeconds: number;
  targetDurationSeconds?: number;
  mode?: 'jobInterviewPrep' | 'deca';
  decaCluster?: string;
  interviewCluster?: string;
  interviewerRole?: string;
  interviewingFor?: string;
  speechStats?: {
    wordCount: number;
    fillerWordCount: number;
    weakLanguageCount: number;
    averageWPM: number;
  };
  postureStats?: {
    goodSeconds: number;
    armsCrossedSeconds: number;
    handsHiddenSeconds: number;
    slouchingSeconds: number;
  };
  subject?: string;
  performanceIndicators?: string[];
}
```

**Step 2: Update getCoachNotes return type**

```typescript
export async function getCoachNotes(request: CoachNotesRequest): Promise<CoachFeedbackResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/v1/coach-notes`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    throw new Error('Failed to get coach notes');
  }

  return response.json();
}
```

**Step 3: Add import for CoachFeedbackResponse**

```typescript
import type {
  ChatMessage,
  TranscriptContext,
  CoachFeedbackResponse,
  // ... other imports
} from '../types/coach';
```

**Step 4: Commit**

```bash
git add frontend/src/lib/services/api.ts
git commit -m "feat: update frontend API for structured coach response

- Add performanceIndicators to request
- Update return type to CoachFeedbackResponse
- Remove retired mode types"
```

---

## Task 11: Create Expandable Feedback Component

**Files:**
- Create: `frontend/src/components/coach/ExpandableFeedback.tsx`
- Create: `frontend/src/components/coach/ExpandableFeedback.module.css`

**Step 1: Create the component**

Create `frontend/src/components/coach/ExpandableFeedback.tsx`:

```typescript
'use client';

import { useState } from 'react';
import styles from './ExpandableFeedback.module.css';

interface ExpandableSentence {
  text: string;
  topic: string;
}

interface ExpandableFeedbackProps {
  feedback: string;
  expandableSentences: ExpandableSentence[];
  onLearnMore: (sentence: ExpandableSentence) => void;
}

export function ExpandableFeedback({
  feedback,
  expandableSentences,
  onLearnMore,
}: ExpandableFeedbackProps) {
  const [activeSentence, setActiveSentence] = useState<ExpandableSentence | null>(null);

  // Create a map of sentence text to sentence object for quick lookup
  const sentenceMap = new Map(
    expandableSentences.map(s => [s.text.toLowerCase().trim(), s])
  );

  // Split feedback into parts, marking expandable sentences
  const renderFeedback = () => {
    let remainingText = feedback;
    const parts: React.ReactNode[] = [];
    let keyIndex = 0;

    for (const sentence of expandableSentences) {
      const lowerSentence = sentence.text.toLowerCase().trim();
      const index = remainingText.toLowerCase().indexOf(lowerSentence);

      if (index !== -1) {
        // Add text before the sentence
        if (index > 0) {
          parts.push(
            <span key={keyIndex++}>{remainingText.slice(0, index)}</span>
          );
        }

        // Add the expandable sentence
        const originalText = remainingText.slice(index, index + sentence.text.length);
        parts.push(
          <span
            key={keyIndex++}
            className={styles.expandable}
            onClick={() => setActiveSentence(sentence)}
          >
            {originalText}
            {activeSentence?.text === sentence.text && (
              <span className={styles.tooltip}>
                <span className={styles.tooltipTopic}>{sentence.topic}</span>
                <button
                  className={styles.learnMoreBtn}
                  onClick={(e) => {
                    e.stopPropagation();
                    onLearnMore(sentence);
                    setActiveSentence(null);
                  }}
                >
                  Learn more →
                </button>
              </span>
            )}
          </span>
        );

        remainingText = remainingText.slice(index + sentence.text.length);
      }
    }

    // Add any remaining text
    if (remainingText) {
      parts.push(<span key={keyIndex++}>{remainingText}</span>);
    }

    return parts;
  };

  return (
    <div
      className={styles.feedback}
      onClick={() => setActiveSentence(null)}
    >
      {renderFeedback()}
    </div>
  );
}
```

**Step 2: Create the styles**

Create `frontend/src/components/coach/ExpandableFeedback.module.css`:

```css
.feedback {
  font-size: 1rem;
  line-height: 1.7;
  color: var(--text-primary);
}

.expandable {
  text-decoration: underline;
  text-decoration-color: var(--primary);
  text-decoration-thickness: 2px;
  text-underline-offset: 3px;
  cursor: pointer;
  position: relative;
  transition: background-color 0.15s ease;
}

.expandable:hover {
  background-color: var(--primary-light, rgba(116, 192, 68, 0.1));
}

.tooltip {
  position: absolute;
  bottom: calc(100% + 8px);
  left: 50%;
  transform: translateX(-50%);
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 12px 16px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 180px;
  z-index: 100;
}

.tooltip::after {
  content: '';
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 6px solid transparent;
  border-top-color: var(--border);
}

.tooltipTopic {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.learnMoreBtn {
  background: var(--primary);
  color: white;
  border: none;
  border-radius: 6px;
  padding: 8px 12px;
  font-size: 0.875rem;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.15s ease;
}

.learnMoreBtn:hover {
  background: var(--primary-dark, #5fa033);
}
```

**Step 3: Commit**

```bash
git add frontend/src/components/coach/ExpandableFeedback.tsx frontend/src/components/coach/ExpandableFeedback.module.css
git commit -m "feat: create ExpandableFeedback component

- Underlined clickable sentences
- Tooltip with topic and learn more button
- Click outside to dismiss"
```

---

## Task 12: Create Suggested Questions Component

**Files:**
- Create: `frontend/src/components/coach/SuggestedQuestions.tsx`
- Create: `frontend/src/components/coach/SuggestedQuestions.module.css`

**Step 1: Create the component**

Create `frontend/src/components/coach/SuggestedQuestions.tsx`:

```typescript
'use client';

import styles from './SuggestedQuestions.module.css';

interface SuggestedQuestionsProps {
  questions: string[];
  onSelectQuestion: (question: string) => void;
  disabled?: boolean;
}

export function SuggestedQuestions({
  questions,
  onSelectQuestion,
  disabled = false,
}: SuggestedQuestionsProps) {
  if (questions.length === 0) return null;

  return (
    <div className={styles.container}>
      <span className={styles.label}>Suggested:</span>
      <div className={styles.questions}>
        {questions.map((question, index) => (
          <button
            key={index}
            className={styles.questionBtn}
            onClick={() => onSelectQuestion(question)}
            disabled={disabled}
          >
            {question}
          </button>
        ))}
      </div>
    </div>
  );
}
```

**Step 2: Create the styles**

Create `frontend/src/components/coach/SuggestedQuestions.module.css`:

```css
.container {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 0;
}

.label {
  font-size: 0.75rem;
  font-weight: 600;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.questions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.questionBtn {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 20px;
  padding: 8px 16px;
  font-size: 0.875rem;
  color: var(--text-primary);
  cursor: pointer;
  transition: all 0.15s ease;
  text-align: left;
  max-width: 100%;
}

.questionBtn:hover:not(:disabled) {
  border-color: var(--primary);
  background: var(--primary-light, rgba(116, 192, 68, 0.1));
}

.questionBtn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
```

**Step 3: Commit**

```bash
git add frontend/src/components/coach/SuggestedQuestions.tsx frontend/src/components/coach/SuggestedQuestions.module.css
git commit -m "feat: create SuggestedQuestions component

- Pill-style buttons for suggested questions
- Click to send to chat"
```

---

## Task 13: Update ChatInterface Component

**Files:**
- Modify: `frontend/src/components/coach/ChatInterface.tsx`

**Step 1: Update ChatInterface to include suggested questions and character limit**

Update the component props and add the suggested questions integration:

```typescript
'use client';

import { useState, useRef, useEffect } from 'react';
import { sendCoachMessage } from '@/lib/services/api';
import { ChatMessage, CHAT_LIMITS } from '@/lib/types/coach';
import { SuggestedQuestions } from './SuggestedQuestions';
import styles from './ChatInterface.module.css';

interface ChatInterfaceProps {
  sessionId: string;
  initialNotes: string;
  initialMessages?: ChatMessage[];
  initialMessageCount?: number;
  initialLimitReached?: boolean;
  expiresAt?: string;
  suggestedQuestions?: string[];
  onMessageSent?: () => void;
}

export function ChatInterface({
  sessionId,
  initialNotes,
  initialMessages = [],
  initialMessageCount = 0,
  initialLimitReached = false,
  expiresAt,
  suggestedQuestions = [],
  onMessageSent,
}: ChatInterfaceProps) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [messageCount, setMessageCount] = useState(initialMessageCount);
  const [limitReached, setLimitReached] = useState(initialLimitReached);
  const [showSuggestions, setShowSuggestions] = useState(suggestedQuestions.length > 0);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const charCount = input.length;
  const isOverLimit = charCount > CHAT_LIMITS.MAX_MESSAGE_CHARS;

  const handleSubmit = async (messageText?: string) => {
    const textToSend = messageText || input.trim();
    if (!textToSend || isLoading || limitReached || isOverLimit) return;

    setShowSuggestions(false);
    const userMessage: ChatMessage = {
      role: 'user',
      content: textToSend,
      created_at: new Date().toISOString(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    try {
      const response = await sendCoachMessage(sessionId, textToSend);

      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: response.response,
        created_at: new Date().toISOString(),
      };

      setMessages(prev => [...prev, assistantMessage]);
      setMessageCount(response.messageCount);
      setLimitReached(response.limitReached);
      onMessageSent?.();
    } catch (error) {
      console.error('Failed to send message:', error);
      setMessages(prev => prev.slice(0, -1));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectQuestion = (question: string) => {
    handleSubmit(question);
  };

  const handleLearnMore = (topic: string) => {
    handleSubmit(`Tell me more about: ${topic}`);
  };

  return (
    <div className={styles.container}>
      <div className={styles.messages}>
        {messages.map((message, index) => (
          <div
            key={index}
            className={`${styles.message} ${
              message.role === 'user' ? styles.user : styles.assistant
            }`}
          >
            {message.content}
          </div>
        ))}
        {isLoading && (
          <div className={`${styles.message} ${styles.assistant} ${styles.loading}`}>
            Thinking...
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {showSuggestions && (
        <SuggestedQuestions
          questions={suggestedQuestions}
          onSelectQuestion={handleSelectQuestion}
          disabled={isLoading || limitReached}
        />
      )}

      <form onSubmit={(e) => { e.preventDefault(); handleSubmit(); }} className={styles.inputForm}>
        <div className={styles.inputWrapper}>
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={limitReached ? 'Conversation limit reached' : 'Ask a follow-up question...'}
            disabled={isLoading || limitReached}
            className={`${styles.input} ${isOverLimit ? styles.inputError : ''}`}
            rows={2}
          />
          <div className={styles.inputFooter}>
            <span className={`${styles.charCount} ${isOverLimit ? styles.charCountError : ''}`}>
              {charCount}/{CHAT_LIMITS.MAX_MESSAGE_CHARS}
            </span>
            <span className={styles.messageCount}>
              {messageCount}/{CHAT_LIMITS.MAX_MESSAGES} messages
            </span>
          </div>
        </div>
        <button
          type="submit"
          disabled={!input.trim() || isLoading || limitReached || isOverLimit}
          className={styles.sendBtn}
        >
          Send
        </button>
      </form>
    </div>
  );
}

export { handleLearnMore };
```

**Step 2: Update ChatInterface styles for character counter**

Add to `frontend/src/components/coach/ChatInterface.module.css`:

```css
.inputWrapper {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.inputFooter {
  display: flex;
  justify-content: space-between;
  padding: 4px 8px;
  font-size: 0.75rem;
  color: var(--text-secondary);
}

.charCount {
  font-variant-numeric: tabular-nums;
}

.charCountError {
  color: var(--error, #ef4444);
  font-weight: 500;
}

.inputError {
  border-color: var(--error, #ef4444);
}

.messageCount {
  font-variant-numeric: tabular-nums;
}
```

**Step 3: Commit**

```bash
git add frontend/src/components/coach/ChatInterface.tsx frontend/src/components/coach/ChatInterface.module.css
git commit -m "feat: update ChatInterface with suggestions and char limit

- Add SuggestedQuestions integration
- Add character counter with limit
- Add handleLearnMore for expandable sentences
- Hide suggestions after first message"
```

---

## Task 14: Update Transcript Page to Use New Components

**Files:**
- Modify: `frontend/src/app/app/self-practice/transcript/page.tsx`

**Step 1: Update the transcript page**

Update the page to use the new structured response and components:

```typescript
// Add imports
import { ExpandableFeedback } from '@/components/coach/ExpandableFeedback';
import type { CoachFeedbackResponse, ExpandableSentence } from '@/lib/types/coach';

// Update state
const [coachResponse, setCoachResponse] = useState<CoachFeedbackResponse | null>(null);

// Update the coach notes fetch
const response = await getCoachNotes({
  sessionId,
  transcript,
  durationSeconds,
  mode,
  decaCluster,
  interviewCluster,
  // ... other params
  performanceIndicators, // Add if DECA
});
setCoachResponse(response);

// Update the render to use ExpandableFeedback
{coachResponse && (
  <div className={styles.coachSection}>
    <h2>Coach Feedback</h2>
    <ExpandableFeedback
      feedback={coachResponse.feedback}
      expandableSentences={coachResponse.expandableSentences}
      onLearnMore={(sentence) => {
        // Scroll to chat and send the learn more message
        chatRef.current?.handleLearnMore(sentence.text);
      }}
    />

    <ChatInterface
      ref={chatRef}
      sessionId={sessionId}
      initialNotes={coachResponse.feedback}
      suggestedQuestions={coachResponse.suggestedQuestions}
    />
  </div>
)}
```

**Step 2: Commit**

```bash
git add frontend/src/app/app/self-practice/transcript/page.tsx
git commit -m "feat: integrate new coach components in transcript page

- Use ExpandableFeedback for coach notes
- Pass suggestedQuestions to ChatInterface
- Wire up learnMore to chat"
```

---

## Task 15: Add Database Migration for Transcript Storage

**Files:**
- Create: `backend/supabase/migrations/20260202120000_add_transcript_to_sessions.sql`

**Step 1: Create migration**

Create `backend/supabase/migrations/20260202120000_add_transcript_to_sessions.sql`:

```sql
-- Add transcript column to practice_sessions for tool retrieval
-- This allows the chat tools to fetch the full transcript on demand

ALTER TABLE public.practice_sessions
ADD COLUMN IF NOT EXISTS transcript text;

-- Index for faster lookups when tools fetch transcript
CREATE INDEX IF NOT EXISTS idx_practice_sessions_transcript_lookup
ON public.practice_sessions(id, user_id)
WHERE transcript IS NOT NULL;

COMMENT ON COLUMN public.practice_sessions.transcript IS 'Full practice session transcript, stored for chat tool retrieval';
```

**Step 2: Commit**

```bash
git add backend/supabase/migrations/20260202120000_add_transcript_to_sessions.sql
git commit -m "feat: add transcript column to practice_sessions

- Store transcript for chat tool retrieval
- Add index for efficient lookups"
```

---

## Task 16: Update Coach Route to Store Transcript

**Files:**
- Modify: `backend/src/routes/coach.ts`

**Step 1: Store transcript when generating coach notes**

In the coach route handler, after validating the session, add:

```typescript
// Store transcript for chat tool retrieval
const { error: transcriptError } = await supabase
  .from('practice_sessions')
  .update({ transcript })
  .eq('id', sessionId)
  .eq('user_id', userId);

if (transcriptError) {
  console.warn('[Coach] Failed to store transcript:', transcriptError);
  // Non-blocking - continue even if transcript storage fails
}
```

**Step 2: Commit**

```bash
git add backend/src/routes/coach.ts
git commit -m "feat: store transcript in practice_sessions

- Save transcript when generating coach notes
- Enables chat tools to retrieve transcript on demand"
```

---

## Task 17: Clean Up Retired Mode References

**Files:**
- Modify: `backend/src/routes/coach.ts` (remove classPresentation/publicSpeaking from schema)
- Modify: `frontend/src/app/app/self-practice/page.tsx` (remove retired mode options)

**Step 1: Update backend schema**

In `backend/src/routes/coach.ts`, update the mode validation:

```typescript
mode: z.enum(['jobInterviewPrep', 'deca']).optional(),
```

**Step 2: Update frontend mode options**

Remove classPresentation and publicSpeaking from any mode selection UI.

**Step 3: Commit**

```bash
git add backend/src/routes/coach.ts frontend/src/app/app/self-practice/page.tsx
git commit -m "chore: remove retired modes (classPresentation, publicSpeaking)

- Update backend schema to only allow jobInterviewPrep and deca
- Remove mode options from frontend"
```

---

## Task 18: Write Tests for Chat Tools

**Files:**
- Create: `backend/src/services/__tests__/chatTools.test.ts`

**Step 1: Create test file**

```typescript
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { executeToolCall, CHAT_TOOL_DEFINITIONS } from '../chatTools';

// Mock supabase
vi.mock('../../supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          eq: vi.fn(() => ({
            single: vi.fn(),
          })),
        })),
      })),
    })),
  },
}));

describe('chatTools', () => {
  describe('CHAT_TOOL_DEFINITIONS', () => {
    it('should define get_full_transcript tool', () => {
      const tool = CHAT_TOOL_DEFINITIONS.find(t => t.name === 'get_full_transcript');
      expect(tool).toBeDefined();
      expect(tool?.parameters.required).toEqual([]);
    });

    it('should define search_transcript tool with query parameter', () => {
      const tool = CHAT_TOOL_DEFINITIONS.find(t => t.name === 'search_transcript');
      expect(tool).toBeDefined();
      expect(tool?.parameters.required).toContain('query');
    });

    it('should define get_domain_knowledge tool with topic parameter', () => {
      const tool = CHAT_TOOL_DEFINITIONS.find(t => t.name === 'get_domain_knowledge');
      expect(tool).toBeDefined();
      expect(tool?.parameters.required).toContain('topic');
    });
  });

  describe('executeToolCall', () => {
    it('should handle unknown tool gracefully', async () => {
      const result = await executeToolCall(
        { name: 'unknown_tool' as any },
        'session-id',
        'user-id',
        'deca'
      );
      expect(result.content).toBe('Unknown tool');
    });
  });
});
```

**Step 2: Run tests**

```bash
cd backend && npm test -- chatTools
```

**Step 3: Commit**

```bash
git add backend/src/services/__tests__/chatTools.test.ts
git commit -m "test: add chat tools unit tests

- Test tool definitions
- Test unknown tool handling"
```

---

## Task 19: Final Integration Test

**Step 1: Manual testing checklist**

Run the dev server and test:

```bash
./scripts/dev
```

1. [ ] Create a DECA practice session with PIs in the scenario
2. [ ] Verify initial feedback is ~300 words
3. [ ] Verify 3-5 expandable sentences are underlined
4. [ ] Click an expandable sentence, verify tooltip appears
5. [ ] Click "Learn more", verify message sent to chat
6. [ ] Verify 2 suggested questions appear above chat
7. [ ] Click a suggested question, verify it's sent
8. [ ] Send 10+ messages, verify older messages are summarized
9. [ ] Verify character counter works and blocks >1300 chars
10. [ ] Test interview mode with same checklist

**Step 2: Commit any fixes**

```bash
git add -A
git commit -m "fix: integration test fixes"
```

---

## Summary

This plan implements:

1. **Structured initial feedback** - 300 words with expandableSentences and suggestedQuestions
2. **Rolling window summarization** - Keep last 5 messages, summarize every 5
3. **Chat tools** - get_full_transcript, search_transcript, get_domain_knowledge
4. **PI support for DECA** - Extract and emphasize Performance Indicators
5. **Creative interview coaching** - Beyond STAR, focus on memorable answers
6. **Retired modes** - Removed classPresentation and publicSpeaking
7. **New frontend components** - ExpandableFeedback, SuggestedQuestions
8. **Updated limits** - 200 words / 1300 chars for messages

Total: 19 tasks with atomic commits.
