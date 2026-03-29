"use client";

import fixWebmDuration from "fix-webm-duration";
import type { QuestionTiming } from "@/lib/types/drills";
import {
  createPracticeSession,
  uploadPracticeVideo,
  createVideoUploadIntent,
  completeVideoUpload,
  uploadToSignedUrl,
  type RouteScope,
} from "@/lib/services/api";

interface CreatePracticeSessionRowParams {
  mode: string;
  sessionStartProof: string;
  durationSeconds: number;
  subject?: string;
  decaCluster?: string;
  interviewCluster?: string;
  isTeamRoleplay?: boolean;
  expectedSpeakerCount?: 2;
  title?: string;
  questionTimings?: QuestionTiming[];
  routeScope?: RouteScope;
}

export async function createPracticeSessionRow(
  params: CreatePracticeSessionRowParams,
): Promise<string | null> {
  try {
    const payload: {
      mode: "jobInterviewPrep" | "deca" | "generalPresentation";
      sessionStartProof: string;
      durationSeconds: number;
      subject?: string;
      decaCluster?: string;
      interviewCluster?: string;
      isTeamRoleplay?: boolean;
      expectedSpeakerCount?: 2;
      title?: string;
      questionTimings?: QuestionTiming[];
    } = {
      mode: params.mode as "jobInterviewPrep" | "deca" | "generalPresentation",
      sessionStartProof: params.sessionStartProof,
      durationSeconds: params.durationSeconds,
      subject: params.subject,
      isTeamRoleplay: params.isTeamRoleplay,
      expectedSpeakerCount: params.expectedSpeakerCount,
      title: params.title,
    };

    if (typeof params.decaCluster === "string" && params.decaCluster.trim().length > 0) {
      payload.decaCluster = params.decaCluster;
    }

    if (
      typeof params.interviewCluster === "string" &&
      params.interviewCluster.trim().length > 0
    ) {
      payload.interviewCluster = params.interviewCluster;
    }

    if (params.questionTimings && params.questionTimings.length > 0) {
      payload.questionTimings = params.questionTimings;
    }

    const created = await createPracticeSession(payload, params.routeScope);
    return created.id;
  } catch (error) {
    console.error("[Session] CRITICAL: Failed to insert practice_sessions row. Dashboard stats and video recording will not work for this session.", error);
    console.error("[Session] Payload was:", JSON.stringify({ mode: params.mode, durationSeconds: params.durationSeconds, hasSubject: !!params.subject, decaCluster: params.decaCluster, interviewCluster: params.interviewCluster }));
    return null;
  }
}

const MB_PER_MINUTE = 20;
const MIN_VIDEO_SIZE_MB = 50;

function getMaxVideoSizeBytes(durationSeconds: number): number {
  const durationMinutes = Math.ceil(durationSeconds / 60);
  const maxMB = Math.max(MIN_VIDEO_SIZE_MB, durationMinutes * MB_PER_MINUTE);
  return maxMB * 1024 * 1024;
}

/**
 * Attempt direct upload to Supabase Storage via signed URL.
 * Returns true on success, false on failure (caller should fall back).
 */
async function tryDirectUpload(
  sessionId: string,
  blob: Blob,
  routeScope: RouteScope = "default",
): Promise<boolean> {
  try {
    const mimeType = blob.type || "video/webm";
    const intent = await createVideoUploadIntent(sessionId, mimeType, blob.size, routeScope);

    await uploadToSignedUrl(intent.signedUrl, intent.token, blob, mimeType);

    const result = await completeVideoUpload(sessionId, routeScope);
    return result.status === "complete";
  } catch (err) {
    console.warn("[Session] Direct upload failed, will try fallback:", err);
    try {
      const retryResult = await completeVideoUpload(sessionId, routeScope);
      if (retryResult.status === "complete") {
        console.log("[Session] Direct upload recovered after completion retry");
        return true;
      }
    } catch {
      // Best-effort: transitions status from 'pending' to 'failed'
    }
    return false;
  }
}

async function reconcileVideoUploadStatus(
  sessionId: string,
  reason: string,
  routeScope: RouteScope = "default",
): Promise<boolean> {
  try {
    const result = await completeVideoUpload(sessionId, routeScope);
    if (result.status === "complete") {
      console.log("[Session] Video upload status reconciled to complete", { sessionId, reason });
      return true;
    }
    console.warn("[Session] Video upload status reconciliation returned non-complete state", {
      sessionId,
      reason,
      status: result.status,
    });
    return false;
  } catch (statusError) {
    console.warn("[Session] Video upload status reconciliation failed", {
      sessionId,
      reason,
      statusError,
    });
    return false;
  }
}

export async function uploadVideoInBackground(
  sessionId: string,
  videoBlob: Blob,
  durationSeconds: number,
  routeScope: RouteScope = "default",
) {
  try {
    console.log("[Session] uploadVideoInBackground called", {
      sessionId,
      durationSeconds,
      sizeBytes: videoBlob.size,
      type: videoBlob.type,
      directUploadEnabled: true,
    });

    if (!videoBlob.type.startsWith("video/")) {
      console.error("[Session] Invalid video type:", videoBlob.type);
      return;
    }

    const maxSizeBytes = getMaxVideoSizeBytes(durationSeconds);
    if (videoBlob.size > maxSizeBytes) {
      const maxSizeMB = Math.round(maxSizeBytes / 1024 / 1024);
      console.error(
        "[Session] Video too large:",
        Math.round(videoBlob.size / 1024 / 1024),
        "MB, max:",
        maxSizeMB,
        "MB",
      );
      return;
    }

    let fixedBlob = videoBlob;
    try {
      fixedBlob = await fixWebmDuration(videoBlob, durationSeconds * 1000);
      console.log("[Session] Fixed WebM duration metadata");
    } catch (fixError) {
      console.warn("[Session] Could not fix WebM duration, uploading original:", fixError);
    }

    const directOk = await tryDirectUpload(sessionId, fixedBlob, routeScope);
    if (directOk) {
      console.log("[Session] Direct video upload succeeded");
      return;
    }
    console.warn("[Session] Direct upload failed, falling back to proxy upload");

    // Avoid re-uploading if the object already exists and only completion polling failed.
    const recoveredAfterDirectFailure = await reconcileVideoUploadStatus(
      sessionId,
      "after direct upload failure before proxy fallback",
      routeScope,
    );
    if (recoveredAfterDirectFailure) {
      return;
    }

    // Fallback (or only path when direct upload is disabled)
    console.log("[Session] Uploading video via proxy endpoint");
    try {
      await uploadPracticeVideo(sessionId, fixedBlob, routeScope);
    } catch (proxyUploadError) {
      // Proxy upload can fail with duplicate-object errors when direct upload succeeded
      // but completion checks were transiently unavailable.
      const recoveredAfterProxyFailure = await reconcileVideoUploadStatus(
        sessionId,
        "after proxy fallback failure",
        routeScope,
      );
      if (recoveredAfterProxyFailure) {
        console.log("[Session] Proxy fallback reported failure, but upload was already complete");
        return;
      }
      throw proxyUploadError;
    }
    console.log("[Session] Proxy upload request completed");

    // Proxy fallback succeeded after direct upload failed. Reconcile upload status.
    const reconciledAfterProxyUpload = await reconcileVideoUploadStatus(
      sessionId,
      "after proxy fallback upload success",
      routeScope,
    );
    if (!reconciledAfterProxyUpload) {
      console.warn("[Session] Proxy fallback upload succeeded but status did not reconcile to complete");
    }
  } catch (error) {
    console.error("[Session] Video upload error:", error);
  }
}
