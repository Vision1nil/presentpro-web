/**
 * Interview Cluster Packs Index
 */

import type { InterviewCluster } from '../../types.js';
import { GENERAL_INTERVIEW_CLUSTER } from './general.js';
import { FINANCE_INTERVIEW_CLUSTER } from './finance.js';
import { CONSULTING_INTERVIEW_CLUSTER } from './consulting.js';
import { TECHNICAL_INTERVIEW_CLUSTER } from './technical.js';

export const INTERVIEW_CLUSTER_PACKS: Record<InterviewCluster, string> = {
  general: GENERAL_INTERVIEW_CLUSTER,
  finance: FINANCE_INTERVIEW_CLUSTER,
  consulting: CONSULTING_INTERVIEW_CLUSTER,
  technical: TECHNICAL_INTERVIEW_CLUSTER,
};

export function getInterviewClusterPack(cluster: InterviewCluster): string {
  return INTERVIEW_CLUSTER_PACKS[cluster];
}
