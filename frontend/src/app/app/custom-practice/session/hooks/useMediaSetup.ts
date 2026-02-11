"use client";

import { useCallback, useEffect, useRef, type MutableRefObject, type RefObject } from "react";
import type { SessionPhase, SelfPracticeDraft } from "@/lib/types/practice";
import { CameraServiceImpl } from "@/lib/services/CameraService";
import { SpeechServiceImpl, resetSpeechService } from "@/lib/services/SpeechService";
import { resetSessionRecorder } from "@/lib/services/SessionRecorder";
import { VideoRecorderService } from "@/lib/services/VideoRecorderService";
import { getSessionErrorMessage } from "../sessionErrors";

const MAX_RETRIES = 3;

interface UseMediaSetupParams {
  draft: SelfPracticeDraft | null;
  phaseType: SessionPhase["type"];
  saveVideos: boolean;
  countdownSeconds: number;
  videoRef: RefObject<HTMLVideoElement | null>;
  cameraRef: MutableRefObject<CameraServiceImpl | null>;
  speechRef: MutableRefObject<SpeechServiceImpl | null>;
  videoRecorderRef: MutableRefObject<VideoRecorderService | null>;
  setPhase: (phase: SessionPhase) => void;
}

interface UseMediaSetupResult {
  handleRetry: () => void;
}

export function useMediaSetup({
  draft,
  phaseType,
  saveVideos,
  countdownSeconds,
  videoRef,
  cameraRef,
  speechRef,
  videoRecorderRef,
  setPhase,
}: UseMediaSetupParams): UseMediaSetupResult {
  const isMountedRef = useRef(true);
  const initStartedRef = useRef(false);
  const retryCountRef = useRef(0);
  const forcePromptCameraRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!draft || phaseType !== "initializing" || initStartedRef.current) return;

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

        // Reset singleton services to ensure clean state.
        resetSessionRecorder();
        resetSpeechService();

        // Wait for video element to be available.
        console.log("[Session] Waiting for video element...");
        const videoElement = await waitForVideoRef();
        console.log("[Session] Video element ready");

        if (!isMountedRef.current) return;

        // Check camera permission state before attempting to start.
        console.log("[Session] Checking camera permission...");
        const permissionState = await CameraServiceImpl.checkPermission();
        console.log("[Session] Camera permission state:", permissionState);
        console.log("[Session] Force prompt camera:", forcePromptCameraRef.current);

        if (permissionState === "unavailable") {
          throw new Error("Camera is not available on this device. Please use a device with a camera.");
        }

        // If permission is denied and this is NOT a retry, show error.
        // On retry, skip this and try getUserMedia directly, which prompts permission.
        if (permissionState === "denied" && !forcePromptCameraRef.current) {
          throw new Error("Camera access was denied. Please allow camera access in your browser settings and try again.");
        }

        // Reset the flag after it's consumed.
        forcePromptCameraRef.current = false;

        // Initialize camera.
        console.log("[Session] Starting camera...");
        const camera = new CameraServiceImpl();
        cameraRef.current = camera;

        if (saveVideos) {
          try {
            await camera.start({
              video: {
                facingMode: "user",
                width: { ideal: 1280 },
                height: { ideal: 720 },
                frameRate: { ideal: 30, max: 30 },
              },
              audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true,
              },
            });
          } catch (audioEnabledError) {
            console.warn("[Session] Camera stream with audio unavailable, falling back to video-only:", audioEnabledError);
            await camera.start();
          }
        } else {
          await camera.start();
        }
        console.log("[Session] Camera started, attaching to video element...");

        camera.attachToVideo(videoElement);
        console.log("[Session] Camera attached to video");

        // Start video recording if enabled.
        if (saveVideos && camera.stream) {
          const videoRecorder = new VideoRecorderService();
          videoRecorderRef.current = videoRecorder;
          videoRecorder.startRecording(camera.stream);
        }

        // Initialize speech service.
        const speech = new SpeechServiceImpl();
        speechRef.current = speech;
        speech.onWebSpeechError = (error: string) => {
          console.warn("[Session] Web Speech API unavailable:", error);
        };

        if (isMountedRef.current) {
          console.log("[Session] Initialization complete, starting countdown");
          retryCountRef.current = 0;
          setPhase({ type: "countdown", remaining: countdownSeconds });
        }
      } catch (error) {
        console.error("[Session] Init error:", error);
        if (isMountedRef.current) {
          setPhase({
            type: "error",
            message: getSessionErrorMessage(error, "Failed to initialize"),
          });
        }
      }
    };

    void initServices();
  }, [draft, phaseType, saveVideos, countdownSeconds, videoRef, cameraRef, speechRef, videoRecorderRef, setPhase]);

  const handleRetry = useCallback(() => {
    retryCountRef.current += 1;

    if (retryCountRef.current > MAX_RETRIES) {
      setPhase({
        type: "error",
        message: "Maximum retry attempts reached. Please refresh the page and try again.",
      });
      return;
    }

    cameraRef.current?.stop();
    cameraRef.current = null;

    speechRef.current?.reset();
    speechRef.current = null;

    videoRecorderRef.current?.reset();
    videoRecorderRef.current = null;

    initStartedRef.current = false;
    forcePromptCameraRef.current = true;

    setPhase({ type: "initializing" });
  }, [cameraRef, speechRef, videoRecorderRef, setPhase]);

  return { handleRetry };
}
