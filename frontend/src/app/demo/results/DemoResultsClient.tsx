"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getBillingStatus } from "@/lib/services/api";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import styles from "./results.module.css";

type ChatRole = "assistant" | "user";
type ChatMessage = { role: ChatRole; content: string };

const INITIAL_MESSAGES: ChatMessage[] = [
  {
    role: "assistant",
    content:
      "You kept your opening clear. Next pass: tighten your examples and explicitly connect each point to your recommendation.",
  },
];

export function DemoResultsClient() {
  const router = useRouter();
  const [showUpgradeModal, setShowUpgradeModal] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_MESSAGES);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const guard = async () => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        router.replace("/demo/auth?next=/demo/results");
        return;
      }
      const { data } = await supabase.auth.getUser();
      if (!active) return;
      if (!data.user) {
        router.replace("/demo/auth?next=/demo/results");
        return;
      }
      const isVerified = Boolean(
        data.user.email_confirmed_at ?? data.user.confirmed_at
      );
      if (!isVerified) {
        router.replace("/demo/check-email");
        return;
      }

      try {
        const billing = await getBillingStatus();
        if (!active) return;
        if (billing.entitlement.isActive) {
          router.replace("/app");
          return;
        }
      } catch {
        // Keep demo surface available during transient billing fetch issues.
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void guard();
    return () => {
      active = false;
    };
  }, [router]);

  const userMessageCount = useMemo(
    () => messages.filter((message) => message.role === "user").length,
    [messages]
  );
  const canSend = userMessageCount < 2;

  const sendMessage = () => {
    const trimmed = draft.trim();
    if (!trimmed || !canSend) return;
    setMessages((previous) => [
      ...previous,
      { role: "user", content: trimmed },
      {
        role: "assistant",
        content:
          "Good follow-up. In the full plan, I can walk sentence-by-sentence rewrites across your entire response.",
      },
    ]);
    setDraft("");
  };

  if (loading) {
    return <p className={styles.loading}>Loading demo results...</p>;
  }

  return (
    <>
      <div className={styles.root}>
        <header className={styles.header}>
          <p className={styles.eyebrow}>Demo results</p>
          <h1 className={styles.title}>Coach notes from your shortened session.</h1>
          <p className={styles.subtitle}>
            This demo keeps the same feedback format but with reduced session and chat limits.
          </p>
        </header>

        <section className={styles.notesCard}>
          <h2>Primary feedback</h2>
          <p>
            Your structure is stronger than your detail. Your recommendation is clear, but some
            supporting points are still broad. In the full experience, you get longer runtime to
            build stronger evidence and rehearse pacing across full-length answers.
          </p>
          <p className={styles.retentionNote}>
            Demo notes/messages are retained for up to 3 months.
          </p>
        </section>

        <section className={styles.chatCard}>
          <div className={styles.chatHeader}>
            <h2>Coach chat (demo cap: 2 user messages)</h2>
            <span>
              {userMessageCount}/2 sent
            </span>
          </div>

          <div className={styles.chatList}>
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`${styles.message} ${
                  message.role === "user" ? styles.userMessage : styles.assistantMessage
                }`}
              >
                <strong>{message.role === "user" ? "You" : "Coach"}</strong>
                <p>{message.content}</p>
              </div>
            ))}
          </div>

          <div className={styles.chatComposer}>
            <textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={3}
              placeholder={
                canSend ? "Ask a follow-up question..." : "Demo chat limit reached. Upgrade to continue."
              }
              disabled={!canSend}
            />
            <Button onClick={sendMessage} disabled={!canSend || !draft.trim()}>
              Send
            </Button>
          </div>

          {!canSend ? (
            <p className={styles.chatLimitNotice}>
              You reached the demo chat limit. Continue in the full paid experience.
            </p>
          ) : null}
        </section>
      </div>

      {showUpgradeModal ? (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true" aria-label="Upgrade prompt">
          <div className={styles.modal}>
            <h2>Unlock full practice now</h2>
            <p>
              Your demo is ready - view results or upgrade to run full-length sessions, use full coach chat, and
              access the complete paid workflow.
            </p>
            <div className={styles.modalActions}>
              <Button onClick={() => router.push("/demo/pricing")}>Choose a Plan</Button>
              <Button variant="secondary" onClick={() => setShowUpgradeModal(false)}>
                Continue demo view
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <aside className={styles.upgradePanel} aria-label="Persistent upgrade panel">
        <h3>Ready for full access?</h3>
        <p>Upgrade to remove demo limits and move into the paid app flow.</p>
        <Link href="/demo/pricing">Open Demo Pricing</Link>
      </aside>
    </>
  );
}

