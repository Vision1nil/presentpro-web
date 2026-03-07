"use client";

import { clearAllAudio } from "@/lib/storage/audioStorage";
import { clearDrillPrep } from "@/lib/storage/drillStorage";
import { clearAllPracticeStorage } from "@/lib/storage/draftStorage";

export async function clearClientUserState(): Promise<void> {
  clearDrillPrep();

  const results = await Promise.allSettled([
    clearAllPracticeStorage(),
    clearAllAudio(),
  ]);

  for (const result of results) {
    if (result.status === "rejected") {
      console.warn("[AuthBoundary] Failed to clear browser-retained user state:", result.reason);
    }
  }
}
