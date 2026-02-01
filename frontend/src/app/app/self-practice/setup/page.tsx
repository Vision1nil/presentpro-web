"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import type { PracticeSubject, DecaCluster, InterviewCluster } from "@/lib/types/practice";
import { saveDraft } from "@/lib/storage/draftStorage";
import { extractPdfText } from "@/lib/services/api";
import styles from "./setup.module.css";

// Word counting utility
function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(word => word.length > 0).length;
}

const MIN_WORDS = 30;
const MAX_CHARS_MANUAL = 10000;  // Manual input limit
const MAX_CHARS_TOTAL = 15000;   // Total budget (manual + PDF combined)

type Step = "mode" | "cluster" | "subject" | "duration" | "review";

interface FormData {
  mode: PracticeSubject | null;
  decaCluster: DecaCluster | null;
  interviewCluster: InterviewCluster | null;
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

const INTERVIEW_CLUSTERS: Array<{
  id: InterviewCluster;
  title: string;
  desc: string;
}> = [
  {
    id: "general",
    title: "General",
    desc: "Universal behavioral and situational questions",
  },
  {
    id: "finance",
    title: "Finance & Banking",
    desc: "Investment banking, PE, hedge fund interviews",
  },
  {
    id: "consulting",
    title: "Consulting",
    desc: "MBB, strategy consulting, case interviews",
  },
  {
    id: "technical",
    title: "Technical",
    desc: "Software engineering, FAANG, system design",
  },
];

const DURATION_PRESETS = [2, 5, 10, 15];

function getSteps(mode: PracticeSubject | null): Step[] {
  if (mode === "deca") {
    return ["mode", "cluster", "subject", "duration", "review"];
  }
  if (mode === "jobInterviewPrep") {
    return ["mode", "cluster", "subject", "duration", "review"];
  }
  return ["mode", "subject", "duration", "review"];
}

export default function SetupPage() {
  const router = useRouter();
  const [formData, setFormData] = useState<FormData>({
    mode: null,
    decaCluster: null,
    interviewCluster: null,
    subject: "",
    durationMinutes: 5,
  });
  const [currentStep, setCurrentStep] = useState<Step>("mode");
  const [pdfUploading, setPdfUploading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfFileName, setPdfFileName] = useState<string | null>(null);
  const [pdfText, setPdfText] = useState<string>("");  // Stored separately, not shown in textarea

  const steps = getSteps(formData.mode);
  const currentStepIndex = steps.indexOf(currentStep);

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (file.type !== "application/pdf") {
      setPdfError("Please upload a PDF file");
      return;
    }

    // Validate file size (10MB)
    if (file.size > 10 * 1024 * 1024) {
      setPdfError("File too large. Maximum size is 10MB. Try removing images from your PDF.");
      return;
    }

    setPdfUploading(true);
    setPdfError(null);
    setPdfFileName(file.name);

    try {
      const result = await extractPdfText(file);

      // PDF gets remaining chars from total budget (15k - manual input length)
      const remainingChars = MAX_CHARS_TOTAL - formData.subject.length;
      const truncatedPdfText = result.text.slice(0, remainingChars);
      setPdfText(truncatedPdfText);

      if (result.usedFallback) {
        console.log("PDF extracted using AI fallback");
      }
    } catch (error) {
      setPdfError(error instanceof Error ? error.message : "Failed to extract PDF text");
      setPdfFileName(null);
    } finally {
      setPdfUploading(false);
      // Reset file input
      e.target.value = "";
    }
  };

  const handleModeSelect = useCallback((mode: PracticeSubject) => {
    setFormData((prev) => ({ ...prev, mode }));
  }, []);

  const handleClusterSelect = useCallback((cluster: DecaCluster) => {
    setFormData((prev) => ({ ...prev, decaCluster: cluster }));
  }, []);

  const handleInterviewClusterSelect = useCallback((cluster: InterviewCluster) => {
    setFormData((prev) => ({ ...prev, interviewCluster: cluster }));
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
      router.push("/app");
    }
  }, [currentStepIndex, steps, router]);

  const handleEditStep = useCallback((step: Step) => {
    setCurrentStep(step);
  }, []);

  const handleStartSession = useCallback(() => {
    if (!formData.mode) return;

    // Combine manual input with PDF text (if any)
    const combinedSubject = pdfText
      ? `${formData.subject}\n\n--- PDF Content ---\n\n${pdfText}`
      : formData.subject;

    const draft = saveDraft({
      mode: formData.mode,
      decaCluster: formData.mode === "deca" ? formData.decaCluster ?? undefined : undefined,
      interviewCluster: formData.mode === "jobInterviewPrep" ? formData.interviewCluster ?? undefined : undefined,
      subject: combinedSubject || undefined,
      targetDurationSeconds: formData.durationMinutes * 60,
    });

    router.push(`/app/self-practice/session?draftId=${draft.draftId}`);
  }, [formData, pdfText, router]);

  const canProceed = (): boolean => {
    switch (currentStep) {
      case "mode":
        return formData.mode !== null;
      case "cluster":
        if (formData.mode === "deca") {
          return formData.decaCluster !== null;
        }
        if (formData.mode === "jobInterviewPrep") {
          return formData.interviewCluster !== null;
        }
        return true;
      case "subject":
        const manualWordCount = countWords(formData.subject);
        const pdfWordCount = countWords(pdfText);
        const hasEnoughWords = manualWordCount >= MIN_WORDS || pdfWordCount >= MIN_WORDS;
        return hasEnoughWords && formData.subject.length <= MAX_CHARS_MANUAL;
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

  const getInterviewClusterTitle = (id: InterviewCluster): string =>
    INTERVIEW_CLUSTERS.find((c) => c.id === id)?.title ?? id;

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
        if (formData.mode === "deca") {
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
        }
        if (formData.mode === "jobInterviewPrep") {
          return (
            <>
              <div className={styles.stepLabel}>Step 2</div>
              <h2 className={styles.stepTitle}>What type of interview?</h2>
              <div className={`${styles.optionsGrid} ${styles.twoCol}`}>
                {INTERVIEW_CLUSTERS.map((cluster) => (
                  <button
                    key={cluster.id}
                    type="button"
                    className={`${styles.optionCard} ${
                      formData.interviewCluster === cluster.id ? styles.selected : ""
                    }`}
                    onClick={() => handleInterviewClusterSelect(cluster.id)}
                  >
                    <div className={styles.optionTitle}>{cluster.title}</div>
                    <div className={styles.optionDesc}>{cluster.desc}</div>
                    <div className={styles.optionCheck}>✓</div>
                  </button>
                ))}
              </div>
            </>
          );
        }
        return null;

      case "subject":
        return (
          <>
            <div className={styles.stepLabel}>
              Step {(formData.mode === "deca" || formData.mode === "jobInterviewPrep") ? 3 : 2}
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
                  formData.subject.length > MAX_CHARS_MANUAL
                    ? styles.textAreaInvalid
                    : (countWords(formData.subject) >= MIN_WORDS || countWords(pdfText) >= MIN_WORDS)
                    ? styles.textAreaValid
                    : ''
                }`}
                placeholder="e.g., I'm presenting our Q4 marketing strategy to the executive team. The presentation covers three main initiatives: expanding into new markets, launching our rebrand campaign, and implementing our new CRM system. I need to convince them to approve the $2M budget increase..."
                value={formData.subject}
                onChange={(e) => {
                  if (e.target.value.length <= MAX_CHARS_MANUAL) {
                    setFormData((prev) => ({ ...prev, subject: e.target.value }));
                  }
                }}
                rows={6}
              />
              <div className={styles.wordCountContainer}>
                <span
                  className={`${styles.wordCount} ${
                    (countWords(formData.subject) >= MIN_WORDS || countWords(pdfText) >= MIN_WORDS)
                      ? styles.wordCountValid
                      : styles.wordCountLow
                  }`}
                >
                  {countWords(formData.subject)} words
                  {countWords(pdfText) >= MIN_WORDS && ` (PDF: ${countWords(pdfText)} words)`}
                  {countWords(formData.subject) < MIN_WORDS && countWords(pdfText) < MIN_WORDS && ` / ${MIN_WORDS} min`}
                </span>
                <span className={styles.charCount}>
                  {(formData.subject.length + pdfText.length).toLocaleString()} / {MAX_CHARS_TOTAL.toLocaleString()} total
                  {pdfText.length > 0 && ` (${formData.subject.length.toLocaleString()} manual + ${pdfText.length.toLocaleString()} PDF)`}
                </span>
              </div>

              <div className={styles.pdfUploadSection}>
                <div className={styles.dividerWithText}>
                  <span>or upload a PDF</span>
                </div>

                <label htmlFor="pdfUpload" className={`${styles.pdfUploadLabel} ${pdfUploading ? styles.pdfUploading : ''}`}>
                  <input
                    id="pdfUpload"
                    type="file"
                    accept="application/pdf"
                    onChange={handlePdfUpload}
                    disabled={pdfUploading}
                    className={styles.pdfInput}
                  />
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                    <line x1="12" y1="18" x2="12" y2="12" />
                    <line x1="9" y1="15" x2="15" y2="15" />
                  </svg>
                  {pdfUploading ? "Extracting text..." : "Upload PDF (max 10 pages, 10MB)"}
                </label>

                {pdfFileName && !pdfError && (
                  <p className={styles.pdfSuccess}>
                    Text extracted from {pdfFileName}
                  </p>
                )}

                {pdfError && (
                  <p className={styles.pdfError}>{pdfError}</p>
                )}
              </div>
            </div>
          </>
        );

      case "duration":
        return (
          <>
            <div className={styles.stepLabel}>
              Step {(formData.mode === "deca" || formData.mode === "jobInterviewPrep") ? 4 : 3}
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
              {formData.mode === "jobInterviewPrep" && (
                <div className={styles.reviewItem}>
                  <span className={styles.reviewLabel}>Interview Type</span>
                  <span className={styles.reviewValue}>
                    {formData.interviewCluster
                      ? getInterviewClusterTitle(formData.interviewCluster)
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
