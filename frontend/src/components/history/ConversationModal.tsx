"use client";

import { useEffect, useState } from "react";
import { ChatInterface } from "@/components/coach/ChatInterface";
import { getCoachConversation } from "@/lib/services/api";
import type { FullConversation } from "@/lib/types/coach";
import styles from "./ConversationModal.module.css";

interface ConversationModalProps {
  sessionId: string;
  onClose: () => void;
}

export function ConversationModal({ sessionId, onClose }: ConversationModalProps) {
  const [conversation, setConversation] = useState<FullConversation | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchConversation = async () => {
      try {
        const data = await getCoachConversation(sessionId);
        setConversation(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load conversation");
      } finally {
        setIsLoading(false);
      }
    };

    fetchConversation();
  }, [sessionId]);

  // Close on escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  // Lock body scroll when modal is open
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = originalOverflow;
    };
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
      deca: "DECA",
      generalPresentation: "General Presentation",
    };
    return modeLabels[mode] || mode;
  };

  return (
    <div className={styles.overlay} onClick={onClose} role="dialog" aria-modal="true">
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <div className={styles.headerContent}>
            {conversation ? (
              <>
                <h2 className={styles.title}>{conversation.title}</h2>
                <div className={styles.meta}>
                  <span>{formatMode(conversation.mode)}</span>
                  {conversation.cluster && <span>{conversation.cluster}</span>}
                  <span>{formatDate(conversation.date)}</span>
                  <span>{formatDuration(conversation.durationSeconds)}</span>
                </div>
              </>
            ) : (
              <h2 className={styles.title}>Loading...</h2>
            )}
          </div>
          <button className={styles.closeButton} onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>

        <div className={styles.body}>
          {isLoading && (
            <div className={styles.placeholder}>
              <div className={styles.spinner} />
              <p>Loading conversation...</p>
            </div>
          )}

          {error && (
            <div className={styles.placeholder}>
              <p className={styles.error}>{error}</p>
            </div>
          )}

          {conversation && !isLoading && !error && (
            <ChatInterface
              sessionId={sessionId}
              initialNotes={conversation.notes}
              initialMessages={conversation.messages}
              initialMessageCount={conversation.messageCount}
              initialMessageLimit={conversation.messageLimit}
              initialLimitReached={conversation.limitReached}
              expiresAt={conversation.expiresAt ?? undefined}
              suggestedQuestions={conversation.suggestedQuestions}
              expandableSentences={conversation.expandableSentences}
            />
          )}
        </div>
      </div>
    </div>
  );
}
