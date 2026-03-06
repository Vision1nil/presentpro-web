"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCoachConversation } from "@/lib/services/api";
import { ChatInterface } from "@/components/coach/ChatInterface";
import { VideoPlayer } from "@/components/video/VideoPlayer";
import {
  COMPLETE_VIDEO_LINK_RECOVERY_ERROR,
  MAX_COMPLETE_VIDEO_LINK_RECOVERY_ATTEMPTS,
  MAX_PENDING_VIDEO_STATUS_REFRESH_FAILURE_ATTEMPTS,
  PENDING_VIDEO_STATUS_REFRESH_ERROR,
  resolveNextCompleteVideoMissingUrlAttemptsAfterRefreshFailure,
  resolveNextCompleteVideoMissingUrlAttempts,
  resolveNextPendingVideoRefreshFailureAttemptsAfterRefreshFailure,
  shouldStartVideoPollingRequest,
  shouldContinueVideoPolling,
  type SessionVideoStatus,
  VIDEO_POLL_INTERVAL_MS,
} from "@/lib/sessionVideoPolling";
import type { FullConversation } from "@/lib/types/coach";
import styles from "./session-detail.module.css";

type VideoUploadStatus = NonNullable<FullConversation["videoUploadStatus"]> | SessionVideoStatus;

function getVideoState(data: FullConversation): {
  videoUrl: string | null;
  videoStatus: VideoUploadStatus;
  videoError: string | null;
} {
  return {
    videoUrl: data.videoUrl ?? null,
    videoStatus: data.videoUploadStatus ?? "none",
    videoError: data.videoUploadError ?? null,
  };
}

export default function SessionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = params.sessionId as string;

  const [conversation, setConversation] = useState<FullConversation | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoStatus, setVideoStatus] = useState<VideoUploadStatus>("none");
  const [videoError, setVideoError] = useState<string | null>(null);
  const [completeMissingUrlAttempts, setCompleteMissingUrlAttempts] = useState(0);
  const [pendingRefreshFailureAttempts, setPendingRefreshFailureAttempts] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const applyVideoState = (
    data: FullConversation,
    options: { incrementMissingCompleteUrlAttempt: boolean }
  ) => {
    const nextVideoState = getVideoState(data);
    setConversation(data);
    setVideoUrl(nextVideoState.videoUrl);
    setVideoStatus(nextVideoState.videoStatus);
    setVideoError(nextVideoState.videoError);
    setPendingRefreshFailureAttempts(0);
    setCompleteMissingUrlAttempts((previousAttempts) =>
      resolveNextCompleteVideoMissingUrlAttempts({
        previousAttempts,
        videoStatus: nextVideoState.videoStatus,
        videoUrl: nextVideoState.videoUrl,
        incrementForMissingCompleteUrl: options.incrementMissingCompleteUrlAttempt,
      })
    );
  };

  useEffect(() => {
    let cancelled = false;

    const fetchData = async () => {
      try {
        const data = await getCoachConversation(sessionId);
        if (cancelled) return;

        applyVideoState(data, { incrementMissingCompleteUrlAttempt: false });
        setError(null);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "Failed to load session");
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    setIsLoading(true);
    void fetchData();

    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  useEffect(() => {
    const shouldPollForVideo = shouldContinueVideoPolling({
      videoStatus,
      videoUrl,
      completeMissingUrlAttempts,
      pendingRefreshFailureAttempts,
    });
    if (!shouldPollForVideo) return;

    let cancelled = false;
    let requestInFlight = false;
    let timeoutId: number | null = null;

    const poll = async () => {
      if (
        cancelled ||
        !shouldStartVideoPollingRequest({
          requestInFlight,
        })
      ) {
        return;
      }

      requestInFlight = true;

      try {
        const data = await getCoachConversation(sessionId);
        if (cancelled) return;

        applyVideoState(data, { incrementMissingCompleteUrlAttempt: true });
      } catch {
        if (cancelled) return;
        if (videoStatus === "pending") {
          setPendingRefreshFailureAttempts((previousAttempts) =>
            resolveNextPendingVideoRefreshFailureAttemptsAfterRefreshFailure({
              previousAttempts,
              videoStatus,
            })
          );
          return;
        }

        setCompleteMissingUrlAttempts((previousAttempts) =>
          resolveNextCompleteVideoMissingUrlAttemptsAfterRefreshFailure({
            previousAttempts,
            videoStatus,
            videoUrl,
          })
        );
      } finally {
        requestInFlight = false;
        if (!cancelled) {
          timeoutId = window.setTimeout(() => {
            void poll();
          }, VIDEO_POLL_INTERVAL_MS);
        }
      }
    };

    timeoutId = window.setTimeout(() => {
      void poll();
    }, VIDEO_POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
    };
  }, [sessionId, videoStatus, videoUrl, completeMissingUrlAttempts, pendingRefreshFailureAttempts]);

  const refreshVideo = async () => {
    const data = await getCoachConversation(sessionId);
    applyVideoState(data, { incrementMissingCompleteUrlAttempt: false });
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    return mins > 0 ? `${mins} min` : `${seconds}s`;
  };

  const formatMode = (mode: string) => {
    const modeLabels: Record<string, string> = {
      jobInterviewPrep: "Interview Prep",
      deca: "DECA",
    };
    return modeLabels[mode] || mode;
  };

  if (isLoading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>
          <div className={styles.spinner} />
          <p>Loading session...</p>
        </div>
      </div>
    );
  }

  if (error || !conversation) {
    return (
      <div className={styles.container}>
        <div className={styles.error}>
          <p>{error || "Session not found"}</p>
          <button onClick={() => router.push("/app/history")} className={styles.backBtn}>
            Back to History
          </button>
        </div>
      </div>
    );
  }

  const hasVideo = !!videoUrl && (videoStatus === "complete" || videoStatus === "none");
  const hasSavedCoachConversation = !!conversation.noteId;
  const hasPendingVideoRefreshError =
    videoStatus === "pending" &&
    pendingRefreshFailureAttempts >= MAX_PENDING_VIDEO_STATUS_REFRESH_FAILURE_ATTEMPTS;

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <button onClick={() => router.push("/app/history")} className={styles.backLink}>
          <ArrowLeft size={20} />
          <span>History</span>
        </button>
        <div className={styles.headerInfo}>
          <h1 className={styles.title}>{conversation.title}</h1>
          <div className={styles.meta}>
            <span className={styles.badge}>{formatMode(conversation.mode)}</span>
            {conversation.cluster && <span>{conversation.cluster}</span>}
            <span>{formatDate(conversation.date)}</span>
            <span>{formatDuration(conversation.durationSeconds)}</span>
          </div>
        </div>
      </header>

      <div className={`${styles.content} ${hasVideo ? styles.withVideo : styles.chatOnly}`}>
        {videoStatus === "pending" && (
          <div className={styles.videoSection}>
            <div className={styles.error}>
              <p>
                {hasPendingVideoRefreshError
                  ? PENDING_VIDEO_STATUS_REFRESH_ERROR
                  : "Video still processing. This page will keep checking automatically."}
              </p>
            </div>
          </div>
        )}
        {videoStatus === "failed" && (
          <div className={styles.videoSection}>
            <div className={styles.error}>
              <p>{videoError || "Video processing failed for this session."}</p>
            </div>
          </div>
        )}
        {videoStatus === "complete" && !videoUrl && (
          <div className={styles.videoSection}>
            <div className={styles.error}>
              <p>
                {completeMissingUrlAttempts >= MAX_COMPLETE_VIDEO_LINK_RECOVERY_ATTEMPTS
                  ? COMPLETE_VIDEO_LINK_RECOVERY_ERROR
                  : "Video is ready, but the playback link could not be loaded yet. Retrying automatically."}
              </p>
            </div>
          </div>
        )}
        {hasVideo && (
          <div className={styles.videoSection}>
            <VideoPlayer src={videoUrl} onRecover={refreshVideo} />
          </div>
        )}
        <div className={styles.chatSection}>
          {hasSavedCoachConversation ? (
            <ChatInterface
              sessionId={sessionId}
              initialNotes={conversation.notes}
              initialMessages={conversation.messages}
              initialMessageCount={conversation.messageCount}
              initialMessageLimit={conversation.messageLimit}
              initialLimitReached={conversation.limitReached}
              expiresAt={conversation.expiresAt ?? undefined}
              suggestedQuestions={conversation.suggestedQuestions}
              expandableSentences={conversation.expandableSentences}
            />
          ) : (
            <div className={styles.error}>
              <p>Coach notes are not available for this session yet, but the recording can still be viewed here.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
