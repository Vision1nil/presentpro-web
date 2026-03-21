"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  maskEmail,
  readPendingDemoEmailState,
} from "@/lib/auth/demoPendingEmailStorage";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { resendDemoConfirmation } from "./actions";
import styles from "./check-email.module.css";

const COOLDOWN_SECONDS = 60;
const ALREADY_CONFIRMED_LOGIN_ERROR =
  "Email has already been confirmed. Please log in.";

export function DemoCheckEmailClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [email, setEmail] = useState<string | null>(null);
  const [resendToken, setResendToken] = useState<string | null>(null);
  const [masked, setMasked] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const isVerified = searchParams.get("verified") === "1";
  const alreadyConfirmed = error === ALREADY_CONFIRMED_LOGIN_ERROR;

  useEffect(() => {
    if (!isVerified) return;

    const sync = async () => {
      const supabase = getSupabaseBrowserClient();
      const { data } = (await supabase?.auth.getUser()) ?? {};
      const confirmed = Boolean(data?.user?.email_confirmed_at ?? data?.user?.confirmed_at);
      if (confirmed) {
        router.replace("/demo/review");
        return;
      }
      router.replace("/demo/check-email");
    };

    void sync();
  }, [isVerified, router]);

  useEffect(() => {
    const state = readPendingDemoEmailState();
    if (state) {
      setEmail(state.email);
      setResendToken(state.resendToken ?? null);
      setMasked(maskEmail(state.email));
    }
  }, []);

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
      const result = await resendDemoConfirmation(email, resendToken);
      if (result.error) {
        setError(result.error);
        return;
      }
      setResendSuccess(true);
      setCooldown(COOLDOWN_SECONDS);
    });
  }, [email, cooldown, resendToken, startTransition]);

  if (isVerified) {
    return (
      <div className={styles.content}>
        <p className={styles.description}>Taking you to your demo setup…</p>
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
        {email && resendToken ? (
          <>
            {!alreadyConfirmed ? (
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
          </>
        ) : email ? (
          <p className={styles.cooldown}>
            Resend is only available from this browser session. Return to sign up if you need a new confirmation email.
          </p>
        ) : null}
        <div className={styles.linkRow}>
          {alreadyConfirmed ? (
            <Link href="/login" className={styles.link}>
              Go to sign in
            </Link>
          ) : (
            <Link href="/demo/auth" className={styles.link}>
              {email ? "Change email address" : "Return to sign up"}
            </Link>
          )}
          <Link href="/forgot-password" className={styles.link}>
            Forgot your password?
          </Link>
        </div>
      </div>
    </div>
  );
}
