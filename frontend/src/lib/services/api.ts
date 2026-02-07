/**
 * API Service
 * Frontend client for backend API endpoints
 */

import type { TranscriptResult, PracticeSpeechStats, PracticeSubject } from '../types/practice';
import type { QuestionType, QuestionTiming } from '../types/drills';
import type {
  ChatResponse,
  ConversationListItem,
  FullConversation,
  CoachFeedbackResponse,
} from '../types/coach';
import type {
  AnalysisResponse,
  ImprovementMode,
  ChatResponse as ImprovementChatResponse,
  ImprovementChat,
} from '../types/improvements';
import { getSupabaseBrowserClient } from '../supabase/client';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

/**
 * Get auth headers with Supabase access token
 */
async function getAuthHeaders(): Promise<Record<string, string>> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return {};

  // Try to get the current session
  let { data: { session } } = await supabase.auth.getSession();

  // If session is null, try refreshing it (handles stale/expired sessions)
  if (!session?.access_token) {
    const { data: refreshData } = await supabase.auth.refreshSession();
    session = refreshData.session;
  }

  if (!session?.access_token) {
    console.warn('[API] No valid session found for auth headers');
    return {};
  }

  return { Authorization: `Bearer ${session.access_token}` };
}

/**
 * Upload audio and get transcription
 */
export async function transcribeAudio(audioBlob: Blob): Promise<TranscriptResult> {
  const formData = new FormData();
  formData.append('audio', audioBlob, 'recording.webm');

  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/transcribe`, {
    method: 'POST',
    headers: authHeaders,
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Transcription failed' }));
    throw new Error(error.error || `Transcription failed: ${response.status}`);
  }

  return response.json();
}

/**
 * Request for coach notes
 */
export interface CoachNotesRequest {
  sessionId: string;
  transcript: string;
  durationSeconds: number;  // Actual speaking time
  targetDurationSeconds?: number;  // User's selected session length
  mode?: PracticeSubject;
  decaCluster?: string;
  interviewCluster?: string;
  interviewerRole?: string;
  interviewingFor?: string;
  speechStats?: {
    wordCount: number;
    fillerWordCount: number;
    weakLanguageCount: number;
    averageWPM: number;
  };
  postureStats?: {
    goodSeconds: number;
    armsCrossedSeconds: number;
    handsHiddenSeconds: number;
    slouchingSeconds: number;
  };
  subject?: string;
  performanceIndicators?: string[];
  questionTimings?: QuestionTiming[];
  origin?: 'drills' | 'self-practice';
}

/**
 * Get AI coach notes for a session
 */
export async function getCoachNotes(request: CoachNotesRequest): Promise<CoachFeedbackResponse> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/coach-notes`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Coach notes failed' }));
    throw new Error(error.error || `Coach notes failed: ${response.status}`);
  }

  return response.json();
}

/**
 * Check if backend is available
 */
export async function checkHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${API_BASE_URL}/health`);
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Response from PDF extraction endpoint
 */
export interface PdfExtractResponse {
  text: string;
  wordCount: number;
  usedFallback: boolean;
}

/**
 * Extract text from a PDF file
 */
export async function extractPdfText(file: File): Promise<PdfExtractResponse> {
  const formData = new FormData();
  formData.append("file", file);

  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/extract-pdf`, {
    method: "POST",
    headers: authHeaders,
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: "Failed to extract PDF text" }));
    throw new Error(error.error || "Failed to extract PDF text");
  }

  return response.json();
}

/**
 * Generate a session label from the prompt
 */
export async function generateSessionLabel(prompt: string): Promise<string> {
  const authHeaders = await getAuthHeaders();

  try {
    const response = await fetch(`${API_BASE_URL}/v1/generate-session-label`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
      },
      body: JSON.stringify({ prompt }),
    });

    if (!response.ok) {
      throw new Error("Failed to generate label");
    }

    const data = await response.json();
    return data.label || "Practice Session";
  } catch (error) {
    console.error("Label generation error:", error);
    return "Practice Session";
  }
}

/**
 * Response from OCR extraction endpoint
 */
export interface OcrExtractResponse {
  text: string;
  wordCount: number;
  source: string;
}

/**
 * Extract text from a PDF URL using OCR
 */
export async function extractPdfFromUrl(pdfUrl: string): Promise<OcrExtractResponse> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/ocr-extract`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify({ pdfUrl }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to extract PDF text' }));
    throw new Error(error.error || 'Failed to extract PDF text');
  }

  return response.json();
}

/**
 * Send a chat message to the coach
 */
export async function sendCoachMessage(
  sessionId: string,
  message: string
): Promise<ChatResponse> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/coach-chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify({ sessionId, message }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    if (response.status === 409 && error.contextPending) {
      throw new Error(error.error || 'Coach context is still being prepared');
    }
    throw new Error(error.error || 'Failed to send message');
  }

  return response.json();
}

/**
 * Check if transcript context is ready for coach chat
 */
export async function getCoachChatStatus(
  sessionId: string
): Promise<{ ready: boolean }> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/coach-chat/status/${sessionId}`, {
    headers: authHeaders,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to check chat status' }));
    throw new Error(error.error || 'Failed to check chat status');
  }

  return response.json();
}

/**
 * Get conversation history list
 */
export async function getCoachHistory(
  limit = 20,
  offset = 0
): Promise<{ conversations: ConversationListItem[]; total: number }> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(
    `${API_BASE_URL}/v1/coach-history?limit=${limit}&offset=${offset}`,
    {
      headers: authHeaders,
    }
  );

  if (!response.ok) {
    throw new Error('Failed to fetch history');
  }

  return response.json();
}

/**
 * Get full conversation for a session
 */
export async function getCoachConversation(sessionId: string): Promise<FullConversation> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/coach-history/${sessionId}`, {
    headers: authHeaders,
  });

  if (!response.ok) {
    if (response.status === 410) {
      throw new Error('This conversation has expired');
    }
    throw new Error('Failed to fetch conversation');
  }

  return response.json();
}

/**
 * Delete a coaching session
 */
export async function deleteCoachSession(sessionId: string): Promise<void> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/coach-history/${sessionId}`, {
    method: 'DELETE',
    headers: authHeaders,
  });

  if (!response.ok) {
    throw new Error('Failed to delete session');
  }
}

/**
 * Interview question structure
 */
export interface InterviewQuestion {
  text: string;
  type: QuestionType;
}

/**
 * Tweak interview questions based on context
 */
export async function tweakInterviewQuestions(params: {
  questions: InterviewQuestion[];
  interviewerRole?: string;
  interviewingFor?: string;
}): Promise<{ questions: InterviewQuestion[] }> {
  // Skip API call if no context provided
  if (!params.interviewerRole && !params.interviewingFor) {
    return { questions: params.questions };
  }

  const authHeaders = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/v1/interview-questions/tweak`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    // Fallback to original questions on error
    return { questions: params.questions };
  }

  return response.json();
}

/**
 * Get improvement analysis for all modes
 */
export async function getImprovementAnalysis(): Promise<AnalysisResponse> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/improvements/analysis`, {
    headers: authHeaders,
  });

  if (!response.ok) {
    throw new Error('Failed to fetch improvement analysis');
  }

  return response.json();
}

/**
 * Refresh improvement analysis for a specific mode
 */
export async function refreshImprovementAnalysis(mode: ImprovementMode): Promise<{
  topIssues: Array<{ id: string; title: string; description: string; evidence: string[]; score: number }>;
  generatedAt: string;
  hasNewSessions: boolean;
  sessionCount: number;
}> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/improvements/analysis/refresh`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify({ mode }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Refresh failed' }));
    throw new Error(error.error || 'Failed to refresh analysis');
  }

  return response.json();
}

/**
 * Get an existing improvement chat
 */
export async function getImprovementChat(chatId: string): Promise<ImprovementChat> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/improvements/chat/${chatId}`, {
    headers: authHeaders,
  });

  if (!response.ok) {
    if (response.status === 410) {
      throw new Error('This conversation has expired');
    }
    throw new Error('Failed to fetch chat');
  }

  return response.json();
}

/**
 * Create or send message in improvement chat
 */
export async function sendImprovementChatMessage(params: {
  mode: ImprovementMode;
  chatType: 'topic' | 'plan';
  topicId?: string;
  message?: string;
  createNew?: boolean;
}): Promise<ImprovementChatResponse> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/improvements/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Chat failed' }));
    throw new Error(error.error || 'Failed to send message');
  }

  return response.json();
}

/**
 * Delete (expire) an improvement chat
 */
export async function deleteImprovementChat(chatId: string): Promise<void> {
  const authHeaders = await getAuthHeaders();

  const response = await fetch(`${API_BASE_URL}/v1/improvements/chat/${chatId}`, {
    method: 'DELETE',
    headers: authHeaders,
  });

  if (!response.ok) {
    throw new Error('Failed to delete chat');
  }
}
