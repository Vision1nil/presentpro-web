"use client";

import { useEffect, useRef, useState, useCallback, useReducer } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { SessionPhase, SelfPracticeDraft } from "@/lib/types/practice";
import { getDraft } from "@/lib/storage/draftStorage";
import { CameraServiceImpl } from "@/lib/services/CameraService";
import { SpeechServiceImpl } from "@/lib/services/SpeechService";
import { getSessionRecorder } from "@/lib/services/SessionRecorder";
import { tweakInterviewQuestions, getProfile, startPracticeSession } from "@/lib/services/api";
import { VideoRecorderService } from "@/lib/services/VideoRecorderService";
import { getScenarioById } from "@/lib/data/interview-scenarios";
import type { InterviewQuestion } from "@/lib/types/drills";
import { SessionView } from "./SessionView";
import { useMediaSetup } from "./hooks/useMediaSetup";
import { useSessionFinalization } from "./hooks/useSessionFinalization";
import { useQuestionFlow } from "./hooks/useQuestionFlow";
import { useSessionFlow } from "./hooks/useSessionFlow";
import { useLiveTranscription } from "./hooks/useLiveTranscription";
import { getSessionErrorMessage, isPermissionErrorMessage } from "./sessionErrors";
import { sessionPhaseReducer } from "./sessionPhaseMachine";

const COUNTDOWN_SECONDS = 5;
const SECONDS_PER_QUESTION_DEFAULT = 180; // 3 minutes per question for real-time mode

function getSessionDisplayLabel(draft: SelfPracticeDraft | null): string | null {
  if (!draft) return null;

  if (draft.generatedDrill?.title) {
    return draft.generatedDrill.title;
  }

  const modeLabels: Record<string, string> = {
    deca: "DECA",
    jobInterviewPrep: "Job Interview",
    generalPresentation: "General Presentation",
  };

  const clusterLabels: Record<string, string> = {
    marketing: "Marketing",
    finance: "Finance",
    hospitalityTourism: "Hospitality & Tourism",
    businessManagementAdmin: "Business Management",
    entrepreneurship: "Entrepreneurship",
  };

  const interviewClusterLabels: Record<string, string> = {
    general: "General",
    finance: "Finance & Banking",
    consulting: "Consulting",
    technical: "Technical",
  };

  const modeLabel = modeLabels[draft.mode] || draft.mode;

  if (draft.mode === "deca" && draft.decaCluster) {
    const clusterLabel = clusterLabels[draft.decaCluster] || draft.decaCluster;
    return `${modeLabel} • ${clusterLabel}`;
  }

  if (draft.mode === "jobInterviewPrep" && draft.interviewCluster) {
    const clusterLabel = interviewClusterLabels[draft.interviewCluster] || draft.interviewCluster;
    return `${modeLabel} • ${clusterLabel}`;
  }

  return modeLabel;
}

export default function SessionPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const draftIdParam = searchParams.get("draftId");
  const isDemoRoute = pathname.startsWith("/demo");
  const routeScope = isDemoRoute ? "demo" : "default";

  // Refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraRef = useRef<CameraServiceImpl | null>(null);
  const speechRef = useRef<SpeechServiceImpl | null>(null);
  const sessionStartTimeRef = useRef<number | null>(null);
  const sessionStartProofRef = useRef<string | null>(null);
  const sessionStartProofPromiseRef = useRef<Promise<string | null> | null>(null);
  const sessionRecorderRef = useRef(getSessionRecorder());
  const videoRecorderRef = useRef<VideoRecorderService | null>(null);
  const streamingSessionIdRef = useRef<string | null>(null);

  // State
  const [draft, setDraft] = useState<SelfPracticeDraft | null>(null);
  const [streamingSessionId, setStreamingSessionId] = useState<string>("");
  const [phase, dispatchPhase] = useReducer(sessionPhaseReducer, { type: "idle" } as SessionPhase);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [saveVideos, setSaveVideos] = useState(false);
  const [saveVideosReady, setSaveVideosReady] = useState(false);
  const setPhase = useCallback((next: SessionPhase) => {
    dispatchPhase({ type: "transition", next });
  }, []);

  // Real-time mode state
  const [isRealTimeMode, setIsRealTimeMode] = useState(false);
  const [interviewQuestions, setInterviewQuestions] = useState<InterviewQuestion[]>([]);
  const {
    currentQuestionIndex,
    isQuestionModalVisible,
    isInterviewQuestionFlow,
    isLastQuestion,
    startQuestionFlow,
    handleDismissQuestion,
    handleShowQuestion,
    handleNextQuestion,
    getFinalQuestionTimings,
  } = useQuestionFlow({
    interviewQuestions,
    sessionStartTimeRef,
  });

  // Detect real-time mode from URL params
  useEffect(() => {
    const mode = searchParams.get("mode");
    const scenarioId = searchParams.get("id");
    const type = searchParams.get("type");

    if (!(mode === "real-time" && scenarioId && type === "interview")) return;

    const scenario = getScenarioById(scenarioId);
    if (!scenario) return;

    let cancelled = false;
    const initRealTimeDraft = async () => {
      setIsRealTimeMode(true);
      // Sanitize URL params to prevent injection
      const MAX_CONTEXT_LENGTH = 100;
      const interviewerRole = searchParams.get("interviewerRole")?.slice(0, MAX_CONTEXT_LENGTH) || undefined;
      const interviewingFor = searchParams.get("interviewingFor")?.slice(0, MAX_CONTEXT_LENGTH) || undefined;

      let personalizedQuestions = scenario.questions;
      if (interviewerRole || interviewingFor) {
        try {
          const result = await tweakInterviewQuestions({
            questions: scenario.questions,
            interviewerRole,
            interviewingFor,
          });
          personalizedQuestions = result.questions;
        } catch {
          personalizedQuestions = scenario.questions;
        }
      }

      if (cancelled) return;

      const now = Date.now();
      const realtimeDraft: SelfPracticeDraft = {
        draftId: `realtime-${now}`,
        mode: "jobInterviewPrep",
        targetDurationSeconds: scenario.questionCount * SECONDS_PER_QUESTION_DEFAULT,
        subject: scenario.title,
        interviewCluster: scenario.category,
        interviewerRole,
        interviewingFor,
        interviewScenarioId: scenario.id,
        interviewScenarioMode: "real-time",
        interviewQuestions: personalizedQuestions,
        autoEndEnabled: true,
        createdAt: now,
        expiresAt: now + 24 * 60 * 60 * 1000, // 24 hours from now
        origin: 'drills',
      };
      setIsRealTimeMode(true);
      setInterviewQuestions(personalizedQuestions);
      setDraft(realtimeDraft);
      setPhase({ type: "initializing" });
    };

    void initRealTimeDraft();
    return () => {
      cancelled = true;
    };
  }, [searchParams, setPhase]);

  // Validate draft and load on mount
  useEffect(() => {
    // Check URL params directly to avoid race condition with isRealTimeMode state
    const mode = searchParams.get("mode");
    const isRealTimeModeFromUrl = mode === "real-time" && searchParams.get("id") && searchParams.get("type") === "interview";

    // Skip draft loading if we're in real-time mode (either from state or URL)
    if (isRealTimeMode || isRealTimeModeFromUrl) return;

    const loadedDraft = getDraft();

    if (
      !loadedDraft ||
      (draftIdParam && loadedDraft.draftId !== draftIdParam) ||
      (isDemoRoute && loadedDraft.origin !== "demo")
    ) {
      // No valid draft - redirect to setup
      router.replace(isDemoRoute ? "/demo" : "/app/custom-practice/setup");
      return;
    }

    setIsRealTimeMode(loadedDraft.interviewScenarioMode === "real-time");
    setDraft(loadedDraft);
    setInterviewQuestions(loadedDraft.interviewQuestions ?? []);
    setPhase({ type: "initializing" });
  }, [draftIdParam, router, isDemoRoute, isRealTimeMode, searchParams, setPhase]);

  // Resolve interview questions for prep-time drafts that don't already have them
  useEffect(() => {
    if (!draft || draft.mode !== "jobInterviewPrep") {
      setInterviewQuestions([]);
      return;
    }

    if (draft.interviewQuestions && draft.interviewQuestions.length > 0) {
      setInterviewQuestions(draft.interviewQuestions);
      return;
    }

    const scenarioId = draft.interviewScenarioId;
    if (!scenarioId) return;

    const scenario = getScenarioById(scenarioId);
    if (!scenario) return;

    let cancelled = false;
    const resolveQuestions = async () => {
      let resolvedQuestions = scenario.questions;

      if (draft.interviewerRole || draft.interviewingFor) {
        try {
          const result = await tweakInterviewQuestions({
            questions: scenario.questions,
            interviewerRole: draft.interviewerRole,
            interviewingFor: draft.interviewingFor,
          });
          resolvedQuestions = result.questions;
        } catch {
          resolvedQuestions = scenario.questions;
        }
      }

      if (cancelled) return;

      setInterviewQuestions(resolvedQuestions);
      setDraft((prev) => {
        if (!prev || prev.draftId !== draft.draftId) return prev;
        return {
          ...prev,
          interviewCluster: prev.interviewCluster ?? scenario.category,
          interviewScenarioMode: prev.interviewScenarioMode ?? "prep-time",
          interviewQuestions: resolvedQuestions,
        };
      });
    };

    void resolveQuestions();
    return () => {
      cancelled = true;
    };
  }, [draft]);

  // Load video preference from profile
  useEffect(() => {
    let cancelled = false;

    const loadVideoPreference = async () => {
      try {
        const profileResponse = await getProfile();
        if (cancelled) return;
        setSaveVideos(profileResponse.profile.save_practice_videos ?? false);
      } catch (error) {
        console.warn('[Session] Could not load video preference:', error);
        if (cancelled) return;
        // Safe fallback: when preference retrieval fails, do not persist session video.
        setSaveVideos(false);
      } finally {
        if (!cancelled) {
          setSaveVideosReady(true);
        }
      }
    };

    void loadVideoPreference();
    return () => {
      cancelled = true;
    };
  }, []);

  const { handleRetry } = useMediaSetup({
    draft,
    phaseType: phase.type,
    saveVideos,
    saveVideosReady,
    countdownSeconds: COUNTDOWN_SECONDS,
    videoRef,
    cameraRef,
    speechRef,
    videoRecorderRef,
    setPhase,
  });

  // Live transcription hook - must be before handleSessionStart which uses startStreaming
  const {
    isStreaming,
    finalSequence,
    coveragePercent,
    shouldFallback: streamingShouldFallback,
    clientStreamElapsedSeconds,
    startStreaming,
    replaceStreamingStream,
    stopStreaming,
  } = useLiveTranscription({
    sessionId: streamingSessionId,
    targetDurationSeconds: draft?.targetDurationSeconds ?? 300,
    routeScope,
    isActive: phase.type === "running",
    onError: (error) => {
      console.error("[Session] Live transcription error:", error);
    },
  });

  // Track streaming metadata for session finalization
  const streamingMetadataRef = useRef({
    attempted: false,
    finalSequence: 0,
    coveragePercent: 0,
    shouldFallback: false,
    clientStreamElapsedSeconds: 0,
  });

  // Update streaming metadata ref when values change
  useEffect(() => {
    streamingMetadataRef.current = {
      attempted: isStreaming || finalSequence > 0 || clientStreamElapsedSeconds > 0,
      finalSequence,
      coveragePercent,
      shouldFallback: streamingShouldFallback,
      clientStreamElapsedSeconds,
    };
  }, [isStreaming, finalSequence, coveragePercent, streamingShouldFallback, clientStreamElapsedSeconds]);

  const handleSessionStart = useCallback(() => {
    startQuestionFlow();

    if (draft) {
      sessionStartProofRef.current = null;
      streamingSessionIdRef.current = null;
      setStreamingSessionId("");
      const startLifecycle = async () => {
        const lifecycle = await startPracticeSession({
          mode: draft.mode,
          subject: draft.subject,
          decaCluster: draft.decaCluster,
          interviewCluster: draft.interviewCluster,
          isTeamRoleplay: draft.isTeamRoleplay,
          expectedSpeakerCount: draft.expectedSpeakerCount,
        }, routeScope);

        sessionStartProofRef.current = lifecycle.sessionStartProof;
        streamingSessionIdRef.current = lifecycle.sessionId;
        setStreamingSessionId(lifecycle.sessionId);
        sessionStartProofPromiseRef.current = Promise.resolve(lifecycle.sessionStartProof);
        return lifecycle;
      };

      const startLocalRecording = async (sessionIdForStreaming?: string | null) => {
        sessionRecorderRef.current.startSession({
          subject: draft.mode,
          prompt: draft.subject || "",
          durationSeconds: draft.targetDurationSeconds,
          decaCluster: draft.decaCluster,
          isTeamRoleplay: draft.isTeamRoleplay,
          expectedSpeakerCount: draft.expectedSpeakerCount,
        });

        const sourceStream = saveVideos ? (cameraRef.current?.stream ?? undefined) : undefined;
        if (speechRef.current) {
          await speechRef.current.startRecording(sourceStream);
        }

        if (!sessionIdForStreaming) return;
        const audioStream = speechRef.current?.getAudioStream();
        if (!audioStream) return;
        await startStreaming(audioStream, sessionIdForStreaming);
      };

      if (draft.origin === "demo") {
        const lifecyclePromise = startLifecycle();
        sessionStartProofPromiseRef.current = lifecyclePromise.then((result) => result.sessionStartProof);

        void lifecyclePromise
          .then(async (lifecycle) => {
            sessionStartTimeRef.current = Date.now();
            await startLocalRecording(lifecycle.sessionId);
          })
          .catch((error) => {
            console.error("[Session] Failed to start demo session lifecycle:", error);
            sessionStartProofPromiseRef.current = null;
            sessionStartProofRef.current = null;
            streamingSessionIdRef.current = null;
            setStreamingSessionId("");
            sessionStartTimeRef.current = null;
            speechRef.current?.reset();
            videoRecorderRef.current?.reset();
            cameraRef.current?.stop();
            setPhase({
              type: "error",
              message: getSessionErrorMessage(
                error,
                "Unable to start the demo session. Return to the demo page and try again."
              ),
            });
          });
        return;
      }

      const lifecyclePromise = startLifecycle().catch((error) => {
        console.error("[Session] Failed to start server session lifecycle:", error);
        return null;
      });
      sessionStartProofPromiseRef.current = lifecyclePromise.then((result) => result?.sessionStartProof ?? null);

      void Promise.all([
        lifecyclePromise,
        startLocalRecording(),
      ])
        .then(([lifecycle]) => {
          if (!lifecycle?.sessionId) return;
          const audioStream = speechRef.current?.getAudioStream();
          if (!audioStream) return;
          return startStreaming(audioStream, lifecycle.sessionId);
        })
        .catch((error) => {
          console.error("[Session] Failed to initialize live transcription:", error);
        });
    }
  }, [
    startQuestionFlow,
    draft,
    saveVideos,
    cameraRef,
    routeScope,
    sessionStartTimeRef,
    setPhase,
    speechRef,
    startStreaming,
    videoRecorderRef,
  ]);

  useEffect(() => {
    if (phase.type !== "running") return;

    let isCancelled = false;
    let isRefreshing = false;
    let audioTrackCleanup: (() => void) | null = null;
    let refreshTimeoutId: number | null = null;
    let inputWatchIntervalId: number | null = null;

    const scheduleRefresh = (reason: string) => {
      if (isCancelled) return;

      if (refreshTimeoutId) {
        window.clearTimeout(refreshTimeoutId);
      }

      refreshTimeoutId = window.setTimeout(() => {
        void refreshAudioStream(reason);
      }, 350);
    };

    const normalizeLabel = (label: string): string => {
      return label
        .toLowerCase()
        .replace(/^default\s*-\s*/i, "")
        .replace(/\s+/g, " ")
        .trim();
    };

    const attachAudioTrackListeners = () => {
      if (audioTrackCleanup) {
        audioTrackCleanup();
        audioTrackCleanup = null;
      }

      const track = speechRef.current?.getAudioStream()?.getAudioTracks()[0];
      if (!track) return;

      const handleEnded = () => {
        scheduleRefresh("track-ended");
      };
      const handleMute = () => {
        if (track.muted) {
          scheduleRefresh("track-muted");
        }
      };

      track.addEventListener("ended", handleEnded);
      track.addEventListener("mute", handleMute);

      audioTrackCleanup = () => {
        track.removeEventListener("ended", handleEnded);
        track.removeEventListener("mute", handleMute);
      };
    };

    const refreshAudioStream = async (reason: string) => {
      if (isCancelled || isRefreshing || phase.type !== "running") return;

      isRefreshing = true;
      try {
        const refreshedStream = await speechRef.current?.refreshAudioStream();
        if (!refreshedStream) return;

        if (isStreaming) {
          await replaceStreamingStream(refreshedStream);
        }
        attachAudioTrackListeners();
        console.log(`[Session] Refreshed audio stream after ${reason}`);
      } catch (error) {
        console.error(`[Session] Failed to refresh stream after ${reason}:`, error);
      } finally {
        isRefreshing = false;
      }
    };

    const handleDeviceChange = () => {
      scheduleRefresh("devicechange");
    };

    const checkDefaultInputDrift = async () => {
      if (isCancelled || isRefreshing || phase.type !== "running") return;

      const currentTrack = speechRef.current?.getAudioStream()?.getAudioTracks()[0];
      if (!currentTrack) return;

      const settings = currentTrack.getSettings();
      const trackDeviceId = settings.deviceId;
      const trackLabel = normalizeLabel(currentTrack.label || "");

      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const audioInputs = devices.filter((d) => d.kind === "audioinput");
        if (audioInputs.length === 0) return;

        const defaultInput = audioInputs.find((d) => d.deviceId === "default");
        const resolvedDefaultInput = defaultInput
          ? audioInputs.find(
              (d) =>
                d.deviceId !== "default"
                && defaultInput.groupId
                && d.groupId === defaultInput.groupId
            ) ?? defaultInput
          : audioInputs[0];

        const defaultLabel = normalizeLabel(resolvedDefaultInput.label || "");
        const defaultDeviceId = resolvedDefaultInput.deviceId;

        const labelDrift = defaultLabel && trackLabel && defaultLabel !== trackLabel;
        const idDrift =
          Boolean(trackDeviceId)
          && defaultDeviceId !== "default"
          && trackDeviceId !== defaultDeviceId;

        if (labelDrift || idDrift) {
          scheduleRefresh("default-input-drift");
        }
      } catch (error) {
        console.warn("[Session] Failed to enumerate audio devices for drift check:", error);
      }
    };

    navigator.mediaDevices?.addEventListener?.("devicechange", handleDeviceChange);
    attachAudioTrackListeners();
    inputWatchIntervalId = window.setInterval(() => {
      void checkDefaultInputDrift();
    }, 2500);

    return () => {
      isCancelled = true;
      if (refreshTimeoutId) {
        window.clearTimeout(refreshTimeoutId);
      }
      if (inputWatchIntervalId) {
        window.clearInterval(inputWatchIntervalId);
      }
      navigator.mediaDevices?.removeEventListener?.("devicechange", handleDeviceChange);
      audioTrackCleanup?.();
    };
  }, [phase.type, isStreaming, replaceStreamingStream]);

  const pushToTranscript = useCallback((sessionId: string) => {
    const target = isDemoRoute
      ? `/demo/results?sessionId=${sessionId}`
      : `/app/custom-practice/transcript?sessionId=${sessionId}`;
    router.push(target);
  }, [isDemoRoute, router]);

  const { handleEndSession } = useSessionFinalization({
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
  });

  useSessionFlow({
    phase,
    draft,
    sessionStartTimeRef,
    setPhase,
    setElapsedSeconds,
    onSessionStart: handleSessionStart,
    onAutoEnd: () => {
      void handleEndSession();
    },
    cameraRef,
    speechRef,
    videoRecorderRef,
  });

  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const targetDuration = draft?.targetDurationSeconds ?? 300;
  const isAutoEndEnabled = draft?.autoEndEnabled !== false;
  const remainingSeconds = Math.max(0, targetDuration - elapsedSeconds);

  const isLoading = phase.type === "idle" || phase.type === "initializing";
  const isFinalizing = phase.type === "finalizing";
  const isError = phase.type === "error";
  const showSession = !isLoading && !isError && !isFinalizing;
  const sessionDisplayLabel = getSessionDisplayLabel(draft);
  const generatedInterviewContext = draft?.generatedDrill?.type === "interview"
    ? draft.generatedDrill.interviewerContext
    : null;

  return (
    <SessionView
      layoutScope={isDemoRoute ? "embedded" : "app-shell"}
      phase={phase}
      videoRef={videoRef}
      sessionDisplayLabel={sessionDisplayLabel}
      interviewOverlayEyebrow={generatedInterviewContext?.role}
      interviewOverlayContext={generatedInterviewContext?.setting}
      interviewOpeningLine={generatedInterviewContext?.openingLine}
      isLoading={isLoading}
      isFinalizing={isFinalizing}
      isError={isError}
      showSession={showSession}
      isInterviewQuestionFlow={isInterviewQuestionFlow}
      currentQuestionIndex={currentQuestionIndex}
      interviewQuestions={interviewQuestions}
      isQuestionModalVisible={isQuestionModalVisible}
      isRealTimeMode={isRealTimeMode}
      isAutoEndEnabled={isAutoEndEnabled}
      elapsedSeconds={elapsedSeconds}
      remainingSeconds={remainingSeconds}
      targetDuration={targetDuration}
      isLastQuestion={isLastQuestion}
      formatTime={formatTime}
      isPermissionError={isPermissionErrorMessage}
      onRetry={handleRetry}
      onDismissQuestion={handleDismissQuestion}
      onShowQuestion={handleShowQuestion}
      onEndSession={handleEndSession}
      onNextQuestion={handleNextQuestion}
    />
  );
}
