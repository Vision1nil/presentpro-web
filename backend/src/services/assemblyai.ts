const ASSEMBLYAI_API_BASE = 'https://api.assemblyai.com/v2';
const DEFAULT_SPEECH_MODELS = ['universal-2'] as const;
const ASSEMBLYAI_LANGUAGE_CODE = 'en_us' as const;

export interface AssemblyAITranscriptWord {
  text: string;
  start: number;
  end: number;
}

export interface AssemblyAITranscriptUtterance {
  speaker?: string | number | null;
  text?: string | null;
  start?: number | null;
  end?: number | null;
  words?: AssemblyAITranscriptWord[];
}

export interface AssemblyAICompletedTranscript {
  id: string;
  status: 'completed';
  text: string | null;
  words?: AssemblyAITranscriptWord[];
  utterances?: AssemblyAITranscriptUtterance[];
}

interface AssemblyAITranscriptResponse {
  id?: string;
  status?: 'queued' | 'processing' | 'completed' | 'error';
  text?: string | null;
  error?: string;
  words?: AssemblyAITranscriptWord[];
  utterances?: AssemblyAITranscriptUtterance[];
}

export interface NormalizedTranscriptToken {
  text: string;
  timeOffsetSeconds: number;
  durationSeconds?: number;
}

export interface NormalizedTranscriptUtterance {
  speakerId: 'speaker_1' | 'speaker_2';
  text: string;
  startTimeSeconds: number;
  endTimeSeconds: number;
  tokens?: NormalizedTranscriptToken[];
}

export interface NormalizedTranscriptResponse {
  fullText: string;
  tokens: NormalizedTranscriptToken[];
  utterances?: NormalizedTranscriptUtterance[];
}

export interface SubmitTranscriptJobOptions {
  enableSpeakerDiarization?: boolean;
  expectedSpeakerCount?: 2;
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

function normalizeSpeakerId(value: AssemblyAITranscriptUtterance['speaker']): 'speaker_1' | 'speaker_2' | null {
  // AssemblyAI diarization labels speakers with uppercase letters ('A', 'B', ...).
  // PresentPro only supports the two-speaker roleplay path here.
  if (value === 'A') {
    return 'speaker_1';
  }
  if (value === 'B') {
    return 'speaker_2';
  }
  return null;
}

function normalizeUtteranceTokens(
  words: AssemblyAITranscriptWord[] | undefined
): NormalizedTranscriptToken[] | undefined {
  if (!Array.isArray(words) || words.length === 0) {
    return undefined;
  }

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

  return tokens.length > 0 ? tokens : undefined;
}

function normalizeAssemblyAIUtterances(
  utterances: AssemblyAITranscriptUtterance[] | undefined
): NormalizedTranscriptUtterance[] | undefined {
  if (!Array.isArray(utterances) || utterances.length === 0) {
    return undefined;
  }

  const normalized = utterances
    .map((utterance): NormalizedTranscriptUtterance | null => {
      const speakerId = normalizeSpeakerId(utterance.speaker);
      if (!speakerId) {
        return null;
      }

      const text = typeof utterance.text === 'string' ? utterance.text.trim() : '';
      if (!text) {
        return null;
      }

      const start = Number.isFinite(utterance.start) ? Number(utterance.start) : null;
      const end = Number.isFinite(utterance.end) ? Number(utterance.end) : null;
      if (start === null || end === null) {
        return null;
      }

      const normalizedUtterance: NormalizedTranscriptUtterance = {
        speakerId,
        text,
        startTimeSeconds: start / 1000,
        endTimeSeconds: end / 1000,
      };
      const tokens = normalizeUtteranceTokens(utterance.words);
      if (tokens) {
        normalizedUtterance.tokens = tokens;
      }
      return normalizedUtterance;
    })
    .filter((utterance): utterance is NormalizedTranscriptUtterance => utterance !== null);

  return normalized.length > 0 ? normalized : undefined;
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

export async function submitTranscriptJob(
  apiKey: string,
  audioUrl: string,
  options: SubmitTranscriptJobOptions = {}
): Promise<string> {
  const requestBody: Record<string, unknown> = {
    audio_url: audioUrl,
    speech_models: [...DEFAULT_SPEECH_MODELS],
    language_code: ASSEMBLYAI_LANGUAGE_CODE,
    language_detection: false,
  };

  if (options.enableSpeakerDiarization) {
    requestBody.speaker_labels = true;
    requestBody.speakers_expected = options.expectedSpeakerCount ?? 2;
  }

  const response = await fetch(`${ASSEMBLYAI_API_BASE}/transcript`, {
    method: 'POST',
    headers: {
      Authorization: apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(requestBody),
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
        utterances: transcript.utterances,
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
  const utterances = normalizeAssemblyAIUtterances(transcript.utterances);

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
    return { fullText, tokens, utterances };
  }

  return {
    fullText,
    tokens: normalizeSyntheticTokens(fullText),
    utterances,
  };
}
