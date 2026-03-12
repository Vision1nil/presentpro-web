export type SessionVideoStatus = "none" | "pending" | "complete" | "failed";

export const VIDEO_POLL_INTERVAL_MS = 5000;
export const MAX_COMPLETE_VIDEO_LINK_RECOVERY_ATTEMPTS = 6;
export const MAX_PENDING_VIDEO_STATUS_REFRESH_FAILURE_ATTEMPTS = 6;
export const COMPLETE_VIDEO_LINK_RECOVERY_ERROR =
  "Video playback could not be loaded automatically. Try refreshing the page to request a new link.";
export const PENDING_VIDEO_STATUS_REFRESH_ERROR =
  "Video processing status could not be refreshed automatically. Refresh the page to try again.";

export function shouldUseSessionSplitLayout(params: {
  videoStatus: SessionVideoStatus;
  videoUrl: string | null;
}): boolean {
  const { videoUrl } = params;
  return Boolean(videoUrl);
}

export function shouldContinueVideoPolling(params: {
  videoStatus: SessionVideoStatus;
  videoUrl: string | null;
  completeMissingUrlAttempts: number;
  pendingRefreshFailureAttempts: number;
}): boolean {
  const {
    videoStatus,
    videoUrl,
    completeMissingUrlAttempts,
    pendingRefreshFailureAttempts,
  } = params;

  if (videoStatus === "pending") {
    return pendingRefreshFailureAttempts < MAX_PENDING_VIDEO_STATUS_REFRESH_FAILURE_ATTEMPTS;
  }

  return (
    videoStatus === "complete" &&
    !videoUrl &&
    completeMissingUrlAttempts < MAX_COMPLETE_VIDEO_LINK_RECOVERY_ATTEMPTS
  );
}

export function resolveNextCompleteVideoMissingUrlAttempts(params: {
  previousAttempts: number;
  videoStatus: SessionVideoStatus;
  videoUrl: string | null;
  incrementForMissingCompleteUrl: boolean;
}): number {
  const {
    previousAttempts,
    videoStatus,
    videoUrl,
    incrementForMissingCompleteUrl,
  } = params;

  if (videoStatus === "complete" && !videoUrl) {
    return incrementForMissingCompleteUrl ? previousAttempts + 1 : previousAttempts;
  }

  return 0;
}

export function resolveNextCompleteVideoMissingUrlAttemptsAfterRefreshFailure(params: {
  previousAttempts: number;
  videoStatus: SessionVideoStatus;
  videoUrl: string | null;
}): number {
  const { previousAttempts, videoStatus, videoUrl } = params;

  if (videoStatus === "complete" && !videoUrl) {
    return previousAttempts + 1;
  }

  return previousAttempts;
}

export function resolveNextPendingVideoRefreshFailureAttemptsAfterRefreshFailure(params: {
  previousAttempts: number;
  videoStatus: SessionVideoStatus;
}): number {
  const { previousAttempts, videoStatus } = params;

  if (videoStatus === "pending") {
    return previousAttempts + 1;
  }

  return previousAttempts;
}

export function shouldStartVideoPollingRequest(params: {
  requestInFlight: boolean;
}): boolean {
  const { requestInFlight } = params;
  return !requestInFlight;
}
