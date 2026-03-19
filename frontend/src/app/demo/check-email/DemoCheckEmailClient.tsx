"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  maskEmail,
  readPendingDemoEmailState,
  clearPendingDemoEmailState,
} from "@/lib/auth/demoPendingEmailStorage";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { readDemoWizardState, readOptionalDemoWizardState } from "@/lib/demo/wizardStorage";
import { isDemoWizardState } from "@/lib/demo/wizardState";
import { prepareDemoFromWizardState } from "@/lib/demo/launchDemo";
import { resendDemoConfirmation } from "./actions";
import styles from "./check-email.module.css";

const COOLDOWN_SECONDS = 60;
const RESTORE_ERROR_MESSAGE =
  "We couldn't restore your saved demo setup. Please set up your demo again before starting your session.";

export function DemoCheckEmailClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [email, setEmail] = useState<string | null>(null);
  const [masked, setMasked] = useState<string>("");
  const [nextPath, setNextPath] = useState<string>("/demo/session");
  const [error, setError] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [wizardState, setWizardState] = useState<ReturnType<typeof readDemoWizardState> | null>(null);
  const [restoreReady, setRestoreReady] = useState(false);

  const isVerified = searchParams.get("verified") === "1";

  useEffect(() => {
    const state = readPendingDemoEmailState();
    if (state) {
      setEmail(state.email);
      setMasked(maskEmail(state.email));
      setNextPath(state.nextPath);
    }
  }, []);

  // When verified, load wizard state from user metadata (saved at signup) or localStorage
  useEffect(() => {
    if (!isVerified) return;
    clearPendingDemoEmailState();

    const loadWizardState = async () => {
      let restoredState: ReturnType<typeof readDemoWizardState> | null = null;
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        const { data } = await supabase.auth.getUser();
        const meta = data.user?.user_metadata as Record<string, unknown> | undefined;
        const saved = meta?.demo_wizard_state;
        if (saved && isDemoWizardState(saved)) {
          restoredState = saved;
        }
      }

      if (!restoredState) {
        restoredState = readOptionalDemoWizardState();
      }

      setWizardState(restoredState);
      setRestoreReady(true);
      if (!restoredState) {
        setError(RESTORE_ERROR_MESSAGE);
      }
    };

    void loadWizardState();
  }, [isVerified]);

  // Cooldown timer
  useEffect(() => {
    if (cooldown <= 0) return;
    const interval = setInterval(() => {
      setCooldown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, [cooldown]);

  const handleResend = useCallback(() => {
    if (!email || cooldown > 0) return;
    setError(null);
    setResendSuccess(false);

    startTransition(async () => {
      const result = await resendDemoConfirmation(email);
      if (result.error) {
        setError(result.error);
        return;
      }
      setResendSuccess(true);
      setCooldown(COOLDOWN_SECONDS);
    });
  }, [email, cooldown, startTransition]);

  const handleStartDemo = useCallback(() => {
    if (!wizardState) {
      setError(RESTORE_ERROR_MESSAGE);
      return;
    }
    try {
      prepareDemoFromWizardState(wizardState);
      router.replace("/demo/session");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start demo.");
    }
  }, [wizardState, router]);

  if (isVerified) {
    return (
      <div className={styles.content}>
        <p className={styles.success}>
          Email confirmed! You&apos;re ready to start your demo.
        </p>
        <p className={styles.description}>
          {wizardState
            ? "Your demo settings have been saved. Click below to begin your practice session."
            : "We confirmed your email, but we couldn't restore your saved demo setup from this link."}
        </p>
        {error ? <p className={styles.error}>{error}</p> : null}
        <div className={styles.actions}>
          <Button size="lg" onClick={handleStartDemo} disabled={!wizardState || !restoreReady}>
            Start Demo
          </Button>
          <Link href="/demo" className={styles.link}>
            {wizardState ? "Change demo settings" : "Set up your demo again"}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.content}>
      {email ? (
        <p className={styles.description}>
          We sent a confirmation email to{" "}
          <span className={styles.maskedEmail}>{masked}</span>. Please check
          your inbox and click the link to continue.
        </p>
      ) : (
        <p className={styles.description}>
          We didn&apos;t find a pending email. Please check your email inbox for
          a confirmation link, or return to sign up.
        </p>
      )}

      {error ? <p className={styles.error}>{error}</p> : null}
      {resendSuccess ? (
        <p className={styles.success}>Confirmation email resent.</p>
      ) : null}

      <div className={styles.actions}>
        {email ? (
          <>
            <Button
              size="lg"
              disabled={isPending || cooldown > 0}
              onClick={handleResend}
            >
              {isPending
                ? "Sending..."
                : cooldown > 0
                  ? `Resend in ${cooldown}s`
                  : "Resend confirmation email"}
            </Button>
            {cooldown > 0 ? (
              <p className={styles.cooldown}>
                You can resend in {cooldown} seconds.
              </p>
            ) : null}
          </>
        ) : null}
        <Link href="/demo/auth" className={styles.link}>
          {email ? "Change email address" : "Return to sign up"}
        </Link>
        <Link href="/forgot-password" className={styles.link}>
          Forgot your password?
        </Link>
      </div>
    </div>
  );
}
