"use client";

import fixWebmDuration from "fix-webm-duration";
import type { QuestionTiming } from "@/lib/types/drills";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

interface CreatePracticeSessionRowParams {
  mode: string;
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
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return null;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const payload: Record<string, unknown> = {
      mode: params.mode,
      duration_seconds: params.durationSeconds,
      subject: params.subject ?? null,
      title: params.title ?? null,
    };

    if (typeof params.decaCluster === "string" && params.decaCluster.trim().length > 0) {
      payload.deca_cluster = params.decaCluster;
    }

    if (
      typeof params.interviewCluster === "string" &&
      params.interviewCluster.trim().length > 0
    ) {
      payload.interview_cluster = params.interviewCluster;
    }

    if (params.questionTimings && params.questionTimings.length > 0) {
      payload.question_timings = params.questionTimings;
    }

    const insertOnce = async (row: Record<string, unknown>) => {
      return supabase.from("practice_sessions").insert(row).select("id").single();
    };

    let { data, error } = await insertOnce(payload);

    if (error && typeof error.message === "string" && error.message.includes("does not exist")) {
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

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const filePath = `${user.id}/${sessionId}.webm`;

    const { error } = await supabase.storage.from("practice-videos").upload(filePath, fixedBlob, {
      contentType: "video/webm",
      upsert: false,
    });

    if (error) {
      console.error("[Session] Video upload failed:", error);
    }
  } catch (error) {
    console.error("[Session] Video upload error:", error);
  }
}
