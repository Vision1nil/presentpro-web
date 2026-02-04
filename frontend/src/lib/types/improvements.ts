/**
 * Improvements Types (Frontend)
 */

export type ImprovementMode = 'deca' | 'interview';

export interface TopIssue {
  id: string;
  title: string;
  description: string;
  evidence: string[];
  score: number;
}

export interface ModeAnalysis {
  topIssues: TopIssue[];
  generatedAt: string;
  hasNewSessions: boolean;
  sessionCount: number;
}

export interface AnalysisResponse {
  deca: ModeAnalysis | null;
  interview: ModeAnalysis | null;
  minimumSessionsRequired: number;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
}

export interface ImprovementChat {
  chatId: string;
  mode: ImprovementMode;
  chatType: 'topic' | 'plan';
  topicId: string | null;
  messages: ChatMessage[];
  messageCount: number;
  expiresAt: string;
}

export interface ChatResponse {
  chatId: string;
  reply: string;
  messageCount: number;
  isNewChat: boolean;
}

export interface TopicChatContext {
  topic: TopIssue;
  evidence: string[];
  profile: {
    mode: ImprovementMode;
    otherIssues: string[];
    sessionCount: number;
  };
}

export interface PlanChatContext {
  topIssues: TopIssue[];
  mode: ImprovementMode;
  sessionCount: number;
  hasBothModes: boolean;
}

export const IMPROVEMENT_LIMITS = {
  MIN_SESSIONS: 3,
  MAX_MESSAGE_CHARS: 1500,
  MAX_MESSAGES: 30,
} as const;
