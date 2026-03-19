"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { readOptionalDemoWizardState, saveDemoWizardState } from "@/lib/demo/wizardStorage";
import { buildDemoSessionSummary, isDemoWizardState } from "@/lib/demo/wizardState";
import { prepareDemoFromWizardState } from "@/lib/demo/launchDemo";
import styles from "./review.module.css";

const RESTORE_ERROR_MESSAGE =
  "We couldn't restore your saved demo setup. Please set up your demo again before starting your session.";

export function DemoReviewClient() {
  const router = useRouter();
  const [isStarting, setIsStarting] = useState(false);
  const [wizardState, setWizardState] = useState<ReturnType<typeof readOptionalDemoWizardState>>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadWizardState = async () => {
      let restored: ReturnType<typeof readOptionalDemoWizardState> = null;
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        const { data } = await supabase.auth.getUser();
        const meta = data.user?.user_metadata as Record<string, unknown> | undefined;
        const saved = meta?.demo_wizard_state;
        if (saved && isDemoWizardState(saved)) {
          restored = saved;
        }
      }

      if (!restored) {
        restored = readOptionalDemoWizardState();
      }

      if (restored) {
        saveDemoWizardState(restored);
      }

      setWizardState(restored);
      setReady(true);
      if (!restored) {
        setError(RESTORE_ERROR_MESSAGE);
      }
    };

    void loadWizardState();
  }, []);

  const handleStartDemo = useCallback(() => {
    if (!wizardState) {
      setError(RESTORE_ERROR_MESSAGE);
      return;
    }
    setIsStarting(true);
    try {
      prepareDemoFromWizardState(wizardState);
      router.replace("/demo/session");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start demo.");
      setIsStarting(false);
    }
  }, [wizardState, router]);

  if (!ready) {
    return (
      <div className={styles.content}>
        <p className={styles.loading}>Loading your demo setup…</p>
      </div>
    );
  }

  return (
    <div className={styles.content}>
      <p className={styles.description}>
        {wizardState
          ? "Review your choices below, then start your practice session when you’re ready."
          : "We couldn’t load a saved demo configuration for this account."}
      </p>
      {wizardState ? (
        <p className={styles.summary}>{buildDemoSessionSummary(wizardState)}</p>
      ) : null}
      {error ? <p className={styles.error}>{error}</p> : null}
      <div className={styles.actions}>
        <Button size="lg" onClick={handleStartDemo} disabled={!wizardState || isStarting}>
          {isStarting ? "Starting…" : "Start demo"}
        </Button>
        <Link href="/demo" className={styles.link}>
          {wizardState ? "Change demo settings" : "Set up your demo"}
        </Link>
      </div>
    </div>
  );
}
