/**
 * Prompt system types
 */

export type PracticeMode = 'jobInterviewPrep' | 'deca';

export type DecaCluster =
  | 'marketing'
  | 'finance'
  | 'hospitalityTourism'
  | 'businessManagementAdmin'
  | 'entrepreneurship';

export type InterviewCluster =
  | 'general'
  | 'finance'
  | 'consulting'
  | 'technical';

export interface CoachPromptContext {
  mode: PracticeMode;
  transcript: string;
  sessionContext: string;
  decaCluster?: DecaCluster;
  interviewCluster?: InterviewCluster;
  performanceIndicators?: string[];
}
