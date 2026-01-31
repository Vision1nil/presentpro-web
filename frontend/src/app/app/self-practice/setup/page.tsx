"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { PracticeSubject, DecaCluster } from "@/lib/types/practice";
import { saveDraft } from "@/lib/storage/draftStorage";
import styles from "./setup.module.css";

// Word counting utility
function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(word => word.length > 0).length;
}

const MIN_WORDS = 30;
const MAX_WORDS = 500;
const MAX_CHARS = 10000;

type Step = "mode" | "cluster" | "subject" | "duration" | "review";

interface FormData {
  mode: PracticeSubject | null;
  decaCluster: DecaCluster | null;
  subject: string;
  durationMinutes: number;
}

const PRACTICE_MODES: Array<{
  id: PracticeSubject;
  title: string;
  desc: string;
  icon: string;
}> = [
  {
    id: "jobInterviewPrep",
    title: "Job Interview",
    desc: "Practice answering common interview questions",
    icon: "JI",
  },
  {
    id: "classPresentation",
    title: "Class Presentation",
    desc: "Rehearse academic presentations",
    icon: "CP",
  },
  {
    id: "publicSpeaking",
    title: "Public Speaking",
    desc: "General speech and presentation practice",
    icon: "PS",
  },
  {
    id: "deca",
    title: "DECA Competition",
    desc: "Prepare for DECA roleplay events",
    icon: "DC",
  },
];

const DECA_CLUSTERS: Array<{
  id: DecaCluster;
  title: string;
  desc: string;
}> = [
  {
    id: "marketing",
    title: "Marketing",
    desc: "Advertising, promotion, and market research",
  },
  {
    id: "finance",
    title: "Finance",
    desc: "Banking, investments, and financial services",
  },
  {
    id: "hospitalityTourism",
    title: "Hospitality & Tourism",
    desc: "Hotels, restaurants, and travel services",
  },
  {
    id: "businessManagementAdmin",
    title: "Business Management",
    desc: "Administration and management operations",
  },
  {
    id: "entrepreneurship",
    title: "Entrepreneurship",
    desc: "Starting and running a business",
  },
];

const DURATION_PRESETS = [2, 5, 10, 15];

function getSteps(mode: PracticeSubject | null): Step[] {
  if (mode === "deca") {
    return ["mode", "cluster", "subject", "duration", "review"];
  }
  return ["mode", "subject", "duration", "review"];
}

export default function SetupPage() {
  const router = useRouter();
  const [formData, setFormData] = useState<FormData>({
    mode: null,
    decaCluster: null,
    subject: "",
    durationMinutes: 5,
  });
  const [currentStep, setCurrentStep] = useState<Step>("mode");

  const steps = getSteps(formData.mode);
  const currentStepIndex = steps.indexOf(currentStep);

  const handleModeSelect = useCallback((mode: PracticeSubject) => {
    setFormData((prev) => ({ ...prev, mode }));
  }, []);

  const handleClusterSelect = useCallback((cluster: DecaCluster) => {
    setFormData((prev) => ({ ...prev, decaCluster: cluster }));
  }, []);

  const handleNext = useCallback(() => {
    const nextIndex = currentStepIndex + 1;
    if (nextIndex < steps.length) {
      setCurrentStep(steps[nextIndex]);
    }
  }, [currentStepIndex, steps]);

  const handleBack = useCallback(() => {
    const prevIndex = currentStepIndex - 1;
    if (prevIndex >= 0) {
      setCurrentStep(steps[prevIndex]);
    } else {
      router.push("/app/self-practice");
    }
  }, [currentStepIndex, steps, router]);

  const handleEditStep = useCallback((step: Step) => {
    setCurrentStep(step);
  }, []);

  const handleStartSession = useCallback(() => {
    if (!formData.mode) return;

    const draft = saveDraft({
      mode: formData.mode,
      decaCluster: formData.mode === "deca" ? formData.decaCluster ?? undefined : undefined,
      subject: formData.subject || undefined,
      targetDurationSeconds: formData.durationMinutes * 60,
    });

    router.push(`/app/self-practice/session?draftId=${draft.draftId}`);
  }, [formData, router]);

  const canProceed = (): boolean => {
    switch (currentStep) {
      case "mode":
        return formData.mode !== null;
      case "cluster":
        return formData.decaCluster !== null;
      case "subject":
        const wordCount = countWords(formData.subject);
        return wordCount >= MIN_WORDS && wordCount <= MAX_WORDS && formData.subject.length <= MAX_CHARS;
      case "duration":
        return formData.durationMinutes >= 1;
      case "review":
        return true;
      default:
        return false;
    }
  };

  const getModeTitle = (id: PracticeSubject): string =>
    PRACTICE_MODES.find((m) => m.id === id)?.title ?? id;

  const getClusterTitle = (id: DecaCluster): string =>
    DECA_CLUSTERS.find((c) => c.id === id)?.title ?? id;

  const renderStepContent = () => {
    switch (currentStep) {
      case "mode":
        return (
          <>
            <div className={styles.stepLabel}>Step 1</div>
            <h2 className={styles.stepTitle}>What are you practicing for?</h2>
            <div className={`${styles.optionsGrid} ${styles.twoCol}`}>
              {PRACTICE_MODES.map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  className={`${styles.optionCard} ${
                    formData.mode === mode.id ? styles.selected : ""
                  }`}
                  onClick={() => handleModeSelect(mode.id)}
                >
                  <div className={styles.optionIcon}>{mode.icon}</div>
                  <div className={styles.optionTitle}>{mode.title}</div>
                  <div className={styles.optionDesc}>{mode.desc}</div>
                  <div className={styles.optionCheck}>✓</div>
                </button>
              ))}
            </div>
          </>
        );

      case "cluster":
        return (
          <>
            <div className={styles.stepLabel}>Step 2</div>
            <h2 className={styles.stepTitle}>Select your DECA cluster</h2>
            <div className={styles.optionsGrid}>
              {DECA_CLUSTERS.map((cluster) => (
                <button
                  key={cluster.id}
                  type="button"
                  className={`${styles.optionCard} ${
                    formData.decaCluster === cluster.id ? styles.selected : ""
                  }`}
                  onClick={() => handleClusterSelect(cluster.id)}
                >
                  <div className={styles.optionTitle}>{cluster.title}</div>
                  <div className={styles.optionDesc}>{cluster.desc}</div>
                  <div className={styles.optionCheck}>✓</div>
                </button>
              ))}
            </div>
          </>
        );

      case "subject":
        return (
          <>
            <div className={styles.stepLabel}>
              Step {formData.mode === "deca" ? 3 : 2}
            </div>
            <h2 className={styles.stepTitle}>What will you talk about?</h2>
            <div className={styles.inputGroup}>
              <label className={styles.inputLabel} htmlFor="subject">
                Topic or prompt <span className={styles.required}>*</span>
              </label>
              <p className={styles.hint}>
                Describe what your presentation is about. This helps the AI coach provide relevant feedback.
              </p>
              <textarea
                id="subject"
                className={`${styles.textArea} ${
                  formData.subject.length > 0 &&
                  (countWords(formData.subject) < MIN_WORDS || countWords(formData.subject) > MAX_WORDS || formData.subject.length > MAX_CHARS)
                    ? styles.textAreaInvalid
                    : countWords(formData.subject) >= MIN_WORDS
                    ? styles.textAreaValid
                    : ''
                }`}
                placeholder="e.g., I'm presenting our Q4 marketing strategy to the executive team. The presentation covers three main initiatives: expanding into new markets, launching our rebrand campaign, and implementing our new CRM system. I need to convince them to approve the $2M budget increase..."
                value={formData.subject}
                onChange={(e) => {
                  if (e.target.value.length <= MAX_CHARS) {
                    setFormData((prev) => ({ ...prev, subject: e.target.value }));
                  }
                }}
                rows={6}
              />
              <div className={styles.wordCountContainer}>
                <span
                  className={`${styles.wordCount} ${
                    countWords(formData.subject) < MIN_WORDS
                      ? styles.wordCountLow
                      : countWords(formData.subject) > MAX_WORDS
                      ? styles.wordCountHigh
                      : styles.wordCountValid
                  }`}
                >
                  {countWords(formData.subject)} / {MIN_WORDS}-{MAX_WORDS} words
                </span>
                <span className={styles.charCount}>
                  {formData.subject.length} / {MAX_CHARS} characters
                </span>
              </div>
            </div>
          </>
        );

      case "duration":
        return (
          <>
            <div className={styles.stepLabel}>
              Step {formData.mode === "deca" ? 4 : 3}
            </div>
            <h2 className={styles.stepTitle}>How long do you want to practice?</h2>
            <div className={styles.durationSelector}>
              <div className={styles.durationDisplay}>
                <span className={styles.durationValue}>
                  {formData.durationMinutes}
                </span>
                <span className={styles.durationUnit}>minutes</span>
              </div>
              <input
                type="range"
                className={styles.durationSlider}
                min={1}
                max={30}
                value={formData.durationMinutes}
                onChange={(e) =>
                  setFormData((prev) => ({
                    ...prev,
                    durationMinutes: Number(e.target.value),
                  }))
                }
              />
              <div className={styles.durationPresets}>
                {DURATION_PRESETS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    className={`${styles.presetBtn} ${
                      formData.durationMinutes === mins ? styles.active : ""
                    }`}
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        durationMinutes: mins,
                      }))
                    }
                  >
                    {mins} min
                  </button>
                ))}
              </div>
            </div>
          </>
        );

      case "review":
        return (
          <>
            <div className={styles.stepLabel}>Review</div>
            <h2 className={styles.stepTitle}>Ready to start?</h2>
            <div className={styles.reviewGrid}>
              <div className={styles.reviewItem}>
                <span className={styles.reviewLabel}>Practice Type</span>
                <span className={styles.reviewValue}>
                  {formData.mode ? getModeTitle(formData.mode) : "—"}
                  <button
                    type="button"
                    className={styles.editBtn}
                    onClick={() => handleEditStep("mode")}
                  >
                    Edit
                  </button>
                </span>
              </div>
              {formData.mode === "deca" && (
                <div className={styles.reviewItem}>
                  <span className={styles.reviewLabel}>DECA Cluster</span>
                  <span className={styles.reviewValue}>
                    {formData.decaCluster
                      ? getClusterTitle(formData.decaCluster)
                      : "—"}
                    <button
                      type="button"
                      className={styles.editBtn}
                      onClick={() => handleEditStep("cluster")}
                    >
                      Edit
                    </button>
                  </span>
                </div>
              )}
              <div className={styles.reviewItem}>
                <span className={styles.reviewLabel}>Topic</span>
                <span className={styles.reviewValue}>
                  {formData.subject || "Not specified"}
                  <button
                    type="button"
                    className={styles.editBtn}
                    onClick={() => handleEditStep("subject")}
                  >
                    Edit
                  </button>
                </span>
              </div>
              <div className={styles.reviewItem}>
                <span className={styles.reviewLabel}>Duration</span>
                <span className={styles.reviewValue}>
                  {formData.durationMinutes} minutes
                  <button
                    type="button"
                    className={styles.editBtn}
                    onClick={() => handleEditStep("duration")}
                  >
                    Edit
                  </button>
                </span>
              </div>
            </div>
          </>
        );
    }
  };

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.badge}>
          <span className={styles.badgeDot} />
          Self Practice
        </div>
        <h1 className={styles.title}>Set up your session</h1>
        <p className={styles.subtitle}>
          Configure your practice session and get ready to improve
        </p>
      </header>

      <div className={styles.progress}>
        {steps.map((step, i) => (
          <div
            key={step}
            className={`${styles.progressStep} ${
              i < currentStepIndex
                ? styles.completed
                : i === currentStepIndex
                ? styles.active
                : ""
            }`}
          />
        ))}
      </div>

      <div className={styles.card}>
        <div className={styles.cardInner}>{renderStepContent()}</div>

        <div className={styles.cardFooter}>
          <button type="button" className={styles.backBtn} onClick={handleBack}>
            ← Back
          </button>

          {currentStep === "review" ? (
            <button
              type="button"
              className={styles.startBtn}
              onClick={handleStartSession}
            >
              Start Session →
            </button>
          ) : (
            <button
              type="button"
              className={styles.nextBtn}
              onClick={handleNext}
              disabled={!canProceed()}
            >
              Continue →
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
