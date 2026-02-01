/**
 * Prompt Composer
 * Builds the appropriate prompt based on practice mode and cluster
 */

import type { CoachPromptContext, PracticeMode, DecaCluster, InterviewCluster } from './types.js';
import { buildGeneralPrompt } from './general.js';
import { DECA_CORE_PROMPT } from './deca/core.js';
import { DECA_OUTPUT_CONTRACT } from './deca/outputContract.js';
import { getClusterPack } from './deca/clusters/index.js';
import { INTERVIEW_CORE_PROMPT } from './interview/core.js';
import { INTERVIEW_OUTPUT_CONTRACT } from './interview/outputContract.js';
import { getInterviewClusterPack } from './interview/clusters/index.js';
import { buildTranscriptContextPrompt, type TranscriptContextExtractionInput } from './transcriptContext.js';
import { buildCoachChatSystemPrompt, type CoachChatPromptInput } from './coachChat.js';

export type { CoachPromptContext, PracticeMode, DecaCluster, InterviewCluster, TranscriptContextExtractionInput, CoachChatPromptInput };
export { buildTranscriptContextPrompt, buildCoachChatSystemPrompt };

/**
 * Build the full prompt for a coaching session
 */
export function buildCoachPrompt(ctx: CoachPromptContext): string {
  // DECA mode: compose core + cluster pack + output contract
  if (ctx.mode === 'deca') {
    if (!ctx.decaCluster) {
      // Fallback to general if no cluster specified (shouldn't happen)
      return buildGeneralPrompt({
        sessionContext: ctx.sessionContext,
        subject: ctx.subject,
        transcript: ctx.transcript,
      });
    }

    const clusterPack = getClusterPack(ctx.decaCluster);
    const userMessage = buildUserMessage(ctx);

    return `${DECA_CORE_PROMPT}

${clusterPack}

${DECA_OUTPUT_CONTRACT}

---

${userMessage}`;
  }

  // Interview mode: compose core + cluster pack + output contract
  if (ctx.mode === 'jobInterviewPrep') {
    // Default to 'general' cluster if none specified
    const cluster = ctx.interviewCluster || 'general';
    const clusterPack = getInterviewClusterPack(cluster);
    const userMessage = buildUserMessage(ctx);

    return `${INTERVIEW_CORE_PROMPT}

${clusterPack}

${INTERVIEW_OUTPUT_CONTRACT}

---

${userMessage}`;
  }

  // Other modes (classPresentation, publicSpeaking) use the general prompt
  return buildGeneralPrompt({
    sessionContext: ctx.sessionContext,
    subject: ctx.subject,
    transcript: ctx.transcript,
  });
}

/**
 * Build the user message with session data
 */
function buildUserMessage(ctx: CoachPromptContext): string {
  return `## Session Context
${ctx.sessionContext}

## Scenario/Topic Provided by Speaker
${ctx.subject || '(No scenario provided)'}

## Transcript
${ctx.transcript}`;
}

/**
 * Validate that a cluster is valid for DECA mode
 */
export function isValidDecaCluster(cluster: string | undefined): cluster is DecaCluster {
  if (!cluster) return false;
  return ['marketing', 'finance', 'hospitalityTourism', 'businessManagementAdmin', 'entrepreneurship'].includes(cluster);
}

/**
 * Validate that a cluster is valid for Interview mode
 */
export function isValidInterviewCluster(cluster: string | undefined): cluster is InterviewCluster {
  if (!cluster) return false;
  return ['general', 'finance', 'consulting', 'technical'].includes(cluster);
}
