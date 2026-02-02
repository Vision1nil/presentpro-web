"use client";

import type { CoachNote } from "@/lib/types/profile";
import { useState } from "react";
import { deleteCoachNote } from "./actions";
import styles from "./profile.module.css";

interface CoachNoteCardProps {
  note: CoachNote;
  onDeleted?: (noteId: string) => void;
}

export function CoachNoteCard({ note, onDeleted }: CoachNoteCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const preview = note.notes.slice(0, 200);
  const hasMore = note.notes.length > 200;
  const displayText = expanded ? note.notes : preview + (hasMore ? "..." : "");

  const formattedDate = new Date(note.created_at).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  async function handleDelete() {
    if (!confirm("Delete this coach note?")) return;

    // Optimistically hide the card immediately
    setIsDeleting(true);
    setIsHidden(true);
    setError(null);

    try {
      const result = await deleteCoachNote(note.id);
      if (result.success) {
        // Notify parent if callback provided
        onDeleted?.(note.id);
      } else {
        // Revert on error
        setIsHidden(false);
        setError(result.error || "Failed to delete note");
      }
    } catch {
      // Revert on error
      setIsHidden(false);
      setError("Failed to delete note. Please try again.");
    } finally {
      setIsDeleting(false);
    }
  }

  if (isHidden && !error) return null;

  return (
    <div
      className={styles.noteCard}
      style={{ opacity: isDeleting && !isHidden ? 0.5 : 1, transition: "opacity 0.15s" }}
    >
      <div className={styles.noteHeader}>
        <span className={styles.noteDate}>{formattedDate}</span>
        {(note.session_title || note.session_subject) && (
          <span className={styles.noteSubject}>{note.session_title || note.session_subject}</span>
        )}
      </div>
      <p className={styles.noteText}>{displayText}</p>
      {error && (
        <p className={styles.deleteError}>{error}</p>
      )}
      <div className={styles.noteActions}>
        {hasMore && (
          <button
            type="button"
            className={styles.expandBtn}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? "Show less" : "Read more"}
          </button>
        )}
        <button
          type="button"
          className={styles.deleteBtn}
          onClick={handleDelete}
          disabled={isDeleting}
        >
          {isDeleting ? "Deleting..." : "Delete"}
        </button>
      </div>
    </div>
  );
}
