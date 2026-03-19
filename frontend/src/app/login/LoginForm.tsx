"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { GoogleOAuthButton } from '@/components/auth/GoogleOAuthButton';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { resolvePostAuthPath } from '@/lib/auth/resolvePostAuthPath';
import { getBillingStatus } from '@/lib/services/api';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { validateSupabaseClientEnv } from '@/lib/supabase/config';
import { isNextRedirectError } from '@/lib/utils/isNextRedirectError';
import styles from '../auth.module.css';
import { login } from './actions';

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const envCheck = validateSupabaseClientEnv();
  const errorQuery = searchParams.get('error');
  const successQuery = searchParams.get('success');
  const loggedOutQuery = searchParams.get('logged_out') === '1';
  const next =
    searchParams.get("next") ||
    (searchParams.get("success") === "email_confirmed" ? "/demo/review" : "/demo");

  const successMessage =
    successQuery === "email_confirmed"
      ? "Your email is confirmed now. Login to start!"
      : successQuery === "password_updated"
        ? "Your password has been updated. Sign in with your new password."
        : successQuery;

  useEffect(() => {
    if (errorQuery) setError(errorQuery);
    if (successMessage || loggedOutQuery) {
      setSuccess(successMessage || (loggedOutQuery ? "You've been signed out." : ""));
    }
  }, [errorQuery, successMessage, loggedOutQuery]);

  useEffect(() => {
    if (loggedOutQuery) {
      return;
    }

    let active = true;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      return;
    }

    const redirectSignedInUser = async () => {
      const { data } = await supabase.auth.getUser();
      if (!active || !data.user) {
        return;
      }

      const isVerified = Boolean(data.user.email_confirmed_at ?? data.user.confirmed_at);
      if (!isVerified) {
        return;
      }

      let isPaid = false;
      try {
        const billing = await getBillingStatus();
        if (!active) {
          return;
        }
        isPaid = billing.entitlement.isActive;
      } catch {
        if (!active) {
          return;
        }
      }

      router.replace(resolvePostAuthPath({ isPaid, requestedPath: next }));
    };

    void redirectSignedInUser();

    return () => {
      active = false;
    };
  }, [loggedOutQuery, next, router]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    
    try {
      // The login action redirects on success and returns structured errors for recoverable failures.
      const result = await login(formData);
      if (result?.error) {
        setError(result.error);
        setIsSubmitting(false);
      }
    } catch (err) {
      if (isNextRedirectError(err)) {
        // Let Next.js handle redirect navigation from the server action.
        throw err;
      }
      // If redirect fails or there's an error, show a generic message
      setError('An unexpected error occurred. Please try again.');
      setIsSubmitting(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={handleSubmit}>
      <input type="hidden" name="next" value={next} />
      {!envCheck.ok ? (
        <div className={styles.bannerError}>{envCheck.reason}</div>
      ) : null}
      {error ? <div className={styles.bannerError}>{error}</div> : null}
      {(success || loggedOutQuery) ? (
        <div className={styles.bannerSuccess}>{success || "You've been signed out."}</div>
      ) : null}
      <GoogleOAuthButton
        flow="login"
        nextPath={next}
        disabled={!envCheck.ok || isSubmitting}
        onError={setError}
      />
      <div className={styles.row}>
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com"
          required
        />
      </div>
      <div className={styles.row}>
        <Label htmlFor="password">Password</Label>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          placeholder="••••••••••"
          required
        />
      </div>
      <div className={styles.actions}>
        <Button type="submit" size="lg" disabled={isSubmitting} className={styles.submitButton}>
          {isSubmitting ? 'Signing in...' : 'Sign in'}
        </Button>
        <div className={styles.actionLinks}>
          <Link href="/demo" className={styles.secondaryLink}>
            New here? Try PresentPro →
          </Link>
          <Link href="/forgot-password" className={styles.secondaryLinkMuted}>
            Forgot your password?
          </Link>
        </div>
      </div>
    </form>
  );
}
