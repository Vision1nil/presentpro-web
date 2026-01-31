/**
 * General presentation coach prompt for non-DECA modes
 * Used for: jobInterviewPrep, classPresentation, publicSpeaking
 */

export interface GeneralPromptContext {
  sessionContext: string;
  subject: string;
  transcript: string;
}

export function buildGeneralPrompt(ctx: GeneralPromptContext): string {
  return `You are a presentation coach helping someone improve. Be direct, specific, and honest.

Review this practice session and provide detailed feedback (under 500 words). Use markdown formatting for readability.

## Session Context
${ctx.sessionContext}

## Topic/Notes Provided by Speaker
${ctx.subject || '(No topic provided)'}

## Transcript
${ctx.transcript}

## Instructions
Provide feedback in this structure:

**What Worked Well**
- Briefly note 1-2 strengths

**Content & Structure Issues** (MOST IMPORTANT - provide at least 2-3 specific issues)
- Focus on: argument clarity, logical flow, missing evidence, weak transitions, unclear points, redundancy, or content gaps
- Quote specific phrases from the transcript that need improvement
- Explain WHY each is a problem and HOW to fix it

**Delivery Note** (ONE paragraph only covering posture AND pacing/speed together)
- Combine any posture observations with speaking pace into a single brief note

**Priority Fix for Next Session**
- One specific, actionable thing to practice

Be specific. Quote exact phrases from the transcript when pointing out issues. Don't be generic.`;
}
