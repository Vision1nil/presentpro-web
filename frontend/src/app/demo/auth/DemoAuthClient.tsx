"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/Input";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { getBillingStatus } from "@/lib/services/api";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import styles from "./auth.module.css";

const PASSWORD_MIN_LENGTH = 8;

function isExistingAccountError(message: string | null | undefined): boolean {
  if (!message) return false;
  const normalized = message.toLowerCase();
  return (
    normalized.includes("already registered") ||
    normalized.includes("already been registered") ||
    normalized.includes("user already registered") ||
    normalized.includes("already exists")
  );
}

function nextDemoPath(raw: string | null): string {
  if (!raw) return "/demo/session";
  return raw.startsWith("/demo") ? raw : "/demo/session";
}

export function DemoAuthClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [acceptedTerms, setAcceptedTerms] = useState(false);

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
    if (!acceptedTerms) {
      setError("You must accept the Terms and Privacy Policy to continue.");
      return;
    }

    startTransition(async () => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        setError("Supabase is not configured.");
        return;
      }

      const acceptedAt = new Date().toISOString();
      const signUpResult = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            demo_signup: true,
            terms_privacy_accepted_at: acceptedAt,
          },
        },
      });

      if (signUpResult.error && isExistingAccountError(signUpResult.error.message)) {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
        if (signInError) {
          setError("That email already has an account. Use the same password to continue, or sign in instead.");
          return;
        }
        await routeForSignedInUser();
        return;
      }

      if (signUpResult.error) {
        setError(signUpResult.error.message || "Unable to create account.");
        return;
      }

      if (!signUpResult.data.session) {
        const retry = await supabase.auth.signInWithPassword({ email, password });
        if (retry.error) {
          setNotice("Account created. Sign in once email verification completes.");
          return;
        }
      }

      await routeForSignedInUser();
    });
  };

  return (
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
        </div>

        <label className={styles.checkbox}>
          <input
            type="checkbox"
            checked={acceptedTerms}
            onChange={(event) => setAcceptedTerms(event.target.checked)}
          />
          <span>
            I agree to the <Link href="/terms">Terms and Privacy Policy</Link>.
          </span>
        </label>

        <div className={styles.actions}>
          <Button type="submit" size="lg" disabled={isPending}>
            {isPending ? "Checking..." : "Create account and continue"}
          </Button>
          <p className={styles.muted}>
            Start with a quick demo session, then unlock the full practice flow after your first round of feedback.
          </p>
        </div>
      </form>
    </div>
  );
}
