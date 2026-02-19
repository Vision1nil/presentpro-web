"use client";

import { useState } from "react";
import posthog from "posthog-js";
import { updatePreferences } from "./actions";
import styles from "./profile.module.css";

interface PreferencesCardProps {
  savePracticeVideos: boolean;
  posthogAnalyticsEnabled: boolean;
}

export function PreferencesCard({ savePracticeVideos, posthogAnalyticsEnabled }: PreferencesCardProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [saveRecordings, setSaveRecordings] = useState(savePracticeVideos);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(posthogAnalyticsEnabled);

  async function persistPreferences(nextSaveRecordings: boolean, nextAnalyticsEnabled: boolean) {
    setIsSaving(true);

    const formData = new FormData();
    formData.set("save_practice_videos", nextSaveRecordings ? "on" : "off");
    formData.set("posthog_analytics_enabled", nextAnalyticsEnabled ? "on" : "off");

    try {
      const result = await updatePreferences(formData);
      if (result.error) {
        return false;
      }
      return true;
    } catch (error) {
      console.error("Failed to update preferences:", error);
      return false;
    } finally {
      setIsSaving(false);
    }
  }

  async function handleSavePracticeRecordingsToggle(e: React.ChangeEvent<HTMLInputElement>) {
    const nextSaveRecordings = e.target.checked;
    const prevSaveRecordings = saveRecordings;
    setSaveRecordings(nextSaveRecordings);

    const success = await persistPreferences(nextSaveRecordings, analyticsEnabled);
    if (!success) {
      setSaveRecordings(prevSaveRecordings);
    }
  }

  async function handleAnalyticsToggle(e: React.ChangeEvent<HTMLInputElement>) {
    const nextAnalyticsEnabled = e.target.checked;
    const prevAnalyticsEnabled = analyticsEnabled;
    setAnalyticsEnabled(nextAnalyticsEnabled);

    const success = await persistPreferences(saveRecordings, nextAnalyticsEnabled);
    if (!success) {
      setAnalyticsEnabled(prevAnalyticsEnabled);
      return;
    }

    try {
      if (nextAnalyticsEnabled) {
        posthog.opt_in_capturing();
      } else {
        posthog.opt_out_capturing();
      }
    } catch (error) {
      console.error("Failed to update PostHog client opt state:", error);
      // Revert UI and server state if PostHog opt state fails.
      setAnalyticsEnabled(prevAnalyticsEnabled);
      void persistPreferences(saveRecordings, prevAnalyticsEnabled);
    }
  }

  return (
    <div className={styles.preferencesCard}>
      <div className={styles.preferenceItem}>
        <div className={styles.preferenceInfo}>
          <p className={styles.preferenceLabel}>Save Practice Recordings</p>
          <p className={styles.preferenceHint}>
            Record and save your practice sessions for later review. Videos are automatically deleted after 7 days.
          </p>
        </div>
        <input
          type="checkbox"
          id="save_practice_videos"
          name="save_practice_videos"
          checked={saveRecordings}
          onChange={handleSavePracticeRecordingsToggle}
          disabled={isSaving}
          className={styles.toggle}
        />
      </div>

      <div className={styles.preferenceDivider} />

      <div className={styles.preferenceItem}>
        <div className={styles.preferenceInfo}>
          <p className={styles.preferenceLabel}>PostHog Analytics</p>
          <p className={styles.preferenceHint}>
            Track product events to help improve PresentPro. This does not include your session video files.
          </p>
        </div>
        <input
          type="checkbox"
          id="posthog_analytics_enabled"
          name="posthog_analytics_enabled"
          checked={analyticsEnabled}
          onChange={handleAnalyticsToggle}
          disabled={isSaving}
          className={styles.toggle}
        />
      </div>
    </div>
  );
}
