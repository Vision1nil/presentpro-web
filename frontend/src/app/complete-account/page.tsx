'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Footer } from '@/components/site/Footer';
import { Topbar } from '@/components/site/Topbar';
import { Button } from '@/components/ui/button';
import { Input, Label } from '@/components/ui/Input';
import {
  completeSignupFromCheckout,
  getCheckoutIntent,
} from '@/lib/services/api';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type { CheckoutIntentResponse } from '@/lib/types/billing';
import styles from '../auth.module.css';

const planLabels: Record<string, string> = {
  base_monthly: 'Base Monthly',
  base_annual: 'Base Annual',
  premium_monthly: 'Premium Monthly',
  premium_annual: 'Premium Annual',
  lifetime: 'Lifetime',
};

export default function CompleteAccountPage() {
  const router = useRouter();
  const [sessionId, setSessionId] = useState('');
  const [queryReady, setQueryReady] = useState(false);

  const [intent, setIntent] = useState<CheckoutIntentResponse | null>(null);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const planLabel = useMemo(() => {
    if (!intent?.planCode) return 'your selected plan';
    return planLabels[intent.planCode] ?? intent.planCode;
  }, [intent?.planCode]);

  useEffect(() => {
    const querySessionId = new URLSearchParams(window.location.search).get('session_id') ?? '';
    setSessionId(querySessionId);
    setQueryReady(true);
  }, []);

  useEffect(() => {
    if (!queryReady) {
      return;
    }

    if (!sessionId) {
      setError('Missing checkout session. Please start again from pricing.');
      setLoading(false);
      return;
    }

    void getCheckoutIntent(sessionId)
      .then((data) => {
        setIntent(data);
        setEmail(data.email ?? '');
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load checkout details');
      })
      .finally(() => {
        setLoading(false);
      });
  }, [queryReady, sessionId]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!sessionId || !intent) {
      setError('Invalid checkout session. Please start again from pricing.');
      return;
    }

    const formData = new FormData(event.currentTarget);
    const normalizedEmail = email.trim().toLowerCase();
    const firstName = String(formData.get('firstName') ?? '').trim();
    const lastName = String(formData.get('lastName') ?? '').trim();
    const dateOfBirth = String(formData.get('dateOfBirth') ?? '').trim();
    const password = String(formData.get('password') ?? '');
    const confirmPassword = String(formData.get('confirmPassword') ?? '');

    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (!firstName || !lastName) {
      setError('Please enter your first and last name.');
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) {
      setError('Please enter your date of birth.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const result = await completeSignupFromCheckout({
        sessionId,
        email: normalizedEmail,
        firstName,
        lastName,
        dateOfBirth,
        password,
      });

      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        router.push('/login?success=Account created. Please sign in.&next=/app');
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: result.email,
        password,
      });

      if (signInError) {
        router.push('/login?success=Account created. Please sign in.&next=/app');
        return;
      }

      router.push('/app');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete account setup');
      setSubmitting(false);
    }
  };

  return (
    <div className="pp-grid-bg">
      <Topbar
        right={
          <Link href="/login" style={{ fontWeight: 650 }}>
            Sign in
          </Link>
        }
      />
      <main className="pp-container">
        <div className={styles.wrap}>
          <section className={styles.panel} aria-label="Complete account setup">
            <div className={styles.header}>
              <h1 className={styles.title}>Complete your account</h1>
              <p className={styles.subtitle}>
                Payment received for {planLabel}. Finish account setup to access the app.
              </p>
              {error ? <div className={styles.bannerError}>{error}</div> : null}
            </div>

            <div className={styles.body}>
              {loading ? (
                <div className={styles.note}>Loading checkout details...</div>
              ) : !intent ? (
                <div className={styles.note}>
                  This checkout session is not available.{' '}
                  <Link href="/pricing" style={{ fontWeight: 650 }}>
                    Return to pricing
                  </Link>
                  .
                </div>
              ) : (
                <form className={styles.form} onSubmit={handleSubmit}>
                  <div className={styles.row}>
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      required
                    />
                  </div>
                  <div className={styles.row}>
                    <Label htmlFor="firstName">First Name</Label>
                    <Input id="firstName" name="firstName" autoComplete="given-name" required />
                  </div>
                  <div className={styles.row}>
                    <Label htmlFor="lastName">Last Name</Label>
                    <Input id="lastName" name="lastName" autoComplete="family-name" required />
                  </div>
                  <div className={styles.row}>
                    <Label htmlFor="dateOfBirth">Date of Birth</Label>
                    <Input
                      id="dateOfBirth"
                      name="dateOfBirth"
                      type="date"
                      autoComplete="bday"
                      required
                    />
                  </div>
                  <div className={styles.row}>
                    <Label htmlFor="password">Password</Label>
                    <Input
                      id="password"
                      name="password"
                      type="password"
                      autoComplete="new-password"
                      placeholder="At least 8 characters"
                      minLength={8}
                      required
                    />
                  </div>
                  <div className={styles.row}>
                    <Label htmlFor="confirmPassword">Confirm Password</Label>
                    <Input
                      id="confirmPassword"
                      name="confirmPassword"
                      type="password"
                      autoComplete="new-password"
                      minLength={8}
                      required
                    />
                  </div>
                  <div className={styles.actions}>
                    <Button type="submit" size="lg" disabled={submitting}>
                      {submitting ? 'Creating account...' : 'Create account'}
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
