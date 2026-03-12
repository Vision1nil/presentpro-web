/**
 * Coach Chat Types (Frontend)
 */

export interface ChatMessage {
  role: 'assistant' | 'user';
  content: string;
  created_at: string;
}

export interface TranscriptContext {
  summary: string;
  scenario: string;
  keyPoints: string[];
  notableQuotes: string[];
  structure: string;
  strengths: string[];
  identifiedIssues: string[];
  deliveryNotes: string;
  questionsAsked: string[] | null;
  keyTerminology: string[] | null;
  rubricGrading: {
    criteria: string;
    score: string;
    notes: string;
  }[] | null;
}

export interface ConversationListItem {
  sessionId: string;
  title: string;
  mode: string;
  cluster: string | null;
  date: string;
  durationSeconds: number;
  messageCount: number;
  messageLimit?: number;
  limitReached?: boolean;
  coachSnippet: string;
  expiresAt: string;
}

export interface FullConversation {
  noteId?: string | null;
  sessionId: string;
  title: string;
  mode: string;
  cluster: string | null;
  date: string;
  durationSeconds: number;
  notes: string;
  expandableSentences?: ExpandableSentence[];
  suggestedQuestions?: string[];
  messages: ChatMessage[];
  messageCount: number;
  messageLimit?: number;
  limitReached: boolean;
  expiresAt?: string | null;
  videoUrl?: string | null;
  videoUploadStatus?: 'none' | 'pending' | 'complete' | 'failed';
  videoUploadError?: string | null;
  videoUploadedAt?: string | null;
}

export interface ChatResponse {
  reply: string;
  suggestedQuestions?: string[];
  messageCount: number;
  messageLimit?: number;
  limitReached: boolean;
  persistenceError?: boolean; // True if message save failed (response still valid)
  contextPending?: boolean;
}

export interface CoachNotesResponse {
  notes: string;
  transcriptContext: TranscriptContext | null;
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

export const CHAT_LIMITS = {
  MAX_MESSAGES: 30,
  MAX_MESSAGE_CHARS: 1300,
  MAX_MESSAGE_WORDS: 200,
} as const;
