/**
 * Coach Chat Types
 * Types for the conversational coaching feature
 */

export interface ChatMessage {
  role: 'assistant' | 'user';
  content: string;
  created_at: string; // ISO timestamp
}

export interface TranscriptContext {
  // Overview
  summary: string; // 50 words max
  scenario: string; // The prompt/situation they practiced

  // Content analysis
  keyPoints: string[]; // 3-5 main arguments/points made
  notableQuotes: string[]; // 2-3 verbatim snippets
  structure: string; // How they organized their response

  // Performance
  strengths: string[]; // 2-3 things done well
  identifiedIssues: string[]; // 2-3 areas for improvement
  deliveryNotes: string; // Tone, pacing observations

  // Mode-specific (nullable)
  questionsAsked: string[] | null; // Interview mode - questions responded to
  keyTerminology: string[] | null; // Domain terms used (DECA/technical)

  // Competition-specific (DECA, FBLA, etc.)
  rubricGrading: RubricItem[] | null;
}

export interface RubricItem {
  criteria: string; // e.g., "Knowledge of business concepts"
  score: string; // e.g., "Meets expectations" or "3/5"
  notes: string; // Brief explanation
}

export interface MessageSummary {
  content: string;
  covers_through_index: number; // 0-indexed, which messages this summary covers
}

export interface CoachNoteRow {
  id: string;
  session_id: string;
  user_id: string;
  notes: string;
  messages: ChatMessage[];
  suggested_questions?: string[] | null;
  transcript_context: TranscriptContext | null;
  message_summary: MessageSummary | null;
  scenario_text: string | null;
  performance_indicators: string[] | null;
  expires_at: string;
  created_at: string;
}

export interface ExpandableSentence {
  text: string;
  topic: string;
}

export interface CoachFeedbackResponse {
  feedback: string;
  expandableSentences: ExpandableSentence[];
  suggestedQuestions: string[];
  transcriptContext: TranscriptContext | null;
  transcriptContextPending?: boolean;
  messageLimit?: number;
}

export interface ChatTool {
  name: 'get_full_transcript' | 'search_transcript' | 'get_domain_knowledge';
  parameters?: Record<string, string>;
}

// Constants (easily configurable for tiers)
export const CHAT_LIMITS = {
  MAX_MESSAGES: 30,
  MAX_MESSAGE_CHARS: 1300,
  MAX_MESSAGE_WORDS: 200,
  MAX_LLM_RESPONSE_WORDS: 200,
  MAX_LLM_RESPONSE_CHARS: 1500,
  ROLLING_WINDOW_SIZE: 5,
  SUMMARIZE_EVERY: 5,
  MAX_TRANSCRIPT_CONTEXT_TOKENS: 3500,
} as const;
