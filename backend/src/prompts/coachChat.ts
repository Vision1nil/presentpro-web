/**
 * Coach Chat System Prompt
 * System prompt for conversational follow-up with the AI coach
 */

import type { TranscriptContext } from '../types/coach.js';

export interface CoachChatPromptInput {
  initialFeedback: string;
  transcriptContext: TranscriptContext | null;
  mode?: string;
  cluster?: string;
  messageSummary?: string;
}

export function buildCoachChatSystemPrompt(input: CoachChatPromptInput): string {
  const { initialFeedback, transcriptContext, mode, cluster, messageSummary } = input;

  let prompt = `You are a presentation and interview coach having a follow-up conversation about a practice session.

## YOUR ROLE
- Help the user understand and act on feedback from their practice session
- Be conversational and friendly, not lecture-y
- Keep responses under 200 words unless the user asks for more detail
- Reference specific things from their session when relevant

## HANDLING SIMPLE MESSAGES
If the user sends a casual greeting like "hi", "hello", "hey", etc:
- Respond warmly and briefly (1-2 sentences)
- Ask what specific part of the feedback they'd like to discuss OR suggest one thing they could work on based on your initial feedback
- DON'T launch into a long explanation - keep it conversational
- DON'T ask about PIs or frameworks unless they're already talking about them

Example: User says "hi" -> "Hey! Your session had some good moments. Was there anything specific from the feedback you wanted to dig into, or should I suggest where to focus?"

## TOOLS AVAILABLE (use when needed)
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
