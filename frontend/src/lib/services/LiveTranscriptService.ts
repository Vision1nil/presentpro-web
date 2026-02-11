/**
 * LiveTranscriptService
 * Silent live streaming client for AssemblyAI Realtime API
 * Only emits final transcripts (no partials exposed)
 */

import type { TranscriptToken } from '../types/practice';

export interface LiveTranscriptServiceOptions {
  /** AssemblyAI temporary token */
  token: string;
  /** Audio stream to transcribe */
  stream: MediaStream;
  /** Called when a final transcript is received */
  onFinalText: (result: { text: string; tokens: TranscriptToken[] }) => void;
  /** Called on unrecoverable errors */
  onError: (error: Error) => void;
  /** Called when WebSocket closes */
  onClose?: (event: CloseEvent) => void;
}

interface AssemblyAIWord {
  text: string;
  start: number;
  end: number;
}

interface AssemblyAIMessage {
  message_type: 'SessionBegins' | 'PartialTranscript' | 'FinalTranscript' | 'SessionTerminated';
  session_id?: string;
  text?: string;
  words?: AssemblyAIWord[];
  created_at?: string;
}

export class LiveTranscriptService {
  private ws: WebSocket | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private options: LiveTranscriptServiceOptions;
  private reconnectAttempts = 0;
  private readonly maxReconnectAttempts = 3;
  private isManuallyStopped = false;
  private reconnectTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private sessionStartTime = 0;

  constructor(options: LiveTranscriptServiceOptions) {
    this.options = options;
  }

  /**
   * Start the live transcription session
   * Connects to AssemblyAI and begins streaming audio
   */
  async start(): Promise<void> {
    if (this.ws?.readyState === WebSocket.OPEN) {
      console.warn('[LiveTranscriptService] Already connected');
      return;
    }

    this.isManuallyStopped = false;
    this.reconnectAttempts = 0;

    try {
      await this.connect();
    } catch (error) {
      this.options.onError(
        error instanceof Error ? error : new Error('Failed to start live transcription')
      );
      throw error;
    }
  }

  /**
   * Stop the live transcription session
   * Gracefully closes WebSocket and MediaRecorder
   */
  stop(): void {
    this.isManuallyStopped = true;

    // Clear any pending reconnect
    if (this.reconnectTimeoutId) {
      clearTimeout(this.reconnectTimeoutId);
      this.reconnectTimeoutId = null;
    }

    // Stop MediaRecorder
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.stop();
      } catch (error) {
        console.error('[LiveTranscriptService] Error stopping MediaRecorder:', error);
      }
    }
    this.mediaRecorder = null;

    // Close WebSocket
    if (this.ws) {
      if (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING) {
        try {
          this.ws.close(1000, 'User stopped transcription');
        } catch (error) {
          console.error('[LiveTranscriptService] Error closing WebSocket:', error);
        }
      }
      this.ws = null;
    }

    console.log('[LiveTranscriptService] Stopped');
  }

  /**
   * Connect to AssemblyAI WebSocket
   */
  private async connect(): Promise<void> {
    const { token, stream } = this.options;

    // AssemblyAI expects 16kHz sample rate for best results
    const wsUrl = `wss://api.assemblyai.com/v2/realtime/ws?token=${encodeURIComponent(token)}&sample_rate=16000`;

    return new Promise((resolve, reject) => {
      try {
        this.ws = new WebSocket(wsUrl);

        this.ws.onopen = () => {
          console.log('[LiveTranscriptService] WebSocket connected');
          this.setupMediaRecorder(stream);
          this.reconnectAttempts = 0;
          resolve();
        };

        this.ws.onmessage = (event) => {
          this.handleMessage(event);
        };

        this.ws.onerror = (event) => {
          console.error('[LiveTranscriptService] WebSocket error:', event);
          // Don't reject here - let onclose handle it
        };

        this.ws.onclose = (event) => {
          console.log('[LiveTranscriptService] WebSocket closed:', event.code, event.reason);
          
          // Clean up MediaRecorder
          if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
            try {
              this.mediaRecorder.stop();
            } catch {
              // Ignore
            }
          }
          this.mediaRecorder = null;

          // Call user callback
          this.options.onClose?.(event);

          // Handle reconnect if not manually stopped
          if (!this.isManuallyStopped && !event.wasClean) {
            this.reconnect();
          }
        };
      } catch (error) {
        reject(error instanceof Error ? error : new Error('Failed to create WebSocket'));
      }
    });
  }

  /**
   * Setup MediaRecorder to send audio data to WebSocket
   */
  private setupMediaRecorder(stream: MediaStream): void {
    // Use a supported MIME type with reasonable quality
    const mimeType = this.getSupportedMimeType();
    
    try {
      this.mediaRecorder = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 128000,
      });

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0 && this.ws?.readyState === WebSocket.OPEN) {
          // Convert blob to base64 and send
          this.sendAudioChunk(event.data);
        }
      };

      this.mediaRecorder.onerror = (event) => {
        console.error('[LiveTranscriptService] MediaRecorder error:', event);
        this.options.onError(new Error('MediaRecorder error'));
      };

      // Start recording with 250ms intervals for low latency
      this.mediaRecorder.start(250);
      this.sessionStartTime = Date.now();
      
      console.log('[LiveTranscriptService] MediaRecorder started:', mimeType);
    } catch (error) {
      console.error('[LiveTranscriptService] Failed to setup MediaRecorder:', error);
      this.ws?.close();
      throw error;
    }
  }

  /**
   * Send audio chunk to WebSocket as base64
   */
  private async sendAudioChunk(blob: Blob): Promise<void> {
    if (this.ws?.readyState !== WebSocket.OPEN) return;

    try {
      // Convert blob to array buffer then base64
      const arrayBuffer = await blob.arrayBuffer();
      const base64 = this.arrayBufferToBase64(arrayBuffer);
      
      // AssemblyAI expects audio_data messages
      const message = JSON.stringify({ audio_data: base64 });
      this.ws.send(message);
    } catch (error) {
      console.error('[LiveTranscriptService] Error sending audio chunk:', error);
    }
  }

  /**
   * Convert ArrayBuffer to base64 string
   */
  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  /**
   * Get supported MIME type for MediaRecorder
   */
  private getSupportedMimeType(): string {
    const types = [
      'audio/webm;codecs=opus',
      'audio/webm',
      'audio/mp4',
      'audio/ogg;codecs=opus',
      'audio/ogg',
    ];

    for (const type of types) {
      if (MediaRecorder.isTypeSupported(type)) {
        return type;
      }
    }

    return 'audio/webm'; // Default fallback
  }

  /**
   * Handle incoming WebSocket messages from AssemblyAI
   */
  private handleMessage(event: MessageEvent): void {
    try {
      const data: AssemblyAIMessage = JSON.parse(event.data);
      
      switch (data.message_type) {
        case 'SessionBegins':
          console.log('[LiveTranscriptService] Session started:', data.session_id);
          break;

        case 'PartialTranscript':
          // Silent mode: ignore partial transcripts
          break;

        case 'FinalTranscript':
          if (data.text && data.words && data.words.length > 0) {
            this.handleFinalTranscript(data.text, data.words);
          }
          break;

        case 'SessionTerminated':
          console.log('[LiveTranscriptService] Session terminated by server');
          break;

        default:
          console.log('[LiveTranscriptService] Unknown message type:', data.message_type);
      }
    } catch (error) {
      console.error('[LiveTranscriptService] Error parsing message:', error);
    }
  }

  /**
   * Process final transcript and emit to callback
   */
  private handleFinalTranscript(text: string, words: AssemblyAIWord[]): void {
    // Convert AssemblyAI words to TranscriptTokens
    const tokens: TranscriptToken[] = words.map((word) => ({
      text: word.text,
      // AssemblyAI uses milliseconds, convert to seconds
      timeOffsetSeconds: word.start / 1000,
      durationSeconds: (word.end - word.start) / 1000,
    }));

    this.options.onFinalText({ text, tokens });
  }

  /**
   * Attempt to reconnect with exponential backoff
   */
  private reconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('[LiveTranscriptService] Max reconnection attempts reached');
      this.options.onError(new Error('Connection lost. Max reconnection attempts reached.'));
      return;
    }

    this.reconnectAttempts++;
    
    // Exponential backoff with jitter: 2^attempt * 1000ms + random 0-1000ms
    const baseDelay = Math.pow(2, this.reconnectAttempts) * 1000;
    const jitter = Math.random() * 1000;
    const delay = baseDelay + jitter;

    console.log(`[LiveTranscriptService] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`);

    this.reconnectTimeoutId = setTimeout(() => {
      this.connect().catch((error) => {
        console.error('[LiveTranscriptService] Reconnection failed:', error);
        // onclose will be triggered, which will call reconnect again if needed
      });
    }, delay);
  }
}

/**
 * Factory function to create a LiveTranscriptService instance
 */
export function createLiveTranscriptService(
  options: LiveTranscriptServiceOptions
): LiveTranscriptService {
  return new LiveTranscriptService(options);
}
