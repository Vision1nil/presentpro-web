"use client";

import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Input, Label } from "@/components/ui/Input";
import { submitWaitlistEntry } from "@/lib/services/api";
import type { PlanCode } from "@/lib/types/billing";
import styles from "./WaitlistModal.module.css";

type WaitlistPlanCode = Exclude<PlanCode, "none">;

const planDisplayName: Record<WaitlistPlanCode, string> = {
  base_monthly: "Base Monthly",
  base_annual: "Base Annual",
  premium_monthly: "Premium Monthly",
  premium_annual: "Premium Annual",
  lifetime: "Lifetime",
};

export interface WaitlistModalPrefill {
  source?: string;
  selectedPlanCode?: WaitlistPlanCode;
  email?: string;
}

export interface WaitlistModalProps {
  isVisible: boolean;
  onDismiss: () => void;
  prefill?: WaitlistModalPrefill | null;
}

export function WaitlistModal({ isVisible, onDismiss, prefill }: WaitlistModalProps) {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [intendedUse, setIntendedUse] = useState("");
  const [comments, setComments] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const selectedPlanLabel = useMemo(() => {
    if (!prefill?.selectedPlanCode) return null;
    return planDisplayName[prefill.selectedPlanCode] ?? prefill.selectedPlanCode;
  }, [prefill?.selectedPlanCode]);

  useEffect(() => {
    if (!isVisible) return;

    if (prefill?.email) {
      setEmail(prefill.email);
    }

    const scrollY = window.scrollY;
    const { body, documentElement } = document;
    const previousBodyStyles = {
      overflow: body.style.overflow,
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      paddingRight: body.style.paddingRight,
    };
    const previousHtmlStyles = {
      overflow: documentElement.style.overflow,
      scrollBehavior: documentElement.style.scrollBehavior,
    };

    const scrollbarWidth = window.innerWidth - documentElement.clientWidth;
    body.style.overflow = "hidden";
    body.style.position = "fixed";
    body.style.top = `-${scrollY}px`;
    body.style.left = "0";
    body.style.right = "0";
    body.style.width = "100%";
    if (scrollbarWidth > 0) {
      body.style.paddingRight = `${scrollbarWidth}px`;
    }
    documentElement.style.overflow = "hidden";

    return () => {
      body.style.overflow = previousBodyStyles.overflow;
      body.style.position = previousBodyStyles.position;
      body.style.top = previousBodyStyles.top;
      body.style.left = previousBodyStyles.left;
      body.style.right = previousBodyStyles.right;
      body.style.width = previousBodyStyles.width;
      body.style.paddingRight = previousBodyStyles.paddingRight;
      documentElement.style.overflow = previousHtmlStyles.overflow;

      // Prevent global smooth-scroll CSS from animating modal close restoration.
      documentElement.style.scrollBehavior = "auto";
      window.scrollTo(0, scrollY);
      requestAnimationFrame(() => {
        documentElement.style.scrollBehavior = previousHtmlStyles.scrollBehavior;
      });
    };
  }, [isVisible, prefill?.email]);

  useEffect(() => {
    if (!isVisible) {
      setFirstName("");
      setLastName("");
      setEmail("");
      setIntendedUse("");
      setComments("");
      setErrorMessage(null);
      setSubmitting(false);
      setSubmitted(false);
    }
  }, [isVisible]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMessage(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!firstName.trim() || !lastName.trim() || !normalizedEmail) {
      setErrorMessage("First name, last name, and email are required.");
      return;
    }

    setSubmitting(true);

    try {
      await submitWaitlistEntry({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: normalizedEmail,
        intendedUse: intendedUse.trim() || undefined,
        comments: comments.trim() || undefined,
        source: prefill?.source,
        selectedPlanCode: prefill?.selectedPlanCode,
      });
      setSubmitted(true);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Failed to join waitlist");
    } finally {
      setSubmitting(false);
    }
  };

  const handleBackdropClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget && !submitting) {
      onDismiss();
    }
  };

  return (
    <AnimatePresence>
      {isVisible ? (
        <motion.div
          className={styles.backdrop}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={handleBackdropClick}
        >
          <motion.section
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-label="Join waitlist"
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.98 }}
            transition={{ duration: 0.18 }}
          >
            <header className={styles.header}>
              <div>
                <h2 className={styles.title}>Join the waitlist</h2>
                <p className={styles.subtitle}>
                  Signup is paused during private beta. Share your details and we&apos;ll reach out when access opens.
                </p>
              </div>
              <button
                type="button"
                className={styles.closeButton}
                aria-label="Close waitlist modal"
                onClick={onDismiss}
                disabled={submitting}
              >
                <X size={18} />
              </button>
            </header>

            <div className={styles.body}>
              {selectedPlanLabel ? (
                <p className={styles.sourceBadge}>Selected plan: {selectedPlanLabel}</p>
              ) : null}

              {submitted ? (
                <div className={styles.successWrap}>
                  <h3 className={styles.successTitle}>You&apos;re on the waitlist</h3>
                  <p className={styles.successText}>
                    Thanks for your interest. We&apos;ll email you when signup is available.
                  </p>
                  <div className={styles.actions}>
                    <button type="button" className={styles.submitButton} onClick={onDismiss}>
                      Close
                    </button>
                  </div>
                </div>
              ) : (
                <form className={styles.form} onSubmit={handleSubmit}>
                  {errorMessage ? <p className={styles.errorBanner}>{errorMessage}</p> : null}

                  <div className={styles.row}>
                    <Label htmlFor="waitlist-first-name">
                      First name<span className={styles.requiredMark} aria-hidden="true">*</span>
                    </Label>
                    <Input
                      id="waitlist-first-name"
                      value={firstName}
                      onChange={(event) => setFirstName(event.target.value)}
                      autoComplete="given-name"
                      required
                    />
                  </div>

                  <div className={styles.row}>
                    <Label htmlFor="waitlist-last-name">
                      Last name<span className={styles.requiredMark} aria-hidden="true">*</span>
                    </Label>
                    <Input
                      id="waitlist-last-name"
                      value={lastName}
                      onChange={(event) => setLastName(event.target.value)}
                      autoComplete="family-name"
                      required
                    />
                  </div>

                  <div className={styles.row}>
                    <Label htmlFor="waitlist-email">
                      Email<span className={styles.requiredMark} aria-hidden="true">*</span>
                    </Label>
                    <Input
                      id="waitlist-email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      type="email"
                      autoComplete="email"
                      required
                    />
                  </div>

                  <div className={styles.row}>
                    <Label htmlFor="waitlist-intended-use">What are you looking forward to using PresentPro for?</Label>
                    <textarea
                      id="waitlist-intended-use"
                      className={styles.textarea}
                      value={intendedUse}
                      onChange={(event) => setIntendedUse(event.target.value)}
                      maxLength={5000}
                    />
                  </div>

                  <div className={styles.row}>
                    <Label htmlFor="waitlist-comments">Any other comments?</Label>
                    <textarea
                      id="waitlist-comments"
                      className={styles.textarea}
                      value={comments}
                      onChange={(event) => setComments(event.target.value)}
                      maxLength={5000}
                    />
                    <p className={styles.helperText}>Optional</p>
                  </div>

                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={styles.cancelButton}
                      onClick={onDismiss}
                      disabled={submitting}
                    >
                      Cancel
                    </button>
                    <button type="submit" className={styles.submitButton} disabled={submitting}>
                      {submitting ? "Joining..." : "Join waitlist"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </motion.section>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
