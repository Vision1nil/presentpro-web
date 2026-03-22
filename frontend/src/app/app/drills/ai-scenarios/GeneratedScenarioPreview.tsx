"use client";

import { Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import type { GeneratedAIScenario } from "@/lib/types/drills";
import styles from "./aiScenarios.module.css";

interface GeneratedScenarioPreviewProps {
  generatedScenario: GeneratedAIScenario;
  isStarting: boolean;
  onStart: () => void | Promise<void>;
  onRegenerate?: () => void;
  isGenerating?: boolean;
}

export function GeneratedScenarioPreview({
  generatedScenario,
  isStarting,
  onStart,
  onRegenerate,
  isGenerating = false,
}: GeneratedScenarioPreviewProps) {
  const startButtonLabel = generatedScenario.type === "interview"
    ? generatedScenario.mode === "prep-time"
      ? "Continue to Prep"
      : "Start Real-Time Interview"
    : "Continue to Prep";

  return (
    <motion.section
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className={styles.preview}
    >
      <div className={styles.previewHeader}>
        <div>
          <h2 className={styles.sectionTitle}>Generated Preview</h2>
          <p className={styles.sectionDescription}>Review it, then launch directly into practice.</p>
        </div>
        {onRegenerate && (
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={onRegenerate}
            disabled={isGenerating}
          >
            Regenerate
          </button>
        )}
      </div>

      {generatedScenario.type === "interview" && (
        <div className={styles.previewBody}>
          <div className={styles.previewCard}>
            <span className={styles.generatedLabel}>{generatedScenario.cluster} interview</span>
            <h3 className={styles.previewTitle}>{generatedScenario.title}</h3>
            <p className={styles.previewText}>{generatedScenario.description}</p>
            <div className={styles.previewTagRow}>
              <span className={styles.previewTag}>{generatedScenario.questionCount} questions</span>
              <span className={styles.previewTag}>
                {generatedScenario.mode === "prep-time" ? "Prep Time" : "Real Time"}
              </span>
            </div>
          </div>
          <div className={styles.previewCard}>
            <span className={styles.generatedLabel}>Interviewer Context</span>
            <p className={styles.previewMeta}>{generatedScenario.interviewerContext.role}</p>
            <p className={styles.previewText}>{generatedScenario.interviewerContext.setting}</p>
            <p className={styles.previewText}>{generatedScenario.interviewerContext.openingLine}</p>
          </div>
          <div className={styles.previewCard}>
            <span className={styles.generatedLabel}>What Happens Next</span>
            <p className={styles.previewText}>
              {generatedScenario.mode === "prep-time"
                ? "You will go to the interview prep page first, then start the session after your prep timer ends."
                : "You will go straight into the live interview session, and the questions will appear there in the overlay."}
            </p>
            <p className={styles.previewText}>
              The question list stays hidden on this screen.
            </p>
          </div>
        </div>
      )}

      {generatedScenario.type === "deca" && (
        <div className={styles.previewBody}>
          <div className={styles.previewCard}>
            <span className={styles.generatedLabel}>{generatedScenario.eventCode}</span>
            <h3 className={styles.previewTitle}>{generatedScenario.title}</h3>
            <p className={styles.previewMeta}>{generatedScenario.eventName}</p>
            <div className={styles.previewTagRow}>
              <span className={styles.previewTag}>10 minute roleplay</span>
              <span className={styles.previewTag}>Prep page</span>
            </div>
          </div>
          <div className={styles.previewCard}>
            <span className={styles.generatedLabel}>Roleplay Generated</span>
            <p className={styles.previewText}>
              Your 10 minute DECA roleplay packet is ready.
            </p>
            <p className={styles.previewText}>
              Click start practice to open the separate prep page with the full packet and timer.
            </p>
          </div>
          <div className={styles.previewCard}>
            <span className={styles.generatedLabel}>Next Step</span>
            <p className={styles.previewText}>
              The generated packet, performance indicators, and judge follow-up questions are intentionally hidden on this screen.
            </p>
            <p className={styles.previewText}>
              You will review the full roleplay on the separate prep page before starting practice.
            </p>
          </div>
        </div>
      )}

      <div className={styles.previewActions}>
        <button
          type="button"
          className={styles.generateButton}
          onClick={() => {
            void onStart();
          }}
          disabled={isStarting}
        >
          {isStarting ? (
            <>
              <Loader2 size={16} className={styles.spin} />
              Preparing...
            </>
          ) : (
            startButtonLabel
          )}
        </button>
      </div>
    </motion.section>
  );
}
