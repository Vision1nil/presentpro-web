/**
 * Prompt Composer
 * Builds the appropriate prompt based on practice mode and cluster
 */

import type { CoachPromptContext, PracticeMode, DecaCluster, InterviewCluster } from './types.js';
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
      prompt += getClusterPack(decaCluster) + '\n\n';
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
