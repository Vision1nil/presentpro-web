/**
 * Prompt system types
 */

export type PracticeMode = 'jobInterviewPrep' | 'deca' | 'generalPresentation';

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

export type QuestionType =
  | 'behavioral'
  | 'technical'
  | 'motivational'
  | 'situational'
  | 'general';

/**
 * Timing data for a single question in real-time interview mode
 */
export interface QuestionTiming {
  questionNumber: number;
  questionText: string;
  questionType: QuestionType;
  startTime: number;
  endTime: number;
  durationSeconds: number;
}

export interface CoachPromptContext {
  mode: PracticeMode;
  transcript: string;
  sessionContext: string;
  decaCluster?: DecaCluster;
  interviewCluster?: InterviewCluster;
  performanceIndicators?: string[];
  twentyFirstCenturySkills?: string[];
  questionTimings?: QuestionTiming[];
  isTeamRoleplay?: boolean;
  expectedSpeakerCount?: 2;
}
