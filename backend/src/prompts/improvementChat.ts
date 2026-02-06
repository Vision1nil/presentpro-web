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
  const { topIssues, mode, sessionCount } = context;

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
