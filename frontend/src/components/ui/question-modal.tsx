"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check } from "lucide-react";
import styles from "./question-modal.module.css";

export interface QuestionModalProps {
  question: string;
  isVisible: boolean;
  onDismiss: () => void;
  autoHideDuration?: number;
  eyebrow?: string;
  context?: string;
  openingLine?: string;
}

function calculateAutoHideDuration(questionLength: number): number {
  if (questionLength < 100) return 10;
  if (questionLength <= 200) return 15;
  return 20;
}

export function QuestionModal({
  question,
  isVisible,
  onDismiss,
  autoHideDuration,
  eyebrow,
  context,
  openingLine,
}: QuestionModalProps) {
  const [timeRemaining, setTimeRemaining] = useState<number | null>(null);
  const onDismissRef = useRef(onDismiss);
  const dismissedRef = useRef(false);

  // Keep ref updated with latest callback
  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  const duration = autoHideDuration ?? calculateAutoHideDuration(question.length);

  useEffect(() => {
    // Reset dismissed flag at the start so it resets when question changes
    dismissedRef.current = false;

    if (!isVisible) {
      setTimeRemaining(null);
      return;
    }

    setTimeRemaining(duration);

    const timer = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev === null) {
          return null;
        }

        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }

        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isVisible, duration, question]);

  useEffect(() => {
    if (!isVisible || timeRemaining !== 0 || dismissedRef.current) return;
    dismissedRef.current = true;
    onDismissRef.current();
  }, [isVisible, timeRemaining]);

  const handleDismissClick = () => {
    if (!dismissedRef.current) {
      dismissedRef.current = true;
      onDismiss();
    }
  };

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          className={styles.container}
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.2 }}
        >
          <div className={styles.content}>
            {(eyebrow || context) && (
              <div className={styles.header}>
                {eyebrow && <span className={styles.eyebrow}>{eyebrow}</span>}
                {context && <p className={styles.context}>{context}</p>}
              </div>
            )}
            {openingLine && <p className={styles.openingLine}>{openingLine}</p>}
            <p className={styles.questionText}>&ldquo;{question}&rdquo;</p>
            <div className={styles.footer}>
              {timeRemaining !== null && (
                <span className={styles.timer}>
                  Auto-hiding in {timeRemaining}s
                </span>
              )}
              <button
                className={styles.dismissBtn}
                onClick={handleDismissClick}
              >
                <Check size={16} />
                Got it
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default QuestionModal;
