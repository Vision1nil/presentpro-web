"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ArrowLeft, Play, Pause, Clock, AlertCircle, Loader2, PenLine } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { DECA_ROLEPLAYS } from "@/lib/data/deca-roleplays";
import { INTERVIEW_SCENARIOS } from "@/lib/data/interview-scenarios";
import {
  extractPdfFromUrl,
  getPublicDecaCatalogScenario,
  tweakInterviewQuestions,
} from "@/lib/services/api";
import { getDraft, saveDraft } from "@/lib/storage/draftStorage";
import { getPrepareBackPath } from "@/lib/drillNavigation";
import type {
  DecaRoleplay,
  GeneratedInterviewQuestionCount,
  InterviewScenario,
} from "@/lib/types/drills";
import { getDecaEvent } from "@/lib/types/drills";
import type { SelfPracticeDraft } from "@/lib/types/practice";
import {
  createGeneratedScenarioDraftFromPublicCatalogScenario,
  getGeneratedScenarioLaunchPath,
} from "@/app/app/drills/ai-scenarios/generatedScenarioDraft";
import styles from "./prepare.module.css";

type DrillType = "deca" | "interview";
const SECONDS_PER_QUESTION = 180; // 3 minutes per question
type ExtractingState = "idle" | "extracting" | "error";
type PrepareInterviewScenario = Omit<InterviewScenario, "questionCount"> & {
  questionCount: GeneratedInterviewQuestionCount;
};

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function formatQuestionsAsContent(scenario: PrepareInterviewScenario): string {
  const lines: string[] = [];
  lines.push(`Interview Scenario: ${scenario.title}`);
  lines.push("");
  lines.push(scenario.description);
  lines.push("");
  lines.push("Questions:");
  lines.push("");
  scenario.questions.forEach((question, index) => {
    lines.push(`${index + 1}. ${question.text}`);
    lines.push("");
  });
  return lines.join("\n");
}

export default function PreparePage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  // URL params
  const type = searchParams.get("type") as DrillType | null;
  const id = searchParams.get("id");
  const draftId = searchParams.get("draftId");
  const catalogScenarioId = searchParams.get("catalogScenarioId");
  const prepTimeParam = searchParams.get("prepTime");
  const prepTimeMinutes = prepTimeParam ? parseInt(prepTimeParam, 10) : 10;
  const interviewerRole = searchParams.get("interviewerRole") || undefined;
  const interviewingFor = searchParams.get("interviewingFor") || undefined;

  // Drill data
  const [roleplay, setRoleplay] = useState<DecaRoleplay | null>(null);
  const [scenario, setScenario] = useState<PrepareInterviewScenario | null>(null);
  const [tweakedScenario, setTweakedScenario] = useState<PrepareInterviewScenario | null>(null);
  const [generatedDraft, setGeneratedDraft] = useState<SelfPracticeDraft | null>(null);

  // State
  const [initialLoading, setInitialLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number>(prepTimeMinutes * 60);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isFinished, setIsFinished] = useState<boolean>(false);
  const [extractingState, setExtractingState] = useState<ExtractingState>("idle");
  const [extractError, setExtractError] = useState<string | null>(null);
  const [areJudgeQuestionsRevealed, setAreJudgeQuestionsRevealed] = useState<boolean>(false);

  // Refs
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Load drill data based on type
  useEffect(() => {
    setError(null);
    setInitialLoading(true);

    if (draftId) {
      const storedDraft = getDraft();
      if (!storedDraft || storedDraft.draftId !== draftId || !storedDraft.generatedDrill) {
        setError("Generated drill not found");
        setInitialLoading(false);
        return;
      }

      setGeneratedDraft(storedDraft);

      if (storedDraft.generatedDrill.type === "interview") {
        const questions = storedDraft.interviewQuestions ?? [];
        const generatedScenario: PrepareInterviewScenario = {
          id: storedDraft.interviewScenarioId ?? `generated-${storedDraft.draftId}`,
          category: storedDraft.interviewCluster ?? "general",
          mode: storedDraft.generatedDrill.mode,
          title: storedDraft.generatedDrill.title,
          description: storedDraft.generatedDrill.description,
          questionCount: storedDraft.generatedDrill.questionCount,
          questions,
        };
        setScenario(generatedScenario);
        setTweakedScenario(generatedScenario);
      }

      setInitialLoading(false);
      return;
    }

    if (catalogScenarioId) {
      let cancelled = false;

      const loadPublishedScenario = async () => {
        try {
          const publishedScenario = await getPublicDecaCatalogScenario(catalogScenarioId);
          if (cancelled) {
            return;
          }

          const draft = createGeneratedScenarioDraftFromPublicCatalogScenario(publishedScenario);
          router.replace(
            getGeneratedScenarioLaunchPath({
              scenario: publishedScenario,
              draftId: draft.draftId,
              prepTimeMinutes,
            })
          );
        } catch (error) {
          if (cancelled) {
            return;
          }

          console.error("[PreparePage] Failed to load published DECA scenario:", error);
          setError("Published DECA scenario not found");
          setInitialLoading(false);
        }
      };

      void loadPublishedScenario();

      return () => {
        cancelled = true;
      };
    }

    if (!type || !id) {
      setError("Missing drill type or ID");
      setInitialLoading(false);
      return;
    }

    if (type === "deca") {
      const found = DECA_ROLEPLAYS.find((r) => r.id === id);
      if (!found) {
        setError(`DECA roleplay not found: ${id}`);
        setInitialLoading(false);
        return;
      }
      setRoleplay(found);
      setInitialLoading(false);
    } else if (type === "interview") {
      const found = INTERVIEW_SCENARIOS.find((s) => s.id === id);
      if (!found) {
        setError(`Interview scenario not found: ${id}`);
        setInitialLoading(false);
        return;
      }
      setScenario(found);
      setInitialLoading(false);
    } else {
      setError(`Unknown drill type: ${type}`);
      setInitialLoading(false);
    }
  }, [type, id, draftId, catalogScenarioId, prepTimeMinutes, router]);

  // Tweak questions based on context
  useEffect(() => {
    if (generatedDraft?.generatedDrill?.type === "interview") return;
    if (type !== "interview" || !scenario) return;
    if (!interviewerRole && !interviewingFor) {
      setTweakedScenario(scenario);
      return;
    }

    const tweak = async () => {
      try {
        const result = await tweakInterviewQuestions({
          questions: scenario.questions,
          interviewerRole,
          interviewingFor,
        });
        setTweakedScenario({
          ...scenario,
          questions: result.questions,
        });
      } catch {
        // Fallback to original questions
        setTweakedScenario(scenario);
      }
    };

    tweak();
  }, [type, scenario, interviewerRole, interviewingFor, generatedDraft]);

  useEffect(() => {
    setAreJudgeQuestionsRevealed(false);
  }, [generatedDraft?.draftId]);

  // Timer logic
  useEffect(() => {
    if (initialLoading || error || isPaused || isFinished) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          setIsFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [initialLoading, error, isPaused, isFinished]);

  // Toggle pause
  const togglePause = useCallback(() => {
    setIsPaused((prev) => !prev);
  }, []);

  // Handle continue to session
  const handleContinue = useCallback(async () => {
    if (generatedDraft) {
      router.push(`/app/custom-practice/session?draftId=${generatedDraft.draftId}`);
      return;
    }

    if (!type || !id) return;

    // For DECA, extract PDF content first
    if (type === "deca" && roleplay) {
      setExtractingState("extracting");
      setExtractError(null);

      try {
        const result = await extractPdfFromUrl(roleplay.pdfUrl);

        // Save draft with extracted content, including event name for AI context
        const eventInfo = getDecaEvent(roleplay.eventCode);
        const eventPrefix = eventInfo
          ? `DECA Event: ${roleplay.eventCode} - ${eventInfo.name}\n\n`
          : "";
        const draft = saveDraft({
          mode: "deca",
          subject: eventPrefix + result.text,
          targetDurationSeconds: 10 * 60,
          decaCluster: roleplay.cluster,
          origin: 'drills',
        });

        router.push(`/app/custom-practice/session?draftId=${draft.draftId}`);
      } catch (err) {
        console.error("PDF extraction error:", err);
        setExtractingState("error");
        setExtractError("Failed to extract PDF content. Please try again.");
      }
      return;
    }

    // For interview, use tweaked questions (or original if not yet tweaked)
    if (type === "interview" && tweakedScenario) {
      const content = formatQuestionsAsContent(tweakedScenario);
      const draft = saveDraft({
        mode: "jobInterviewPrep",
        subject: content,
        targetDurationSeconds: tweakedScenario.questionCount * SECONDS_PER_QUESTION,
        interviewCluster: tweakedScenario.category,
        interviewerRole,
        interviewingFor,
        interviewScenarioId: tweakedScenario.id,
        interviewScenarioMode: "prep-time",
        interviewQuestions: tweakedScenario.questions,
        autoEndEnabled: true,
        origin: 'drills',
      });

      router.push(`/app/custom-practice/session?draftId=${draft.draftId}`);
    }
  }, [generatedDraft, type, id, roleplay, tweakedScenario, router, interviewerRole, interviewingFor]);

  // Auto-redirect when timer finishes
  useEffect(() => {
    if (!isFinished) return;

    // Small delay to show "Time's up!" before redirect
    const redirectTimeout = setTimeout(() => {
      handleContinue();
    }, 1000);

    return () => clearTimeout(redirectTimeout);
  }, [isFinished, handleContinue]);

  // Get back link based on drill type
  const backLink = getPrepareBackPath({
    type,
    roleplayEventCode: roleplay?.eventCode,
    interviewCategory: scenario?.category,
    generatedDrill: generatedDraft?.generatedDrill,
    decaCluster: generatedDraft?.decaCluster,
    interviewCluster: generatedDraft?.interviewCluster,
  });

  // Get title
  const title = generatedDraft?.generatedDrill?.title ?? roleplay?.title ?? scenario?.title ?? "Preparation";
  const showHeaderCard = !(generatedDraft?.generatedDrill?.type === "deca");

  // Timer color based on remaining time
  const getTimerColor = (): string => {
    if (timeRemaining <= 30) return styles.timerRed;
    if (timeRemaining <= 60) return styles.timerYellow;
    return styles.timerGreen;
  };

  // Loading state
  if (initialLoading) {
    return (
      <div className={styles.container}>
        <div className={styles.loadingState}>
          <Loader2 size={48} className={styles.loadingSpinner} />
          <p className={styles.loadingText}>Loading...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className={styles.container}>
        <Link href="/app/drills" prefetch={false} className={styles.backLink}>
          <ArrowLeft size={16} />
          Back to Drills
        </Link>
        <div className={styles.errorState}>
          <AlertCircle size={48} className={styles.errorIcon} />
          <h1 className={styles.errorTitle}>Unable to Load Drill</h1>
          <p className={styles.errorMessage}>{error}</p>
          <Link href="/app/drills" prefetch={false} className={styles.errorLink}>
            Return to Drills
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.headerArea}>
        <Link href={backLink} className={styles.backLink}>
          <ArrowLeft size={16} />
          Back
        </Link>

        {showHeaderCard && (
          <header className={styles.header}>
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <div className={styles.headerEyebrow}>
                {type === "deca" || generatedDraft?.generatedDrill?.type === "deca"
                  ? "DECA prep workspace"
                  : "Interview prep workspace"}
              </div>
              <div className={styles.titleRow}>
                <h1 className={styles.title}>{title}</h1>
                <span className={styles.prepBadge}>
                  <Clock size={14} />
                  {prepTimeMinutes} min prep
                </span>
              </div>
              {type === "deca" && roleplay && !generatedDraft && (
                <p className={styles.subtitle}>
                  {roleplay.eventCode} - {roleplay.topic}
                </p>
              )}
              {type === "interview" && scenario && !generatedDraft && (
                <p className={styles.subtitle}>
                  {scenario.category.charAt(0).toUpperCase() + scenario.category.slice(1)} Interview - {scenario.questionCount} questions
                </p>
              )}
              {generatedDraft?.generatedDrill?.type === "interview" && scenario && (
                <p className={styles.subtitle}>
                  {scenario.category.charAt(0).toUpperCase() + scenario.category.slice(1)} Interview - {scenario.questionCount} questions
                </p>
              )}
            </motion.div>
          </header>
        )}
      </div>

      {/* Content area — DECA PDF or interview loading */}
      {type === "deca" && roleplay && !generatedDraft && (
        <motion.div
          className={styles.contentArea}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          <iframe
            src={`${roleplay.pdfUrl}#toolbar=0`}
            className={styles.pdfViewer}
            title={roleplay.title}
          />
        </motion.div>
      )}

      {generatedDraft?.generatedDrill?.type === "deca" && (
        <motion.div
          className={styles.questionsSection}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          <div className={styles.packetShell}>
            <section className={styles.packetHero}>
              <div className={styles.packetHeroRow}>
                <span className={styles.generatedPacketCode}>{generatedDraft.generatedDrill.eventCode}</span>
                <span className={styles.packetHeroTag}>DECA roleplay prep</span>
              </div>
              <h2 className={styles.generatedPacketTitle}>{generatedDraft.generatedDrill.title}</h2>
              <p className={styles.generatedPacketMeta}>{generatedDraft.generatedDrill.eventName}</p>
              <p className={styles.packetHeroSummary}>
                Read the situation first, isolate the performance indicators, then reveal
                the judge follow-up when you&apos;re ready to pressure-test your response.
              </p>
            </section>

            <div className={styles.packetLayout}>
              <aside className={styles.packetSidebar}>
                <section className={styles.sidebarSection}>
                  <span className={styles.generatedLabel}>Participant Instructions</span>
                  <ol className={styles.instructionList}>
                    {generatedDraft.generatedDrill.participantInstructions.map((instruction, index) => (
                      <li key={index} className={styles.instructionItem}>
                        {instruction}
                      </li>
                    ))}
                  </ol>
                </section>

                <section className={styles.sidebarSection}>
                  <span className={styles.generatedLabel}>21st Century Skills</span>
                  <ul className={styles.skillList}>
                    {generatedDraft.generatedDrill.twentyFirstCenturySkills.map((skill, index) => (
                      <li key={index} className={styles.skillItem}>
                        {skill}
                      </li>
                    ))}
                  </ul>
                </section>
              </aside>

              <div className={styles.packetBody}>
                <section className={styles.packetSection}>
                  <div className={styles.sectionHeading}>
                    <span className={styles.generatedLabel}>Event Situation</span>
                    <h3 className={styles.sectionTitle}>Start with the role and the situation</h3>
                  </div>

                  <div className={styles.situationMeta}>
                    <div className={styles.metaBlock}>
                      <span className={styles.metaLabel}>Your Role</span>
                      <p className={styles.metaValue}>{generatedDraft.generatedDrill.eventSituation.role}</p>
                    </div>
                    <div className={styles.metaBlock}>
                      <span className={styles.metaLabel}>Organization</span>
                      <p className={styles.metaValue}>{generatedDraft.generatedDrill.eventSituation.organization}</p>
                    </div>
                  </div>

                  <div className={styles.situationNarrative}>
                    {generatedDraft.generatedDrill.eventSituation.context.map((paragraph, index) => (
                      <p key={index} className={styles.generatedText}>{paragraph}</p>
                    ))}
                  </div>

                  <div className={styles.inlineSection}>
                    <span className={styles.generatedSubLabel}>Your Task</span>
                    <p className={styles.generatedText}>{generatedDraft.generatedDrill.eventSituation.task}</p>
                  </div>

                  <div className={styles.inlineSection}>
                    <span className={styles.generatedSubLabel}>Presentation Setup</span>
                    <p className={styles.generatedText}>
                      {generatedDraft.generatedDrill.eventSituation.presentationSetup}
                    </p>
                  </div>
                </section>

                <section className={styles.packetSection}>
                  <div className={styles.sectionHeading}>
                    <span className={styles.generatedLabel}>Performance Indicators</span>
                    <h3 className={styles.sectionTitle}>What the judge is scoring you on</h3>
                  </div>

                  <ol className={styles.piList}>
                    {generatedDraft.generatedDrill.performanceIndicators.map((indicator, index) => (
                      <li key={index} className={styles.piItem}>
                        <span className={styles.piNumber}>PI {index + 1}</span>
                        <p className={styles.piText}>{indicator}</p>
                      </li>
                    ))}
                  </ol>
                </section>

                <section className={styles.packetSection}>
                  <div className={styles.sectionHeading}>
                    <span className={styles.generatedLabel}>Judge Role-Play</span>
                    <h3 className={styles.sectionTitle}>Keep the follow-up hidden until you want it</h3>
                  </div>

                  <div className={styles.judgeSummary}>
                    <p className={styles.generatedText}>
                      <strong>Judge role:</strong> {generatedDraft.generatedDrill.judgeRolePlay.role}
                    </p>
                    <p className={styles.generatedText}>{generatedDraft.generatedDrill.judgeRolePlay.motivation}</p>
                    <p className={styles.generatedText}>{generatedDraft.generatedDrill.judgeRolePlay.openingLine}</p>
                  </div>

                  <div className={styles.revealPanel}>
                    <div className={styles.revealPanelHeader}>
                      <div>
                        <span className={styles.generatedSubLabel}>Judge Questions</span>
                        <p className={styles.revealHint}>
                          Reveal these when you&apos;re ready to simulate the follow-up.
                        </p>
                      </div>
                      <button
                        type="button"
                        className={styles.revealButton}
                        onClick={() => setAreJudgeQuestionsRevealed((current) => !current)}
                        aria-expanded={areJudgeQuestionsRevealed}
                      >
                        {areJudgeQuestionsRevealed ? "Hide questions" : "Reveal questions"}
                      </button>
                    </div>

                    <div
                      className={`${styles.revealBody} ${!areJudgeQuestionsRevealed ? styles.revealBodyHidden : ""}`}
                    >
                      {!areJudgeQuestionsRevealed && (
                        <div className={styles.revealMask}>
                          <p className={styles.revealMaskText}>
                            Hidden until you choose to reveal the judge follow-up.
                          </p>
                        </div>
                      )}
                      <ol className={styles.revealQuestionList} aria-hidden={!areJudgeQuestionsRevealed}>
                        {generatedDraft.generatedDrill.judgeRolePlay.followUpQuestions.map((question, index) => (
                          <li key={index} className={styles.revealQuestionItem}>
                            {question}
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>

                  <p className={styles.generatedText}>{generatedDraft.generatedDrill.judgeRolePlay.closingLine}</p>
                </section>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {(type === "interview" || generatedDraft?.generatedDrill?.type === "interview") && scenario && !tweakedScenario && !generatedDraft && (
        <motion.div
          className={styles.contentArea}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          <div className={styles.loadingState}>
            <Loader2 size={32} className={styles.loadingSpinner} />
            <p className={styles.loadingText}>Personalizing questions...</p>
          </div>
        </motion.div>
      )}

      {/* Interview questions — rendered directly on page */}
      {(type === "interview" || generatedDraft?.generatedDrill?.type === "interview") && tweakedScenario && (
        <motion.div
          className={styles.questionsSection}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          <p className={styles.scenarioDescription}>{tweakedScenario.description}</p>
          {generatedDraft?.generatedDrill?.type === "interview" && (
            <div className={styles.generatedContextCard}>
              <span className={styles.generatedLabel}>Interviewer Context</span>
              <p className={styles.generatedContextTitle}>{generatedDraft.generatedDrill.interviewerContext.role}</p>
              <p className={styles.generatedText}>{generatedDraft.generatedDrill.interviewerContext.setting}</p>
              <p className={styles.generatedText}>{generatedDraft.generatedDrill.interviewerContext.openingLine}</p>
            </div>
          )}
          <div className={styles.questionsGrid}>
            {tweakedScenario.questions.map((question, index) => (
              <div key={index} className={styles.questionCard}>
                <div className={styles.questionHeader}>
                  <span className={styles.questionNumber}>{index + 1}.</span>
                  <p className={styles.questionText}>{question.text}</p>
                </div>
                <div className={styles.notesArea}>
                  <label className={styles.notesLabel}>
                    <PenLine size={13} />
                    Scratch pad
                  </label>
                  <textarea
                    className={styles.notesInput}
                    placeholder="Jot down key points, examples, or a rough outline..."
                    rows={3}
                  />
                  <p className={styles.notesDisclaimer}>Not saved — for your prep only</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Timer */}
      <motion.div
        className={styles.timerArea}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.2 }}
      >
        <div className={`${styles.timer} ${getTimerColor()}`}>
          <span className={styles.timerLabel}>
            {isFinished ? "Time's up!" : isPaused ? "Paused" : "Time Remaining"}
          </span>
          <span className={styles.timerValue}>{formatTime(timeRemaining)}</span>
        </div>

        <button
          onClick={togglePause}
          className={styles.pauseButton}
          disabled={isFinished}
        >
          {isPaused ? (
            <>
              <Play size={20} />
              Resume
            </>
          ) : (
            <>
              <Pause size={20} />
              Pause
            </>
          )}
        </button>
      </motion.div>

      {/* Actions */}
      <motion.div
        className={styles.actionsArea}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.3 }}
      >
        {extractError && (
          <p className={styles.extractError}>{extractError}</p>
        )}
        <Link href={backLink} className={styles.cancelButton}>
          Cancel
        </Link>
        <button
          onClick={handleContinue}
          className={styles.continueButton}
          disabled={extractingState === "extracting" || (type === "interview" && !tweakedScenario)}
        >
          {extractingState === "extracting" ? (
            <>
              <Loader2 size={18} className={styles.buttonSpinner} />
              Extracting...
            </>
          ) : type === "interview" && !tweakedScenario ? (
            <>
              <Loader2 size={18} className={styles.buttonSpinner} />
              Preparing...
            </>
          ) : (
            "Continue to Practice"
          )}
        </button>
      </motion.div>
    </div>
  );
}
