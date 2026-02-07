"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { SessionPhase, SelfPracticeDraft } from "@/lib/types/practice";
import { getDraft, saveCompletedSession, clearDraft } from "@/lib/storage/draftStorage";
import { saveSessionAudio } from "@/lib/storage/audioStorage";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { CameraServiceImpl } from "@/lib/services/CameraService";
import { SpeechServiceImpl } from "@/lib/services/SpeechService";
import { getSessionRecorder } from "@/lib/services/SessionRecorder";
import { generateSessionLabel, tweakInterviewQuestions } from "@/lib/services/api";
import { VideoRecorderService } from "@/lib/services/VideoRecorderService";
import fixWebmDuration from "fix-webm-duration";
import { getScenarioById } from "@/lib/data/interview-scenarios";
import type { InterviewQuestion, QuestionTiming } from "@/lib/types/drills";
import { SessionView } from "./SessionView";
import { useMediaSetup } from "./hooks/useMediaSetup";
import { useQuestionFlow } from "./hooks/useQuestionFlow";
import { useSessionFlow } from "./hooks/useSessionFlow";

const COUNTDOWN_SECONDS = 5;
const SECONDS_PER_QUESTION_DEFAULT = 180; // 3 minutes per question for real-time mode

function getSessionDisplayLabel(draft: SelfPracticeDraft | null): string | null {
  if (!draft) return null;

  const modeLabels: Record<string, string> = {
    deca: "DECA",
    jobInterviewPrep: "Job Interview",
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

async function tryCreatePracticeSessionRow(params: {
  mode: string;
  durationSeconds: number;
  subject?: string;
  decaCluster?: string;
  interviewCluster?: string;
  title?: string;
  questionTimings?: QuestionTiming[];
}): Promise<string | null> {
  try {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return null;

    const {
      data: { user }
    } = await supabase.auth.getUser();
    if (!user) return null;

    const payload: Record<string, unknown> = {
      mode: params.mode,
      duration_seconds: params.durationSeconds,
      subject: params.subject ?? null,
      title: params.title ?? null,
    };

    // Older Supabase schemas may not have these columns yet. Only send them when set
    // so the insert doesn't fail on environments that haven't run the migrations.
    if (typeof params.decaCluster === "string" && params.decaCluster.trim().length > 0) {
      payload.deca_cluster = params.decaCluster;
    }

    if (typeof params.interviewCluster === "string" && params.interviewCluster.trim().length > 0) {
      payload.interview_cluster = params.interviewCluster;
    }

    if (params.questionTimings && params.questionTimings.length > 0) {
      payload.question_timings = params.questionTimings;
    }

    const insertOnce = async (row: Record<string, unknown>) => {
      return supabase
        .from("practice_sessions")
        .insert(row)
        .select("id")
        .single();
    };

    let { data, error } = await insertOnce(payload);

    // If the user's database hasn't run the optional migrations yet, retry without those columns
    // so sessions still persist (they'll just miss the metadata).
    if (
      error &&
      typeof error.message === "string" &&
      error.message.includes("does not exist")
    ) {
      const retryPayload = { ...payload };
      if (error.message.includes("deca_cluster")) {
        delete retryPayload.deca_cluster;
      }
      if (error.message.includes("interview_cluster")) {
        delete retryPayload.interview_cluster;
      }
      if (error.message.includes("question_timings")) {
        delete retryPayload.question_timings;
      }
      ({ data, error } = await insertOnce(retryPayload));
    }

    if (error) {
      console.warn("[Session] Failed to insert practice_sessions row:", error);
      return null;
    }

    return data?.id ?? null;
  } catch (error) {
    console.warn("[Session] Failed to insert practice_sessions row:", error);
    return null;
  }
}

// Video size limit: 25 MB per minute, minimum 50 MB
const MB_PER_MINUTE = 25;
const MIN_VIDEO_SIZE_MB = 50;

function getMaxVideoSizeBytes(durationSeconds: number): number {
  const durationMinutes = Math.ceil(durationSeconds / 60);
  const maxMB = Math.max(MIN_VIDEO_SIZE_MB, durationMinutes * MB_PER_MINUTE);
  return maxMB * 1024 * 1024;
}

async function uploadVideoInBackground(sessionId: string, videoBlob: Blob, durationSeconds: number) {
  try {
    // Validate video MIME type
    if (!videoBlob.type.startsWith('video/')) {
      console.error('[Session] Invalid video type:', videoBlob.type);
      return;
    }

    // Validate video file size based on duration (25 MB/min)
    const maxSizeBytes = getMaxVideoSizeBytes(durationSeconds);
    if (videoBlob.size > maxSizeBytes) {
      const maxSizeMB = Math.round(maxSizeBytes / 1024 / 1024);
      console.error('[Session] Video too large:', Math.round(videoBlob.size / 1024 / 1024), 'MB, max:', maxSizeMB, 'MB');
      return;
    }

    // Fix WebM duration metadata (MediaRecorder doesn't set it correctly)
    // This ensures the progress bar works properly on playback
    let fixedBlob = videoBlob;
    try {
      fixedBlob = await fixWebmDuration(videoBlob, durationSeconds * 1000);
      console.log('[Session] Fixed WebM duration metadata');
    } catch (fixError) {
      console.warn('[Session] Could not fix WebM duration, uploading original:', fixError);
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const filePath = `${user.id}/${sessionId}.webm`;

    const { error } = await supabase.storage
      .from('practice-videos')
      .upload(filePath, fixedBlob, {
        contentType: 'video/webm',
        upsert: false,
      });

    if (error) {
      console.error('[Session] Video upload failed:', error);
    }
  } catch (error) {
    console.error('[Session] Video upload error:', error);
  }
}

export default function SessionPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const draftIdParam = searchParams.get("draftId");

  // Refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const cameraRef = useRef<CameraServiceImpl | null>(null);
  const speechRef = useRef<SpeechServiceImpl | null>(null);
  const sessionStartTimeRef = useRef<number | null>(null);
  const sessionRecorderRef = useRef(getSessionRecorder());
  const videoRecorderRef = useRef<VideoRecorderService | null>(null);

  // State
  const [draft, setDraft] = useState<SelfPracticeDraft | null>(null);
  const [phase, setPhase] = useState<SessionPhase>({ type: "idle" });
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [saveVideos, setSaveVideos] = useState(true);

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
      setInterviewQuestions(personalizedQuestions);
      setDraft(realtimeDraft);
      setPhase({ type: "initializing" });
    };

    void initRealTimeDraft();
    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  // Validate draft and load on mount
  useEffect(() => {
    // Check URL params directly to avoid race condition with isRealTimeMode state
    const mode = searchParams.get("mode");
    const isRealTimeModeFromUrl = mode === "real-time" && searchParams.get("id") && searchParams.get("type") === "interview";

    // Skip draft loading if we're in real-time mode (either from state or URL)
    if (isRealTimeMode || isRealTimeModeFromUrl) return;

    const loadedDraft = getDraft();

    if (!loadedDraft || (draftIdParam && loadedDraft.draftId !== draftIdParam)) {
      // No valid draft - redirect to setup
      router.replace("/app/self-practice/setup");
      return;
    }

    setIsRealTimeMode(false);
    setDraft(loadedDraft);
    setInterviewQuestions(loadedDraft.interviewQuestions ?? []);
    setPhase({ type: "initializing" });
  }, [draftIdParam, router, isRealTimeMode, searchParams]);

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
    const loadVideoPreference = async () => {
      try {
        const supabase = getSupabaseBrowserClient();
        if (!supabase) return;

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) return;

        const { data: profile } = await supabase
          .from('profiles')
          .select('save_practice_videos')
          .eq('id', user.id)
          .single();

        if (profile) {
          setSaveVideos(profile.save_practice_videos ?? true);
        }
      } catch (error) {
        console.warn('[Session] Could not load video preference:', error);
      }
    };

    loadVideoPreference();
  }, []);

  const { handleRetry } = useMediaSetup({
    draft,
    phaseType: phase.type,
    saveVideos,
    countdownSeconds: COUNTDOWN_SECONDS,
    videoRef,
    cameraRef,
    speechRef,
    videoRecorderRef,
    setPhase,
  });

  const handleSessionStart = useCallback(() => {
    startQuestionFlow();

    if (draft) {
      sessionRecorderRef.current.startSession({
        subject: draft.mode,
        prompt: draft.subject || "",
        durationSeconds: draft.targetDurationSeconds,
        decaCluster: draft.decaCluster,
      });
    }

    speechRef.current?.startRecording().catch(console.error);
  }, [startQuestionFlow, draft]);

  const handleEndSession = useCallback(async () => {
    if (phase.type !== "running" || !draft) return;

    setPhase({ type: "finalizing" });

    const finalQuestionTimings = getFinalQuestionTimings();

    // Stop services
    cameraRef.current?.stop();
    speechRef.current?.stopRecording();

    // Stop video recording and prepare for upload
    let videoBlob: Blob | null = null;
    if (videoRecorderRef.current?.isRecording) {
      videoBlob = await videoRecorderRef.current.stopRecording();
    }

    // Calculate actual duration
    const actualDuration = sessionStartTimeRef.current
      ? Math.floor((Date.now() - sessionStartTimeRef.current) / 1000)
      : 0;

    // End session recording
    sessionRecorderRef.current.endSession();

    // Save completed session context
    const actualDurationSeconds = Math.max(0, actualDuration);

    // Generate session label from prompt
    const sessionTitle = draft.subject
      ? await generateSessionLabel(draft.subject)
      : "Practice Session";

    const persistedSessionId =
      (await tryCreatePracticeSessionRow({
        mode: draft.mode,
        durationSeconds: actualDurationSeconds,
        subject: draft.subject,
        decaCluster: draft.decaCluster,
        interviewCluster: draft.interviewCluster,
        title: sessionTitle,
        questionTimings: finalQuestionTimings.length > 0 ? finalQuestionTimings : undefined,
      })) ?? null;

    const sessionId = persistedSessionId ?? `session_${Date.now()}`;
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
      postureStats: {
        goodSeconds: 0,
        armsCrossedSeconds: 0,
        handsHiddenSeconds: 0,
        slouchingSeconds: 0,
        unknownSeconds: 0,
        framingHintCount: 0
      },
      interviewerRole: draft.interviewerRole,
      interviewingFor: draft.interviewingFor,
      questionTimings: finalQuestionTimings.length > 0 ? finalQuestionTimings : undefined,
      origin: draft.origin,
    });

    // Save audio blob for transcription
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

    // Background upload video if we have a valid database session ID
    // Only upload if persistedSessionId is valid (not the fallback session_${Date.now()})
    if (persistedSessionId && videoBlob && videoBlob.size > 0) {
      uploadVideoInBackground(persistedSessionId, videoBlob, actualDurationSeconds);
    }

    // Clear the draft
    clearDraft();

    // Navigate to transcript
    router.push(`/app/self-practice/transcript?sessionId=${sessionId}`);
  }, [phase.type, draft, router, getFinalQuestionTimings]);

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

  const isPermissionError = (message: string | undefined): boolean => {
    if (!message) return false;
    const permissionKeywords = ["permission", "denied", "allow", "blocked", "settings"];
    return permissionKeywords.some(keyword => message.toLowerCase().includes(keyword));
  };

  const targetDuration = draft?.targetDurationSeconds ?? 300;
  const isAutoEndEnabled = draft?.autoEndEnabled !== false;
  const remainingSeconds = Math.max(0, targetDuration - elapsedSeconds);

  const isLoading = phase.type === "idle" || phase.type === "initializing";
  const isFinalizing = phase.type === "finalizing";
  const isError = phase.type === "error";
  const showSession = !isLoading && !isError && !isFinalizing;
  const sessionDisplayLabel = getSessionDisplayLabel(draft);

  return (
    <SessionView
      phase={phase}
      videoRef={videoRef}
      sessionDisplayLabel={sessionDisplayLabel}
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
      isPermissionError={isPermissionError}
      onRetry={handleRetry}
      onDismissQuestion={handleDismissQuestion}
      onShowQuestion={handleShowQuestion}
      onEndSession={handleEndSession}
      onNextQuestion={handleNextQuestion}
    />
  );
}
