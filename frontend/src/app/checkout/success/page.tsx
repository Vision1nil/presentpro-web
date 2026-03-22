'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Topbar } from '@/components/site/Topbar';
import { Footer } from '@/components/site/Footer';
import { getAuthenticatedCheckoutResult, getCheckoutResult } from '@/lib/services/api';
import authStyles from '../../auth.module.css';
import localStyles from './checkout-success.module.css';

const POLL_INTERVAL_MS = 2000;
const MAX_POLL_DURATION_MS = 120_000; // 2 minutes

export default function CheckoutSuccessPage() {
  const [status, setStatus] = useState<'polling' | 'redirecting' | 'timeout' | 'error'>('polling');
  const [errorMessage, setErrorMessage] = useState('');
  const startTime = useRef(Date.now());
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('session_id') ?? '';
    const signupToken = params.get('st') ?? '';

    if (!sessionId) {
      setStatus('error');
      setErrorMessage('Missing checkout information. Please start again from pricing.');
      return;
    }

    let cancelled = false;

    async function poll() {
      if (cancelled) return;

      if (Date.now() - startTime.current > MAX_POLL_DURATION_MS) {
        setStatus('timeout');
        return;
      }

      try {
        const result = signupToken
          ? await getCheckoutResult(sessionId, signupToken)
          : await getAuthenticatedCheckoutResult(sessionId);

        if (cancelled) return;

        if (result.ready && result.redirectUrl) {
          setStatus('redirecting');
          window.location.href = result.redirectUrl;
          return;
        }

        if (result.ready && !result.redirectUrl) {
          // Provisioned but no explicit redirect - fallback by flow.
          setStatus('redirecting');
          window.location.href = signupToken
            ? '/login?success=Account+created.+Please+sign+in.'
            : '/app';
          return;
        }

        // Not ready yet, poll again
        timerRef.current = setTimeout(poll, POLL_INTERVAL_MS);
      } catch (err) {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Something went wrong';
        // Token expired or invalid - show error
        if (signupToken && (msg.includes('expired') || msg.includes('Invalid token'))) {
          setStatus('error');
          setErrorMessage('Your session has expired. Please sign in to access your account.');
          return;
        }
        // Other transient errors - keep polling
        timerRef.current = setTimeout(poll, POLL_INTERVAL_MS);
      }
    }

    poll();

    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return (
    <div className="pp-grid-bg">
      <Topbar />
      <main className="pp-container">
        <div className={authStyles.wrap}>
          <section className={authStyles.panel} aria-label="Checkout complete">
            <div className={authStyles.header}>
              <h1 className={authStyles.title}>
                {status === 'redirecting'
                  ? 'Signing you in...'
                  : status === 'polling'
                    ? 'Setting up your account...'
                    : 'Almost there'}
              </h1>
              <p className={authStyles.subtitle}>
                {status === 'polling' && 'Payment received! We\'re creating your account. This usually takes a few seconds.'}
                {status === 'redirecting' && 'You\'ll be redirected to the app momentarily.'}
                {status === 'timeout' && 'Account setup is taking longer than expected.'}
                {status === 'error' && errorMessage}
              </p>
            </div>

            <div className={authStyles.body}>
              {(status === 'polling' || status === 'redirecting') && (
                <div className={authStyles.note} style={{ textAlign: 'center' }}>
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    className={localStyles.spinner}
                  >
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" fill="none" strokeDasharray="31.4 31.4" strokeLinecap="round" />
                  </svg>
                  Please wait...
                </div>
              )}

              {status === 'timeout' && (
                <div className={authStyles.note}>
                  Please try{' '}
                  <Link href="/login" prefetch={false} style={{ fontWeight: 650 }}>
                    signing in
                  </Link>{' '}
                  with the email and password you used during signup. If your account isn&apos;t ready yet, please wait a moment and try again.
                </div>
              )}

              {status === 'error' && (
                <div className={authStyles.note}>
                  <Link href="/login" prefetch={false} style={{ fontWeight: 650 }}>
                    Go to sign in
                  </Link>
                  {' | '}
                  <Link href="/pricing" style={{ fontWeight: 650 }}>
                    Return to pricing
                  </Link>
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
