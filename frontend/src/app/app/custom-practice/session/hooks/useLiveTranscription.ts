"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TranscriptToken } from "@/lib/types/practice";
import { LiveTranscriptService } from "@/lib/services/LiveTranscriptService";
import {
  createStreamingToken,
  postTranscriptCheckpoint,
  finalizeTranscriptCheckpoints,
} from "@/lib/services/api";
import {
  saveTranscriptCheckpointLocal,
  getTranscriptCheckpointLocal,
  deleteTranscriptCheckpointLocal,
} from "@/lib/storage/transcriptCheckpointStorage";

// Constants for checkpoint intervals
const LOCAL_CHECKPOINT_INTERVAL_MS = 5000; // 5 seconds
const SERVER_CHECKPOINT_INTERVAL_MS = 60000; // 60 seconds
const SERVER_CHECKPOINT_RETRY_MAX_ATTEMPTS = 3;
const SERVER_CHECKPOINT_RETRY_BASE_DELAY_MS = 1000;

interface UseLiveTranscriptionOptions {
  sessionId: string;
  targetDurationSeconds: number;
  isActive: boolean; // Only run when session is active
  onError?: (error: Error) => void;
}

interface UseLiveTranscriptionReturn {
  isStreaming: boolean;
  streamError: Error | null;
  finalSequence: number;
  coveragePercent: number;
  shouldFallback: boolean;
  startStreaming: (stream: MediaStream) => Promise<void>;
  stopStreaming: () => Promise<void>;
}

interface AccumulatedSegment {
  text: string;
  tokens: TranscriptToken[];
}

/**
 * Hook for managing live transcription streaming with local and server checkpoints
 *
 * Responsibilities:
 * - Mint streaming token when session starts
 * - Start LiveTranscriptService with the token and audio stream
 * - Accumulate final transcript segments in memory
 * - Save local checkpoint every 5 seconds (IndexedDB)
 * - Send server delta checkpoint every 60 seconds (API call)
 * - On visibilitychange/hide: flush checkpoint to server
 * - On stop: finalize stream, call finalizeTranscriptCheckpoints
 * - Track lastServerAckSequence to avoid duplicate sends
 */
export function useLiveTranscription(options: UseLiveTranscriptionOptions): UseLiveTranscriptionReturn {
  const { sessionId, targetDurationSeconds, isActive, onError } = options;

  // Guard: Don't operate until we have a valid sessionId
  const hasValidSessionId = sessionId.length > 0 && sessionId !== "test-session-id";

  // State
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamError, setStreamError] = useState<Error | null>(null);
  const [finalSequence, setFinalSequence] = useState(0);
  const [coveragePercent, setCoveragePercent] = useState(0);
  const [shouldFallback, setShouldFallback] = useState(false);

  // Refs for internal state management
  const liveServiceRef = useRef<LiveTranscriptService | null>(null);
  const accumulatedSegmentsRef = useRef<AccumulatedSegment[]>([]);
  const lastServerAckSequenceRef = useRef(0);
  const lastLocalSaveRef = useRef(0);
  const localCheckpointIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const serverCheckpointIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isStoppingRef = useRef(false);
  const isInitializedRef = useRef(false);
  const currentSessionIdRef = useRef(sessionId);

  // Update sessionId ref when it changes
  useEffect(() => {
    currentSessionIdRef.current = sessionId;
  }, [sessionId]);

  /**
   * Calculate coverage percentage based on accumulated tokens vs target duration
   */
  const calculateCoverage = useCallback((): number => {
    if (targetDurationSeconds <= 0) return 0;

    const totalDurationSeconds = accumulatedSegmentsRef.current.reduce((total, segment) => {
      const lastToken = segment.tokens[segment.tokens.length - 1];
      if (lastToken) {
        const tokenEnd = lastToken.timeOffsetSeconds + (lastToken.durationSeconds ?? 0);
        return Math.max(total, tokenEnd);
      }
      return total;
    }, 0);

    return Math.min(100, Math.round((totalDurationSeconds / targetDurationSeconds) * 100));
  }, [targetDurationSeconds]);

  /**
   * Build full text and tokens from accumulated segments
   */
  const buildCheckpointData = useCallback((): {
    fullText: string;
    tokens: TranscriptToken[];
    sequence: number;
  } => {
    const fullText = accumulatedSegmentsRef.current.map((s) => s.text).join(" ");
    const tokens = accumulatedSegmentsRef.current.flatMap((s) => s.tokens);
    return {
      fullText,
      tokens,
      sequence: accumulatedSegmentsRef.current.length,
    };
  }, []);

  /**
   * Calculate delta since last server ack
   */
  const calculateDelta = useCallback((): {
    deltaText: string;
    deltaTokens: TranscriptToken[];
    baseOffset: number;
    sequence: number;
  } => {
    const segments = accumulatedSegmentsRef.current;
    const lastAck = lastServerAckSequenceRef.current;

    // Get segments since last ack
    const newSegments = segments.slice(lastAck);
    const deltaText = newSegments.map((s) => s.text).join(" ");
    const deltaTokens = newSegments.flatMap((s) => s.tokens);

    return {
      deltaText,
      deltaTokens,
      baseOffset: lastAck,
      sequence: segments.length,
    };
  }, []);

  /**
   * Save checkpoint to local IndexedDB
   */
  const saveLocalCheckpoint = useCallback(async (): Promise<void> => {
    if (!isActive || isStoppingRef.current) return;

    const { fullText, tokens, sequence } = buildCheckpointData();

    // Only save if we have new data
    if (sequence <= lastLocalSaveRef.current) return;

    try {
      await saveTranscriptCheckpointLocal({
        sessionId: currentSessionIdRef.current,
        lastSequence: sequence,
        fullText,
        tokens,
        lastServerAckSequence: lastServerAckSequenceRef.current,
      });
      lastLocalSaveRef.current = sequence;
    } catch (error) {
      console.warn("[useLiveTranscription] Failed to save local checkpoint:", error);
      // Non-critical: continue without throwing
    }
  }, [isActive, buildCheckpointData]);

  /**
   * Send delta checkpoint to server with retry
   */
  const sendServerCheckpoint = useCallback(
    async (isFinalFlush = false, attempt = 1): Promise<void> => {
      if (!isActive) return;

      const { deltaText, deltaTokens, baseOffset, sequence } = calculateDelta();

      // Skip if no new data and not a final flush
      if (!isFinalFlush && baseOffset === sequence) return;

      try {
        const response = await postTranscriptCheckpoint(currentSessionIdRef.current, {
          sequence,
          baseOffset,
          deltaText,
          deltaTokens: deltaTokens.length > 0 ? deltaTokens : undefined,
          isFinalFlush,
        });

        // Update last ack on success
        lastServerAckSequenceRef.current = response.acceptedSequence;

        // Update local checkpoint with new ack info
        await saveLocalCheckpoint();
      } catch (error) {
        console.error(
          `[useLiveTranscription] Server checkpoint failed (attempt ${attempt}/${SERVER_CHECKPOINT_RETRY_MAX_ATTEMPTS}):`,
          error
        );

        // Retry with exponential backoff
        if (attempt < SERVER_CHECKPOINT_RETRY_MAX_ATTEMPTS) {
          const delay = SERVER_CHECKPOINT_RETRY_BASE_DELAY_MS * Math.pow(2, attempt - 1);
          await new Promise((resolve) => setTimeout(resolve, delay));
          return sendServerCheckpoint(isFinalFlush, attempt + 1);
        }

        // Max retries reached - update error state but don't throw
        const checkpointError = error instanceof Error ? error : new Error("Server checkpoint failed");
        setStreamError(checkpointError);
        onError?.(checkpointError);
      }
    },
    [isActive, calculateDelta, saveLocalCheckpoint, onError]
  );

  /**
   * Handle visibility change - flush checkpoint to server when hidden
   */
  const handleVisibilityChange = useCallback(async (): Promise<void> => {
    if (document.visibilityState === "hidden" && isStreaming && !isStoppingRef.current) {
      // Flush to server when page is hidden
      await sendServerCheckpoint(true);
    }
  }, [isStreaming, sendServerCheckpoint]);

  /**
   * Start streaming transcription
   */
  const startStreaming = useCallback(
    async (stream: MediaStream): Promise<void> => {
      if (!hasValidSessionId) {
        console.warn("[useLiveTranscription] Cannot start: no valid sessionId");
        return;
      }

      if (isInitializedRef.current || isStreaming) {
        console.warn("[useLiveTranscription] Streaming already initialized");
        return;
      }

      isInitializedRef.current = true;
      isStoppingRef.current = false;

      try {
        // Try to restore from local checkpoint first
        const existingCheckpoint = await getTranscriptCheckpointLocal(sessionId);
        if (existingCheckpoint) {
          // Restore state from checkpoint
          lastServerAckSequenceRef.current = existingCheckpoint.lastServerAckSequence;
          lastLocalSaveRef.current = existingCheckpoint.lastSequence;
          // We don't restore accumulated segments from checkpoint because
          // we can't reliably reconstruct them - the service will continue
          // from the server's perspective
        }

        // Create streaming token
        const tokenResponse = await createStreamingToken({
          sessionId,
          requestedMaxDurationSeconds: targetDurationSeconds,
        });

        // Create and start the live transcription service
        const liveService = new LiveTranscriptService({
          token: tokenResponse.token,
          stream,
          onFinalText: (result) => {
            // Accumulate final transcript segments
            accumulatedSegmentsRef.current.push({
              text: result.text,
              tokens: result.tokens,
            });

            // Update sequence
            const newSequence = accumulatedSegmentsRef.current.length;
            setFinalSequence(newSequence);

            // Update coverage
            setCoveragePercent(calculateCoverage());
          },
          onError: (error) => {
            console.error("[useLiveTranscription] Live service error:", error);
            setStreamError(error);
            setShouldFallback(true);
            onError?.(error);
          },
          onClose: (event) => {
            // Only set fallback if not manually stopped and not a clean close
            if (!isStoppingRef.current && !event.wasClean) {
              setShouldFallback(true);
            }
          },
        });

        liveServiceRef.current = liveService;

        // Start the service
        await liveService.start();
        setIsStreaming(true);
        setStreamError(null);

        // Set up local checkpoint interval (every 5 seconds)
        localCheckpointIntervalRef.current = setInterval(() => {
          void saveLocalCheckpoint();
        }, LOCAL_CHECKPOINT_INTERVAL_MS);

        // Set up server checkpoint interval (every 60 seconds)
        serverCheckpointIntervalRef.current = setInterval(() => {
          void sendServerCheckpoint(false);
        }, SERVER_CHECKPOINT_INTERVAL_MS);

        // Listen for visibility changes
        document.addEventListener("visibilitychange", handleVisibilityChange);
      } catch (error) {
        isInitializedRef.current = false;
        setShouldFallback(true);
        const startError = error instanceof Error ? error : new Error("Failed to start streaming");
        setStreamError(startError);
        onError?.(startError);
        throw startError;
      }
    },
    [
      hasValidSessionId,
      sessionId,
      targetDurationSeconds,
      isStreaming,
      calculateCoverage,
      saveLocalCheckpoint,
      sendServerCheckpoint,
      handleVisibilityChange,
      onError,
    ]
  );

  /**
   * Stop streaming transcription
   */
  const stopStreaming = useCallback(async (): Promise<void> => {
    if (isStoppingRef.current || !isInitializedRef.current) {
      return;
    }

    isStoppingRef.current = true;

    // Clean up intervals
    if (localCheckpointIntervalRef.current) {
      clearInterval(localCheckpointIntervalRef.current);
      localCheckpointIntervalRef.current = null;
    }

    if (serverCheckpointIntervalRef.current) {
      clearInterval(serverCheckpointIntervalRef.current);
      serverCheckpointIntervalRef.current = null;
    }

    // Remove visibility listener
    document.removeEventListener("visibilitychange", handleVisibilityChange);

    // Stop the live service
    if (liveServiceRef.current) {
      liveServiceRef.current.stop();
      liveServiceRef.current = null;
    }

    setIsStreaming(false);

    try {
      // Final flush to server
      await sendServerCheckpoint(true);

      // Finalize checkpoints
      const finalizeResponse = await finalizeTranscriptCheckpoints(sessionId, {
        finalSequence: accumulatedSegmentsRef.current.length,
        expectedDurationSeconds: targetDurationSeconds,
      });

      setShouldFallback(finalizeResponse.shouldFallback);
      setCoveragePercent(finalizeResponse.coveragePercent);

      // Clean up local checkpoint on successful finalize
      if (!finalizeResponse.shouldFallback) {
        await deleteTranscriptCheckpointLocal(sessionId);
      }
    } catch (error) {
      console.error("[useLiveTranscription] Finalization error:", error);
      setShouldFallback(true);
      const finalError = error instanceof Error ? error : new Error("Finalization failed");
      setStreamError(finalError);
      onError?.(finalError);
    } finally {
      isInitializedRef.current = false;
      isStoppingRef.current = false;
    }
  }, [sessionId, targetDurationSeconds, sendServerCheckpoint, handleVisibilityChange, onError]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      // Only clean up if we're the current session
      if (isInitializedRef.current && !isStoppingRef.current) {
        void stopStreaming();
      }
    };
  }, [stopStreaming]);

  // Reset state when session changes
  useEffect(() => {
    // Reset internal state for new session
    accumulatedSegmentsRef.current = [];
    lastServerAckSequenceRef.current = 0;
    lastLocalSaveRef.current = 0;
    setFinalSequence(0);
    setCoveragePercent(0);
    setShouldFallback(false);
    setStreamError(null);
    isInitializedRef.current = false;
    isStoppingRef.current = false;
  }, [sessionId]);

  return {
    isStreaming,
    streamError,
    finalSequence,
    coveragePercent,
    shouldFallback,
    startStreaming,
    stopStreaming,
  };
}
