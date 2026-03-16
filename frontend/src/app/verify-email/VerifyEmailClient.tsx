"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { maskEmail } from "@/lib/auth/demoPendingEmailStorage";
import { resendPaidConfirmation } from "./actions";
import styles from "./verify-email.module.css";

const COOLDOWN_SECONDS = 60;
const PENDING_PAID_EMAIL_KEY = "presentpro_paid_pending_email_v1";

function readPendingPaidEmail(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(PENDING_PAID_EMAIL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed.email !== "string" || typeof parsed.savedAt !== "number") return null;
    if (Date.now() - parsed.savedAt > 60 * 60 * 1000) return null;
    return parsed.email;
  } catch {
    return null;
  }
}

export function savePendingPaidEmail(email: string): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    PENDING_PAID_EMAIL_KEY,
    JSON.stringify({ email, savedAt: Date.now() }),
  );
}

function clearPendingPaidEmail(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(PENDING_PAID_EMAIL_KEY);
}

export function VerifyEmailClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [email, setEmail] = useState<string | null>(null);
  const [masked, setMasked] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const isVerified = searchParams.get("verified") === "1";

  useEffect(() => {
    const pendingEmail = readPendingPaidEmail();
    if (pendingEmail) {
      setEmail(pendingEmail);
      setMasked(maskEmail(pendingEmail));
    }
  }, []);

  // If verified, redirect to app after a short delay
  useEffect(() => {
    if (!isVerified) return;
    clearPendingPaidEmail();
    const timer = setTimeout(() => {
      router.replace("/app");
    }, 2500);
    return () => clearTimeout(timer);
  }, [isVerified, router]);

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
      const result = await resendPaidConfirmation(email);
      if (result.error) {
        setError(result.error);
        return;
      }
      setResendSuccess(true);
      setCooldown(COOLDOWN_SECONDS);
    });
  }, [email, cooldown, startTransition]);

  if (isVerified) {
    return (
      <div className={styles.content}>
        <p className={styles.success}>
          Email verified! Redirecting to your account...
        </p>
      </div>
    );
  }

  return (
    <div className={styles.content}>
      {email ? (
        <p className={styles.description}>
          We sent a confirmation email to{" "}
          <span className={styles.maskedEmail}>{masked}</span>. Please check
          your inbox and click the link to verify your email and activate your
          account.
        </p>
      ) : (
        <p className={styles.description}>
          Please check your email inbox for a confirmation link to verify your
          account. Your payment has been received and your plan is ready once
          you confirm.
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
        <Link href="/login" className={styles.link}>
          Go to sign in
        </Link>
        <Link href="/forgot-password" className={styles.link}>
          Forgot your password?
        </Link>
      </div>
    </div>
  );
}
