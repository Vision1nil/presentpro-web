"use client";

import { useRouter } from "next/navigation";
import { formatDuration } from "@/lib/format";
import { formatDistanceToNow } from "@/lib/format-date";
import styles from "./recent-sessions.module.css";
import { Clock, Mic } from "lucide-react";

export interface RecentSession {
  id: string;
  created_at: string;
  duration_seconds: number | null;
  word_count: number | null;
  title: string | null;
  mode: string | null;
}

interface RecentSessionsProps {
  sessions: RecentSession[];
}

export function RecentSessions({ sessions }: RecentSessionsProps) {
  const router = useRouter();

  if (sessions.length === 0) {
    return null;
  }

  return (
    <div className={styles.container}>
      <ul className={styles.list}>
        {sessions.map((session) => {
          const wpm =
            session.duration_seconds && session.word_count
              ? Math.round((session.word_count / session.duration_seconds) * 60)
              : null;

          return (
            <li
              key={session.id}
              className={styles.item}
              onClick={() => router.push(`/app/session/${session.id}`)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  router.push(`/app/session/${session.id}`);
                }
              }}
            >
              <div className={styles.itemMain}>
                <span className={styles.itemSubject}>
                  {session.title || session.mode || "Practice session"}
                </span>
                <span className={styles.itemTime}>
                  {formatDistanceToNow(session.created_at)}
                </span>
              </div>
              <div className={styles.itemMeta}>
                {session.duration_seconds && (
                  <span className={styles.metaItem}>
                    <Clock size={14} />
                    {formatDuration(session.duration_seconds)}
                  </span>
                )}
                {wpm && (
                  <span className={styles.metaItem}>
                    <Mic size={14} />
                    {wpm} WPM
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
