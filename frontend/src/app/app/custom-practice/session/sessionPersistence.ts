"use client";

import fixWebmDuration from "fix-webm-duration";
import type { QuestionTiming } from "@/lib/types/drills";
import { createPracticeSession, uploadPracticeVideo } from "@/lib/services/api";

interface CreatePracticeSessionRowParams {
  mode: string;
  sessionStartProof: string;
  durationSeconds: number;
  subject?: string;
  decaCluster?: string;
  interviewCluster?: string;
  title?: string;
  questionTimings?: QuestionTiming[];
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
      title?: string;
      questionTimings?: QuestionTiming[];
    } = {
      mode: params.mode as "jobInterviewPrep" | "deca" | "generalPresentation",
      sessionStartProof: params.sessionStartProof,
      durationSeconds: params.durationSeconds,
      subject: params.subject,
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

    const created = await createPracticeSession(payload);
    return created.id;
  } catch (error) {
    console.error("[Session] CRITICAL: Failed to insert practice_sessions row. Dashboard stats and video recording will not work for this session.", error);
    console.error("[Session] Payload was:", JSON.stringify({ mode: params.mode, durationSeconds: params.durationSeconds, hasSubject: !!params.subject, decaCluster: params.decaCluster, interviewCluster: params.interviewCluster }));
    return null;
  }
}

const MB_PER_MINUTE = 25;
const MIN_VIDEO_SIZE_MB = 50;

function getMaxVideoSizeBytes(durationSeconds: number): number {
  const durationMinutes = Math.ceil(durationSeconds / 60);
  const maxMB = Math.max(MIN_VIDEO_SIZE_MB, durationMinutes * MB_PER_MINUTE);
  return maxMB * 1024 * 1024;
}

export async function uploadVideoInBackground(
  sessionId: string,
  videoBlob: Blob,
  durationSeconds: number,
) {
  try {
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

    await uploadPracticeVideo(sessionId, fixedBlob);
  } catch (error) {
    console.error("[Session] Video upload error:", error);
  }
}
