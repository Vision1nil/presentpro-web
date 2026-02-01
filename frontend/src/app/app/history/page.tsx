"use client";

import { useState, useEffect } from "react";
import { getCoachHistory } from "@/lib/services/api";
import { ConversationModal } from "@/components/history/ConversationModal";
import type { ConversationListItem } from "@/lib/types/coach";
import styles from "./history.module.css";

export default function HistoryPage() {
  const [conversations, setConversations] = useState<ConversationListItem[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const data = await getCoachHistory(20, 0);
        setConversations(data.conversations);
        setTotal(data.total);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load history");
      } finally {
        setIsLoading(false);
      }
    };

    fetchHistory();
  }, []);

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    return mins > 0 ? `${mins} min` : `${seconds}s`;
  };

  const formatMode = (mode: string) => {
    const modeLabels: Record<string, string> = {
      jobInterviewPrep: "Interview Prep",
      classPresentation: "Class Presentation",
      publicSpeaking: "Public Speaking",
      deca: "DECA",
    };
    return modeLabels[mode] || mode;
  };

  const daysUntilExpiry = (expiresAt: string) => {
    return Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)));
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>Practice History</h1>
        <p className={styles.subtitle}>
          Review and continue your coaching conversations. Conversations expire after 30 days.
        </p>
      </header>

      {isLoading && (
        <div className={styles.placeholder}>
          <div className={styles.spinner} />
          <p>Loading history...</p>
        </div>
      )}

      {error && (
        <div className={styles.placeholder}>
          <p className={styles.error}>{error}</p>
        </div>
      )}

      {!isLoading && !error && conversations.length === 0 && (
        <div className={styles.placeholder}>
          <div className={styles.emptyIcon}>📝</div>
          <h2>No coaching conversations yet</h2>
          <p>Complete a practice session with AI coaching to see your history here.</p>
        </div>
      )}

      {!isLoading && !error && conversations.length > 0 && (
        <>
          <div className={styles.list}>
            {conversations.map((conv) => (
              <button
                key={conv.sessionId}
                className={styles.card}
                onClick={() => setSelectedSessionId(conv.sessionId)}
              >
                <div className={styles.cardHeader}>
                  <h3 className={styles.cardTitle}>{conv.title}</h3>
                  <span className={styles.badge}>{formatMode(conv.mode)}</span>
                </div>

                <div className={styles.cardMeta}>
                  {conv.cluster && <span>{conv.cluster}</span>}
                  <span>{formatDuration(conv.durationSeconds)}</span>
                  <span>{formatDate(conv.date)}</span>
                  <span>{conv.messageCount} messages</span>
                </div>

                <p className={styles.cardSnippet}>{conv.coachSnippet}</p>

                <div className={styles.cardFooter}>
                  <span className={styles.expiry}>
                    Expires in {daysUntilExpiry(conv.expiresAt)} days
                  </span>
                  {conv.messageCount >= 10 && (
                    <span className={styles.limitBadge}>Limit reached</span>
                  )}
                </div>
              </button>
            ))}
          </div>

          {total > conversations.length && (
            <div className={styles.loadMore}>
              <p className={styles.muted}>
                Showing {conversations.length} of {total} conversations
              </p>
            </div>
          )}
        </>
      )}

      {selectedSessionId && (
        <ConversationModal
          sessionId={selectedSessionId}
          onClose={() => setSelectedSessionId(null)}
        />
      )}
    </div>
  );
}
