/**
 * Prompt Composer
 * Builds the appropriate prompt based on practice mode and cluster
 */

import type { CoachPromptContext, PracticeMode, DecaCluster } from './types.js';
import { buildGeneralPrompt } from './general.js';
import { DECA_CORE_PROMPT } from './deca/core.js';
import { DECA_OUTPUT_CONTRACT } from './deca/outputContract.js';
import { getClusterPack } from './deca/clusters/index.js';

export type { CoachPromptContext, PracticeMode, DecaCluster };

/**
 * Build the full prompt for a coaching session
 */
export function buildCoachPrompt(ctx: CoachPromptContext): string {
  // Non-DECA modes use the general prompt
  if (ctx.mode !== 'deca') {
    return buildGeneralPrompt({
      sessionContext: ctx.sessionContext,
      subject: ctx.subject,
      transcript: ctx.transcript,
    });
  }

  // DECA mode: compose core + cluster pack + output contract
  if (!ctx.decaCluster) {
    // Fallback to general if no cluster specified (shouldn't happen)
    return buildGeneralPrompt({
      sessionContext: ctx.sessionContext,
      subject: ctx.subject,
      transcript: ctx.transcript,
    });
  }

  const clusterPack = getClusterPack(ctx.decaCluster);

  // Build the user message with session data
  const userMessage = `
## Session Context
${ctx.sessionContext}

## Scenario/Topic Provided by Speaker
${ctx.subject || '(No scenario provided)'}

## Transcript
${ctx.transcript}`;

  // Compose: system prompt = core + cluster + output contract
  // Then append the user message
  return `${DECA_CORE_PROMPT}

${clusterPack}

${DECA_OUTPUT_CONTRACT}

---

${userMessage}`;
}

/**
 * Validate that a cluster is valid for DECA mode
 */
export function isValidDecaCluster(cluster: string | undefined): cluster is DecaCluster {
  if (!cluster) return false;
  return ['marketing', 'finance', 'hospitalityTourism', 'businessManagementAdmin', 'entrepreneurship'].includes(cluster);
}
