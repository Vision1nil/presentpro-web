"use client";

import { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Input, Label } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { validateSupabaseClientEnv } from '@/lib/supabase/config';
import Link from 'next/link';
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
  const planRequired = searchParams.get('planRequired') === '1';
  const next = searchParams.get('next') || '/app';

  useEffect(() => {
    if (errorQuery) setError(errorQuery);
    if (successQuery || loggedOutQuery) {
      setSuccess(successQuery || (loggedOutQuery ? "You've been signed out." : ''));
    }
  }, [errorQuery, successQuery, loggedOutQuery]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setSuccess('');
    setIsSubmitting(true);

    const formData = new FormData(event.currentTarget);
    
    try {
      // The login action will redirect on success, so we don't need to handle the result
      await login(formData);
    } catch (err) {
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
      {planRequired ? (
        <div className={styles.bannerPlanRequired}>
          <p>No active plan found. Set up a plan before signing in.</p>
          <Link href="/pricing" className={styles.planRequiredLink}>
            Open pricing
          </Link>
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
        <Link href="/pricing" style={{ fontWeight: 650 }}>
          New here? Choose a plan →
        </Link>
      </div>
    </form>
  );
}
