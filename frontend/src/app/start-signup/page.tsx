'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Topbar } from '@/components/site/Topbar';
import { Footer } from '@/components/site/Footer';
import { AnimatedGridPattern } from '@/components/ui/animated-grid-pattern';
import { Button } from '@/components/ui/button';
import { ButtonLink } from '@/components/ui/button-link';
import { Input, Label } from '@/components/ui/Input';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { TermsModal } from '@/components/ui/terms-modal';
import { WaitlistButtonLink } from '@/components/waitlist/WaitlistButtonLink';
import { isSignupsAndBillingEnabled } from '@/lib/featureFlags';
import { startSignupCheckout } from '@/lib/services/api';
import type { PlanCode } from '@/lib/types/billing';
import styles from '../auth.module.css';

const planLabels: Record<string, string> = {
  base_monthly: 'Base Monthly',
  base_annual: 'Base Annual',
  premium_monthly: 'Premium Monthly',
  premium_annual: 'Premium Annual',
  lifetime: 'Lifetime',
};

const validPlanCodes = new Set([
  'base_monthly',
  'base_annual',
  'premium_monthly',
  'premium_annual',
  'lifetime',
]);

export default function StartSignupPage() {
  const signupsAndBillingEnabled = isSignupsAndBillingEnabled();
  const [planCode, setPlanCode] = useState('');
  const [queryReady, setQueryReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [acceptedLegal, setAcceptedLegal] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const planLabel = useMemo(() => {
    if (!planCode) return '';
    return planLabels[planCode] ?? planCode;
  }, [planCode]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const plan = params.get('plan') ?? '';
    setPlanCode(plan);
    setQueryReady(true);
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!planCode || !validPlanCodes.has(planCode)) {
      setError('Invalid plan selected. Please go back to pricing and choose a plan.');
      return;
    }

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get('email') ?? '').trim().toLowerCase();
    const firstName = String(formData.get('firstName') ?? '').trim();
    const lastName = String(formData.get('lastName') ?? '').trim();
    const dateOfBirth = String(formData.get('dateOfBirth') ?? '').trim();
    const password = String(formData.get('password') ?? '');
    const confirmPassword = String(formData.get('confirmPassword') ?? '');

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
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

    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    if (!acceptedLegal) {
      setError('Please accept the Terms and Privacy Policy to continue.');
      return;
    }

    setSubmitting(true);

    try {
      const { url } = await startSignupCheckout({
        planCode: planCode as PlanCode,
        email,
        firstName,
        lastName,
        dateOfBirth,
        password,
        acceptedLegal: true,
      });
      window.location.href = url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start checkout. Please try again.');
      setSubmitting(false);
    }
  };

  const invalidPlan = queryReady && (!planCode || !validPlanCodes.has(planCode));
  const selectedPlanForWaitlist = validPlanCodes.has(planCode)
    ? (planCode as Exclude<PlanCode, 'none'>)
    : undefined;

  if (!signupsAndBillingEnabled) {
    return (
      <div className="pp-grid-bg">
        <Topbar
          links={[
            { href: '/terms', label: 'Terms' },
            { href: '/pricing', label: 'Pricing' },
            { href: '/contact', label: 'Contact' },
          ]}
          right={
            <ButtonLink href="/login" size="sm" prefetch={false}>
              Sign in
            </ButtonLink>
          }
        />
        <main className="pp-container">
          <div className={`${styles.wrap} ${styles.wrapWithGrid}`}>
            <div className={styles.gridBackdrop} aria-hidden>
              <AnimatedGridPattern
                numSquares={30}
                maxOpacity={0.08}
                duration={3}
                repeatDelay={1}
                className={styles.gridPattern}
              />
              <div className={styles.gridGlow} />
            </div>

            <section className={`${styles.panel} ${styles.panelLayer}`} aria-label="Signup paused">
              <div className={styles.header}>
                <h1 className={styles.title}>Signup is paused</h1>
                <p className={styles.subtitle}>
                  Private beta is active right now. Join the waitlist and we&apos;ll notify you when signup opens.
                </p>
              </div>

              <div className={styles.body}>
                <div className={styles.actions}>
                  <WaitlistButtonLink source="start_signup_page" selectedPlanCode={selectedPlanForWaitlist}>
                    Join waitlist
                  </WaitlistButtonLink>
                </div>
                <p className={styles.note}>
                  Return to{' '}
                  <Link href="/pricing" style={{ fontWeight: 650 }}>
                    pricing
                  </Link>{' '}
                  or{' '}
                  <Link href="/login" style={{ fontWeight: 650 }}>
                    sign in
                  </Link>
                  .
                </p>
              </div>
            </section>
          </div>
        </main>
        <Footer className={styles.footerOffset} />
      </div>
    );
  }

  return (
    <div className="pp-grid-bg">
      <Topbar
        links={[
          { href: '/terms', label: 'Terms' },
          { href: '/pricing', label: 'Pricing' },
          { href: '/contact', label: 'Contact' },
        ]}
        right={
          <ButtonLink href="/login" size="sm" prefetch={false}>
            Sign in
          </ButtonLink>
        }
      />
      <main className="pp-container">
        <div className={`${styles.wrap} ${styles.wrapWithGrid}`}>
          <div className={styles.gridBackdrop} aria-hidden>
            <AnimatedGridPattern
              numSquares={30}
              maxOpacity={0.08}
              duration={3}
              repeatDelay={1}
              className={styles.gridPattern}
            />
            <div className={styles.gridGlow} />
          </div>

          <section className={`${styles.panel} ${styles.panelLayer}`} aria-label="Create your account">
            <div className={styles.header}>
              <h1 className={styles.title}>Create your account</h1>
              <p className={styles.subtitle}>
                {planLabel
                  ? `You selected the ${planLabel} plan. Fill in your details to continue to payment.`
                  : 'Fill in your details to get started.'}
              </p>
              {error ? <div className={styles.bannerError}>{error}</div> : null}
            </div>

            <div className={styles.body}>
              {!queryReady ? (
                <div className={styles.note}>Loading...</div>
              ) : invalidPlan ? (
                <div className={styles.note}>
                  No plan selected.{' '}
                  <Link href="/pricing" style={{ fontWeight: 650 }}>
                    Return to pricing
                  </Link>{' '}
                  to choose a plan.
                </div>
              ) : (
                <form className={styles.form} onSubmit={handleSubmit}>
                  <div className={styles.row}>
                    <Label htmlFor="email">
                      Email<span className={styles.requiredMark} aria-hidden="true">*</span>
                    </Label>
                    <Input
                      id="email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                    />
                  </div>
                  <div className={styles.row}>
                    <Label htmlFor="firstName">
                      First Name<span className={styles.requiredMark} aria-hidden="true">*</span>
                    </Label>
                    <Input id="firstName" name="firstName" autoComplete="given-name" required />
                  </div>
                  <div className={styles.row}>
                    <Label htmlFor="lastName">
                      Last Name<span className={styles.requiredMark} aria-hidden="true">*</span>
                    </Label>
                    <Input id="lastName" name="lastName" autoComplete="family-name" required />
                  </div>
                  <div className={styles.row}>
                    <Label htmlFor="dateOfBirth">
                      Date of Birth<span className={styles.requiredMark} aria-hidden="true">*</span>
                    </Label>
                    <Input
                      id="dateOfBirth"
                      name="dateOfBirth"
                      type="date"
                      autoComplete="bday"
                      required
                      className={styles.dateInput}
                    />
                  </div>
                  <div className={styles.row}>
                    <Label htmlFor="password">
                      Password<span className={styles.requiredMark} aria-hidden="true">*</span>
                    </Label>
                    <PasswordInput
                      id="password"
                      name="password"
                      placeholder="At least 8 characters"
                      minLength={8}
                      required
                    />
                  </div>
                  <div className={styles.row}>
                    <Label htmlFor="confirmPassword">
                      Confirm Password<span className={styles.requiredMark} aria-hidden="true">*</span>
                    </Label>
                    <PasswordInput
                      id="confirmPassword"
                      name="confirmPassword"
                      minLength={8}
                      required
                    />
                  </div>
                  <label className={styles.checkboxRow} htmlFor="acceptedLegal">
                    <input
                      id="acceptedLegal"
                      name="acceptedLegal"
                      type="checkbox"
                      checked={acceptedLegal}
                      onChange={(event) => setAcceptedLegal(event.target.checked)}
                      required
                    />
                    <span>
                      <span className={styles.requiredMark} aria-hidden="true">*</span>{' '}
                      I agree to the{' '}
                      <button
                        type="button"
                        className={styles.termsLink}
                        onClick={() => setShowTermsModal(true)}
                        style={{ fontWeight: 650 }}
                      >
                        Terms and Privacy Policy
                      </button>
                      , including product analytics via PostHog as described there.
                    </span>
                  </label>
                  <div className={styles.actions}>
                    <Button type="submit" size="lg" disabled={submitting || !acceptedLegal}>
                      {submitting ? 'Redirecting to payment...' : 'Continue to payment'}
                    </Button>
                  </div>
                  <p className={styles.note}>
                    Already have an account?{' '}
                    <Link href="/login" prefetch={false} style={{ fontWeight: 650 }}>
                      Sign in
                    </Link>
                  </p>
                </form>
              )}
            </div>
          </section>
        </div>
      </main>
      <Footer className={styles.footerOffset} />
      
      <TermsModal 
        isVisible={showTermsModal}
        onDismiss={() => setShowTermsModal(false)}
      />
    </div>
  );
}
