/**
 * SpeechService
 * Handles audio recording via MediaRecorder for post-session transcription.
 */

import type {
  SpeechService as ISpeechService,
  TranscriptResult,
} from '../types/practice';

export class SpeechServiceImpl implements ISpeechService {
  private _isAvailable = false;
  private _isRecording = false;
  private _mediaRecorder: MediaRecorder | null = null;
  private _audioChunks: Blob[] = [];
  private _audioStream: MediaStream | null = null;

  onAvailabilityChange: ((available: boolean) => void) | null = null;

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

  /**
   * Get the current audio stream for external use (e.g., live transcription)
   */
  getAudioStream(): MediaStream | null {
    return this._audioStream;
  }

  private _checkAvailability(): void {
    // Check MediaRecorder support
    this._isAvailable =
      typeof MediaRecorder !== 'undefined' &&
      typeof navigator.mediaDevices !== 'undefined' &&
      typeof navigator.mediaDevices.getUserMedia !== 'undefined';

    this.onAvailabilityChange?.(this._isAvailable);
  }

  /**
   * Start audio recording.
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

    this._isRecording = false;
  }

  /**
   * Finalize and return transcript result
   * Note: Full transcription requires server-side processing.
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

    this._isRecording = false;

    return {
      fullText: '',
      tokens: [],
    };
  }

  /**
   * Reset the service
   */
  reset(): void {
    this.stopRecording();
    this._cleanup();
    this._audioChunks = [];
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

  private _cleanup(): void {
    if (this._audioStream) {
      this._audioStream.getTracks().forEach((track) => track.stop());
      this._audioStream = null;
    }

    if (this._mediaRecorder) {
      this._mediaRecorder = null;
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
