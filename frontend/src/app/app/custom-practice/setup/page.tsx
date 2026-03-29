"use client";

import { useState, useCallback, Suspense, useEffect, MouseEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import type { PracticeSubject, DecaCluster, InterviewCluster } from "@/lib/types/practice";
import { saveDraft, clearStaleSessionData } from "@/lib/storage/draftStorage";
import { resetSessionRecorder } from "@/lib/services/SessionRecorder";
import { resetSpeechService } from "@/lib/services/SpeechService";
import { extractPdfText } from "@/lib/services/api";
import styles from "./setup.module.css";

interface Ripple {
  x: number;
  y: number;
  size: number;
  key: number;
}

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
  isTeamRoleplay: boolean;
  interviewCluster: InterviewCluster | null;
  subject: string;
  durationMinutes: number;
}

const PRACTICE_MODES: Array<{
  id: PracticeSubject;
  title: string;
  desc: string;
  eyebrow: string;
}> = [
  {
    id: "jobInterviewPrep",
    title: "Job Interview",
    desc: "Practice answering common interview questions",
    eyebrow: "Interview prep",
  },
  {
    id: "deca",
    title: "DECA Competition",
    desc: "Prepare for DECA roleplay events",
    eyebrow: "Competition prep",
  },
  {
    id: "generalPresentation",
    title: "General Presentation",
    desc: "Practice any presentation with AI feedback",
    eyebrow: "Presentation prep",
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

const DURATION_PRESETS = [2, 5, 10, 15, 20, 25];

const STEP_LABELS: Record<Step, string> = {
  mode: "Practice type",
  cluster: "Focus area",
  subject: "Session brief",
  duration: "Session length",
  review: "Review",
};

const STEP_TITLES: Record<Step, string> = {
  mode: "What are you practicing for?",
  cluster: "Choose the right track",
  subject: "What will you talk about?",
  duration: "How long do you want to practice?",
  review: "Ready to start?",
};

const STEP_DESCRIPTIONS: Record<Step, string> = {
  mode: "Choose the rehearsal format so the coaching and prompts match the moment you are preparing for.",
  cluster: "Narrow the session to the category that best reflects the questions you expect to face.",
  subject: "Give the coach enough context to tailor feedback to your exact presentation, prompt, or interview topic.",
  duration: "Set a realistic window for this practice block. Short, focused sessions usually work best.",
  review: "Confirm the setup before you enter the live session.",
};

function getSteps(mode: PracticeSubject | null, modePreSelected: boolean): Step[] {
  // If mode was pre-selected via URL param, skip the mode step
  if (modePreSelected) {
    if (mode === "deca" || mode === "jobInterviewPrep") {
      return ["cluster", "subject", "duration", "review"];
    }
    // generalPresentation and other modes skip cluster step
    return ["subject", "duration", "review"];
  }

  if (mode === "deca" || mode === "jobInterviewPrep") {
    return ["mode", "cluster", "subject", "duration", "review"];
  }
  // generalPresentation skips cluster step
  return ["mode", "subject", "duration", "review"];
}

// Valid modes that can be pre-selected via URL
const VALID_MODES: PracticeSubject[] = ["jobInterviewPrep", "deca", "generalPresentation"];

function SetupPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Check for pre-selected mode from URL
  const modeParam = searchParams.get("mode") as PracticeSubject | null;
  const isValidMode = modeParam !== null && VALID_MODES.includes(modeParam);
  const [modePreSelected] = useState(isValidMode);

  const [formData, setFormData] = useState<FormData>({
    mode: isValidMode ? modeParam : null,
    decaCluster: null,
    isTeamRoleplay: false,
    interviewCluster: null,
    subject: "",
    durationMinutes: 5,
  });

  // Ripple state for option cards
  const [ripples, setRipples] = useState<Record<string, Ripple[]>>({});

  // Determine initial step based on whether mode was pre-selected
  const getInitialStep = (): Step => {
    if (isValidMode) {
      // Mode is pre-selected, start at cluster step for deca/interview, subject for others
      if (modeParam === "deca" || modeParam === "jobInterviewPrep") {
        return "cluster";
      }
      // generalPresentation skips cluster step
      return "subject";
    }
    return "mode";
  };

  const [currentStep, setCurrentStep] = useState<Step>(getInitialStep);
  const [pdfUploading, setPdfUploading] = useState(false);
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfFileName, setPdfFileName] = useState<string | null>(null);
  const [pdfText, setPdfText] = useState<string>("");  // Stored separately, not shown in textarea
  const [hoveredOption, setHoveredOption] = useState<string | null>(null);
  const [showPdfReplaceConfirm, setShowPdfReplaceConfirm] = useState(false);
  const [pendingPdfFile, setPendingPdfFile] = useState<File | null>(null);

  const steps = getSteps(formData.mode, modePreSelected);
  const currentStepIndex = steps.indexOf(currentStep);

  // Clear stale session data when entering setup page
  useEffect(() => {
    clearStaleSessionData();
    resetSessionRecorder();
    resetSpeechService();
  }, []);

  const processPdfUpload = async (file: File) => {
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
    }
  };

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

    // If there's already PDF content, show confirmation
    if (pdfText.length > 0) {
      setPendingPdfFile(file);
      setShowPdfReplaceConfirm(true);
      e.target.value = "";
      return;
    }

    await processPdfUpload(file);
    e.target.value = "";
  };

  const handleConfirmPdfReplace = async () => {
    if (pendingPdfFile) {
      setShowPdfReplaceConfirm(false);
      await processPdfUpload(pendingPdfFile);
      setPendingPdfFile(null);
    }
  };

  const handleCancelPdfReplace = () => {
    setShowPdfReplaceConfirm(false);
    setPendingPdfFile(null);
  };

  const handleRemovePdf = () => {
    setPdfText("");
    setPdfFileName(null);
    setPdfError(null);
  };

  const handleModeSelect = useCallback((mode: PracticeSubject) => {
    setFormData((prev) => ({
      ...prev,
      mode,
      isTeamRoleplay: mode === "deca" ? prev.isTeamRoleplay : false,
    }));
  }, []);

  const createRipple = useCallback((event: MouseEvent<HTMLButtonElement>, id: string) => {
    const button = event.currentTarget;
    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const x = event.clientX - rect.left - size / 2;
    const y = event.clientY - rect.top - size / 2;

    const newRipple: Ripple = { x, y, size, key: Date.now() };
    setRipples((prev) => ({
      ...prev,
      [id]: [...(prev[id] || []), newRipple],
    }));

    // Remove ripple after animation
    setTimeout(() => {
      setRipples((prev) => ({
        ...prev,
        [id]: prev[id]?.filter((r) => r.key !== newRipple.key) || [],
      }));
    }, 600);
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
      // Go back to practice type selection
      router.push("/app/custom-practice");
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
      isTeamRoleplay: formData.mode === "deca" ? formData.isTeamRoleplay : undefined,
      interviewCluster: formData.mode === "jobInterviewPrep" ? formData.interviewCluster ?? undefined : undefined,
      subject: combinedSubject || undefined,
      targetDurationSeconds: formData.durationMinutes * 60,
      origin: 'custom-practice',
    });

    router.push(`/app/custom-practice/session?draftId=${draft.draftId}`);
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
        const combinedLength = formData.subject.length + pdfText.length;
        const withinManualLimit = formData.subject.length <= MAX_CHARS_MANUAL;
        const withinTotalLimit = combinedLength <= MAX_CHARS_TOTAL;
        return hasEnoughWords && withinManualLimit && withinTotalLimit;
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

  // Get the display step number (1-indexed based on position in steps array)
  const getStepNumber = (step: Step): number => steps.indexOf(step) + 1;

  const currentStepLabel = STEP_LABELS[currentStep];
  const currentStepTitle = STEP_TITLES[currentStep];
  const currentStepDescription = STEP_DESCRIPTIONS[currentStep];
  const currentStepNumber = currentStepIndex + 1;

  const selectionSummary = [
    !modePreSelected && formData.mode
      ? { label: "Practice type", value: getModeTitle(formData.mode) }
      : null,
    formData.mode === "deca" && formData.decaCluster
      ? { label: "DECA cluster", value: getClusterTitle(formData.decaCluster) }
      : null,
    formData.mode === "jobInterviewPrep" && formData.interviewCluster
      ? { label: "Interview type", value: getInterviewClusterTitle(formData.interviewCluster) }
      : null,
    formData.subject
      ? { label: "Brief", value: formData.subject.length > 96 ? `${formData.subject.slice(0, 96)}...` : formData.subject }
      : null,
    { label: "Duration", value: `${formData.durationMinutes} minutes` },
  ].filter((item): item is { label: string; value: string } => item !== null);

  const renderStepContent = () => {
    switch (currentStep) {
      case "mode":
        return (
          <>
            <div className={`${styles.optionsGrid} ${styles.twoCol}`}>
              {PRACTICE_MODES.map((mode) => {
                const isHovered = hoveredOption === `mode-${mode.id}`;
                const isSelected = formData.mode === mode.id;
                return (
                  <div
                    key={mode.id}
                    className={styles.optionWrapper}
                  >
                    <AnimatePresence>
                      {isHovered && !isSelected && (
                        <motion.span
                          className={styles.optionHoverBackground}
                          layoutId="setupOptionHover"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1, transition: { duration: 0.15 } }}
                          exit={{ opacity: 0, transition: { duration: 0.15, delay: 0.2 } }}
                        />
                      )}
                    </AnimatePresence>
                    <button
                      type="button"
                      className={`${styles.optionCard} ${isSelected ? styles.selected : ""} ${isHovered && !isSelected ? styles.optionHovered : ""}`}
                      onClick={(e) => {
                        createRipple(e, `mode-${mode.id}`);
                        handleModeSelect(mode.id);
                      }}
                      onMouseEnter={() => setHoveredOption(`mode-${mode.id}`)}
                      onMouseLeave={() => setHoveredOption(null)}
                    >
                      <span className={styles.rippleContainer}>
                        {ripples[`mode-${mode.id}`]?.map((ripple) => (
                          <span
                            key={ripple.key}
                            className={styles.ripple}
                            style={{
                              width: `${ripple.size}px`,
                              height: `${ripple.size}px`,
                              top: `${ripple.y}px`,
                              left: `${ripple.x}px`,
                            }}
                          />
                        ))}
                      </span>
                      <div className={styles.optionEyebrow}>{mode.eyebrow}</div>
                      <div className={styles.optionTitle}>{mode.title}</div>
                      <div className={styles.optionDesc}>{mode.desc}</div>
                      <div className={styles.optionState}>{isSelected ? "Selected" : "Choose"}</div>
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        );

      case "cluster":
        if (formData.mode === "deca") {
          return (
            <>
              <div className={styles.inputGroup} style={{ marginBottom: 24 }}>
                <label className={styles.inputLabel} htmlFor="isTeamRoleplay">
                  Is this a team roleplay?
                </label>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <input
                    id="isTeamRoleplay"
                    type="checkbox"
                    checked={formData.isTeamRoleplay}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        isTeamRoleplay: e.target.checked,
                      }))
                    }
                    style={{
                      width: 18,
                      height: 18,
                      accentColor: "var(--pp-accent)",
                      flexShrink: 0,
                    }}
                  />
                  <p className={styles.hint} style={{ marginBottom: 0 }}>
                    Keep this off for single-speaker practice. Turn it on when the DECA prompt needs two speakers.
                  </p>
                </div>
              </div>
              <div className={styles.optionsGrid}>
                {DECA_CLUSTERS.map((cluster) => {
                  const isHovered = hoveredOption === `deca-${cluster.id}`;
                  const isSelected = formData.decaCluster === cluster.id;
                  return (
                    <div
                      key={cluster.id}
                      className={styles.optionWrapper}
                    >
                      <AnimatePresence>
                        {isHovered && !isSelected && (
                          <motion.span
                            className={styles.optionHoverBackground}
                            layoutId="setupOptionHover"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1, transition: { duration: 0.15 } }}
                            exit={{ opacity: 0, transition: { duration: 0.15, delay: 0.2 } }}
                          />
                        )}
                      </AnimatePresence>
                      <button
                        type="button"
                        className={`${styles.optionCard} ${isSelected ? styles.selected : ""} ${isHovered && !isSelected ? styles.optionHovered : ""}`}
                        onClick={(e) => {
                          createRipple(e, `deca-${cluster.id}`);
                          handleClusterSelect(cluster.id);
                        }}
                        onMouseEnter={() => setHoveredOption(`deca-${cluster.id}`)}
                        onMouseLeave={() => setHoveredOption(null)}
                      >
                        <span className={styles.rippleContainer}>
                          {ripples[`deca-${cluster.id}`]?.map((ripple) => (
                            <span
                              key={ripple.key}
                              className={styles.ripple}
                              style={{
                                width: `${ripple.size}px`,
                                height: `${ripple.size}px`,
                                top: `${ripple.y}px`,
                                left: `${ripple.x}px`,
                              }}
                            />
                        ))}
                      </span>
                        <div className={styles.optionEyebrow}>DECA track</div>
                        <div className={styles.optionTitle}>{cluster.title}</div>
                        <div className={styles.optionDesc}>{cluster.desc}</div>
                        <div className={styles.optionState}>{isSelected ? "Selected" : "Choose"}</div>
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          );
        }
        if (formData.mode === "jobInterviewPrep") {
          return (
            <>
              <div className={`${styles.optionsGrid} ${styles.twoCol}`}>
                {INTERVIEW_CLUSTERS.map((cluster) => {
                  const isHovered = hoveredOption === `interview-${cluster.id}`;
                  const isSelected = formData.interviewCluster === cluster.id;
                  return (
                    <div
                      key={cluster.id}
                      className={styles.optionWrapper}
                    >
                      <AnimatePresence>
                        {isHovered && !isSelected && (
                          <motion.span
                            className={styles.optionHoverBackground}
                            layoutId="setupOptionHover"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1, transition: { duration: 0.15 } }}
                            exit={{ opacity: 0, transition: { duration: 0.15, delay: 0.2 } }}
                          />
                        )}
                      </AnimatePresence>
                      <button
                        type="button"
                        className={`${styles.optionCard} ${isSelected ? styles.selected : ""} ${isHovered && !isSelected ? styles.optionHovered : ""}`}
                        onClick={(e) => {
                          createRipple(e, `interview-${cluster.id}`);
                          handleInterviewClusterSelect(cluster.id);
                        }}
                        onMouseEnter={() => setHoveredOption(`interview-${cluster.id}`)}
                        onMouseLeave={() => setHoveredOption(null)}
                      >
                        <span className={styles.rippleContainer}>
                          {ripples[`interview-${cluster.id}`]?.map((ripple) => (
                            <span
                              key={ripple.key}
                              className={styles.ripple}
                              style={{
                                width: `${ripple.size}px`,
                                height: `${ripple.size}px`,
                                top: `${ripple.y}px`,
                                left: `${ripple.x}px`,
                              }}
                            />
                        ))}
                      </span>
                        <div className={styles.optionEyebrow}>Interview track</div>
                        <div className={styles.optionTitle}>{cluster.title}</div>
                        <div className={styles.optionDesc}>{cluster.desc}</div>
                        <div className={styles.optionState}>{isSelected ? "Selected" : "Choose"}</div>
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          );
        }
        return null;

      case "subject":
        return (
          <>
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
                  const newValue = e.target.value;
                  const newCombinedLength = newValue.length + pdfText.length;

                  if (newValue.length <= MAX_CHARS_MANUAL && newCombinedLength <= MAX_CHARS_TOTAL) {
                    setFormData((prev) => ({ ...prev, subject: newValue }));
                  } else if (newValue.length <= MAX_CHARS_MANUAL && newCombinedLength > MAX_CHARS_TOTAL) {
                    // Truncate to fit within total limit
                    const maxAllowedManual = MAX_CHARS_TOTAL - pdfText.length;
                    setFormData((prev) => ({ ...prev, subject: newValue.slice(0, maxAllowedManual) }));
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
                  {countWords(formData.subject)}
                  {countWords(pdfText) >= MIN_WORDS && ` (PDF: ${countWords(pdfText)} words)`}
                  {countWords(formData.subject) < MIN_WORDS && countWords(pdfText) < MIN_WORDS && ` / ${MIN_WORDS} words min`}
                </span>
                <span className={`${styles.charCount} ${
                  (formData.subject.length + pdfText.length) > MAX_CHARS_TOTAL ? styles.charCountOver : ''
                }`}>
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
                  {pdfUploading ? "Extracting text..." : "Upload PDF (max 10 pages, 10MB)"}
                </label>

                {pdfFileName && !pdfError && (
                  <div className={styles.pdfSuccessRow}>
                    <p className={styles.pdfSuccess}>
                      Text extracted from {pdfFileName}
                    </p>
                    <button type="button" className={styles.pdfRemoveBtn} onClick={handleRemovePdf}>
                      Remove
                    </button>
                  </div>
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
                max={25}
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
            <div className={styles.reviewGrid}>
              <div className={styles.reviewItem}>
                <span className={styles.reviewLabel}>Practice Type</span>
                <span className={styles.reviewValue}>
                  {formData.mode ? getModeTitle(formData.mode) : "—"}
                  {/* Only show Edit if mode step exists (wasn't pre-selected) */}
                  {!modePreSelected && (
                    <button
                      type="button"
                      className={styles.editBtn}
                      onClick={() => handleEditStep("mode")}
                    >
                      Edit
                    </button>
                  )}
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
              {formData.mode === "deca" && (
                <div className={styles.reviewItem}>
                  <span className={styles.reviewLabel}>Team Roleplay</span>
                  <span className={styles.reviewValue}>
                    {formData.isTeamRoleplay ? "Yes" : "No"}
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
        <div className={styles.kicker}>Custom Practice</div>
        <h1 className={styles.title}>Set up your session</h1>
        <p className={styles.subtitle}>
          Build a focused practice session with the right prompt, pacing, and structure before you begin.
        </p>
      </header>

      <div className={styles.setupShell}>
        <aside className={styles.sidebar}>
          <div className={styles.sidebarPanel}>
            <div className={styles.stepMeta}>
              <span className={styles.stepCount}>
                {String(currentStepNumber).padStart(2, "0")}
              </span>
              <div className={styles.stepMetaCopy}>
                <div className={styles.stepMetaLabel}>Current step</div>
                <h2 className={styles.stepMetaTitle}>{currentStepLabel}</h2>
              </div>
            </div>

            <p className={styles.stepMetaDescription}>{currentStepDescription}</p>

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
                >
                  <span className={styles.progressIndex}>{String(i + 1).padStart(2, "0")}</span>
                  <span className={styles.progressLabel}>{STEP_LABELS[step]}</span>
                </div>
              ))}
            </div>
          </div>

          <div className={styles.sidebarPanel}>
            <div className={styles.sidebarSectionLabel}>Session summary</div>
            <div className={styles.summaryList}>
              {selectionSummary.map((item) => (
                <div key={item.label} className={styles.summaryItem}>
                  <div className={styles.summaryLabel}>{item.label}</div>
                  <div className={styles.summaryValue}>{item.value}</div>
                </div>
              ))}
            </div>
          </div>
        </aside>

        <div className={styles.card}>
          <div className={styles.cardInner}>
            <div className={styles.stepLabel}>Step {getStepNumber(currentStep)}</div>
            <h2 className={styles.stepTitle}>{currentStepTitle}</h2>
            <p className={styles.stepIntro}>{currentStepDescription}</p>
            {renderStepContent()}
          </div>

          <div className={styles.cardFooter}>
            <button type="button" className={styles.backBtn} onClick={handleBack}>
              Back
            </button>

            {currentStep === "review" ? (
              <button
                type="button"
                className={styles.startBtn}
                onClick={handleStartSession}
              >
                Start session
              </button>
            ) : (
              <button
                type="button"
                className={styles.nextBtn}
                onClick={handleNext}
                disabled={!canProceed()}
              >
                Continue
              </button>
            )}
          </div>
        </div>
      </div>

      {showPdfReplaceConfirm && (
        <div className={styles.confirmOverlay}>
          <div className={styles.confirmDialog}>
            <h3 className={styles.confirmTitle}>Replace PDF?</h3>
            <p className={styles.confirmMessage}>
              You already have PDF content ({pdfText.length.toLocaleString()} characters).
              Uploading a new PDF will replace it.
            </p>
            <div className={styles.confirmActions}>
              <button type="button" className={styles.confirmCancel} onClick={handleCancelPdfReplace}>
                Cancel
              </button>
              <button type="button" className={styles.confirmReplace} onClick={handleConfirmPdfReplace}>
                Replace PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SetupPage() {
  return (
    <Suspense fallback={<div className={styles.container}>Loading...</div>}>
      <SetupPageContent />
    </Suspense>
  );
}
