"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { SessionPhase, SelfPracticeDraft } from "@/lib/types/practice";
import { getDraft, saveCompletedSession, clearDraft } from "@/lib/storage/draftStorage";
import { saveSessionAudio } from "@/lib/storage/audioStorage";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { CameraServiceImpl } from "@/lib/services/CameraService";
import { SpeechServiceImpl } from "@/lib/services/SpeechService";
import { getSessionRecorder, resetSessionRecorder } from "@/lib/services/SessionRecorder";
import { resetSpeechService } from "@/lib/services/SpeechService";
import { generateSessionLabel, tweakInterviewQuestions } from "@/lib/services/api";
import { VideoRecorderService } from "@/lib/services/VideoRecorderService";
import fixWebmDuration from "fix-webm-duration";
import { QuestionModal } from "@/components/ui/question-modal";
import { getScenarioById } from "@/lib/data/interview-scenarios";
import type { InterviewQuestion, QuestionTiming } from "@/lib/types/drills";
import styles from "./session.module.css";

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
  const phaseTypeRef = useRef<SessionPhase["type"]>("idle");

  // Real-time mode state
  const [isRealTimeMode, setIsRealTimeMode] = useState(false);
  const [interviewQuestions, setInterviewQuestions] = useState<InterviewQuestion[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isQuestionModalVisible, setIsQuestionModalVisible] = useState(false);
  const [questionTimings, setQuestionTimings] = useState<QuestionTiming[]>([]);
  const questionStartTimeRef = useRef<number>(0);
  const isTransitioningQuestionRef = useRef(false);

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

  // Track if component is mounted (using ref so it persists across effect runs)
  const isMountedRef = useRef(true);
  const initStartedRef = useRef(false);
  const retryCountRef = useRef(0);
  const forcePromptCameraRef = useRef(false);
  const MAX_RETRIES = 3;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    phaseTypeRef.current = phase.type;
  }, [phase.type]);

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

  // Initialize services when draft is loaded
  useEffect(() => {
    if (!draft || phase.type !== "initializing" || initStartedRef.current) return;

    initStartedRef.current = true;

    const waitForVideoRef = (): Promise<HTMLVideoElement> => {
      return new Promise((resolve, reject) => {
        const maxAttempts = 50; // 5 seconds max
        let attempts = 0;

        const check = () => {
          if (videoRef.current) {
            resolve(videoRef.current);
          } else if (attempts >= maxAttempts) {
            reject(new Error("Video element not available"));
          } else {
            attempts++;
            setTimeout(check, 100);
          }
        };
        check();
      });
    };

    const initServices = async () => {
      try {
        console.log("[Session] Starting initialization...");

        // Reset singleton services to ensure clean state
        resetSessionRecorder();
        resetSpeechService();

        // Wait for video element to be available
        console.log("[Session] Waiting for video element...");
        const videoElement = await waitForVideoRef();
        console.log("[Session] Video element ready");

        if (!isMountedRef.current) return;

        // Check camera permission state before attempting to start
        console.log("[Session] Checking camera permission...");
        const permissionState = await CameraServiceImpl.checkPermission();
        console.log("[Session] Camera permission state:", permissionState);
        console.log("[Session] Force prompt camera:", forcePromptCameraRef.current);

        if (permissionState === "unavailable") {
          throw new Error("Camera is not available on this device. Please use a device with a camera.");
        }

        // If permission is denied and this is NOT a retry, show error
        // On retry (forcePromptCameraRef.current = true), skip this and try getUserMedia anyway
        // which will prompt the user for permission
        if (permissionState === "denied" && !forcePromptCameraRef.current) {
          throw new Error("Camera access was denied. Please allow camera access in your browser settings and try again.");
        }

        // Reset the flag after we've used it
        forcePromptCameraRef.current = false;

        // Initialize camera - this will prompt for permission if needed
        console.log("[Session] Starting camera...");
        const camera = new CameraServiceImpl();
        cameraRef.current = camera;

        await camera.start();
        console.log("[Session] Camera started, attaching to video element...");

        camera.attachToVideo(videoElement);
        console.log("[Session] Camera attached to video");

        // Start video recording if enabled
        if (saveVideos && camera.stream) {
          const videoRecorder = new VideoRecorderService();
          videoRecorderRef.current = videoRecorder;
          videoRecorder.startRecording(camera.stream);
        }

        // Initialize speech service
        const speech = new SpeechServiceImpl();
        speechRef.current = speech;

        // Listen for Web Speech API errors (live captions)
        speech.onWebSpeechError = (error: string) => {
          console.warn("[Session] Web Speech API unavailable:", error);
        };

        // Start countdown
        if (isMountedRef.current) {
          console.log("[Session] Initialization complete, starting countdown");
          retryCountRef.current = 0; // Reset retry counter on success
          setPhase({ type: "countdown", remaining: COUNTDOWN_SECONDS });
        }
      } catch (error) {
        console.error("[Session] Init error:", error);
        if (isMountedRef.current) {
          setPhase({
            type: "error",
            message: error instanceof Error ? error.message : "Failed to initialize",
          });
        }
      }
    };

    initServices();
  }, [draft, phase.type, saveVideos]);

  // Countdown timer
  useEffect(() => {
    if (phase.type !== "countdown") return;

    if (phase.remaining <= 0) {
      // Start the session
      sessionStartTimeRef.current = Date.now();
      setPhase({ type: "running" });

      // Show first question for interview drill sessions
      if (interviewQuestions.length > 0) {
        setCurrentQuestionIndex(0);
        setIsQuestionModalVisible(true);
        questionStartTimeRef.current = 0;
      }

      // Start session recorder
      if (draft) {
        sessionRecorderRef.current.startSession({
          subject: draft.mode,
          prompt: draft.subject || "",
          durationSeconds: draft.targetDurationSeconds,
          decaCluster: draft.decaCluster,
        });
      }

      // Start speech recording
      speechRef.current?.startRecording().catch(console.error);
      return;
    }

    const timer = setTimeout(() => {
      setPhase({ type: "countdown", remaining: phase.remaining - 1 });
    }, 1000);

    return () => clearTimeout(timer);
  }, [phase, draft, interviewQuestions]);

  // Session timer
  useEffect(() => {
    if (phase.type !== "running") return;

    const timer = setInterval(() => {
      if (sessionStartTimeRef.current) {
        const elapsed = Math.floor((Date.now() - sessionStartTimeRef.current) / 1000);
        setElapsedSeconds(elapsed);

        // Auto-end if target duration reached (when enabled)
        if (draft && draft.autoEndEnabled !== false && elapsed >= draft.targetDurationSeconds) {
          handleEndSession();
        }
      }
    }, 1000);

    return () => clearInterval(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase.type, draft]);

  // Cleanup on unmount and page refresh/close
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      // Show warning during recording
      if (phaseTypeRef.current === "running" || phaseTypeRef.current === "countdown") {
        e.preventDefault();
        e.returnValue = '';
      }

      cameraRef.current?.stop();
      speechRef.current?.reset();
      videoRecorderRef.current?.reset();

      // Clear draft if session was in progress (not finished naturally)
      if (phaseTypeRef.current === "running" || phaseTypeRef.current === "countdown") {
        clearDraft();
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      cameraRef.current?.stop();
      speechRef.current?.reset();
      videoRecorderRef.current?.reset();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDismissQuestion = useCallback(() => {
    setIsQuestionModalVisible(false);
  }, []);

  const handleShowQuestion = useCallback(() => {
    setIsQuestionModalVisible(true);
  }, []);

  const handleNextQuestion = useCallback(() => {
    // Guard against rapid clicks causing race conditions
    if (!sessionStartTimeRef.current || isTransitioningQuestionRef.current) return;
    if (currentQuestionIndex >= interviewQuestions.length) return;

    isTransitioningQuestionRef.current = true;

    const currentTime = Math.floor((Date.now() - sessionStartTimeRef.current) / 1000);
    const currentQuestion = interviewQuestions[currentQuestionIndex];

    const timing: QuestionTiming = {
      questionNumber: currentQuestionIndex + 1,
      questionText: currentQuestion.text,
      questionType: currentQuestion.type,
      startTime: questionStartTimeRef.current,
      endTime: currentTime,
      durationSeconds: currentTime - questionStartTimeRef.current,
    };

    setQuestionTimings(prev => [...prev, timing]);

    const nextIndex = currentQuestionIndex + 1;
    if (nextIndex < interviewQuestions.length) {
      setCurrentQuestionIndex(nextIndex);
      setIsQuestionModalVisible(true);
      questionStartTimeRef.current = currentTime;
    }

    // Reset guard after a short delay
    setTimeout(() => { isTransitioningQuestionRef.current = false; }, 300);
  }, [currentQuestionIndex, interviewQuestions]);

  const isInterviewQuestionFlow = interviewQuestions.length > 0;
  const isLastQuestion = isInterviewQuestionFlow
    ? currentQuestionIndex >= interviewQuestions.length - 1
    : false;

  const handleEndSession = useCallback(async () => {
    if (phase.type !== "running" || !draft) return;

    setPhase({ type: "finalizing" });

    // Record final question timing for interview question-flow sessions
    let finalQuestionTimings = questionTimings;
    if (isInterviewQuestionFlow && sessionStartTimeRef.current && currentQuestionIndex < interviewQuestions.length) {
      const currentTime = Math.floor((Date.now() - sessionStartTimeRef.current) / 1000);
      const currentQuestion = interviewQuestions[currentQuestionIndex];
      const finalTiming: QuestionTiming = {
        questionNumber: currentQuestionIndex + 1,
        questionText: currentQuestion.text,
        questionType: currentQuestion.type,
        startTime: questionStartTimeRef.current,
        endTime: currentTime,
        durationSeconds: currentTime - questionStartTimeRef.current,
      };
      finalQuestionTimings = [...questionTimings, finalTiming];
    }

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
  }, [phase.type, draft, router, questionTimings, isInterviewQuestionFlow, interviewQuestions, currentQuestionIndex]);

  const handleRetry = useCallback(() => {
    retryCountRef.current += 1;

    if (retryCountRef.current > MAX_RETRIES) {
      setPhase({
        type: "error",
        message: "Maximum retry attempts reached. Please refresh the page and try again.",
      });
      return;
    }

    // Clean up any existing services from failed attempt
    cameraRef.current?.stop();
    cameraRef.current = null;

    speechRef.current?.reset();
    speechRef.current = null;

    videoRecorderRef.current?.reset();
    videoRecorderRef.current = null;

    // Reset the init guard so initialization can run again
    initStartedRef.current = false;

    // Force the next init to skip permission check and try getUserMedia directly
    // This will prompt the user for camera access
    forcePromptCameraRef.current = true;

    setPhase({ type: "initializing" });
  }, []);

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

  return (
    <div className={styles.container}>
      {/* Loading overlay */}
      {isLoading && (
        <div className={styles.loadingState}>
          <div className={styles.spinner} />
          <div className={styles.loadingText}>
            {phase.type === "idle" ? "Loading session..." : "Initializing camera and AI..."}
          </div>
          <div className={styles.loadingSubtext}>
            Setting up your camera and microphone
          </div>
        </div>
      )}

      {/* Finalizing overlay */}
      {isFinalizing && (
        <div className={styles.loadingState}>
          <div className={styles.spinner} />
          <div className={styles.loadingText}>Processing your session...</div>
          <div className={styles.loadingSubtext}>
            Saving your practice data and preparing feedback
          </div>
        </div>
      )}

      {/* Error state */}
      {isError && (
        <div className={styles.errorState}>
          <div className={styles.errorIcon}>!</div>
          <h2 className={styles.errorTitle}>
            {isPermissionError(phase.message) ? "Camera Access Required" : "Something went wrong"}
          </h2>
          <p className={styles.errorMessage}>{phase.message}</p>
          {isPermissionError(phase.message) && (
            <div className={styles.permissionHelp}>
              <p>To allow camera access:</p>
              <ol>
                <li>Click the camera icon in your browser&apos;s address bar</li>
                <li>Select &quot;Allow&quot; for camera access</li>
                <li>Click &quot;Try Again&quot; below</li>
              </ol>
            </div>
          )}
          <button className={styles.retryBtn} onClick={handleRetry}>
            Try Again
          </button>
        </div>
      )}

      {/* Session header - only show when session is active */}
      {showSession && (
        <header className={styles.header}>
          <div className={styles.sessionInfo}>
            {phase.type === "countdown" ? (
              <div className={`${styles.statusBadge} ${styles.countdown}`}>
                Get Ready
              </div>
            ) : (
              <div className={`${styles.statusBadge} ${styles.recording}`}>
                <span className={styles.recordDot} />
                Recording
              </div>
            )}
            {getSessionDisplayLabel(draft) && (
              <span className={styles.topicLabel}>{getSessionDisplayLabel(draft)}</span>
            )}
          </div>

          <div className={styles.headerRight}>
            {isInterviewQuestionFlow && phase.type === "running" && (
              <span className={styles.questionProgress}>
                Q{currentQuestionIndex + 1} of {interviewQuestions.length}
              </span>
            )}
            <div className={styles.timer}>
              <span className={styles.timerValue}>
                {formatTime(isAutoEndEnabled ? remainingSeconds : elapsedSeconds)}
              </span>
              {isAutoEndEnabled ? (
                <span className={styles.timerTotal}>/ {formatTime(targetDuration)}</span>
              ) : (
                <span className={styles.timerTotal}>elapsed</span>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Video container - ALWAYS rendered so ref is available, but hidden during loading/finalizing */}
      <div
        className={styles.videoContainer}
        style={isLoading || isError || isFinalizing ? { position: "absolute", opacity: 0, pointerEvents: "none" } : undefined}
      >
        <video
          ref={videoRef}
          className={styles.video}
          autoPlay
          playsInline
          muted
        />

        {phase.type === "countdown" && (
          <div className={styles.countdownOverlay}>
            <div key={phase.remaining} className={styles.countdownNumber}>
              {phase.remaining}
            </div>
            <div className={styles.countdownLabel}>Starting soon...</div>
          </div>
        )}

        {isInterviewQuestionFlow && phase.type === "running" && currentQuestionIndex < interviewQuestions.length && (
          <QuestionModal
            question={interviewQuestions[currentQuestionIndex].text}
            isVisible={isQuestionModalVisible}
            onDismiss={handleDismissQuestion}
            autoHideDuration={isRealTimeMode ? undefined : 10}
          />
        )}
      </div>

      {/* Controls - only show when session is active */}
      {showSession && (
        <div className={styles.controls}>
          {isInterviewQuestionFlow && phase.type === "running" && (
            <button
              className={styles.showQuestionBtn}
              onClick={handleShowQuestion}
            >
              Show Question
            </button>
          )}

          <button
            className={styles.endBtn}
            onClick={handleEndSession}
            disabled={phase.type !== "running"}
          >
            End Session
          </button>

          {isInterviewQuestionFlow && phase.type === "running" && (
            <button
              className={styles.nextQuestionBtn}
              onClick={handleNextQuestion}
              disabled={isLastQuestion}
            >
              {isLastQuestion ? "Final Question" : "Next Question \u2192"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
