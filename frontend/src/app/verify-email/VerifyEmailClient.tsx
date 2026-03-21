"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { clearPendingPaidEmail, readPendingPaidEmail } from "@/lib/auth/paidPendingEmailStorage";
import { maskEmail } from "@/lib/utils/maskEmail";
import { resendPaidConfirmation, resendPaidConfirmationFromCheckout } from "./actions";
import styles from "./verify-email.module.css";

const COOLDOWN_SECONDS = 60;
const ALREADY_CONFIRMED_LOGIN_ERROR =
  "Email has already been confirmed. Please log in.";

export function VerifyEmailClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [email, setEmail] = useState<string | null>(null);
  const [masked, setMasked] = useState<string>("");
  const [error, setError] = useState<string | null>(
    searchParams.get("error") === "confirmation_failed"
      ? "That confirmation link is invalid or expired. Request another confirmation email below."
      : null,
  );
  const [resendSuccess, setResendSuccess] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const isVerified = searchParams.get("verified") === "1";
  const sessionId = searchParams.get("session_id");
  const signupToken = searchParams.get("st");
  const emailHint = searchParams.get("email_hint");
  const emailFromUrl = searchParams.get("email");
  const alreadyConfirmed = error === ALREADY_CONFIRMED_LOGIN_ERROR;

  useEffect(() => {
    const pendingEmail = readPendingPaidEmail();
    if (pendingEmail) {
      setEmail(pendingEmail);
      setMasked(maskEmail(pendingEmail));
      return;
    }
    if (emailFromUrl && emailFromUrl.includes("@")) {
      setEmail(emailFromUrl);
      setMasked(maskEmail(emailFromUrl));
      return;
    }
    if (emailHint) {
      setMasked(emailHint);
    }
  }, [emailHint, emailFromUrl]);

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
    if ((!email && (!sessionId || !signupToken)) || cooldown > 0) return;
    setError(null);
    setResendSuccess(false);

    startTransition(async () => {
      const result = email
        ? await resendPaidConfirmation(email)
        : await resendPaidConfirmationFromCheckout(sessionId!, signupToken!);
      if (result.error) {
        setError(result.error);
        return;
      }
      setResendSuccess(true);
      setCooldown(COOLDOWN_SECONDS);
    });
  }, [cooldown, email, sessionId, signupToken, startTransition]);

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
        {email || (sessionId && signupToken) ? (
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
        ) : null}
        <div className={styles.linkRow}>
          <Link href="/login" className={styles.link}>
            Go to sign in
          </Link>
          <Link href="/forgot-password" className={styles.link}>
            Forgot your password?
          </Link>
        </div>
      </div>
    </div>
  );
}
