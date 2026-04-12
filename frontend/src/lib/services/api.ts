/**
 * API Service
 * Frontend client for backend API endpoints
 */

import type {
  TranscriptResult,
  PracticeSpeechStats,
  PracticeSubject,
  TranscriptToken,
  TranscriptUtterance,
} from '../types/practice';
import type {
  GenerateAIScenarioRequest,
  GenerateAIScenarioResponse,
  GeneratedDrillRecord,
  GeneratedDrillSummary,
  QuestionType,
  QuestionTiming,
} from '../types/drills';
import type {
  AdminDecaCatalogBatchProgress,
  AdminDecaCatalogDeleteAllResponse,
  AdminDecaCatalogStartRequest,
  AdminDecaCatalogStartResponse,
  AdminDecaCatalogSummaryResponse,
} from '../types/adminDecaCatalog';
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
import type {
  BillingStatusResponse,
  CheckoutSessionResponse,
  PortalSessionResponse,
  PlanCode,
  StartSignupCheckoutRequest,
  CheckoutResultResponse,
} from '../types/billing.js';
import type { PublicContactSubmissionRequest, PublicContactSubmissionResponse } from '../types/contact.js';
import type {
  PublicDecaCatalogResponse,
  PublicDecaCatalogScenario,
  PublicDecaCatalogSummaryResponse,
  PublicDecaCatalogTopicsResponse,
} from '../types/publicDecaCatalog';
import { getSupabaseBrowserClient } from '../supabase/client';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
const REQUEST_TIMEOUT_MS = 30_000;
const IMPROVEMENTS_ANALYSIS_REQUEST_TIMEOUT_MS = 120_000;
const TRANSCRIBE_REQUEST_TIMEOUT_MS = 180_000;
const VIDEO_UPLOAD_REQUEST_TIMEOUT_MS = 600_000;
const IDLE_TAB_REFRESH_MESSAGE = 'Connection changed while this tab was idle. Please refresh this tab and try again.';

type PracticeSessionMode = 'jobInterviewPrep' | 'deca' | 'generalPresentation';
export type RouteScope = 'default' | 'demo';
const QUESTION_TYPES = ['behavioral', 'technical', 'motivational', 'situational', 'general'] as const;
let forcedSessionRefreshPromise: Promise<boolean> | null = null;

function scopePrefix(routeScope: RouteScope = 'default'): string {
  return routeScope === 'demo' ? '/v1/demo' : '/v1';
}

async function fetchWithTimeout(
  input: RequestInfo | URL,
  init: RequestInit = {},
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const signal = init.signal;

  const abortFromCaller = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      controller.abort();
    } else {
      signal.addEventListener('abort', abortFromCaller, { once: true });
    }
  }

  const timeout = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    return await globalThis.fetch(input, { ...init, signal: controller.signal });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError' && !signal?.aborted) {
      throw new Error(`Request timed out after ${timeoutMs}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    if (signal) {
      signal.removeEventListener('abort', abortFromCaller);
    }
  }
}

function normalizeQuestionType(value: unknown, fallback: QuestionType): QuestionType {
  if (typeof value !== 'string') return fallback;
  const normalized = value.trim().toLowerCase();
  if ((QUESTION_TYPES as readonly string[]).includes(normalized)) {
    return normalized as QuestionType;
  }
  if (normalized.includes('behavior')) return 'behavioral';
  if (normalized.includes('tech')) return 'technical';
  if (normalized.includes('motivat')) return 'motivational';
  if (normalized.includes('situat') || normalized.includes('scenario')) return 'situational';
  if (normalized.includes('general')) return 'general';
  return fallback;
}

function sanitizeQuestionTimings(questionTimings?: QuestionTiming[]): QuestionTiming[] | undefined {
  if (!questionTimings || questionTimings.length === 0) return undefined;

  return questionTimings.map((timing) => ({
    questionNumber: Number.isFinite(timing.questionNumber) && timing.questionNumber > 0
      ? timing.questionNumber
      : 1,
    questionText: typeof timing.questionText === 'string'
      ? timing.questionText.slice(0, 2000)
      : '',
    questionType: normalizeQuestionType(timing.questionType, 'general'),
    startTime: Number.isFinite(timing.startTime) && timing.startTime >= 0 ? timing.startTime : 0,
    endTime: Number.isFinite(timing.endTime) && timing.endTime >= 0 ? timing.endTime : 0,
    durationSeconds: Number.isFinite(timing.durationSeconds) && timing.durationSeconds >= 0
      ? timing.durationSeconds
      : 0,
  }));
}

export interface PracticeSessionResponse {
  session: {
    id: string;
    created_at?: string | null;
    duration_seconds?: number | null;
    title?: string | null;
    subject?: string | null;
    mode?: PracticeSessionMode;
    deca_cluster?: string | null;
    interview_cluster?: string | null;
    is_team_roleplay?: boolean | null;
    expected_speaker_count?: 2 | null;
    transcript: string | null;
    word_count: number | null;
    filler_word_count: number | null;
    weak_language_count: number | null;
    avg_wpm: number | null;
    filler_events: Array<{ text: string; timeOffsetSeconds: number; type: 'filler' | 'weakLanguage' }> | null;
    weak_language_events: Array<{ text: string; timeOffsetSeconds: number; type: 'filler' | 'weakLanguage' }> | null;
    wpm_series: Array<{ startSeconds: number; endSeconds: number; wpm: number; wordCount: number }> | null;
    question_timings: QuestionTiming[] | null;
  };
}

export interface ProfileResponse {
  profile: {
    id: string;
    email: string | null;
    first_name: string | null;
    last_name: string | null;
    date_of_birth: string | null;
    save_practice_videos: boolean;
    posthog_analytics_enabled: boolean;
    full_name?: string | null;
    created_at: string;
    updated_at: string;
  };
}

export interface DemoStateResponse {
  billing: {
    isPaid: boolean;
    accessLevel: string;
    planCode: PlanCode;
  };
  demo: {
    status: 'eligible' | 'in_progress' | 'completed' | 'expired';
    sessionId: string | null;
    startedAt: string | null;
    completedAt: string | null;
    resultsExpiresAt: string | null;
  };
  profile: {
    requiresCompletion: boolean;
    firstName: string | null;
    lastName: string | null;
    dateOfBirth: string | null;
    email: string | null;
  };
}

/**
 * Get auth headers with Supabase access token
 */
async function getAuthHeaders(options: { forceRefresh?: boolean } = {}): Promise<Record<string, string>> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return {};
  const { forceRefresh = false } = options;

  // Try to get the current session
  let { data: { session } } = await supabase.auth.getSession();

  // If forced, or if session is null, try refreshing it (handles stale/expired sessions)
  if (forceRefresh || !session?.access_token) {
    const { data: refreshData } = await supabase.auth.refreshSession();
    session = refreshData.session;
  }

  if (!session?.access_token) {
    console.warn('[API] No valid session found for auth headers');
    return {};
  }

  return { Authorization: `Bearer ${session.access_token}` };
}

function isRecoverableNetworkError(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const message = error.message.toLowerCase();
  return message.includes('failed to fetch') || message.includes('request timed out after');
}

async function forceRefreshAuthSession(): Promise<boolean> {
  if (forcedSessionRefreshPromise) {
    return forcedSessionRefreshPromise;
  }

  forcedSessionRefreshPromise = (async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return false;

    try {
      const { data, error } = await supabase.auth.refreshSession();
      if (error) {
        console.warn('[API] Failed to refresh auth session:', error.message);
        return false;
      }
      return Boolean(data.session?.access_token);
    } catch (refreshError) {
      console.warn('[API] Session refresh threw unexpectedly:', refreshError);
      return false;
    }
  })().finally(() => {
    forcedSessionRefreshPromise = null;
  });

  return forcedSessionRefreshPromise;
}

type RequestInitWithObjectHeaders = RequestInit & { headers?: Record<string, string> };

async function fetchWithAuthRecovery(
  input: string,
  init: RequestInitWithObjectHeaders = {},
  timeoutMs = REQUEST_TIMEOUT_MS
): Promise<Response> {
  const makeRequest = async (forceRefresh: boolean): Promise<Response> => {
    const authHeaders = await getAuthHeaders({ forceRefresh });
    return fetchWithTimeout(input, {
      ...init,
      headers: {
        ...(init.headers ?? {}),
        ...authHeaders,
      },
    }, timeoutMs);
  };

  try {
    const firstResponse = await makeRequest(false);
    if (firstResponse.status !== 401) {
      return firstResponse;
    }

    const didRefresh = await forceRefreshAuthSession();
    if (!didRefresh) {
      return firstResponse;
    }

    return makeRequest(false);
  } catch (error) {
    if (!isRecoverableNetworkError(error)) {
      throw error;
    }

    const didRefresh = await forceRefreshAuthSession();
    if (!didRefresh) {
      throw new Error(IDLE_TAB_REFRESH_MESSAGE);
    }

    try {
      return await makeRequest(false);
    } catch (retryError) {
      if (isRecoverableNetworkError(retryError)) {
        throw new Error(IDLE_TAB_REFRESH_MESSAGE);
      }
      throw retryError;
    }
  }
}

/**
 * Upload audio and get transcription
 */
export async function transcribeAudio(
  audioBlob: Blob,
  routeScope: RouteScope = 'default',
  sessionId?: string
): Promise<TranscriptResult> {
  const preparedAudioBlob = await prepareAudioUploadBlob(audioBlob);
  const formData = new FormData();
  formData.append('audio', preparedAudioBlob, resolveAudioUploadFilename(preparedAudioBlob));
  if (sessionId) {
    formData.append('sessionId', sessionId);
  }

  const authHeaders = await getAuthHeaders();

  const response = await fetchWithTimeout(`${API_BASE_URL}${scopePrefix(routeScope)}/transcribe`, {
    method: 'POST',
    headers: authHeaders,
    body: formData,
  }, TRANSCRIBE_REQUEST_TIMEOUT_MS);

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Transcription failed' }));
    throw new Error(error.error || `Transcription failed: ${response.status}`);
  }

  return response.json();
}

function resolveAudioUploadFilename(audioBlob: Blob): string {
  const mimeType = audioBlob.type.toLowerCase().split(';', 1)[0]?.trim();

  switch (mimeType) {
    case 'audio/mp4':
    case 'audio/x-m4a':
      return 'recording.m4a';
    case 'audio/ogg':
      return 'recording.ogg';
    case 'audio/wav':
    case 'audio/wave':
    case 'audio/x-wav':
      return 'recording.wav';
    case 'audio/mp3':
    case 'audio/mpeg':
      return 'recording.mp3';
    case 'audio/flac':
      return 'recording.flac';
    case 'audio/aac':
      return 'recording.aac';
    case 'audio/webm':
    default:
      return 'recording.webm';
  }
}

async function prepareAudioUploadBlob(audioBlob: Blob): Promise<Blob> {
  const inferredMimeType = await inferAudioMimeTypeFromSignature(audioBlob);
  const declaredMimeType = audioBlob.type.toLowerCase().split(';', 1)[0]?.trim();

  if (!inferredMimeType || inferredMimeType === declaredMimeType) {
    return audioBlob;
  }

  return new Blob([await audioBlob.arrayBuffer()], { type: inferredMimeType });
}

async function inferAudioMimeTypeFromSignature(audioBlob: Blob): Promise<string | null> {
  const bytes = new Uint8Array(await audioBlob.slice(0, 16).arrayBuffer());

  if (bytes.length >= 4) {
    if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3) {
      return 'audio/webm';
    }

    if (bytes[0] === 0x4f && bytes[1] === 0x67 && bytes[2] === 0x67 && bytes[3] === 0x53) {
      return 'audio/ogg';
    }

    if (bytes[0] === 0x66 && bytes[1] === 0x4c && bytes[2] === 0x61 && bytes[3] === 0x43) {
      return 'audio/flac';
    }

    if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
      return 'audio/mpeg';
    }
  }

  if (bytes.length >= 2) {
    if (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) {
      return 'audio/mpeg';
    }

    if (bytes[0] === 0xff && (bytes[1] & 0xf6) === 0xf0) {
      return 'audio/aac';
    }
  }

  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x41 &&
    bytes[10] === 0x56 &&
    bytes[11] === 0x45
  ) {
    return 'audio/wav';
  }

  if (
    bytes.length >= 8 &&
    bytes[4] === 0x66 &&
    bytes[5] === 0x74 &&
    bytes[6] === 0x79 &&
    bytes[7] === 0x70
  ) {
    return 'audio/mp4';
  }

  return null;
}

/**
 * Request for coach notes
 */
export interface CoachNotesRequest {
  sessionId: string;
  transcript: string;
  utterances?: TranscriptUtterance[];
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
  origin?: 'drills' | 'custom-practice';
}

/**
 * Get AI coach notes for a session
 */
export async function getCoachNotes(
  request: CoachNotesRequest,
  routeScope: RouteScope = 'default'
): Promise<CoachFeedbackResponse> {
  const authHeaders = await getAuthHeaders();
  const payload = {
    ...request,
    questionTimings: sanitizeQuestionTimings(request.questionTimings),
  };

  const response = await fetchWithTimeout(`${API_BASE_URL}${scopePrefix(routeScope)}/coach-notes`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(payload),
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
    const response = await fetchWithTimeout(`${API_BASE_URL}/health`);
    return response.ok;
  } catch {
    return false;
  }
}

export async function createPracticeSession(payload: {
  mode: PracticeSessionMode;
  sessionStartProof: string;
  durationSeconds: number;
  subject?: string;
  decaCluster?: string;
  interviewCluster?: string;
  title?: string;
  questionTimings?: QuestionTiming[];
  isTeamRoleplay?: boolean;
  expectedSpeakerCount?: 2;
}, routeScope: RouteScope = 'default'): Promise<{ id: string; createdAt: string }> {
  const authHeaders = await getAuthHeaders();
  const sanitizedPayload = {
    ...payload,
    title: typeof payload.title === 'string' ? payload.title.slice(0, 200) : payload.title,
    questionTimings: sanitizeQuestionTimings(payload.questionTimings),
  };
  const response = await fetchWithTimeout(`${API_BASE_URL}${scopePrefix(routeScope)}/sessions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(sanitizedPayload),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to create session' }));
    throw new Error(error.error || 'Failed to create session');
  }

  return response.json();
}

export async function startPracticeSession(payload: {
  mode: PracticeSessionMode;
  subject?: string;
  decaCluster?: string;
  interviewCluster?: string;
  isTeamRoleplay?: boolean;
  expectedSpeakerCount?: 2;
}, routeScope: RouteScope = 'default'): Promise<{ sessionId: string; sessionStartProof: string; startedAt: string }> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(`${API_BASE_URL}${scopePrefix(routeScope)}/sessions/start`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to start session' }));
    throw new Error(error.error || 'Failed to start session');
  }

  return response.json();
}

export async function getPracticeSession(
  sessionId: string,
  routeScope: RouteScope = 'default'
): Promise<PracticeSessionResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(`${API_BASE_URL}${scopePrefix(routeScope)}/sessions/${sessionId}`, {
    headers: authHeaders,
  });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error('Session not found');
    }
    const error = await response.json().catch(() => ({ error: 'Failed to fetch session' }));
    throw new Error(error.error || 'Failed to fetch session');
  }

  return response.json();
}

export async function patchPracticeSessionSpeechStats(
  sessionId: string,
  payload: {
    wordCount: number;
    fillerWordCount: number;
    weakLanguageCount: number;
    averageWPM: number;
    transcript?: string;
    fillerEvents: Array<{ text: string; timeOffsetSeconds: number; type: 'filler' | 'weakLanguage' }>;
    weakLanguageEvents: Array<{ text: string; timeOffsetSeconds: number; type: 'filler' | 'weakLanguage' }>;
    wpmSeries: Array<{ startSeconds: number; endSeconds: number; wpm: number; wordCount: number }>;
  },
  routeScope: RouteScope = 'default'
): Promise<void> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(`${API_BASE_URL}${scopePrefix(routeScope)}/sessions/${sessionId}/speech-stats`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to update speech stats' }));
    throw new Error(error.error || 'Failed to update speech stats');
  }
}

export async function uploadPracticeVideo(
  sessionId: string,
  videoFile: Blob,
  routeScope: RouteScope = 'default'
): Promise<void> {
  const authHeaders = await getAuthHeaders();
  const formData = new FormData();
  formData.append('video', videoFile, 'recording.webm');

  const response = await fetchWithTimeout(`${API_BASE_URL}${scopePrefix(routeScope)}/sessions/${sessionId}/video`, {
    method: 'POST',
    headers: authHeaders,
    body: formData,
  }, VIDEO_UPLOAD_REQUEST_TIMEOUT_MS);

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to upload video' }));
    throw new Error(error.error || 'Failed to upload video');
  }
}

/**
 * Direct video upload control-plane: request signed upload credentials
 */
export interface VideoUploadIntentResponse {
  bucket: string;
  path: string;
  token: string;
  signedUrl: string;
}

export async function createVideoUploadIntent(
  sessionId: string,
  mimeType: string,
  fileSizeBytes: number,
  routeScope: RouteScope = 'default'
): Promise<VideoUploadIntentResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(
    `${API_BASE_URL}${scopePrefix(routeScope)}/sessions/${encodeURIComponent(sessionId)}/video/upload-intent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders },
      body: JSON.stringify({ mimeType, fileSizeBytes }),
    },
  );

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to create upload intent' }));
    throw new Error(error.error || 'Failed to create upload intent');
  }

  return response.json();
}

/**
 * Direct video upload control-plane: confirm upload completed
 */
export async function completeVideoUpload(
  sessionId: string,
  routeScope: RouteScope = 'default'
): Promise<{ status: 'complete' | 'failed' }> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(
    `${API_BASE_URL}${scopePrefix(routeScope)}/sessions/${encodeURIComponent(sessionId)}/video/complete`,
    {
      method: 'POST',
      headers: authHeaders,
    },
  );

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to complete video upload' }));
    throw new Error(error.error || 'Failed to complete video upload');
  }

  return response.json();
}

/**
 * Upload a file directly to a Supabase Storage signed URL.
 * The signedUrl already contains the token, so no extra auth is needed.
 */
export async function uploadToSignedUrl(
  signedUrl: string,
  _token: string,
  file: Blob,
  mimeType: string,
): Promise<void> {
  const response = await fetchWithTimeout(signedUrl, {
    method: 'PUT',
    headers: { 'Content-Type': mimeType },
    body: file,
  }, VIDEO_UPLOAD_REQUEST_TIMEOUT_MS);

  if (!response.ok) {
    throw new Error(`Direct upload failed: ${response.status}`);
  }
}

export async function getProfile(): Promise<ProfileResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/profile`, {
    headers: authHeaders,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to fetch profile' }));
    throw new Error(error.error || 'Failed to fetch profile');
  }

  return response.json();
}

export async function updateProfileViaApi(payload: {
  first_name: string | null;
  last_name: string | null;
  date_of_birth: string | null;
  save_practice_videos: boolean;
  posthog_analytics_enabled: boolean;
}): Promise<void> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/profile`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to update profile' }));
    throw new Error(error.error || 'Failed to update profile');
  }
}

export async function deleteCoachNoteById(
  noteId: string,
  routeScope: RouteScope = 'default'
): Promise<void> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(`${API_BASE_URL}${scopePrefix(routeScope)}/coach-history/note/${noteId}`, {
    method: 'DELETE',
    headers: authHeaders,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to delete note' }));
    throw new Error(error.error || 'Failed to delete note');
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

  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/extract-pdf`, {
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
    const response = await fetchWithTimeout(`${API_BASE_URL}/v1/generate-session-label`, {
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
export async function extractPdfFromUrl(
  pdfUrl: string,
  routeScope: RouteScope = 'default'
): Promise<OcrExtractResponse> {
  const authHeaders = await getAuthHeaders();

  const response = await fetchWithTimeout(`${API_BASE_URL}${scopePrefix(routeScope)}/ocr-extract`, {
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
 * Generate an AI-backed interview or DECA scenario
 */
export async function generateAIScenario(payload: GenerateAIScenarioRequest): Promise<GenerateAIScenarioResponse> {
  const response = await fetchWithAuthRecovery(`${API_BASE_URL}/v1/ai-scenarios/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to generate scenario' }));
    throw new Error(error.error || 'Failed to generate scenario');
  }

  return response.json();
}

/**
 * List persisted generated drills
 */
export async function listGeneratedDrills(limit = 20, offset = 0): Promise<{
  drills: GeneratedDrillSummary[];
  total: number;
  limit: number;
  offset: number;
}> {
  const response = await fetchWithAuthRecovery(
    `${API_BASE_URL}/v1/generated-drills?limit=${limit}&offset=${offset}`,
    { method: 'GET' }
  );

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to load generated drills' }));
    throw new Error(error.error || 'Failed to load generated drills');
  }

  return response.json();
}

/**
 * Fetch a persisted generated drill by id
 */
export async function getGeneratedDrill(generatedDrillId: string): Promise<GeneratedDrillRecord> {
  const response = await fetchWithAuthRecovery(`${API_BASE_URL}/v1/generated-drills/${generatedDrillId}`, {
    method: 'GET',
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to load generated drill' }));
    throw new Error(error.error || 'Failed to load generated drill');
  }

  return response.json();
}

/**
 * Track that a persisted generated drill was opened
 */
export async function markGeneratedDrillOpened(generatedDrillId: string): Promise<void> {
  const response = await fetchWithAuthRecovery(`${API_BASE_URL}/v1/generated-drills/${generatedDrillId}/last-opened`, {
    method: 'PATCH',
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to update generated drill' }));
    throw new Error(error.error || 'Failed to update generated drill');
  }
}

export async function getPublicDecaCatalog(
  eventCode: string,
  searchQuery?: string
): Promise<PublicDecaCatalogResponse> {
  const params = new URLSearchParams();
  if (searchQuery?.trim()) {
    params.set('q', searchQuery.trim());
  }

  const query = params.toString();
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/v1/deca-catalog/${eventCode}${query ? `?${query}` : ''}`,
    { method: 'GET', cache: 'no-store' }
  );

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to load published DECA catalog' }));
    throw new Error(error.error || 'Failed to load published DECA catalog');
  }

  return response.json();
}

export async function getPublicDecaCatalogSummary(): Promise<PublicDecaCatalogSummaryResponse> {
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/v1/deca-catalog/summary`,
    { method: 'GET', cache: 'no-store' }
  );

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to load DECA catalog summary' }));
    throw new Error(error.error || 'Failed to load DECA catalog summary');
  }

  return response.json();
}

export async function getPublicDecaCatalogTopics(
  eventCode: string
): Promise<PublicDecaCatalogTopicsResponse> {
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/v1/deca-catalog/topics/${eventCode}`,
    { method: 'GET', cache: 'no-store' }
  );

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to load DECA catalog topics' }));
    throw new Error(error.error || 'Failed to load DECA catalog topics');
  }

  return response.json();
}

export async function getPublicDecaCatalogScenario(
  catalogScenarioId: string
): Promise<PublicDecaCatalogScenario> {
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/v1/deca-catalog/scenarios/${catalogScenarioId}`,
    { method: 'GET', cache: 'no-store' }
  );

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to load published DECA scenario' }));
    throw new Error(error.error || 'Failed to load published DECA scenario');
  }

  return response.json();
}

/**
 * Send a chat message to the coach
 */
export async function sendCoachMessage(
  sessionId: string,
  message: string,
  routeScope: RouteScope = 'default'
): Promise<ChatResponse> {
  const response = await fetchWithAuthRecovery(`${API_BASE_URL}${scopePrefix(routeScope)}/coach-chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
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
  sessionId: string,
  routeScope: RouteScope = 'default'
): Promise<{ ready: boolean }> {
  const response = await fetchWithAuthRecovery(`${API_BASE_URL}${scopePrefix(routeScope)}/coach-chat/status/${sessionId}`, {
    method: 'GET',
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

  const response = await fetchWithTimeout(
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
export async function getCoachConversation(
  sessionId: string,
  routeScope: RouteScope = 'default'
): Promise<FullConversation> {
  const authHeaders = await getAuthHeaders();

  const response = await fetchWithTimeout(`${API_BASE_URL}${scopePrefix(routeScope)}/coach-history/${sessionId}`, {
    cache: 'no-store',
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

  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/coach-history/${sessionId}`, {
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
  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/interview-questions/tweak`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    // Fallback to original questions on error
    return { questions: params.questions };
  }

  const data = await response.json().catch(() => null) as { questions?: unknown } | null;
  if (!data || !Array.isArray(data.questions) || data.questions.length !== params.questions.length) {
    return { questions: params.questions };
  }

  const questions = data.questions.map((raw, index) => {
    const fallback = params.questions[index];
    if (!raw || typeof raw !== 'object') return fallback;

    const textCandidate = typeof (raw as { text?: unknown }).text === 'string'
      ? (raw as { text: string }).text.trim()
      : '';
    const text = textCandidate.length > 0 ? textCandidate.slice(0, 500) : fallback.text;
    const type = normalizeQuestionType((raw as { type?: unknown }).type, fallback.type);
    return { text, type };
  });

  return { questions };
}

/**
 * Get improvement analysis for all modes
 */
export async function getImprovementAnalysis(): Promise<AnalysisResponse> {
  const authHeaders = await getAuthHeaders();

  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/improvements/analysis`, {
    headers: authHeaders,
  }, IMPROVEMENTS_ANALYSIS_REQUEST_TIMEOUT_MS);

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

  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/improvements/analysis/refresh`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify({ mode }),
  }, IMPROVEMENTS_ANALYSIS_REQUEST_TIMEOUT_MS);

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

  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/improvements/chat/${chatId}`, {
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

  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/improvements/chat`, {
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

  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/improvements/chat/${chatId}`, {
    method: 'DELETE',
    headers: authHeaders,
  });

  if (!response.ok) {
    throw new Error('Failed to delete chat');
  }
}

/**
 * ============================================================================
 * Billing API
 * ============================================================================
 */

/**
 * Get user's billing status including entitlement, limits, and usage
 */
export async function getBillingStatus(): Promise<BillingStatusResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/billing/status`, {
    headers: authHeaders,
  });
  if (!response.ok) {
    throw new Error('Failed to fetch billing status');
  }
  return response.json();
}

export async function getDemoState(): Promise<DemoStateResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/demo/state`, {
    method: 'GET',
    headers: {
      ...authHeaders,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to fetch demo state' }));
    throw new Error(error.error || 'Failed to fetch demo state');
  }

  return response.json();
}

/**
 * Create a Stripe checkout session for subscription
 */
export async function createCheckoutSession(planCode: PlanCode): Promise<CheckoutSessionResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/billing/checkout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify({ planCode }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Checkout failed' }));
    throw new Error(error.error || 'Checkout failed');
  }
  return response.json();
}

/**
 * Start signup flow: collect user info + create Stripe checkout session
 */
export async function startSignupCheckout(
  payload: StartSignupCheckoutRequest
): Promise<CheckoutSessionResponse> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/billing/start-signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Checkout failed' }));
    throw new Error(error.error || 'Checkout failed');
  }
  return response.json();
}

/**
 * Poll checkout result after Stripe payment to get magic link for auto-signin
 */
export async function getCheckoutResult(
  sessionId: string,
  signupToken: string
): Promise<CheckoutResultResponse> {
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/v1/billing/checkout-result/${encodeURIComponent(sessionId)}?st=${encodeURIComponent(signupToken)}`
  );
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to check checkout status' }));
    throw new Error(error.error || 'Failed to check checkout status');
  }
  return response.json();
}

export async function resendCheckoutSignupConfirmation(
  sessionId: string,
  signupToken: string
): Promise<{ success: boolean }> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/billing/resend-confirmation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ sessionId, signupToken }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to resend confirmation email' }));
    throw new Error(error.error || 'Failed to resend confirmation email');
  }
  return response.json();
}

/**
 * Create demo user via backend (admin.createUser with email_confirm: false) and send confirmation.
 * Same pattern as pricing flow so auth.resend actually delivers.
 * wizardState is stored in user_metadata so it survives the email confirmation flow.
 */
export async function signupDemoUser(payload: {
  email: string;
  password: string;
  acceptedTerms: true;
  wizardState?: {
    track: 'deca' | 'interview';
    decaEventCode: string;
    interviewCluster: string;
    interviewMode: 'prep-time' | 'real-time';
    savedAt?: number;
  };
}): Promise<{ success: boolean; resendToken?: string }> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/billing/demo-signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Unable to continue with that email and password.' }));
    throw new Error(error.error || 'Unable to continue with that email and password.');
  }
  return response.json();
}

/**
 * Resend demo signup confirmation email via backend.
 */
export async function sendDemoConfirmation(
  email: string,
  resendToken: string
): Promise<{ success: boolean }> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/billing/send-demo-confirmation`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, resendToken }),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to send confirmation email' }));
    throw new Error(error.error || 'Failed to send confirmation email');
  }
  return response.json();
}

/**
 * Poll checkout result after authenticated Stripe payment to ensure entitlement is active.
 */
export async function getAuthenticatedCheckoutResult(
  sessionId: string
): Promise<CheckoutResultResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/v1/billing/checkout-status/${encodeURIComponent(sessionId)}`,
    {
      headers: authHeaders,
    }
  );
  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to check checkout status' }));
    throw new Error(error.error || 'Failed to check checkout status');
  }
  return response.json();
}

/**
 * Create a Stripe customer portal session for managing subscription
 */
export async function createBillingPortalSession(): Promise<PortalSessionResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/billing/portal`, {
    method: 'POST',
    headers: authHeaders,
  });
  if (!response.ok) {
    throw new Error('Failed to create billing portal session');
  }
  return response.json();
}

/**
 * Capture public contact submission from the website contact page.
 */
export async function submitPublicContact(
  payload: PublicContactSubmissionRequest
): Promise<PublicContactSubmissionResponse> {
  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/contact`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Contact submission failed' }));
    throw new Error(error.error || 'Contact submission failed');
  }

  return response.json();
}

/**
 * ============================================================================
 * Streaming Transcription API
 * ============================================================================
 */

export interface CreateStreamingTokenRequest {
  sessionId: string;
  requestedMaxDurationSeconds: number;
}

export interface CreateStreamingTokenResponse {
  token: string;
  expiresAt: string;
  maxSessionDurationSeconds: number;
}

/**
 * Create a streaming transcription token for a session
 */
export async function createStreamingToken(
  request: CreateStreamingTokenRequest,
  routeScope: RouteScope = 'default'
): Promise<CreateStreamingTokenResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(`${API_BASE_URL}${scopePrefix(routeScope)}/transcribe/stream-token`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to create streaming token' }));
    throw new Error(error.error || 'Failed to create streaming token');
  }

  return response.json();
}

export interface PostTranscriptCheckpointRequest {
  sequence: number;
  baseOffset: number;
  deltaText: string;
  deltaTokens?: TranscriptToken[];
  deltaUtterances?: TranscriptUtterance[];
  isFinalFlush: boolean;
}

export interface PostTranscriptCheckpointResponse {
  acceptedSequence: number;
}

export class TranscriptCheckpointError extends Error {
  status: number;
  acceptedSequence?: number;

  constructor(message: string, status: number, acceptedSequence?: number) {
    super(message);
    this.name = 'TranscriptCheckpointError';
    this.status = status;
    this.acceptedSequence = acceptedSequence;
  }
}

/**
 * Post a transcript checkpoint for a session
 */
export async function postTranscriptCheckpoint(
  sessionId: string,
  request: PostTranscriptCheckpointRequest,
  routeScope: RouteScope = 'default'
): Promise<PostTranscriptCheckpointResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(
    `${API_BASE_URL}${scopePrefix(routeScope)}/sessions/${encodeURIComponent(sessionId)}/transcript-checkpoint`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify(request),
    }
  );

  if (!response.ok) {
    const errorBody = await response.json().catch(() => ({ error: 'Failed to post transcript checkpoint' }));
    const message = errorBody.error || 'Failed to post transcript checkpoint';
    const acceptedSequence = typeof errorBody.acceptedSequence === 'number'
      ? errorBody.acceptedSequence
      : undefined;
    throw new TranscriptCheckpointError(message, response.status, acceptedSequence);
  }

  return response.json();
}

/**
 * Get the latest transcript checkpoint for a session
 */
export async function getLatestTranscriptCheckpoint(
  sessionId: string,
  routeScope: RouteScope = 'default'
): Promise<TranscriptResult> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(
    `${API_BASE_URL}${scopePrefix(routeScope)}/sessions/${encodeURIComponent(sessionId)}/transcript-checkpoint/latest`,
    {
      headers: authHeaders,
    }
  );

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to fetch latest transcript checkpoint' }));
    throw new Error(error.error || 'Failed to fetch latest transcript checkpoint');
  }

  return response.json();
}

export interface FinalizeTranscriptCheckpointsRequest {
  finalSequence: number;
  expectedDurationSeconds: number;
  clientStreamElapsedSeconds?: number;
}

export interface FinalizeTranscriptCheckpointsResponse {
  shouldFallback: boolean;
  coveragePercent: number;
  utterances?: TranscriptUtterance[];
}

/**
 * Finalize transcript checkpoints for a session
 */
export async function finalizeTranscriptCheckpoints(
  sessionId: string,
  request: FinalizeTranscriptCheckpointsRequest,
  routeScope: RouteScope = 'default'
): Promise<FinalizeTranscriptCheckpointsResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(
    `${API_BASE_URL}${scopePrefix(routeScope)}/sessions/${encodeURIComponent(sessionId)}/transcript-finalize`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify(request),
    }
  );

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to finalize transcript checkpoints' }));
    throw new Error(error.error || 'Failed to finalize transcript checkpoints');
  }

  return response.json();
}

export interface ImportUserRow {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  date_of_birth: string;
}

export interface ImportUsersRequest {
  organization: string;
  rows: ImportUserRow[];
  plan?: 'base_monthly' | 'premium_monthly';
  durationMonths?: number;
}

export interface ImportUsersResponse {
  processed: number;
  created: number;
  failed: number;
  results: Array<{
    status: string;
    email: string;
    user_id?: string;
    error?: string;
  }>;
}

export interface UsageSummaryUser {
  userId: string;
  minutes: number;
  assemblyai: number;
  gemini: number;
  openai: number;
}

export interface UsageSummaryResponse {
  from: string;
  to: string;
  organization: string | null;
  totals: {
    total_session_minutes: number;
    assemblyai_estimated_usd: number;
    gemini_estimated_usd: number;
    openai_estimated_usd: number;
    storage_charge_usd: number;
    total_estimated_usd: number;
  };
  users: UsageSummaryUser[];
}

export async function importUsers(request: ImportUsersRequest): Promise<ImportUsersResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(
    `${API_BASE_URL}/v1/admin/import-users`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify(request),
    }
  );

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to import users' }));
    throw new Error(error.error || 'Failed to import users');
  }

  return response.json();
}

export async function getUsageSummary(
  from: string,
  to: string,
  organization?: string
): Promise<UsageSummaryResponse> {
  const authHeaders = await getAuthHeaders();
  const params = new URLSearchParams({ from, to });
  if (organization) {
    params.append('organization', organization);
  }

  const response = await fetchWithTimeout(
    `${API_BASE_URL}/v1/admin/usage-summary?${params.toString()}`,
    {
      headers: authHeaders,
    }
  );

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to fetch usage summary' }));
    throw new Error(error.error || 'Failed to fetch usage summary');
  }

  return response.json();
}

export async function getAdminDecaCatalogSummary(): Promise<AdminDecaCatalogSummaryResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/admin/deca-catalog/summary`, {
    method: 'GET',
    headers: authHeaders,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to load DECA catalog summary' }));
    throw new Error(error.error || 'Failed to load DECA catalog summary');
  }

  return response.json();
}

export async function startAdminDecaCatalogBatch(
  request: AdminDecaCatalogStartRequest
): Promise<AdminDecaCatalogStartResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/admin/deca-catalog/batches`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...authHeaders,
    },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to start DECA catalog batch' }));
    throw new Error(error.error || 'Failed to start DECA catalog batch');
  }

  return response.json();
}

export async function deleteAllAdminDecaCatalogScenarios(): Promise<AdminDecaCatalogDeleteAllResponse> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/admin/deca-catalog/scenarios`, {
    method: 'DELETE',
    headers: authHeaders,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to delete DECA catalog scenarios' }));
    throw new Error(error.error || 'Failed to delete DECA catalog scenarios');
  }

  return response.json();
}

export async function getAdminDecaCatalogBatch(
  batchId: string
): Promise<AdminDecaCatalogBatchProgress> {
  const authHeaders = await getAuthHeaders();
  const response = await fetchWithTimeout(`${API_BASE_URL}/v1/admin/deca-catalog/batches/${batchId}`, {
    method: 'GET',
    headers: authHeaders,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Failed to load DECA catalog batch' }));
    throw new Error(error.error || 'Failed to load DECA catalog batch');
  }

  return response.json();
}
