"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { useEffect } from "react";
import styles from "./terms-modal.module.css";

export interface TermsModalProps {
  isVisible: boolean;
  onDismiss: () => void;
}

export function TermsModal({
  isVisible,
  onDismiss,
}: TermsModalProps) {
  // Prevent background scrolling when modal is open
  useEffect(() => {
    if (isVisible) {
      // Save current scroll position
      const scrollY = window.scrollY;
      // Lock body scroll without shifting viewport
      document.body.style.overflow = 'hidden';
      document.body.style.marginTop = `-${scrollY}px`;
      document.body.style.height = '100vh';
    } else {
      // Restore scroll position and styles
      const scrollY = Math.abs(parseInt(document.body.style.marginTop || '0', 10));
      document.body.style.overflow = '';
      document.body.style.marginTop = '';
      document.body.style.height = '';
      window.scrollTo(0, scrollY);
    }

    // Cleanup on unmount
    return () => {
      document.body.style.overflow = '';
      document.body.style.marginTop = '';
      document.body.style.height = '';
    };
  }, [isVisible]);

  const handleBackdropClick = (event: React.MouseEvent) => {
    if (event.target === event.currentTarget) {
      onDismiss();
    }
  };

  const handleDismissClick = () => {
    onDismiss();
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          className={styles.backdrop}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={handleBackdropClick}
        >
          <motion.div
            className={styles.modal}
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.2 }}
          >
            <div className={styles.header}>
              <h2 className={styles.title}>Terms and Privacy Policy</h2>
              <button
                className={styles.closeBtn}
                onClick={handleDismissClick}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>
            
            <div className={styles.content}>
              <p className={styles.subtitle}>
                By creating an account or using PresentPro, you agree to these terms and privacy practices.
              </p>

              <div className={styles.section}>
                <h3 className={styles.sectionTitle}>Subscriptions and billing</h3>
                <p className={styles.sectionText}>
                  Paid plans renew automatically based on the billing period you select.
                  You can manage or cancel your subscription from billing settings at any
                  time. Lifetime access is a one-time purchase and does not auto-renew.
                </p>
              </div>

              <div className={styles.section}>
                <h3 className={styles.sectionTitle}>Usage limits and access</h3>
                <p className={styles.sectionText}>
                  Plans include monthly limits on usage (for example minutes, sessions, and
                  coach interactions). Feature access and limits depend on your current
                  plan. Some features may be restricted to premium plans.
                </p>
              </div>

              <div className={styles.section}>
                <h3 className={styles.sectionTitle}>Accounts and acceptable use</h3>
                <p className={styles.sectionText}>
                  You are responsible for activity on your account and for keeping your
                  login credentials secure. You may not abuse, reverse engineer, or attempt
                  to disrupt the platform. We may suspend accounts involved in abuse or
                  fraud.
                </p>
              </div>

              <div className={styles.section}>
                <h3 className={styles.sectionTitle}>Service changes and liability</h3>
                <p className={styles.sectionText}>
                  We may update features, pricing, and limits over time. The service is
                  provided as-is to the extent permitted by law. PresentPro is not liable
                  for indirect, incidental, or consequential damages.
                </p>
              </div>

              <div className={styles.section}>
                <h3 className={styles.sectionTitle}>Privacy, recordings, and analytics</h3>
                <p className={styles.sectionText}>
                  PresentPro is designed to be privacy-first. Real-time coaching signals are processed on-device.
                  If you enable session recording, uploaded practice videos are retained for up to 7 days and then
                  deleted. By signing up, you consent to product analytics via PostHog so we can understand product
                  usage, reliability, and feature performance. PostHog analytics is enabled by default and can be
                  disabled anytime from the profile page. We do not use PostHog analytics to store your full session
                  video files.
                </p>
              </div>
            </div>

            <div className={styles.footer}>
              <button
                className={styles.dismissBtn}
                onClick={handleDismissClick}
              >
                Got it
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default TermsModal;
