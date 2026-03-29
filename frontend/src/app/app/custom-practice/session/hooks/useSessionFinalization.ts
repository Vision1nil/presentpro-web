"use client";

import { useCallback, type MutableRefObject } from "react";
import type { SessionPhase, SelfPracticeDraft, SessionRecorderService, CompletedSessionContext } from "@/lib/types/practice";
import type { QuestionTiming } from "@/lib/types/drills";
import { saveCompletedSession, clearDraft } from "@/lib/storage/draftStorage";
import { saveSessionAudio } from "@/lib/storage/audioStorage";
import { generateSessionLabel } from "@/lib/services/api";
import { CameraServiceImpl } from "@/lib/services/CameraService";
import { SpeechServiceImpl } from "@/lib/services/SpeechService";
import { VideoRecorderService } from "@/lib/services/VideoRecorderService";
import { getSessionErrorMessage } from "../sessionErrors";
import { createPracticeSessionRow, uploadVideoInBackground } from "../sessionPersistence";
import posthog from "posthog-js";

interface StreamingMetadata {
  attempted: boolean;
  finalSequence: number;
  coveragePercent: number;
  shouldFallback: boolean;
  clientStreamElapsedSeconds: number;
}

interface UseSessionFinalizationParams {
  phase: SessionPhase;
  draft: SelfPracticeDraft | null;
  setPhase: (phase: SessionPhase) => void;
  pushToTranscript: (sessionId: string) => void;
  sessionStartTimeRef: MutableRefObject<number | null>;
  sessionRecorderRef: MutableRefObject<SessionRecorderService>;
  cameraRef: MutableRefObject<CameraServiceImpl | null>;
  speechRef: MutableRefObject<SpeechServiceImpl | null>;
  videoRecorderRef: MutableRefObject<VideoRecorderService | null>;
  sessionStartProofRef: MutableRefObject<string | null>;
  sessionStartProofPromiseRef: MutableRefObject<Promise<string | null> | null>;
  getFinalQuestionTimings: () => QuestionTiming[];
  streamingMetadataRef: MutableRefObject<StreamingMetadata>;
  stopStreaming: () => Promise<void>;
}

interface UseSessionFinalizationResult {
  handleEndSession: () => Promise<void>;
}

function demoSessionTitle(draft: SelfPracticeDraft): string {
  return draft.mode === "deca" ? "DECA Demo" : "Interview Demo";
}

export function useSessionFinalization({
  phase,
  draft,
  setPhase,
  pushToTranscript,
  sessionStartTimeRef,
  sessionRecorderRef,
  cameraRef,
  speechRef,
  videoRecorderRef,
  sessionStartProofRef,
  sessionStartProofPromiseRef,
  getFinalQuestionTimings,
  streamingMetadataRef,
  stopStreaming,
}: UseSessionFinalizationParams): UseSessionFinalizationResult {
  const handleEndSession = useCallback(async () => {
    if (phase.type !== "running" || !draft) return;

    setPhase({ type: "finalizing" });

    try {
      const finalQuestionTimings = getFinalQuestionTimings();

      // Stop live transcription streaming
      await stopStreaming();

      if (speechRef.current) {
        await speechRef.current.finalize();
      }
      // Finalize audio before stopping camera/video devices.
      // On continuity devices (phone camera + phone mic), stopping camera first can
      // terminate the microphone source before MediaRecorder flushes audio chunks.
      cameraRef.current?.stop();

      let videoBlob: Blob | null = null;
      if (videoRecorderRef.current?.isRecording) {
        const capturedVideoBlob = await videoRecorderRef.current.stopRecording();
        if (capturedVideoBlob) {
          videoBlob = capturedVideoBlob;
          console.log("[Session] Video blob captured:", {
            sizeBytes: capturedVideoBlob.size,
            type: capturedVideoBlob.type,
          });
        } else {
          console.warn("[Session] Video recorder stopped but returned no blob");
        }
      } else {
        console.warn("[Session] Video recorder was not recording at end-session; no video blob captured");
      }

      const actualDuration = sessionStartTimeRef.current
        ? Math.floor((Date.now() - sessionStartTimeRef.current) / 1000)
        : 0;

      // Only end session if it was actually started (sessionStartTimeRef is set in same block as startSession).
      // Phase can be "running" before lifecyclePromise resolves, so user can click End before startSession runs.
      if (sessionStartTimeRef.current) {
        sessionRecorderRef.current.endSession();
      }
      const actualDurationSeconds = Math.max(0, actualDuration);

      const sessionTitle =
        draft.origin === "demo"
          ? demoSessionTitle(draft)
          : draft.subject
            ? await generateSessionLabel(draft.subject)
            : "Practice Session";

      const resolvedSessionStartProof = sessionStartProofRef.current
        ?? (sessionStartProofPromiseRef.current
          ? await sessionStartProofPromiseRef.current
          : null);
      sessionStartProofPromiseRef.current = null;
      const routeScope = draft.origin === "demo" ? "demo" : "default";

      const persistedSessionId =
        (resolvedSessionStartProof
          ? await createPracticeSessionRow({
            mode: draft.mode,
            sessionStartProof: resolvedSessionStartProof,
            durationSeconds: actualDurationSeconds,
            subject: draft.subject,
            decaCluster: draft.decaCluster,
            interviewCluster: draft.interviewCluster,
            isTeamRoleplay: draft.isTeamRoleplay,
            expectedSpeakerCount: draft.expectedSpeakerCount,
            title: sessionTitle,
            questionTimings: finalQuestionTimings.length > 0 ? finalQuestionTimings : undefined,
            routeScope,
          })
          : null) ?? null;

      console.log("[Session] Session persistence result:", {
        hasSessionStartProof: !!resolvedSessionStartProof,
        persistedSessionId,
      });

      if (!resolvedSessionStartProof) {
        console.error("[Session] Missing session start proof; skipping DB session persistence.");
      }

      const sessionId = persistedSessionId ?? `session_${Date.now()}`;
      // Build streaming metadata for session context
      const streamingMetadata: CompletedSessionContext["streaming"] = {
        attempted: streamingMetadataRef.current.attempted,
        finalSequence: streamingMetadataRef.current.finalSequence,
        coveragePercent: streamingMetadataRef.current.coveragePercent,
        shouldFallback: streamingMetadataRef.current.shouldFallback,
        clientStreamElapsedSeconds: streamingMetadataRef.current.clientStreamElapsedSeconds,
      };

      saveCompletedSession({
        sessionId,
        draftId: draft.draftId,
        actualDurationSeconds,
        targetDurationSeconds: draft.targetDurationSeconds,
        mode: draft.mode,
        subject: draft.subject,
        title: sessionTitle,
        decaCluster: draft.decaCluster,
        interviewCluster: draft.interviewCluster,
        isTeamRoleplay: draft.isTeamRoleplay,
        expectedSpeakerCount: draft.expectedSpeakerCount,
        postureStats: {
          goodSeconds: 0,
          armsCrossedSeconds: 0,
          handsHiddenSeconds: 0,
          slouchingSeconds: 0,
          unknownSeconds: 0,
          framingHintCount: 0,
        },
        interviewerRole: draft.interviewerRole,
        interviewingFor: draft.interviewingFor,
        questionTimings: finalQuestionTimings.length > 0 ? finalQuestionTimings : undefined,
        origin: draft.origin,
        generatedDrill: draft.generatedDrill,
        streaming: streamingMetadata,
      });

      const audioBlob = speechRef.current?.getAudioBlob();
      if (audioBlob) {
        console.log("[Session] Audio blob size:", audioBlob.size, "bytes, type:", audioBlob.type);

        if (audioBlob.size < 1000) {
          console.warn("[Session] Audio blob is suspiciously small - microphone may not be capturing");
        }

        try {
          await saveSessionAudio(sessionId, audioBlob);
          console.log("[Session] Audio saved for transcription");
        } catch (error) {
          console.error("[Session] Failed to save audio:", error);
        }
      } else {
        console.warn("[Session] No audio blob available - speech service may not have recorded");
      }

      if (draft.origin !== "demo" && persistedSessionId && videoBlob && videoBlob.size > 0) {
        console.log("[Session] Dispatching background video upload", {
          persistedSessionId,
          sizeBytes: videoBlob.size,
          type: videoBlob.type,
        });
        void uploadVideoInBackground(persistedSessionId, videoBlob, actualDurationSeconds, routeScope);
      } else {
        console.warn("[Session] Skipping background video upload", {
          hasPersistedSessionId: !!persistedSessionId,
          hasVideoBlob: !!videoBlob,
          videoBlobSizeBytes: videoBlob?.size ?? 0,
          isDemo: draft.origin === "demo",
        });
      }

      // Track practice session completed event
      posthog.capture("practice_session_completed", {
        session_id: sessionId,
        mode: draft.mode,
        actual_duration_seconds: actualDurationSeconds,
        target_duration_seconds: draft.targetDurationSeconds,
        subject: draft.subject,
        deca_cluster: draft.decaCluster,
        interview_cluster: draft.interviewCluster,
        question_count: finalQuestionTimings.length,
        has_audio: !!audioBlob,
        has_video: !!(videoBlob && videoBlob.size > 0),
      });

      clearDraft();
      pushToTranscript(sessionId);
    } catch (error) {
      posthog.captureException(error);
      console.error("[Session] Failed to finalize session:", error);
      setPhase({
        type: "error",
        message: getSessionErrorMessage(error, "Failed to finalize session. Please try again."),
      });
    }
  }, [
    phase.type,
    draft,
    setPhase,
    getFinalQuestionTimings,
    stopStreaming,
    streamingMetadataRef,
    cameraRef,
    speechRef,
    videoRecorderRef,
    sessionStartProofRef,
    sessionStartProofPromiseRef,
    sessionStartTimeRef,
    sessionRecorderRef,
    pushToTranscript,
  ]);

  return { handleEndSession };
}
