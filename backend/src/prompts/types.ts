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

export interface CoachPromptContext {
  mode: PracticeMode;
  decaCluster?: DecaCluster;
  sessionContext: string;
  subject: string;
  transcript: string;
}
