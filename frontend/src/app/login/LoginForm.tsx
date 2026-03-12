"use client";

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { WaitlistOpenButton } from '@/components/waitlist/WaitlistOpenButton';
import { validateSupabaseClientEnv } from '@/lib/supabase/config';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { isNextRedirectError } from '@/lib/utils/isNextRedirectError';
import styles from '../auth.module.css';
import { login } from './actions';

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [planRequiredState, setPlanRequiredState] = useState(false);

  const envCheck = validateSupabaseClientEnv();
  const errorQuery = searchParams.get('error');
  const successQuery = searchParams.get('success');
  const loggedOutQuery = searchParams.get('logged_out') === '1';
  const planRequired = searchParams.get('planRequired') === '1';
  const next = searchParams.get('next') || '/app';

  useEffect(() => {
    if (loggedOutQuery) return;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    let active = true;

    const redirectIfAuthenticated = async () => {
      const { data } = await supabase.auth.getSession();
      if (!active || !data.session?.access_token) return;
      router.replace(next.startsWith('/app') ? next : '/app');
    };

    void redirectIfAuthenticated();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active || !session?.access_token) return;
      router.replace(next.startsWith('/app') ? next : '/app');
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [loggedOutQuery, next, router]);

  useEffect(() => {
    if (errorQuery) setError(errorQuery);
    if (successQuery || loggedOutQuery) {
      setSuccess(successQuery || (loggedOutQuery ? "You've been signed out." : ''));
    }
    setPlanRequiredState(planRequired);
  }, [errorQuery, successQuery, loggedOutQuery, planRequired]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setPlanRequiredState(false);
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    
    try {
      // The login action redirects on success and returns structured errors for recoverable failures.
      const result = await login(formData);
      if (result?.error) {
        setError(result.error);
        setPlanRequiredState(Boolean(result.planRequired));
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
      {success ? (
        <div className={styles.bannerSuccess}>{success}</div>
      ) : null}
      {planRequiredState ? (
        <div className={styles.bannerPlanRequired}>
          <p>No active plan found. Access is currently invite-only during beta.</p>
          <WaitlistOpenButton className={styles.planRequiredLink} source="login_plan_required">
            Join waitlist
          </WaitlistOpenButton>
        </div>
      ) : null}
      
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
        <WaitlistOpenButton style={{ fontWeight: 650 }} source="login_form_footer">
          New here? Join waitlist →
        </WaitlistOpenButton>
      </div>
    </form>
  );
}
