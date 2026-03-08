/**
 * Improvements Types
 * Types for the improvements analysis and chat system
 */

export type ImprovementMode = 'deca' | 'interview';
export type ImprovementType = 'analysis' | 'topic_chat' | 'plan_chat' | 'history';

export interface TopIssue {
  id: string;           // slug like 'rambling-answers'
  title: string;        // "Rambling Answers"
  description: string;  // "Consistently exceeding time limits..."
  evidence: string[];   // Quotes from sessions
  score: number;        // Combined frequency × recency × impact
}

export interface ImprovementAnalysis {
  id: string;
  userId: string;
  mode: ImprovementMode;
  type: 'analysis';
  topIssues: TopIssue[];
  sessionsUsed: string[];
  createdAt: string;
  expiresAt: string;
}

export interface ImprovementHistory {
  id: string;
  userId: string;
  mode: ImprovementMode;
  type: 'history';
  topIssues: TopIssue[];
  sessionsUsed: string[];
  createdAt: string;
  expiresAt: null;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  created_at: string;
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

export interface ImprovementChat {
  id: string;
  userId: string;
  mode: ImprovementMode;
  type: 'topic_chat' | 'plan_chat';
  topicId: string | null;
  messages: ChatMessage[];
  messageSummary: { content: string; covers_through_index: number } | null;
  context: TopicChatContext | PlanChatContext;
  createdAt: string;
  expiresAt: string;
}

export interface ImprovementRow {
  id: string;
  user_id: string;
  mode: ImprovementMode;
  type: ImprovementType;
  top_issues: TopIssue[] | null;
  sessions_used: string[] | null;
  topic_id: string | null;
  messages: ChatMessage[] | null;
  message_summary: { content: string; covers_through_index: number } | null;
  context: TopicChatContext | PlanChatContext | null;
  created_at: string;
  expires_at: string | null;
  update_version: number;
}

// API request/response types
export interface AnalysisResponse {
  deca: {
    topIssues: TopIssue[];
    generatedAt: string;
    hasNewSessions: boolean;
    sessionCount: number;
  } | null;
  interview: {
    topIssues: TopIssue[];
    generatedAt: string;
    hasNewSessions: boolean;
    sessionCount: number;
  } | null;
  modeProgress: {
    deca: {
      sessionCount: number;
      sessionsNeeded: number;
      isReady: boolean;
    };
    interview: {
      sessionCount: number;
      sessionsNeeded: number;
      isReady: boolean;
    };
  };
  planStatus: {
    deca: {
      hasPlan: boolean;
    };
    interview: {
      hasPlan: boolean;
    };
  };
  minimumSessionsRequired: number;
}

export interface ChatRequest {
  mode: ImprovementMode;
  chatType: 'topic' | 'plan';
  topicId?: string;
  message?: string;
  createNew?: boolean;
}

export interface ChatResponse {
  chatId: string;
  reply: string;
  messageCount: number;
  isNewChat: boolean;
  messages?: ChatMessage[];
  suggestions?: string[];
}

// Constants
export const IMPROVEMENT_LIMITS = {
  MIN_SESSIONS: 3,
  MAX_SESSIONS: 5,
  ANALYSIS_EXPIRY_HOURS: 24,
  CHAT_EXPIRY_HOURS: 24,
  MAX_MESSAGE_CHARS: 3000,
  MAX_MESSAGES: 30,
  ROLLING_WINDOW_SIZE: 5,
  SUMMARIZE_EVERY: 6,
  TRANSCRIPT_SUMMARY_LIMIT: 30000,
} as const;
