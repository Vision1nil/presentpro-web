"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { GoogleOAuthButton } from "@/components/auth/GoogleOAuthButton";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { TermsModal } from "@/components/ui/terms-modal";
import { savePendingDemoEmailState } from "@/lib/auth/demoPendingEmailStorage";
import { readDemoWizardState } from "@/lib/demo/wizardStorage";
import { getBillingStatus } from "@/lib/services/api";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isNextRedirectError } from "@/lib/utils/isNextRedirectError";
import { continueDemoAuth } from "./actions";
import styles from "./auth.module.css";

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_HINT = "Password must include uppercase, lowercase, and a number.";

function nextDemoPath(raw: string | null): string {
  if (!raw) return "/demo/review";
  return raw.startsWith("/demo") ? raw : "/demo/review";
}

export function DemoAuthClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [termsError, setTermsError] = useState(false);

  const nextPath = nextDemoPath(searchParams.get("next"));

  const routeForSignedInUser = useCallback(async () => {
    try {
      const billing = await getBillingStatus();
      if (billing.entitlement.isActive) {
        router.replace("/app");
        return;
      }
    } catch {
      // If billing status is temporarily unavailable, prefer routing into demo.
    }
    router.replace(nextPath);
  }, [nextPath, router]);

  useEffect(() => {
    let active = true;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const check = async () => {
      const { data } = await supabase.auth.getUser();
      if (!active || !data.user) return;
      // Don't auto-redirect unverified users — let them re-sign-up or verify
      const isVerified = Boolean(
        data.user.email_confirmed_at ?? data.user.confirmed_at
      );
      if (!isVerified) return;
      await routeForSignedInUser();
    };

    void check();
    return () => {
      active = false;
    };
  }, [routeForSignedInUser]);

  const onSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setTermsError(false);

    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim().toLowerCase();
    const password = String(form.get("password") ?? "");

    if (!email) {
      setError("Enter a valid email.");
      return;
    }
    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(`Password must be at least ${PASSWORD_MIN_LENGTH} characters.`);
      return;
    }
    if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      setError(PASSWORD_HINT);
      return;
    }
    if (!acceptedTerms) {
      setTermsError(true);
      setError("You must accept the Terms and Privacy Policy to continue.");
      return;
    }

    startTransition(async () => {
      try {
        const result = await continueDemoAuth(form);
        if (result?.error) {
          setError(result.error);
          return;
        }
        if (result?.pendingEmail) {
          savePendingDemoEmailState({
            email: result.pendingEmail,
            nextPath: result.nextPath ?? nextPath,
            resendToken: result.pendingResendToken,
          });
          router.push("/demo/check-email");
          return;
        }
        if (result?.notice) {
          setNotice(result.notice);
        }
      } catch (error) {
        if (isNextRedirectError(error)) {
          throw error;
        }
        setError("Unable to continue right now. Please try again.");
      }
    });
  };

  const validateTermsBeforeGoogle = () => {
    if (acceptedTerms) {
      setTermsError(false);
      return null;
    }

    setTermsError(true);
    setShowTermsModal(true);
    return "You must accept the Terms and Privacy Policy to continue.";
  };

  return (
    <>
      <div className={styles.panel}>
        <div className={styles.topRow}>
          <p className={styles.kicker}>Create demo account</p>
          <Link className={styles.signInLink} href={`/login?next=${encodeURIComponent(nextPath)}`}>
            Already have an account? Sign in
          </Link>
        </div>

        {error ? <p className={styles.error}>{error}</p> : null}
        {notice ? <p className={styles.notice}>{notice}</p> : null}

        <form className={styles.form} onSubmit={onSubmit}>
          <input type="hidden" name="next" value={nextPath} />
          <input
            type="hidden"
            name="wizardState"
            value={JSON.stringify(readDemoWizardState())}
          />
          <div className={styles.row}>
            <Label htmlFor="demo-auth-email">Email</Label>
            <Input
              id="demo-auth-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@company.com"
              required
            />
          </div>
          <div className={styles.row}>
            <Label htmlFor="demo-auth-password">Password</Label>
            <PasswordInput
              id="demo-auth-password"
              name="password"
              autoComplete="new-password"
              placeholder="At least 8 characters"
              required
            />
            <p className={styles.muted}>{PASSWORD_HINT}</p>
          </div>

          <label className={`${styles.checkbox} ${termsError ? styles.checkboxError : ""}`}>
            <input
              name="acceptedTerms"
              type="checkbox"
              checked={acceptedTerms}
              onChange={(event) => {
                setAcceptedTerms(event.target.checked);
                if (event.target.checked) {
                  setTermsError(false);
                }
              }}
            />
            <span>
              I agree to the{" "}
              <button
                type="button"
                className={styles.termsLink}
                onClick={() => setShowTermsModal(true)}
              >
                Terms and Privacy Policy
              </button>
              .
            </span>
          </label>

          <div className={styles.actions}>
            <GoogleOAuthButton
              flow="demo"
              nextPath={nextPath}
              disabled={isPending}
              beforeStart={validateTermsBeforeGoogle}
              onError={setError}
            />
            <Button type="submit" size="lg" disabled={isPending}>
              {isPending ? "Checking..." : "Create account and continue"}
            </Button>
            <p className={styles.muted}>
              Start with a quick demo session, then unlock the full practice flow after your first round of feedback.
            </p>
            <Link href="/forgot-password" className={styles.forgotLink}>
              Forgot your password?
            </Link>
          </div>
        </form>
      </div>

      <TermsModal
        isVisible={showTermsModal}
        onDismiss={() => setShowTermsModal(false)}
      />
    </>
  );
}
