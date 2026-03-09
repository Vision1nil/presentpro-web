'use client';

import { useState } from 'react';
import { Footer } from '@/components/site/Footer';
import { Topbar } from '@/components/site/Topbar';
import { AnimatedGridPattern } from '@/components/ui/animated-grid-pattern';
import { ButtonLink } from '@/components/ui/button-link';
import { Input, Label } from '@/components/ui/Input';
import { submitPublicContact } from '@/lib/services/api';
import type { ContactPageContext, ContactTopic } from '@/lib/types/contact';
import styles from './contact.module.css';

const topicOptions: Array<{ value: ContactTopic; label: string }> = [
  { value: 'feedback', label: 'Feedback' },
  { value: 'recommendation', label: 'Recommendation' },
  { value: 'question', label: 'Question' },
  { value: 'support', label: 'Support' },
  { value: 'bug_report', label: 'Bug report' },
  { value: 'billing', label: 'Billing' },
  { value: 'partnership', label: 'Partnership' },
  { value: 'other', label: 'Other' },
];

const pageOptions: Array<{ value: ContactPageContext; label: string }> = [
  { value: 'landing', label: 'Landing page' },
  { value: 'pricing', label: 'Pricing page' },
  { value: 'signup', label: 'Signup flow' },
  { value: 'login', label: 'Login flow' },
  { value: 'other', label: 'Other' },
];

export default function ContactPageClient() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState<ContactTopic>('feedback');
  const [pageContext, setPageContext] = useState<ContactPageContext>('other');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedMessage = message.trim();

    if (!normalizedName || !normalizedEmail || !normalizedMessage) {
      setErrorMessage('Name, email, and message are required.');
      return;
    }

    setSubmitting(true);

    try {
      await submitPublicContact({
        name: normalizedName,
        email: normalizedEmail,
        topic,
        pageContext,
        subject: subject.trim() || undefined,
        message: normalizedMessage,
        source: 'public_contact_page',
      });
      setSubmitted(true);
      setName('');
      setEmail('');
      setTopic('feedback');
      setPageContext('other');
      setSubject('');
      setMessage('');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Failed to submit contact form');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="pp-grid-bg">
      <Topbar
        right={
          <ButtonLink href="/login" size="sm" prefetch={false}>
            Sign in
          </ButtonLink>
        }
      />

      <main className="pp-container">
        <div className={styles.wrapWithGrid}>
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

          <section className={`${styles.panel} ${styles.panelLayer}`} aria-label="Contact form">
            <header className={styles.header}>
              <h1 className={styles.title}>Contact us</h1>
              <p className={styles.subtitle}>
                Send feedback, recommendations, questions, or support requests. The more specific you are, the faster we can act on it.
              </p>
            </header>

            {submitted ? (
              <div className={styles.successBanner} role="status">
                Thanks. Your message has been submitted.
              </div>
            ) : null}

            {errorMessage ? (
              <div className={styles.errorBanner} role="alert">
                {errorMessage}
              </div>
            ) : null}

            <form className={styles.form} onSubmit={handleSubmit}>
              <div className={styles.row}>
                <Label htmlFor="contact-name">
                  Name<span className={styles.requiredMark} aria-hidden="true">*</span>
                </Label>
                <Input
                  id="contact-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  maxLength={120}
                  required
                />
              </div>

              <div className={styles.row}>
                <Label htmlFor="contact-email">
                  Email<span className={styles.requiredMark} aria-hidden="true">*</span>
                </Label>
                <Input
                  id="contact-email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  type="email"
                  autoComplete="email"
                  maxLength={320}
                  required
                />
              </div>

              <div className={styles.row}>
                <Label htmlFor="contact-topic">
                  What are you reaching out about?<span className={styles.requiredMark} aria-hidden="true">*</span>
                </Label>
                <select
                  id="contact-topic"
                  className={styles.select}
                  value={topic}
                  onChange={(event) => setTopic(event.target.value as ContactTopic)}
                  required
                >
                  {topicOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.row}>
                <Label htmlFor="contact-page-context">Which page/area is this about?</Label>
                <select
                  id="contact-page-context"
                  className={styles.select}
                  value={pageContext}
                  onChange={(event) => setPageContext(event.target.value as ContactPageContext)}
                >
                  {pageOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className={styles.row}>
                <Label htmlFor="contact-subject">Subject</Label>
                <Input
                  id="contact-subject"
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  maxLength={160}
                  placeholder="Short summary"
                />
              </div>

              <div className={styles.row}>
                <Label htmlFor="contact-message">
                  Message<span className={styles.requiredMark} aria-hidden="true">*</span>
                </Label>
                <textarea
                  id="contact-message"
                  className={styles.textarea}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  maxLength={5000}
                  required
                />
              </div>

              <div className={styles.actions}>
                <button type="submit" className={styles.submitButton} disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Send message'}
                </button>
              </div>
            </form>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
