"use client";

import { useState } from "react";
import { updatePreferences } from "./actions";
import styles from "./profile.module.css";

interface PreferencesCardProps {
  savePracticeVideos: boolean;
}

export function PreferencesCard({ savePracticeVideos }: PreferencesCardProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [currentValue, setCurrentValue] = useState(savePracticeVideos);

  async function handleToggle(e: React.ChangeEvent<HTMLInputElement>) {
    const newValue = e.target.checked;
    setCurrentValue(newValue);
    setIsSaving(true);

    const formData = new FormData();
    formData.set("save_practice_videos", newValue ? "on" : "off");

    try {
      const result = await updatePreferences(formData);
      if (result.error) {
        // Revert on error
        setCurrentValue(!newValue);
        console.error("Failed to update preferences:", result.error);
      }
    } catch (error) {
      // Revert on error
      setCurrentValue(!newValue);
      console.error("Failed to update preferences:", error);
    } finally {
      setIsSaving(false);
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
          checked={currentValue}
          onChange={handleToggle}
          disabled={isSaving}
          className={styles.toggle}
        />
      </div>
    </div>
  );
}
