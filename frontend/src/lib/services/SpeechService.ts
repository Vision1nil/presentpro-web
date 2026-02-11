/**
 * SpeechService
 * Handles audio recording via MediaRecorder for post-session transcription.
 * Optionally provides Web Speech API streaming where available.
 */

import type {
  SpeechService as ISpeechService,
  SpeechUpdate,
  TranscriptResult,
  TranscriptToken,
} from '../types/practice';

// Type declarations for Web Speech API (not fully typed in TypeScript)
interface WindowWithSpeech extends Window {
  SpeechRecognition?: new () => SpeechRecognitionInstance;
  webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
}

interface SpeechRecognitionEvent {
  results: SpeechRecognitionResultList;
}

interface SpeechRecognitionResultList {
  length: number;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  isFinal: boolean;
  [index: number]: SpeechRecognitionAlternative;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionErrorEvent {
  error: string;
}

export class SpeechServiceImpl implements ISpeechService {
  private _isAvailable = false;
  private _isRecording = false;
  private _mediaRecorder: MediaRecorder | null = null;
  private _audioChunks: Blob[] = [];
  private _audioStream: MediaStream | null = null;
  private _startTime = 0;
  private _tokens: TranscriptToken[] = [];

  // Web Speech API (optional, best-effort)
  private _recognition: SpeechRecognitionInstance | null = null;
  private _webSpeechAvailable = false;

  onUpdate: ((update: SpeechUpdate) => void) | null = null;
  onAvailabilityChange: ((available: boolean) => void) | null = null;
  onWebSpeechError: ((error: string) => void) | null = null;

  constructor() {
    this._checkAvailability();
  }

  get isAvailable(): boolean {
    return this._isAvailable;
  }

  get isRecording(): boolean {
    return this._isRecording;
  }

  get audioBlob(): Blob | null {
    if (this._audioChunks.length === 0) return null;
    return new Blob(this._audioChunks, { type: 'audio/webm' });
  }

  private _checkAvailability(): void {
    // Check MediaRecorder support
    this._isAvailable =
      typeof MediaRecorder !== 'undefined' &&
      typeof navigator.mediaDevices !== 'undefined' &&
      typeof navigator.mediaDevices.getUserMedia !== 'undefined';

    // Check Web Speech API support (optional)
    if (typeof window !== 'undefined') {
      const win = window as WindowWithSpeech;
      this._webSpeechAvailable = !!(win.SpeechRecognition || win.webkitSpeechRecognition);
    }

    this.onAvailabilityChange?.(this._isAvailable);
  }

  /**
   * Start audio recording (and optionally Web Speech API)
   */
  async startRecording(sourceStream?: MediaStream): Promise<void> {
    if (this._isRecording) return;
    if (!this._isAvailable) {
      throw new Error('Audio recording is not available in this browser.');
    }

    try {
      const providedAudioTrack = sourceStream?.getAudioTracks()[0];

      // Reuse the already-active session stream when available to avoid
      // opening a second microphone capture in parallel.
      if (providedAudioTrack) {
        this._audioStream = new MediaStream([providedAudioTrack.clone()]);
      } else {
        this._audioStream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
      }

      // Log audio track info for debugging
      const audioTrack = this._audioStream.getAudioTracks()[0];
      if (audioTrack) {
        const settings = audioTrack.getSettings();
        console.log('[SpeechService] Audio track:', audioTrack.label);
        console.log('[SpeechService] Audio settings:', {
          deviceId: settings.deviceId,
          sampleRate: settings.sampleRate,
          channelCount: settings.channelCount,
        });
      }

      // Setup MediaRecorder
      const mimeType = this._getSupportedMimeType();
      this._mediaRecorder = new MediaRecorder(this._audioStream, {
        mimeType,
        audioBitsPerSecond: 128000,
      });

      this._audioChunks = [];
      this._tokens = [];
      this._startTime = performance.now();

      this._mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this._audioChunks.push(event.data);
          // Log first few chunks for debugging
          if (this._audioChunks.length <= 3) {
            console.log('[SpeechService] Audio chunk received:', event.data.size, 'bytes, total chunks:', this._audioChunks.length);
          }
        }
      };

      this._mediaRecorder.onerror = (event) => {
        console.error('[SpeechService] MediaRecorder error:', event);
      };

      this._mediaRecorder.onstop = () => {
        const totalSize = this._audioChunks.reduce((acc, chunk) => acc + chunk.size, 0);
        console.log('[SpeechService] Recording stopped. Total chunks:', this._audioChunks.length, 'Total size:', totalSize, 'bytes');
      };

      this._mediaRecorder.start(1000); // Collect data every second
      console.log('[SpeechService] MediaRecorder started, state:', this._mediaRecorder.state);
      this._isRecording = true;

      // Optionally start Web Speech API for live captions
      if (this._webSpeechAvailable) {
        this._startWebSpeechRecognition();
      }
    } catch (error) {
      this._cleanup();
      throw this._normalizeError(error);
    }
  }

  /**
   * Stop audio recording
   */
  stopRecording(): void {
    if (!this._isRecording) return;

    if (this._mediaRecorder && this._mediaRecorder.state !== 'inactive') {
      try {
        // Some browsers need an explicit flush before stop to emit final audio chunk.
        this._mediaRecorder.requestData();
      } catch {
        // Best effort; continue to stop.
      }
      this._mediaRecorder.stop();
    }

    if (this._recognition) {
      this._recognition.stop();
      this._recognition = null;
    }

    this._isRecording = false;
  }

  /**
   * Finalize and return transcript result
   * Note: Full transcription requires server-side processing.
   * This returns the audio blob and any Web Speech API results.
   */
  async finalize(): Promise<TranscriptResult> {
    if (this._mediaRecorder && this._mediaRecorder.state !== 'inactive') {
      const recorder = this._mediaRecorder;
      await new Promise<void>((resolve) => {
        const timeout = window.setTimeout(resolve, 1200);
        recorder.addEventListener(
          'stop',
          () => {
            window.clearTimeout(timeout);
            resolve();
          },
          { once: true }
        );

        try {
          recorder.requestData();
        } catch {
          // Best effort.
        }

        try {
          recorder.stop();
        } catch {
          window.clearTimeout(timeout);
          resolve();
        }
      });
    } else {
      this.stopRecording();
    }

    if (this._recognition) {
      this._recognition.stop();
      this._recognition = null;
    }
    this._isRecording = false;

    // Return Web Speech API results (if available) as placeholder
    // Real transcription would be done server-side with Whisper
    const fullText = this._tokens.map((t) => t.text).join(' ');

    return {
      fullText,
      tokens: this._tokens,
    };
  }

  /**
   * Reset the service
   */
  reset(): void {
    this.stopRecording();
    this._cleanup();
    this._audioChunks = [];
    this._tokens = [];
    this._startTime = 0;
  }

  /**
   * Get the recorded audio blob for upload
   */
  getAudioBlob(): Blob | null {
    return this.audioBlob;
  }

  private _getSupportedMimeType(): string {
    const types = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/ogg',
    ];

    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }

    return 'audio/webm'; // Default fallback
  }

  private _startWebSpeechRecognition(): void {
    if (typeof window === 'undefined') return;

    const win = window as WindowWithSpeech;
    const SpeechRecognitionAPI = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) return;

    try {
      this._recognition = new SpeechRecognitionAPI();
      this._recognition.continuous = true;
      this._recognition.interimResults = true;
      this._recognition.lang = 'en-US';

      this._recognition.onresult = (event: SpeechRecognitionEvent) => {
        const lastResult = event.results[event.results.length - 1];
        const transcript = lastResult[0].transcript;
        const isFinal = lastResult.isFinal;
        const timestamp = (performance.now() - this._startTime) / 1000;

        if (isFinal) {
          this._tokens.push({
            text: transcript,
            timeOffsetSeconds: timestamp,
          });
        }

        this.onUpdate?.({
          transcript,
          isFinal,
          timestamp,
        });
      };

      this._recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
        console.warn('Web Speech API error:', event.error);
        // Notify consumers that live captions are unavailable
        this.onWebSpeechError?.(event.error);
        // Don't throw - Web Speech is best-effort
      };

      this._recognition.onend = () => {
        // Restart if still recording (Web Speech API auto-stops)
        if (this._isRecording && this._recognition) {
          try {
            this._recognition.start();
          } catch {
            // Ignore restart errors
          }
        }
      };

      this._recognition.start();
    } catch (error) {
      console.warn('Failed to start Web Speech API:', error);
      // Web Speech is optional, don't throw
    }
  }

  private _cleanup(): void {
    if (this._audioStream) {
      this._audioStream.getTracks().forEach((track) => track.stop());
      this._audioStream = null;
    }

    if (this._mediaRecorder) {
      this._mediaRecorder = null;
    }

    if (this._recognition) {
      try {
        this._recognition.stop();
      } catch {
        // Ignore
      }
      this._recognition = null;
    }
  }

  private _normalizeError(error: unknown): Error {
    if (error instanceof DOMException) {
      switch (error.name) {
        case 'NotAllowedError':
          return new Error('Microphone permission denied. Please allow microphone access in your browser settings.');
        case 'NotFoundError':
          return new Error('No microphone found. Please connect a microphone and try again.');
        case 'NotReadableError':
          return new Error('Microphone is in use by another application.');
        default:
          return new Error(`Microphone error: ${error.message}`);
      }
    }

    if (error instanceof Error) {
      return error;
    }

    return new Error('Unknown audio recording error');
  }
}

// Singleton instance
let speechServiceInstance: SpeechServiceImpl | null = null;

export function getSpeechService(): SpeechServiceImpl {
  if (!speechServiceInstance) {
    speechServiceInstance = new SpeechServiceImpl();
  }
  return speechServiceInstance;
}

export function resetSpeechService(): void {
  if (speechServiceInstance) {
    speechServiceInstance.reset();
  }
}
