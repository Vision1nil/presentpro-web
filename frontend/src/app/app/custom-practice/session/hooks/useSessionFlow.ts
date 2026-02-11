"use client";

import { useCallback, useEffect, useRef, type Dispatch, type MutableRefObject, type SetStateAction } from "react";
import type { SessionPhase, SelfPracticeDraft } from "@/lib/types/practice";
import { clearDraft } from "@/lib/storage/draftStorage";
import { CameraServiceImpl } from "@/lib/services/CameraService";
import { SpeechServiceImpl } from "@/lib/services/SpeechService";
import { VideoRecorderService } from "@/lib/services/VideoRecorderService";
import posthog from "posthog-js";

interface UseSessionFlowParams {
  phase: SessionPhase;
  draft: SelfPracticeDraft | null;
  sessionStartTimeRef: MutableRefObject<number | null>;
  setPhase: (phase: SessionPhase) => void;
  setElapsedSeconds: Dispatch<SetStateAction<number>>;
  onSessionStart: () => void;
  onAutoEnd: () => void;
  cameraRef: MutableRefObject<CameraServiceImpl | null>;
  speechRef: MutableRefObject<SpeechServiceImpl | null>;
  videoRecorderRef: MutableRefObject<VideoRecorderService | null>;
}

export function useSessionFlow({
  phase,
  draft,
  sessionStartTimeRef,
  setPhase,
  setElapsedSeconds,
  onSessionStart,
  onAutoEnd,
  cameraRef,
  speechRef,
  videoRecorderRef,
}: UseSessionFlowParams): void {
  const phaseTypeRef = useRef<SessionPhase["type"]>(phase.type);
  const onAutoEndRef = useRef(onAutoEnd);
  const stopServices = useCallback(() => {
    cameraRef.current?.stop();
    speechRef.current?.reset();
    videoRecorderRef.current?.reset();
  }, [cameraRef, speechRef, videoRecorderRef]);

  useEffect(() => {
    phaseTypeRef.current = phase.type;
  }, [phase.type]);

  useEffect(() => {
    onAutoEndRef.current = onAutoEnd;
  }, [onAutoEnd]);

  useEffect(() => {
    if (phase.type !== "countdown") return;

    if (phase.remaining <= 0) {
      sessionStartTimeRef.current = Date.now();
      setPhase({ type: "running" });
      onSessionStart();

      // Track practice session started event
      posthog.capture("practice_session_started", {
        mode: draft?.mode,
        target_duration_seconds: draft?.targetDurationSeconds,
        subject: draft?.subject,
        deca_cluster: draft?.decaCluster,
        interview_cluster: draft?.interviewCluster,
        auto_end_enabled: draft?.autoEndEnabled,
      });
      return;
    }

    const timer = window.setTimeout(() => {
      setPhase({ type: "countdown", remaining: phase.remaining - 1 });
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [
    phase,
    sessionStartTimeRef,
    setPhase,
    onSessionStart,
    draft?.autoEndEnabled,
    draft?.decaCluster,
    draft?.interviewCluster,
    draft?.mode,
    draft?.subject,
    draft?.targetDurationSeconds,
  ]);

  useEffect(() => {
    if (phase.type !== "running") return;

    const timer = window.setInterval(() => {
      if (!sessionStartTimeRef.current) return;

      const elapsed = Math.floor((Date.now() - sessionStartTimeRef.current) / 1000);
      setElapsedSeconds(elapsed);

      // Auto-end if target duration reached (when enabled).
      if (draft && draft.autoEndEnabled !== false && elapsed >= draft.targetDurationSeconds) {
        onAutoEndRef.current();
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [phase.type, draft, sessionStartTimeRef, setElapsedSeconds]);

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      // Show warning during recording.
      if (phaseTypeRef.current === "running" || phaseTypeRef.current === "countdown") {
        e.preventDefault();
        e.returnValue = "";
      }

      stopServices();

      // Clear draft if session was in progress (not finished naturally).
      if (phaseTypeRef.current === "running" || phaseTypeRef.current === "countdown") {
        clearDraft();
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      stopServices();
    };
  }, [stopServices]);
}
