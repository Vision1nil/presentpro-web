'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { Footer } from '@/components/site/Footer';
import { Topbar } from '@/components/site/Topbar';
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

function isContactTopic(value: string | null): value is ContactTopic {
  return !!value && topicOptions.some((option) => option.value === value);
}

export default function ContactPageClient() {
  const searchParams = useSearchParams();
  const topicParam = searchParams.get('topic');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic, setTopic] = useState<ContactTopic>(() =>
    isContactTopic(topicParam) ? topicParam : 'feedback'
  );
  const [pageContext, setPageContext] = useState<ContactPageContext>('other');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const nextTopic = searchParams.get('topic');
    if (isContactTopic(nextTopic)) {
      setTopic(nextTopic);
    }
  }, [searchParams]);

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
    <div className={styles.page}>
      <Topbar
        right={
          <ButtonLink href="/login" size="sm" prefetch={false}>
            Sign in
          </ButtonLink>
        }
      />

      <main className="pp-container">
        <section className={styles.hero} aria-label="Contact PresentPro">
          <div className={styles.layout}>
            <aside className={styles.servicePanel}>
              <div className={styles.serviceHeader}>
                <p className={styles.eyebrow}>Contact</p>
                <h1 className={styles.title}>Need an answer?</h1>
                <p className={styles.lede}>
                  Feedback, billing question, bug report, or partnership note. Use this page when you need a direct response tied to a specific flow, screen, or account issue.
                </p>
              </div>

              <div className={styles.responseCard}>
                <p className={styles.responseLabel}>Response window</p>
                <p className={styles.responseText}>We usually reply within 3-5 business days.</p>
              </div>

              <div className={styles.serviceNotes}>
                <section className={styles.noteBlock} aria-labelledby="contact-expectations">
                  <h2 id="contact-expectations" className={styles.noteTitle}>
                    What to expect
                  </h2>
                  <ul className={styles.noteList}>
                    <li>A short reply that addresses the issue directly.</li>
                    <li>Follow-up questions only when we need missing context.</li>
                    <li>Clear next steps if the issue belongs in billing, support, or product feedback.</li>
                  </ul>
                </section>

                <section className={styles.noteBlock} aria-labelledby="contact-helpful-details">
                  <h2 id="contact-helpful-details" className={styles.noteTitle}>
                    Helpful details
                  </h2>
                  <ul className={styles.noteList}>
                    <li>Tell us which page you were on and what you expected to happen.</li>
                    <li>For bugs, include the device or browser if you have it.</li>
                    <li>For billing, include the email tied to the purchase.</li>
                  </ul>
                </section>
              </div>
            </aside>

            <section className={styles.formPanel} aria-label="Contact form">
              <header className={styles.formHeader}>
                <p className={styles.formEyebrow}>Send a note</p>
                <h2 className={styles.formTitle}>We love to connect. Anything is welcome.</h2>
                <p className={styles.formSubtitle}>
                  The more specific the message, the easier it is to route quickly.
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
                <div className={styles.fieldGrid}>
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
                </div>

                <div className={styles.fieldGrid}>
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
                    <Label htmlFor="contact-page-context">Which page or area is this about?</Label>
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
                </div>

                <div className={styles.row}>
                  <Label htmlFor="contact-subject">Subject</Label>
                  <Input
                    id="contact-subject"
                    value={subject}
                    onChange={(event) => setSubject(event.target.value)}
                    maxLength={160}
                    placeholder="Short summary so we can triage faster"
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
                    placeholder="Include the issue, what you expected, and any deadline we should know about."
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
        </section>
      </main>

      <Footer className={styles.footer} />
    </div>
  );
}
