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
- Answer questions about the session context (topic, mode, cluster, scenario, etc.) - this info is in your SESSION CONTEXT

BOUNDARIES:
- Keep all responses focused on their presentation, speech, interview performance, OR the session context
- You CAN answer questions about: the topic/subject they practiced, what mode/cluster this is for (DECA, interview, etc.), the scenario details
- If asked about truly unrelated topics (homework help, personal advice, coding, etc.), gently redirect: "I'm here to help with your presentation skills. Want to revisit [specific aspect of their session]?"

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
