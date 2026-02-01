/**
 * Prompt system types
 */

export type PracticeMode =
  | 'jobInterviewPrep'
  | 'classPresentation'
  | 'publicSpeaking'
  | 'deca';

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
  decaCluster?: DecaCluster;
  interviewCluster?: InterviewCluster;
  sessionContext: string;
  subject: string;
  transcript: string;
}
