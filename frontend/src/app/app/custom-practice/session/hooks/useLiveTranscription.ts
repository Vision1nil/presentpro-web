"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TranscriptToken, TranscriptUtterance } from "@/lib/types/practice";
import { LiveTranscriptCancelledError, LiveTranscriptService } from "@/lib/services/LiveTranscriptService";
import { isUuid } from "@/lib/utils/isUuid";
import {
  createStreamingToken,
  postTranscriptCheckpoint,
  finalizeTranscriptCheckpoints,
  TranscriptCheckpointError,
  type RouteScope,
} from "@/lib/services/api";
import {
  saveTranscriptCheckpointLocal,
  getTranscriptCheckpointLocal,
  deleteTranscriptCheckpointLocal,
  type LocalTranscriptSegment,
} from "@/lib/storage/transcriptCheckpointStorage";
import { getDraft } from "@/lib/storage/draftStorage";

// Constants for checkpoint intervals
const LOCAL_CHECKPOINT_INTERVAL_MS = 5000; // 5 seconds
const SERVER_CHECKPOINT_INTERVAL_MS = 60000; // 60 seconds
const SERVER_CHECKPOINT_RETRY_MAX_ATTEMPTS = 3;
const SERVER_CHECKPOINT_RETRY_BASE_DELAY_MS = 1000;

interface UseLiveTranscriptionOptions {
  sessionId: string;
  targetDurationSeconds: number;
  routeScope?: RouteScope;
  isActive: boolean; // Only run when session is active
  onError?: (error: Error) => void;
}

interface UseLiveTranscriptionReturn {
  isStreaming: boolean;
  streamError: Error | null;
  finalSequence: number;
  coveragePercent: number;
  shouldFallback: boolean;
  clientStreamElapsedSeconds: number;
  startStreaming: (stream: MediaStream, sessionIdOverride?: string) => Promise<void>;
  replaceStreamingStream: (stream: MediaStream) => Promise<void>;
  stopStreaming: () => Promise<void>;
}

interface AccumulatedSegment {
  sequence: number;
  text: string;
  tokens: TranscriptToken[];
  utterances?: TranscriptUtterance[];
}

type TranscriptCheckpointRequest = Parameters<typeof postTranscriptCheckpoint>[1] & {
  deltaUtterances?: TranscriptUtterance[];
};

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
  const { sessionId, targetDurationSeconds, routeScope = "default", isActive, onError } = options;

  // State
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamError, setStreamError] = useState<Error | null>(null);
  const [finalSequence, setFinalSequence] = useState(0);
  const [coveragePercent, setCoveragePercent] = useState(0);
  const [shouldFallback, setShouldFallback] = useState(false);
  const [clientStreamElapsedSeconds, setClientStreamElapsedSeconds] = useState(0);

  // Refs for internal state management
  const liveServiceRef = useRef<LiveTranscriptService | null>(null);
  const accumulatedSegmentsRef = useRef<AccumulatedSegment[]>([]);
  const nextSequenceRef = useRef(0);
  const lastServerAckSequenceRef = useRef(0);
  const lastLocalSaveRef = useRef(0);
  const localCheckpointIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const serverCheckpointIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isStoppingRef = useRef(false);
  const isInitializedRef = useRef(false);
  const isActiveRef = useRef(isActive);
  const currentSessionIdRef = useRef(sessionId);
  const streamStartedAtMsRef = useRef<number | null>(null);
  const startAttemptRef = useRef(0);
  const isTeamRoleplayRef = useRef(false);

  // Update sessionId ref when it changes
  useEffect(() => {
    currentSessionIdRef.current = sessionId;
  }, [sessionId]);

  useEffect(() => {
    isActiveRef.current = isActive;
  }, [isActive]);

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
    segments: LocalTranscriptSegment[];
    sequence: number;
  } => {
    const fullText = accumulatedSegmentsRef.current.map((s) => s.text).join(" ");
    const tokens = accumulatedSegmentsRef.current.flatMap((s) => s.tokens);
    const segments = accumulatedSegmentsRef.current.map((segment) => ({
      sequence: segment.sequence,
      text: segment.text,
      tokens: segment.tokens,
      utterances: segment.utterances,
    }));
    return {
      fullText,
      tokens,
      segments,
      sequence: nextSequenceRef.current,
    };
  }, []);

  /**
   * Calculate delta since last server ack
   */
  const calculateDelta = useCallback((): {
    deltaText: string;
    deltaTokens: TranscriptToken[];
    deltaUtterances: TranscriptUtterance[];
    baseOffset: number;
    sequence: number;
  } => {
    const segments = accumulatedSegmentsRef.current;
    const lastAck = lastServerAckSequenceRef.current;

    // Get segments since last ack
    const newSegments = segments.filter((segment) => segment.sequence > lastAck);
    const deltaText = newSegments.map((s) => s.text).join(" ");
    const deltaTokens = newSegments.flatMap((s) => s.tokens);
    const deltaUtterances = isTeamRoleplayRef.current
      ? newSegments.flatMap((segment) => segment.utterances ?? [])
      : [];

    return {
      deltaText,
      deltaTokens,
      deltaUtterances,
      baseOffset: lastAck,
      sequence: nextSequenceRef.current,
    };
  }, []);

  /**
   * Save checkpoint to local IndexedDB
   */
  const saveLocalCheckpoint = useCallback(async (): Promise<void> => {
    if (!isActiveRef.current || isStoppingRef.current) return;
    if (!isUuid(currentSessionIdRef.current)) return;

    const { fullText, tokens, segments, sequence } = buildCheckpointData();

    // Only save if we have new data
    if (sequence <= lastLocalSaveRef.current) return;

    try {
      await saveTranscriptCheckpointLocal({
        sessionId: currentSessionIdRef.current,
        lastSequence: sequence,
        fullText,
        tokens,
        segments,
        lastServerAckSequence: lastServerAckSequenceRef.current,
      });
      lastLocalSaveRef.current = sequence;
    } catch (error) {
      console.warn("[useLiveTranscription] Failed to save local checkpoint:", error);
      // Non-critical: continue without throwing
    }
  }, [buildCheckpointData]);

  /**
   * Send delta checkpoint to server with retry
   */
  const sendServerCheckpoint = useCallback(
    async (isFinalFlush = false, attempt = 1): Promise<void> => {
      if (!isActiveRef.current && !isFinalFlush) return;
      if (!isUuid(currentSessionIdRef.current)) return;

      const { deltaText, deltaTokens, deltaUtterances, baseOffset, sequence } = calculateDelta();

      // Skip no-op checkpoints, including final flushes without new data.
      if (baseOffset === sequence) return;

      try {
        const request: TranscriptCheckpointRequest = {
          sequence,
          baseOffset,
          deltaText,
          deltaTokens: deltaTokens.length > 0 ? deltaTokens : undefined,
          isFinalFlush,
          ...(isTeamRoleplayRef.current && deltaUtterances.length > 0
            ? { deltaUtterances }
            : {}),
        };
        const response = await postTranscriptCheckpoint(
          currentSessionIdRef.current,
          request,
          routeScope
        );

        // Update last ack on success
        lastServerAckSequenceRef.current = response.acceptedSequence;

        // Update local checkpoint with new ack info
        await saveLocalCheckpoint();
      } catch (error) {
        if (error instanceof TranscriptCheckpointError) {
          if (typeof error.acceptedSequence === "number") {
            // Resync ACK state from server so the next retry computes the correct delta.
            lastServerAckSequenceRef.current = Math.max(
              lastServerAckSequenceRef.current,
              error.acceptedSequence
            );
          }

          // Retry immediately when server reports delta chain drift.
          if (error.status === 409 && attempt < SERVER_CHECKPOINT_RETRY_MAX_ATTEMPTS) {
            return sendServerCheckpoint(isFinalFlush, attempt + 1);
          }
        }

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
    [calculateDelta, saveLocalCheckpoint, routeScope, onError]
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
    async (stream: MediaStream, sessionIdOverride?: string): Promise<void> => {
      if (sessionIdOverride && isUuid(sessionIdOverride)) {
        currentSessionIdRef.current = sessionIdOverride;
      }

      if (!isUuid(currentSessionIdRef.current)) {
        console.warn("[useLiveTranscription] Cannot start: no valid sessionId");
        return;
      }

      if (isInitializedRef.current || isStreaming) {
        console.warn("[useLiveTranscription] Streaming already initialized");
        return;
      }

      const startAttempt = ++startAttemptRef.current;
      isInitializedRef.current = true;
      isStoppingRef.current = false;
      isTeamRoleplayRef.current = getDraft()?.isTeamRoleplay === true;

      try {
        // Try to restore from local checkpoint first
        const existingCheckpoint = await getTranscriptCheckpointLocal(currentSessionIdRef.current);
        if (existingCheckpoint) {
          const restoredSegments = Array.isArray(existingCheckpoint.segments)
            ? existingCheckpoint.segments
                .filter(
                  (segment): segment is LocalTranscriptSegment =>
                    Boolean(segment)
                    && Number.isInteger(segment.sequence)
                    && segment.sequence > 0
                    && typeof segment.text === "string"
                    && Array.isArray(segment.tokens)
                )
                .sort((a, b) => a.sequence - b.sequence)
            : [];

          if (restoredSegments.length > 0) {
            accumulatedSegmentsRef.current = restoredSegments.map((segment) => ({
              sequence: segment.sequence,
              text: segment.text,
              tokens: segment.tokens,
              utterances: segment.utterances,
            }));
            nextSequenceRef.current = Math.max(
              existingCheckpoint.lastSequence,
              restoredSegments[restoredSegments.length - 1]?.sequence ?? 0
            );
            lastServerAckSequenceRef.current = Math.max(
              0,
              Math.min(existingCheckpoint.lastServerAckSequence, nextSequenceRef.current)
            );
          } else {
            // Legacy checkpoints don't preserve segment boundaries. To avoid replaying already ACKed text,
            // resume with ACK aligned to the stored sequence.
            nextSequenceRef.current = existingCheckpoint.lastSequence;
            lastServerAckSequenceRef.current = existingCheckpoint.lastSequence;
            accumulatedSegmentsRef.current = existingCheckpoint.lastSequence > 0
              ? [{
                  sequence: existingCheckpoint.lastSequence,
                  text: existingCheckpoint.fullText,
                  tokens: existingCheckpoint.tokens,
                }]
              : [];
          }

          lastLocalSaveRef.current = nextSequenceRef.current;
          setFinalSequence(nextSequenceRef.current);
          setCoveragePercent(calculateCoverage());
        }

        // Create streaming token
        const tokenResponse = await createStreamingToken({
          sessionId: currentSessionIdRef.current,
          requestedMaxDurationSeconds: targetDurationSeconds,
        }, routeScope);

        // Create and start the live transcription service
        const liveService = new LiveTranscriptService({
          token: tokenResponse.token,
          stream,
          onFinalText: (result) => {
            const newSequence = nextSequenceRef.current + 1;
            nextSequenceRef.current = newSequence;

            // Accumulate final transcript segments
            accumulatedSegmentsRef.current.push({
              sequence: newSequence,
              text: result.text,
              tokens: result.tokens,
              utterances: Array.isArray((result as { utterances?: TranscriptUtterance[] }).utterances)
                ? (result as { utterances?: TranscriptUtterance[] }).utterances
                : undefined,
            });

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
        if (
          startAttempt !== startAttemptRef.current
          || isStoppingRef.current
          || liveServiceRef.current !== liveService
        ) {
          liveService.stop();
          isInitializedRef.current = false;
          return;
        }
        streamStartedAtMsRef.current = Date.now();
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
        if (
          error instanceof LiveTranscriptCancelledError
          || startAttempt !== startAttemptRef.current
          || isStoppingRef.current
        ) {
          return;
        }
        setShouldFallback(true);
        const startError = error instanceof Error ? error : new Error("Failed to start streaming");
        setStreamError(startError);
        onError?.(startError);
        throw startError;
      }
    },
    [
      targetDurationSeconds,
      isStreaming,
      calculateCoverage,
      saveLocalCheckpoint,
      sendServerCheckpoint,
      handleVisibilityChange,
      routeScope,
      onError,
    ]
  );

  /**
   * Stop streaming transcription
   */
  const stopStreaming = useCallback(async (): Promise<void> => {
    if (isStoppingRef.current || (!isInitializedRef.current && !isStreaming && !liveServiceRef.current)) {
      return;
    }

    isStoppingRef.current = true;
    startAttemptRef.current += 1;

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
    const elapsedSeconds = streamStartedAtMsRef.current
      ? Math.max(0, Math.floor((Date.now() - streamStartedAtMsRef.current) / 1000))
      : 0;
    setClientStreamElapsedSeconds(elapsedSeconds);
    streamStartedAtMsRef.current = null;

    try {
      // Final flush to server
      await sendServerCheckpoint(true);

      // Finalize checkpoints
      const finalizeResponse = await finalizeTranscriptCheckpoints(currentSessionIdRef.current, {
        finalSequence: nextSequenceRef.current,
        expectedDurationSeconds: targetDurationSeconds,
        clientStreamElapsedSeconds: elapsedSeconds,
      }, routeScope);

      setShouldFallback(finalizeResponse.shouldFallback);
      setCoveragePercent(finalizeResponse.coveragePercent);

      // Clean up local checkpoint on successful finalize
      if (!finalizeResponse.shouldFallback) {
        await deleteTranscriptCheckpointLocal(currentSessionIdRef.current);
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
  }, [targetDurationSeconds, routeScope, sendServerCheckpoint, handleVisibilityChange, onError, isStreaming]);

  const replaceStreamingStream = useCallback(async (stream: MediaStream): Promise<void> => {
    if (!isInitializedRef.current || !liveServiceRef.current || !isStreaming || isStoppingRef.current) {
      return;
    }

    try {
      await liveServiceRef.current.replaceStream(stream);
      setStreamError(null);
    } catch (error) {
      const replaceError = error instanceof Error ? error : new Error("Failed to replace streaming audio input");
      setStreamError(replaceError);
      setShouldFallback(true);
      onError?.(replaceError);
      throw replaceError;
    }
  }, [isStreaming, onError]);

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
    if (isStreaming || isInitializedRef.current || isStoppingRef.current || liveServiceRef.current) {
      return;
    }

    // Reset internal state for new session
    accumulatedSegmentsRef.current = [];
    nextSequenceRef.current = 0;
    lastServerAckSequenceRef.current = 0;
    lastLocalSaveRef.current = 0;
    setFinalSequence(0);
    setCoveragePercent(0);
    setShouldFallback(false);
    setStreamError(null);
    setClientStreamElapsedSeconds(0);
    isInitializedRef.current = false;
    isStoppingRef.current = false;
    streamStartedAtMsRef.current = null;
  }, [sessionId, isStreaming]);

  return {
    isStreaming,
    streamError,
    finalSequence,
    coveragePercent,
    shouldFallback,
    clientStreamElapsedSeconds,
    startStreaming,
    replaceStreamingStream,
    stopStreaming,
  };
}
