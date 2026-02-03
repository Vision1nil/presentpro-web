"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCoachConversation } from "@/lib/services/api";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ChatInterface } from "@/components/coach/ChatInterface";
import { VideoPlayer } from "@/components/video/VideoPlayer";
import type { FullConversation } from "@/lib/types/coach";
import styles from "./session-detail.module.css";

export default function SessionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = params.sessionId as string;

  const [conversation, setConversation] = useState<FullConversation | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch conversation data
        const data = await getCoachConversation(sessionId);
        setConversation(data);

        // Try to get video URL
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            const filePath = `${user.id}/${sessionId}.webm`;
            const { data: signedUrl } = await supabase.storage
              .from('practice-videos')
              .createSignedUrl(filePath, 3600); // 1 hour expiry

            if (signedUrl?.signedUrl) {
              setVideoUrl(signedUrl.signedUrl);
            }
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load session");
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [sessionId]);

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
    };
    return modeLabels[mode] || mode;
  };

  if (isLoading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>
          <div className={styles.spinner} />
          <p>Loading session...</p>
        </div>
      </div>
    );
  }

  if (error || !conversation) {
    return (
      <div className={styles.container}>
        <div className={styles.error}>
          <p>{error || "Session not found"}</p>
          <button onClick={() => router.push("/app/history")} className={styles.backBtn}>
            Back to History
          </button>
        </div>
      </div>
    );
  }

  const hasVideo = !!videoUrl;

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <button onClick={() => router.push("/app/history")} className={styles.backLink}>
          <ArrowLeft size={20} />
          <span>History</span>
        </button>
        <div className={styles.headerInfo}>
          <h1 className={styles.title}>{conversation.title}</h1>
          <div className={styles.meta}>
            <span className={styles.badge}>{formatMode(conversation.mode)}</span>
            {conversation.cluster && <span>{conversation.cluster}</span>}
            <span>{formatDate(conversation.date)}</span>
            <span>{formatDuration(conversation.durationSeconds)}</span>
          </div>
        </div>
      </header>

      <div className={`${styles.content} ${hasVideo ? styles.withVideo : styles.chatOnly}`}>
        {hasVideo && (
          <div className={styles.videoSection}>
            <VideoPlayer src={videoUrl} />
          </div>
        )}
        <div className={styles.chatSection}>
          <ChatInterface
            sessionId={sessionId}
            initialNotes={conversation.notes}
            initialMessages={conversation.messages}
            initialMessageCount={conversation.messageCount}
            initialLimitReached={conversation.limitReached}
            expiresAt={conversation.expiresAt}
            expandableSentences={conversation.expandableSentences}
          />
        </div>
      </div>
    </div>
  );
}
