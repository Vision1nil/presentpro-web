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
  private _recordingMimeType = "audio/webm";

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
    return new Blob(this._audioChunks, { type: this._recordingMimeType });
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

  private async _createAudioStream(sourceStream?: MediaStream): Promise<MediaStream> {
    const providedAudioTrack = sourceStream?.getAudioTracks()[0];

    // Reuse the already-active session stream when available to avoid
    // opening a second microphone capture in parallel.
    if (providedAudioTrack) {
      return new MediaStream([providedAudioTrack.clone()]);
    }

    return navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
  }

  private _createMediaRecorder(stream: MediaStream): MediaRecorder {
    const mimeType = this._getSupportedMimeType();
    const recorder = new MediaRecorder(stream, {
      mimeType,
      audioBitsPerSecond: 128000,
    });
    this._recordingMimeType = this._normalizeAudioMimeType(recorder.mimeType || mimeType);

    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        this._audioChunks.push(event.data);
        // Log first few chunks for debugging
        if (this._audioChunks.length <= 3) {
          console.log('[SpeechService] Audio chunk received:', event.data.size, 'bytes, total chunks:', this._audioChunks.length);
        }
      }
    };

    recorder.onerror = (event) => {
      console.error('[SpeechService] MediaRecorder error:', event);
    };

    recorder.onstop = () => {
      const totalSize = this._audioChunks.reduce((acc, chunk) => acc + chunk.size, 0);
      console.log('[SpeechService] Recording stopped. Total chunks:', this._audioChunks.length, 'Total size:', totalSize, 'bytes');
    };

    return recorder;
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
      this._audioStream = await this._createAudioStream(sourceStream);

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
      this._mediaRecorder = this._createMediaRecorder(this._audioStream);

      this._audioChunks = [];

      this._mediaRecorder.start(1000); // Collect data every second
      console.log('[SpeechService] MediaRecorder started, state:', this._mediaRecorder.state);
      this._isRecording = true;
    } catch (error) {
      this._cleanup();
      throw this._normalizeError(error);
    }
  }

  /**
   * Replace the active audio input stream while preserving captured chunks.
   * Used when browser/OS audio devices change during a running session.
   */
  async refreshAudioStream(sourceStream?: MediaStream): Promise<MediaStream | null> {
    if (!this._isRecording || !this._isAvailable) {
      return this._audioStream;
    }

    try {
      const nextAudioStream = await this._createAudioStream(sourceStream);
      const previousRecorder = this._mediaRecorder;

      if (previousRecorder && previousRecorder.state !== 'inactive') {
        await new Promise<void>((resolve) => {
          const timeout = window.setTimeout(resolve, 1200);
          previousRecorder.addEventListener(
            'stop',
            () => {
              window.clearTimeout(timeout);
              resolve();
            },
            { once: true }
          );

          try {
            previousRecorder.requestData();
          } catch {
            // Best effort.
          }

          try {
            previousRecorder.stop();
          } catch {
            window.clearTimeout(timeout);
            resolve();
          }
        });
      }

      if (this._audioStream) {
        this._audioStream.getTracks().forEach((track) => track.stop());
      }

      this._audioStream = nextAudioStream;
      this._mediaRecorder = this._createMediaRecorder(nextAudioStream);
      this._mediaRecorder.start(1000);

      const nextTrack = nextAudioStream.getAudioTracks()[0];
      const settings = nextTrack?.getSettings();
      console.log('[SpeechService] Audio stream refreshed:', {
        label: nextTrack?.label,
        deviceId: settings?.deviceId,
        sampleRate: settings?.sampleRate,
      });

      return this._audioStream;
    } catch (error) {
      const normalized = this._normalizeError(error);
      console.error('[SpeechService] Failed to refresh audio stream:', normalized);
      throw normalized;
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
    this._recordingMimeType = 'audio/webm';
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

  private _normalizeAudioMimeType(mimeType: string): string {
    const normalized = mimeType.toLowerCase().split(';', 1)[0]?.trim();

    switch (normalized) {
      case 'audio/webm':
      case 'audio/mp4':
      case 'audio/ogg':
      case 'audio/wav':
      case 'audio/wave':
      case 'audio/x-wav':
      case 'audio/mp3':
      case 'audio/mpeg':
      case 'audio/flac':
      case 'audio/aac':
      case 'audio/x-m4a':
        return normalized;
      default:
        return 'audio/webm';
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
