"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import {
  privacyIntro,
  privacySections,
  termsIntro,
  termsSections,
} from "@/lib/content/legal";
import styles from "./terms-modal.module.css";

export interface TermsModalProps {
  isVisible: boolean;
  onDismiss: () => void;
}

export function TermsModal({
  isVisible,
  onDismiss,
}: TermsModalProps) {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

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

  if (!isMounted) {
    return null;
  }

  const modal = (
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
              <p className={styles.subtitle}>{termsIntro}</p>

              {termsSections.map((section) => (
                <div key={section.id} className={styles.section}>
                  <h3 className={styles.sectionTitle}>{section.title}</h3>
                  <div className={styles.sectionBody}>
                    {section.paragraphs.map((paragraph) => (
                      <p key={paragraph} className={styles.sectionText}>
                        {paragraph}
                      </p>
                    ))}
                  </div>
                </div>
              ))}

              <div className={styles.section}>
                <h3 className={styles.sectionTitle}>Privacy Policy</h3>
                <div className={styles.sectionBody}>
                  <p className={styles.sectionText}>{privacyIntro}</p>
                </div>
              </div>

              {privacySections.map((section) => (
                <div key={section.id} className={styles.section}>
                  <h3 className={styles.sectionTitle}>{section.title}</h3>
                  <div className={styles.sectionBody}>
                    {section.paragraphs.map((paragraph) => (
                      <p key={paragraph} className={styles.sectionText}>
                        {paragraph}
                      </p>
                    ))}
                  </div>
                </div>
              ))}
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

  return (
    createPortal(modal, document.body)
  );
}

export default TermsModal;
