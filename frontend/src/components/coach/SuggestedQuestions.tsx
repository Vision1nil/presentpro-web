'use client';

import styles from './SuggestedQuestions.module.css';

interface SuggestedQuestionsProps {
  questions: string[];
  onSelectQuestion: (question: string) => void;
  disabled?: boolean;
}

export function SuggestedQuestions({
  questions,
  onSelectQuestion,
  disabled = false,
}: SuggestedQuestionsProps) {
  if (questions.length === 0) return null;

  return (
    <div className={styles.container}>
      <span className={styles.label}>Suggested:</span>
      <div className={styles.questions}>
        {questions.map((question, index) => (
          <button
            type="button"
            key={index}
            className={styles.questionBtn}
            onClick={() => onSelectQuestion(question)}
            disabled={disabled}
          >
            {question}
          </button>
        ))}
      </div>
    </div>
  );
}
