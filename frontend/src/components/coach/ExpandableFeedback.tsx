'use client';

import { useState } from 'react';
import styles from './ExpandableFeedback.module.css';

interface ExpandableSentence {
  text: string;
  topic: string;
}

interface ExpandableFeedbackProps {
  feedback: string;
  expandableSentences: ExpandableSentence[];
  onLearnMore: (sentence: ExpandableSentence) => void;
}

export function ExpandableFeedback({
  feedback,
  expandableSentences,
  onLearnMore,
}: ExpandableFeedbackProps) {
  const [activeSentence, setActiveSentence] = useState<ExpandableSentence | null>(null);

  // Split feedback into parts, marking expandable sentences
  const renderFeedback = () => {
    let remainingText = feedback;
    const parts: React.ReactNode[] = [];
    let keyIndex = 0;

    for (const sentence of expandableSentences) {
      const lowerSentence = sentence.text.toLowerCase().trim();
      const index = remainingText.toLowerCase().indexOf(lowerSentence);

      if (index !== -1) {
        // Add text before the sentence
        if (index > 0) {
          parts.push(
            <span key={keyIndex++}>{remainingText.slice(0, index)}</span>
          );
        }

        // Add the expandable sentence
        const originalText = remainingText.slice(index, index + sentence.text.length);
        parts.push(
          <span
            key={keyIndex++}
            className={styles.expandable}
            onClick={(e) => {
              e.stopPropagation();
              setActiveSentence(activeSentence?.text === sentence.text ? null : sentence);
            }}
          >
            {originalText}
            {activeSentence?.text === sentence.text && (
              <span className={styles.tooltip}>
                <span className={styles.tooltipTopic}>{sentence.topic}</span>
                <button
                  className={styles.learnMoreBtn}
                  onClick={(e) => {
                    e.stopPropagation();
                    onLearnMore(sentence);
                    setActiveSentence(null);
                  }}
                >
                  Learn more →
                </button>
              </span>
            )}
          </span>
        );

        remainingText = remainingText.slice(index + sentence.text.length);
      }
    }

    // Add any remaining text
    if (remainingText) {
      parts.push(<span key={keyIndex++}>{remainingText}</span>);
    }

    return parts;
  };

  return (
    <div
      className={styles.feedback}
      onClick={() => setActiveSentence(null)}
    >
      {renderFeedback()}
    </div>
  );
}
