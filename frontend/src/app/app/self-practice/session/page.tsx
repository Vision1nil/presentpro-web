"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { BodyPose, SessionPhase, SelfPracticeDraft, PostureState, FramingHint } from "@/lib/types/practice";
import { getDraft, saveCompletedSession, clearDraft } from "@/lib/storage/draftStorage";
import { saveSessionAudio } from "@/lib/storage/audioStorage";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { CameraServiceImpl } from "@/lib/services/CameraService";
import { VisionServiceImpl } from "@/lib/services/VisionService";
import { SpeechServiceImpl } from "@/lib/services/SpeechService";
import { getSessionRecorder, resetSessionRecorder } from "@/lib/services/SessionRecorder";
import { resetSpeechService } from "@/lib/services/SpeechService";
import { generateSessionLabel } from "@/lib/services/api";
import { drawPose, getFramingHint } from "@/lib/utils/poseDrawing";
import { evaluatePosture, getPostureFeedback } from "@/lib/utils/gestureRules";
import styles from "./session.module.css";

const COUNTDOWN_SECONDS = 5;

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

export default function SessionPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const draftIdParam = searchParams.get("draftId");

  // Refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cameraRef = useRef<CameraServiceImpl | null>(null);
  const visionRef = useRef<VisionServiceImpl | null>(null);
  const speechRef = useRef<SpeechServiceImpl | null>(null);
  const sessionStartTimeRef = useRef<number | null>(null);
  const sessionRecorderRef = useRef(getSessionRecorder());

  // State
  const [draft, setDraft] = useState<SelfPracticeDraft | null>(null);
  const [phase, setPhase] = useState<SessionPhase>({ type: "idle" });
  const [currentPose, setCurrentPose] = useState<BodyPose | null>(null);
  const [framingHint, setFramingHint] = useState<string | null>(null);
  const [postureFeedback, setPostureFeedback] = useState<string | null>(null);
  const [currentPosture, setCurrentPosture] = useState<PostureState>("unknown");
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [showDebug, setShowDebug] = useState(false);
  const [perfStats, setPerfStats] = useState({ fps: 0, processingTime: 0 });
  const [liveCaptionsAvailable, setLiveCaptionsAvailable] = useState(true);
  const phaseTypeRef = useRef<SessionPhase["type"]>("idle");

  // Validate draft and load on mount
  useEffect(() => {
    const loadedDraft = getDraft();

    if (!loadedDraft || (draftIdParam && loadedDraft.draftId !== draftIdParam)) {
      // No valid draft - redirect to setup
      router.replace("/app/self-practice/setup");
      return;
    }

    setDraft(loadedDraft);
    setPhase({ type: "initializing" });
  }, [draftIdParam, router]);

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

        // Initialize vision service first (loads MediaPipe)
        console.log("[Session] Initializing vision service...");
        const vision = new VisionServiceImpl();
        visionRef.current = vision;

        let poseCallbackCount = 0;
        vision.onPoseUpdate = (pose) => {
          if (!isMountedRef.current) return;
          poseCallbackCount++;
          if (poseCallbackCount <= 3 || poseCallbackCount % 60 === 0) {
            console.log("[Session] onPoseUpdate #", poseCallbackCount, "pose:", pose ? `${pose.landmarks.length} landmarks` : "null");
          }
          setCurrentPose(pose);

          if (pose && canvasRef.current && videoRef.current) {
            const hint = getFramingHint(
              pose,
              videoRef.current.videoWidth,
              videoRef.current.videoHeight
            );
            sessionRecorderRef.current.recordFramingHint(hint);
            setFramingHint(hint !== "none" ? getFramingHintText(hint) : null);

            // Evaluate posture and update state (with debouncing in recorder)
            const postureState = evaluatePosture(pose);
            const postureChanged = sessionRecorderRef.current.recordPostureChange(postureState);
            if (postureChanged) {
              setCurrentPosture(postureState);
              setPostureFeedback(getPostureFeedback(postureState));
            }
          } else {
            sessionRecorderRef.current.recordFramingHint("none");
            setFramingHint(null);
          }
        };

        vision.onError = (error) => {
          console.error("[Session] Vision error:", error);
        };

        await vision.initialize();
        console.log("[Session] Vision service ready");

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

        camera.onFrame = (video, timestamp) => {
          if (visionRef.current) {
            visionRef.current.process(video, timestamp);

            // Update perf stats
            const stats = visionRef.current.getPerformanceStats();
            setPerfStats({
              fps: stats.adaptedFPS,
              processingTime: Math.round(stats.avgProcessingTime),
            });
          }
        };

        await camera.start();
        console.log("[Session] Camera started, attaching to video element...");

        camera.attachToVideo(videoElement);
        console.log("[Session] Camera attached to video");

        // Initialize speech service
        const speech = new SpeechServiceImpl();
        speechRef.current = speech;

        // Listen for Web Speech API errors (live captions)
        speech.onWebSpeechError = (error: string) => {
          console.warn("[Session] Web Speech API unavailable:", error);
          if (isMountedRef.current) {
            setLiveCaptionsAvailable(false);
          }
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
  }, [draft, phase.type]);

  // Countdown timer
  useEffect(() => {
    if (phase.type !== "countdown") return;

    if (phase.remaining <= 0) {
      // Start the session
      sessionStartTimeRef.current = Date.now();
      setPhase({ type: "running" });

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
  }, [phase, draft]);

  // Session timer
  useEffect(() => {
    if (phase.type !== "running") return;

    const timer = setInterval(() => {
      if (sessionStartTimeRef.current) {
        const elapsed = Math.floor((Date.now() - sessionStartTimeRef.current) / 1000);
        setElapsedSeconds(elapsed);

        // Auto-end if target duration reached
        if (draft && elapsed >= draft.targetDurationSeconds) {
          handleEndSession();
        }
      }
    }, 1000);

    return () => clearInterval(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase.type, draft]);

  // Draw pose on canvas
  const poseCountRef = useRef(0);
  useEffect(() => {
    if (!showSkeleton || !currentPose || !canvasRef.current || !videoRef.current) {
      if (canvasRef.current) {
        const ctx = canvasRef.current.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
        }
      }
      return;
    }

    poseCountRef.current++;
    if (poseCountRef.current <= 5 || poseCountRef.current % 30 === 0) {
      console.log("[Session] Drawing pose #", poseCountRef.current, "landmarks:", currentPose.landmarks.length);
    }

    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Match canvas size to video
    const video = videoRef.current;
    if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
      console.log("[Session] Resizing canvas to", video.videoWidth, "x", video.videoHeight);
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
    }

    drawPose(ctx, currentPose, canvas.width, canvas.height);
  }, [currentPose, showSkeleton]);

  // Cleanup on unmount and page refresh/close
  useEffect(() => {
    const handleBeforeUnload = () => {
      cameraRef.current?.stop();
      visionRef.current?.dispose();
      speechRef.current?.reset();

      // Clear draft if session was in progress (not finished naturally)
      if (phaseTypeRef.current === "running" || phaseTypeRef.current === "countdown") {
        clearDraft();
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      cameraRef.current?.stop();
      visionRef.current?.dispose();
      speechRef.current?.reset();
    };
  }, [clearDraft]);

  const handleEndSession = useCallback(async () => {
    if (phase.type !== "running" || !draft) return;

    setPhase({ type: "finalizing" });

    // Stop services
    cameraRef.current?.stop();
    visionRef.current?.reset();
    speechRef.current?.stopRecording();

    // Calculate actual duration
    const actualDuration = sessionStartTimeRef.current
      ? Math.floor((Date.now() - sessionStartTimeRef.current) / 1000)
      : 0;

    // End session recording
    const sessionRecord = sessionRecorderRef.current.endSession();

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
        goodSeconds: sessionRecord.aggregates.postureBreakdownSeconds.good,
        armsCrossedSeconds: sessionRecord.aggregates.postureBreakdownSeconds.armsCrossed,
        handsHiddenSeconds: sessionRecord.aggregates.postureBreakdownSeconds.handsHidden,
        slouchingSeconds: sessionRecord.aggregates.postureBreakdownSeconds.slouching,
        unknownSeconds: sessionRecord.aggregates.postureBreakdownSeconds.unknown,
        framingHintCount: sessionRecord.aggregates.framingHintCount
      },
      interviewerRole: draft.interviewerRole,
      interviewingFor: draft.interviewingFor,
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

    // Clear the draft
    clearDraft();

    // Navigate to transcript
    router.push(`/app/self-practice/transcript?sessionId=${sessionId}`);
  }, [phase.type, draft, router]);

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

    visionRef.current?.dispose();
    visionRef.current = null;

    speechRef.current?.reset();
    speechRef.current = null;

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

  const getFramingHintText = (hint: FramingHint): string => {
    switch (hint) {
      case "moveBack":
        return "Move back a bit";
      case "moveCloser":
        return "Move closer";
      case "centerYourself":
        return "Center yourself";
      default:
        return "";
    }
  };

  const isPermissionError = (message: string | undefined): boolean => {
    if (!message) return false;
    const permissionKeywords = ["permission", "denied", "allow", "blocked", "settings"];
    return permissionKeywords.some(keyword => message.toLowerCase().includes(keyword));
  };

  const targetDuration = draft?.targetDurationSeconds ?? 300;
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
            This may take a few seconds while we load the pose detection model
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

          <div className={styles.timer}>
            <span className={styles.timerValue}>{formatTime(remainingSeconds)}</span>
            <span className={styles.timerTotal}>/ {formatTime(targetDuration)}</span>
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
        <canvas ref={canvasRef} className={styles.canvas} />

        {phase.type === "countdown" && (
          <div className={styles.countdownOverlay}>
            <div key={phase.remaining} className={styles.countdownNumber}>
              {phase.remaining}
            </div>
            <div className={styles.countdownLabel}>Starting soon...</div>
          </div>
        )}

        {framingHint && phase.type === "running" && (
          <div className={styles.framingHint}>{framingHint}</div>
        )}

        {postureFeedback && phase.type === "running" && !framingHint && (
          <div className={styles.postureFeedback}>{postureFeedback}</div>
        )}

        {showDebug && showSession && (
          <div className={styles.perfStats}>
            FPS: {perfStats.fps} | Processing: {perfStats.processingTime}ms | Posture: {currentPosture}
          </div>
        )}
      </div>

      {/* Controls - only show when session is active */}
      {showSession && (
        <div className={styles.controls}>
          <button
            className={`${styles.toggleBtn} ${showSkeleton ? styles.active : ""}`}
            onClick={() => setShowSkeleton(!showSkeleton)}
          >
            {showSkeleton ? "Skeleton On" : "Skeleton Off"}
          </button>

          <button
            className={styles.endBtn}
            onClick={handleEndSession}
            disabled={phase.type !== "running"}
          >
            End Session
          </button>

          <button
            className={`${styles.toggleBtn} ${showDebug ? styles.active : ""}`}
            onClick={() => setShowDebug(!showDebug)}
          >
            Debug
          </button>
        </div>
      )}
    </div>
  );
}
