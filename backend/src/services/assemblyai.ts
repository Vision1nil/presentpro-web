const ASSEMBLYAI_API_BASE = 'https://api.assemblyai.com/v2';
const DEFAULT_SPEECH_MODELS = ['universal-2'] as const;
const ASSEMBLYAI_LANGUAGE_CODE = 'en_us' as const;

export interface AssemblyAITranscriptWord {
  text: string;
  start: number;
  end: number;
}

export interface AssemblyAICompletedTranscript {
  id: string;
  status: 'completed';
  text: string | null;
  words?: AssemblyAITranscriptWord[];
}

interface AssemblyAITranscriptResponse {
  id?: string;
  status?: 'queued' | 'processing' | 'completed' | 'error';
  text?: string | null;
  error?: string;
  words?: AssemblyAITranscriptWord[];
}

export interface NormalizedTranscriptToken {
  text: string;
  timeOffsetSeconds: number;
  durationSeconds?: number;
}

export interface NormalizedTranscriptResponse {
  fullText: string;
  tokens: NormalizedTranscriptToken[];
}

export class AssemblyAITranscriptionTimeoutError extends Error {
  transcriptId: string;
  timeoutMs: number;

  constructor(transcriptId: string, timeoutMs: number) {
    super(`AssemblyAI transcription timed out after ${timeoutMs}ms`);
    this.name = 'AssemblyAITranscriptionTimeoutError';
    this.transcriptId = transcriptId;
    this.timeoutMs = timeoutMs;
  }
}

async function parseJsonResponse<T>(response: Response): Promise<T> {
  const text = await response.text();
  const data = text ? JSON.parse(text) as T : {} as T;
  if (response.ok) {
    return data;
  }

  const errorBody = typeof data === 'object' && data !== null ? data as Record<string, unknown> : null;
  const message = typeof errorBody?.error === 'string'
    ? errorBody.error
    : `AssemblyAI request failed with status ${response.status}`;
  throw new Error(message);
}

function createAbortError(message: string): Error {
  const error = new Error(message);
  error.name = 'AbortError';
  return error;
}

async function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) {
    throw createAbortError('AssemblyAI polling aborted');
  }

  await new Promise<void>((resolve, reject) => {
    const timeout = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);

    const onAbort = () => {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', onAbort);
      reject(createAbortError('AssemblyAI polling aborted'));
    };

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

function normalizeSyntheticTokens(text: string): NormalizedTranscriptToken[] {
  const words = text.split(/\s+/).filter(Boolean);
  return words.map((word, index) => ({
    text: word,
    timeOffsetSeconds: index * 0.3,
  }));
}

export async function uploadAudio(apiKey: string, buffer: Buffer): Promise<string> {
  const response = await fetch(`${ASSEMBLYAI_API_BASE}/upload`, {
    method: 'POST',
    headers: {
      Authorization: apiKey,
      'Content-Type': 'application/octet-stream',
    },
    body: buffer,
  });

  const data = await parseJsonResponse<{ upload_url?: string }>(response);
  if (!data.upload_url) {
    throw new Error('AssemblyAI upload failed: missing upload_url');
  }

  return data.upload_url;
}

export async function submitTranscriptJob(apiKey: string, audioUrl: string): Promise<string> {
  const response = await fetch(`${ASSEMBLYAI_API_BASE}/transcript`, {
    method: 'POST',
    headers: {
      Authorization: apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      audio_url: audioUrl,
      speech_models: [...DEFAULT_SPEECH_MODELS],
      language_code: ASSEMBLYAI_LANGUAGE_CODE,
      language_detection: false,
    }),
  });

  const data = await parseJsonResponse<{ id?: string }>(response);
  if (!data.id) {
    throw new Error('AssemblyAI transcript submit failed: missing transcript id');
  }

  return data.id;
}

async function getTranscript(apiKey: string, transcriptId: string): Promise<AssemblyAITranscriptResponse> {
  const response = await fetch(`${ASSEMBLYAI_API_BASE}/transcript/${transcriptId}`, {
    method: 'GET',
    headers: {
      Authorization: apiKey,
    },
  });

  return parseJsonResponse<AssemblyAITranscriptResponse>(response);
}

export async function pollTranscriptUntilDone(
  apiKey: string,
  transcriptId: string,
  pollIntervalMs: number,
  timeoutMs: number,
  signal?: AbortSignal
): Promise<AssemblyAICompletedTranscript> {
  const start = Date.now();

  while (Date.now() - start <= timeoutMs) {
    if (signal?.aborted) {
      throw createAbortError('AssemblyAI polling aborted');
    }

    const transcript = await getTranscript(apiKey, transcriptId);
    if (transcript.status === 'completed') {
      return {
        id: transcript.id ?? transcriptId,
        status: 'completed',
        text: transcript.text ?? '',
        words: transcript.words,
      };
    }

    if (transcript.status === 'error') {
      throw new Error(transcript.error || 'AssemblyAI transcription failed');
    }

    await sleep(pollIntervalMs, signal);
  }

  throw new AssemblyAITranscriptionTimeoutError(transcriptId, timeoutMs);
}

export function normalizeAssemblyAITranscript(transcript: AssemblyAICompletedTranscript): NormalizedTranscriptResponse {
  const candidateText = (transcript.text || '').trim();
  const words = Array.isArray(transcript.words) ? transcript.words : [];

  const tokens = words
    .filter((word) => Boolean(word?.text) && Number.isFinite(word?.start))
    .map((word) => {
      const durationMs = Number.isFinite(word.end) ? word.end - word.start : undefined;
      const token: NormalizedTranscriptToken = {
        text: word.text,
        timeOffsetSeconds: word.start / 1000,
      };
      if (typeof durationMs === 'number' && durationMs >= 0) {
        token.durationSeconds = durationMs / 1000;
      }
      return token;
    });

  const fullText = candidateText || words.map((word) => word.text).join(' ').trim();
  if (tokens.length > 0) {
    return { fullText, tokens };
  }

  return {
    fullText,
    tokens: normalizeSyntheticTokens(fullText),
  };
}
