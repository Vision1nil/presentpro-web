"use client";

import type { CoachNote } from "@/lib/types/profile";
import { useState, useTransition } from "react";
import { deleteCoachNote } from "./actions";
import styles from "./profile.module.css";

interface CoachNoteCardProps {
  note: CoachNote;
}

export function CoachNoteCard({ note }: CoachNoteCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [deleted, setDeleted] = useState(false);

  const preview = note.notes.slice(0, 200);
  const hasMore = note.notes.length > 200;
  const displayText = expanded ? note.notes : preview + (hasMore ? "..." : "");

  const formattedDate = new Date(note.created_at).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  function handleDelete() {
    if (!confirm("Delete this coach note?")) return;
    startTransition(async () => {
      const result = await deleteCoachNote(note.id);
      if (result.success) {
        setDeleted(true);
      }
    });
  }

  if (deleted) return null;

  return (
    <div className={styles.noteCard}>
      <div className={styles.noteHeader}>
        <span className={styles.noteDate}>{formattedDate}</span>
        {(note.session_title || note.session_subject) && (
          <span className={styles.noteSubject}>{note.session_title || note.session_subject}</span>
        )}
      </div>
      <p className={styles.noteText}>{displayText}</p>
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
          disabled={isPending}
        >
          {isPending ? "Deleting..." : "Delete"}
        </button>
      </div>
    </div>
  );
}
