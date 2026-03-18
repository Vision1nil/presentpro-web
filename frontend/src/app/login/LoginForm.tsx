"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { GoogleOAuthButton } from '@/components/auth/GoogleOAuthButton';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { validateSupabaseClientEnv } from '@/lib/supabase/config';
import { isNextRedirectError } from '@/lib/utils/isNextRedirectError';
import styles from '../auth.module.css';
import { login } from './actions';

export function LoginForm() {
  const searchParams = useSearchParams();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const envCheck = validateSupabaseClientEnv();
  const errorQuery = searchParams.get('error');
  const successQuery = searchParams.get('success');
  const loggedOutQuery = searchParams.get('logged_out') === '1';
  const next = searchParams.get('next') || '/demo';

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
        <Button type="submit" size="lg" disabled={isSubmitting}>
          {isSubmitting ? 'Signing in...' : 'Sign in'}
        </Button>
        <Link href="/forgot-password" style={{ fontWeight: 650, fontSize: '0.9rem', color: 'var(--pp-text-muted)' }}>
          Forgot your password?
        </Link>
        <Link href="/demo" style={{ fontWeight: 650 }}>
          New here? Try PresentPro →
        </Link>
      </div>
    </form>
  );
}
