/**
 * LiveTranscriptService
 * Silent live streaming client for AssemblyAI Universal Streaming (v3)
 * Only emits finalized turn text (no partials exposed)
 */

import type { TranscriptToken } from '../types/practice';

const TARGET_SAMPLE_RATE = 16000;
const ASSEMBLYAI_STREAMING_MODEL = 'universal-streaming-english';
const AUDIO_WORKLET_PROCESSOR_NAME = 'presentpro-pcm-forwarder';
const WORKLET_CHUNK_SAMPLES = 3200;
const AUDIO_WORKLET_SOURCE = `
class PresentProPcmForwarder extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffered = new Float32Array(0);
  }

  process(inputs) {
    const input = inputs[0];
    const channel = input && input[0];
    if (!channel || channel.length === 0) {
      return true;
    }

    const merged = new Float32Array(this.buffered.length + channel.length);
    merged.set(this.buffered, 0);
    merged.set(channel, this.buffered.length);

    let offset = 0;
    while (offset + ${WORKLET_CHUNK_SAMPLES} <= merged.length) {
      this.port.postMessage(merged.slice(offset, offset + ${WORKLET_CHUNK_SAMPLES}));
      offset += ${WORKLET_CHUNK_SAMPLES};
    }

    this.buffered = merged.slice(offset);
    return true;
  }
}

registerProcessor('${AUDIO_WORKLET_PROCESSOR_NAME}', PresentProPcmForwarder);
`;

export interface LiveTranscriptServiceOptions {
  /** AssemblyAI temporary token */
  token: string;
  /** Audio stream to transcribe */
  stream: MediaStream;
  /** Called when finalized text is received */
  onFinalText: (result: { text: string; tokens: TranscriptToken[] }) => void;
  /** Called on unrecoverable errors */
  onError: (error: Error) => void;
  /** Called when WebSocket closes */
  onClose?: (event: CloseEvent) => void;
}

export class LiveTranscriptCancelledError extends Error {
  constructor(message = 'Live transcription start was cancelled') {
    super(message);
    this.name = 'LiveTranscriptCancelledError';
  }
}

interface AssemblyAITurnWord {
  start: number;
  end: number;
  confidence: number;
  text: string;
  word_is_final: boolean;
}

interface AssemblyAIBeginMessage {
  type: 'Begin';
  id: string;
  expires_at: number;
}

interface AssemblyAITurnMessage {
  type: 'Turn';
  turn_order: number;
  turn_is_formatted: boolean;
  end_of_turn: boolean;
  transcript: string;
  end_of_turn_confidence: number;
  words: AssemblyAITurnWord[];
}

interface AssemblyAITerminationMessage {
  type: 'Termination';
  audio_duration_seconds: number;
  session_duration_seconds: number;
}

interface AssemblyAIErrorMessage {
  error: string;
}

type AssemblyAIStreamingMessage =
  | AssemblyAIBeginMessage
  | AssemblyAITurnMessage
  | AssemblyAITerminationMessage
  | AssemblyAIErrorMessage;

export class LiveTranscriptService {
  private ws: WebSocket | null = null;
  private audioContext: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private audioWorkletNode: AudioWorkletNode | null = null;
  private silentGainNode: GainNode | null = null;
  private pendingTurnTimers = new Map<number, ReturnType<typeof setTimeout>>();
  private pendingTurnMessages = new Map<number, AssemblyAITurnMessage>();
  private emittedTurnOrders = new Set<number>();
  private options: LiveTranscriptServiceOptions;
  private reconnectAttempts = 0;
  private readonly maxReconnectAttempts = 3;
  private isManuallyStopped = false;
  private reconnectTimeoutId: ReturnType<typeof setTimeout> | null = null;
  private lifecycleVersion = 0;

  constructor(options: LiveTranscriptServiceOptions) {
    this.options = options;
  }

  /**
   * Start the live transcription session
   */
  async start(): Promise<void> {
    if (this.ws?.readyState === WebSocket.OPEN || this.ws?.readyState === WebSocket.CONNECTING) {
      console.warn('[LiveTranscriptService] Already connected');
      return;
    }

    this.isManuallyStopped = false;
    this.reconnectAttempts = 0;
    const lifecycleVersion = ++this.lifecycleVersion;

    try {
      await this.connect(lifecycleVersion);
    } catch (error) {
      const startError =
        error instanceof Error ? error : new Error('Failed to start live transcription');
      if (startError instanceof LiveTranscriptCancelledError) {
        throw startError;
      }
      this.options.onError(startError);
      throw startError;
    }
  }

  /**
   * Stop the live transcription session
   */
  stop(): void {
    this.isManuallyStopped = true;
    this.lifecycleVersion++;

    if (this.reconnectTimeoutId) {
      clearTimeout(this.reconnectTimeoutId);
      this.reconnectTimeoutId = null;
    }

    this.teardownAudioPipeline();

    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      try {
        this.ws.send(JSON.stringify({ type: 'Terminate' }));
      } catch (error) {
        console.error('[LiveTranscriptService] Failed to send terminate message:', error);
      }
    }

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      try {
        this.ws.close(1000, 'User stopped transcription');
      } catch (error) {
        console.error('[LiveTranscriptService] Error closing WebSocket:', error);
      }
    }

    this.ws = null;
    this.resetTurnTracking();
    console.log('[LiveTranscriptService] Stopped');
  }

  /**
   * Replace the active MediaStream source while keeping the current WS session alive.
   */
  async replaceStream(stream: MediaStream): Promise<void> {
    this.options.stream = stream;

    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return;
    }

    this.teardownAudioPipeline();
    await this.setupAudioPipeline(stream);
    console.log('[LiveTranscriptService] Audio stream replaced');
  }

  /**
   * Connect to AssemblyAI Universal Streaming WebSocket and wait for Begin event
   */
  private async connect(expectedLifecycleVersion: number): Promise<void> {
    const { token, stream } = this.options;
    this.resetTurnTracking();
    const wsUrl =
      `wss://streaming.assemblyai.com/v3/ws?token=${encodeURIComponent(token)}` +
      `&sample_rate=${TARGET_SAMPLE_RATE}&encoding=pcm_s16le&format_turns=true` +
      `&speech_model=${ASSEMBLYAI_STREAMING_MODEL}`;

    return new Promise((resolve, reject) => {
      let settled = false;
      const cancelConnectIfNeeded = (): boolean => {
        const cancelled = this.isManuallyStopped || expectedLifecycleVersion !== this.lifecycleVersion;
        if (!cancelled) {
          return false;
        }

        if (!settled) {
          settled = true;
          reject(new LiveTranscriptCancelledError());
        }

        return true;
      };

      try {
        this.ws = new WebSocket(wsUrl);
        this.ws.binaryType = 'arraybuffer';

        this.ws.onopen = () => {
          if (cancelConnectIfNeeded()) {
            return;
          }
          console.log('[LiveTranscriptService] WebSocket connected');
        };

        this.ws.onmessage = (event) => {
          if (cancelConnectIfNeeded()) {
            return;
          }

          this.handleMessage(event, {
            onBegin: () => {
              if (!settled) {
                settled = true;
                this.setupAudioPipeline(stream)
                  .then(() => {
                    if (this.isManuallyStopped || expectedLifecycleVersion !== this.lifecycleVersion) {
                      reject(new LiveTranscriptCancelledError());
                      return;
                    }
                    this.reconnectAttempts = 0;
                    resolve();
                  })
                  .catch((error) => {
                    const setupError =
                      error instanceof Error ? error : new Error('Failed to initialize audio pipeline');
                    reject(setupError);
                    this.ws?.close(1011, 'Audio pipeline initialization failed');
                  });
              }
            },
            onErrorBeforeReady: (error) => {
              if (!settled) {
                settled = true;
                reject(error);
              }
            },
          }).catch((error) => {
            console.error('[LiveTranscriptService] Error handling message:', error);
          });
        };

        this.ws.onerror = () => {
          if (cancelConnectIfNeeded()) {
            return;
          }
          if (!settled) {
            settled = true;
            reject(new Error('WebSocket connection error'));
          }
        };

        this.ws.onclose = (event) => {
          console.log('[LiveTranscriptService] WebSocket closed:', event.code, event.reason);
          this.teardownAudioPipeline();
          this.options.onClose?.(event);

          if (cancelConnectIfNeeded()) {
            return;
          }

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
   * Build a PCM16 audio pipeline from MediaStream using Web Audio API
   */
  private async setupAudioPipeline(stream: MediaStream): Promise<void> {
    const webkitWindow = window as typeof window & {
      webkitAudioContext?: typeof AudioContext;
    };
    const AudioContextClass = window.AudioContext ?? webkitWindow.webkitAudioContext;

    if (!AudioContextClass) {
      throw new Error('AudioContext is not supported in this browser');
    }

    this.audioContext = new AudioContextClass({ sampleRate: TARGET_SAMPLE_RATE });
    if (this.audioContext.state === 'suspended') {
      await this.audioContext.resume();
    }

    const audioWorklet = (this.audioContext as AudioContext & { audioWorklet?: AudioWorklet }).audioWorklet;
    if (!audioWorklet) {
      throw new Error('AudioWorklet is not supported in this browser');
    }

    const workletBlob = new Blob([AUDIO_WORKLET_SOURCE], { type: 'application/javascript' });
    const workletModuleUrl = URL.createObjectURL(workletBlob);
    try {
      await audioWorklet.addModule(workletModuleUrl);
    } finally {
      URL.revokeObjectURL(workletModuleUrl);
    }

    this.sourceNode = this.audioContext.createMediaStreamSource(stream);
    this.audioWorkletNode = new AudioWorkletNode(this.audioContext, AUDIO_WORKLET_PROCESSOR_NAME, {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      outputChannelCount: [1],
      channelCount: 1,
      channelCountMode: 'explicit',
      channelInterpretation: 'speakers',
    });
    this.silentGainNode = this.audioContext.createGain();
    this.silentGainNode.gain.value = 0;

    this.audioWorkletNode.port.onmessage = (event: MessageEvent<Float32Array>) => {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

      const input = event.data;
      if (!(input instanceof Float32Array) || input.length === 0) return;

      const resampled = this.resampleTo16k(input, this.audioContext?.sampleRate ?? TARGET_SAMPLE_RATE);
      const pcmBuffer = this.float32ToPcm16LE(resampled);
      this.ws.send(pcmBuffer);
    };

    this.sourceNode.connect(this.audioWorkletNode);
    this.audioWorkletNode.connect(this.silentGainNode);
    this.silentGainNode.connect(this.audioContext.destination);
  }

  private teardownAudioPipeline(): void {
    if (this.audioWorkletNode) {
      this.audioWorkletNode.port.onmessage = null;
      try {
        this.audioWorkletNode.disconnect();
      } catch {
        // no-op
      }
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // no-op
      }
    }
    if (this.silentGainNode) {
      try {
        this.silentGainNode.disconnect();
      } catch {
        // no-op
      }
    }
    if (this.audioContext) {
      void this.audioContext.close().catch(() => {
        // no-op
      });
    }

    this.audioWorkletNode = null;
    this.sourceNode = null;
    this.silentGainNode = null;
    this.audioContext = null;
  }

  private resetTurnTracking(): void {
    for (const timeoutId of this.pendingTurnTimers.values()) {
      clearTimeout(timeoutId);
    }
    this.pendingTurnTimers.clear();
    this.pendingTurnMessages.clear();
    this.emittedTurnOrders.clear();
  }

  private resampleTo16k(input: Float32Array, inputSampleRate: number): Float32Array {
    if (inputSampleRate === TARGET_SAMPLE_RATE) {
      return input;
    }

    if (inputSampleRate <= 0) {
      return input;
    }

    const sampleRateRatio = inputSampleRate / TARGET_SAMPLE_RATE;
    const outputLength = Math.max(1, Math.round(input.length / sampleRateRatio));
    const output = new Float32Array(outputLength);

    let outputOffset = 0;
    let inputOffset = 0;

    while (outputOffset < output.length) {
      const nextInputOffset = Math.round((outputOffset + 1) * sampleRateRatio);
      let accumulator = 0;
      let count = 0;

      for (let i = inputOffset; i < nextInputOffset && i < input.length; i++) {
        accumulator += input[i];
        count++;
      }

      output[outputOffset] = count > 0 ? accumulator / count : 0;
      outputOffset++;
      inputOffset = nextInputOffset;
    }

    return output;
  }

  private float32ToPcm16LE(floatSamples: Float32Array): ArrayBuffer {
    const buffer = new ArrayBuffer(floatSamples.length * 2);
    const view = new DataView(buffer);

    for (let i = 0; i < floatSamples.length; i++) {
      const sample = Math.max(-1, Math.min(1, floatSamples[i]));
      const int16 = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      view.setInt16(i * 2, int16, true);
    }

    return buffer;
  }

  private async handleMessage(
    event: MessageEvent,
    callbacks?: { onBegin?: () => void; onErrorBeforeReady?: (error: Error) => void }
  ): Promise<void> {
    if (typeof event.data !== 'string') {
      return;
    }

    const data = JSON.parse(event.data) as AssemblyAIStreamingMessage;

    if ('error' in data) {
      const error = new Error(data.error || 'Streaming service error');
      callbacks?.onErrorBeforeReady?.(error);
      this.options.onError(error);
      return;
    }

    switch (data.type) {
      case 'Begin':
        console.log('[LiveTranscriptService] Session started:', data.id);
        callbacks?.onBegin?.();
        break;

      case 'Turn':
        this.handleTurnMessage(data);
        break;

      case 'Termination':
        console.log('[LiveTranscriptService] Session terminated by server');
        break;
    }
  }

  private handleTurnMessage(turn: AssemblyAITurnMessage): void {
    if (!turn.end_of_turn || turn.transcript.trim().length === 0) {
      return;
    }

    const order = turn.turn_order;
    if (this.emittedTurnOrders.has(order)) {
      return;
    }

    // Prefer formatted turn text when AssemblyAI emits both raw and formatted
    // variants for the same turn_order.
    if (turn.turn_is_formatted) {
      this.clearPendingTurn(order);
      this.emitTurn(order, turn);
      return;
    }

    this.pendingTurnMessages.set(order, turn);
    if (this.pendingTurnTimers.has(order)) {
      return;
    }

    const timeoutId = setTimeout(() => {
      const pending = this.pendingTurnMessages.get(order);
      this.clearPendingTurn(order);
      if (pending && !this.emittedTurnOrders.has(order)) {
        this.emitTurn(order, pending);
      }
    }, 350);

    this.pendingTurnTimers.set(order, timeoutId);
  }

  private clearPendingTurn(order: number): void {
    const timeoutId = this.pendingTurnTimers.get(order);
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
    this.pendingTurnTimers.delete(order);
    this.pendingTurnMessages.delete(order);
  }

  private emitTurn(order: number, turn: AssemblyAITurnMessage): void {
    this.emittedTurnOrders.add(order);
    this.handleFinalTurn(turn);
  }

  private handleFinalTurn(turn: AssemblyAITurnMessage): void {
    const finalizedWords = turn.words.filter((word) => word.word_is_final);
    const wordsToUse = finalizedWords.length > 0 ? finalizedWords : turn.words;

    const tokens: TranscriptToken[] = wordsToUse.map((word) => ({
      text: word.text,
      timeOffsetSeconds: word.start / 1000,
      durationSeconds: (word.end - word.start) / 1000,
    }));

    this.options.onFinalText({
      text: turn.transcript,
      tokens,
    });
  }

  private reconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.options.onError(new Error('Connection lost. Max reconnection attempts reached.'));
      return;
    }

    this.reconnectAttempts++;
    const baseDelay = Math.pow(2, this.reconnectAttempts) * 1000;
    const jitter = Math.random() * 1000;
    const delay = baseDelay + jitter;

    console.log(
      `[LiveTranscriptService] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts}/${this.maxReconnectAttempts})`
    );

    this.reconnectTimeoutId = setTimeout(() => {
      const lifecycleVersion = this.lifecycleVersion;
      this.connect(lifecycleVersion).catch((error) => {
        if (error instanceof LiveTranscriptCancelledError) {
          return;
        }
        console.error('[LiveTranscriptService] Reconnection failed:', error);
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
