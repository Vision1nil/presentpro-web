"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Clock, Loader2, Pause, PenLine, Play } from "lucide-react";
import { useRouter } from "next/navigation";
import SessionPage from "@/app/app/custom-practice/session/page";
import { Button } from "@/components/ui/button";
import { saveDraft, getDraft, clearDraft, clearCompletedSession } from "@/lib/storage/draftStorage";
import { getDemoState, getPracticeSession, getPublicDecaCatalog, getPublicDecaCatalogScenario } from "@/lib/services/api";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  buildDemoSessionSummary,
  type DemoWizardState,
} from "@/lib/demo/wizardState";
import { readDemoWizardState } from "@/lib/demo/wizardStorage";
import {
  buildGeneratedDecaScenarioText,
  buildInterviewScenarioPrompt,
  findDemoInterviewScenario,
  selectOldestPublicDecaCatalogScenario,
} from "@/lib/demo/sessionBuilder";
import type { PublicDecaCatalogScenario } from "@/lib/types/publicDecaCatalog";
import prepareStyles from "@/app/app/drills/prepare/prepare.module.css";
import styles from "./session.module.css";

type Step = "loading" | "prep" | "starting" | "live";

async function restoreDemoDraftFromSession(params: {
  sessionId: string;
  existingDraft: ReturnType<typeof getDraft>;
  fallbackWizardState: DemoWizardState;
}) {
  const { session } = await getPracticeSession(params.sessionId, "demo");
  const existingDraft = params.existingDraft;

  if (session.mode === "deca") {
    saveDraft({
      mode: "deca",
      subject: session.subject ?? existingDraft?.subject ?? undefined,
      targetDurationSeconds: 5 * 60,
      decaCluster: (session.deca_cluster as "marketing" | "finance" | "hospitalityTourism" | "businessManagementAdmin" | "entrepreneurship" | null) ?? existingDraft?.decaCluster,
      autoEndEnabled: true,
      origin: "demo",
      generatedDrill: existingDraft?.generatedDrill?.type === "deca" ? existingDraft.generatedDrill : undefined,
    });
    return;
  }

  if (session.mode === "jobInterviewPrep") {
    const cluster =
      (session.interview_cluster as DemoWizardState["interviewCluster"] | null) ??
      existingDraft?.interviewCluster ??
      params.fallbackWizardState.interviewCluster;
    const interviewMode =
      existingDraft?.interviewScenarioMode === "prep-time" ||
      existingDraft?.interviewScenarioMode === "real-time"
        ? existingDraft.interviewScenarioMode
        : params.fallbackWizardState.track === "interview"
          ? params.fallbackWizardState.interviewMode
          : "prep-time";
    const scenario = findDemoInterviewScenario(cluster, interviewMode);

    saveDraft({
      mode: "jobInterviewPrep",
      subject:
        session.subject ??
        (scenario ? buildInterviewScenarioPrompt(scenario) : existingDraft?.subject),
      targetDurationSeconds: 5 * 60,
      interviewCluster: cluster,
      interviewScenarioId: scenario?.id,
      interviewScenarioMode: interviewMode,
      interviewQuestions: scenario?.questions.slice(0, 3) ?? existingDraft?.interviewQuestions,
      autoEndEnabled: true,
      origin: "demo",
    });
  }
}

function prepSecondsForWizard(state: DemoWizardState): number {
  if (state.track === "deca") return 10 * 60;
  return state.interviewMode === "prep-time" ? 9 * 60 : 0;
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function DemoSessionClient() {
  const router = useRouter();
  const [wizardState, setWizardState] = useState<DemoWizardState | null>(null);
  const [step, setStep] = useState<Step>("loading");
  const [prepRemainingSeconds, setPrepRemainingSeconds] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoDecaScenario, setDemoDecaScenario] = useState<PublicDecaCatalogScenario | null>(null);
  const [isLoadingDemoDecaScenario, setIsLoadingDemoDecaScenario] = useState(false);
  const [areJudgeQuestionsRevealed, setAreJudgeQuestionsRevealed] = useState(false);

  const prepRequired = useMemo(
    () => (wizardState ? prepSecondsForWizard(wizardState) > 0 : false),
    [wizardState]
  );
  const demoInterviewScenario = useMemo(
    () =>
      wizardState?.track === "interview"
        ? findDemoInterviewScenario(wizardState.interviewCluster, wizardState.interviewMode)
        : null,
    [wizardState]
  );

  useEffect(() => {
    setAreJudgeQuestionsRevealed(false);
  }, [demoDecaScenario?.title]);

  useEffect(() => {
    if (!wizardState || wizardState.track !== "deca") {
      setDemoDecaScenario(null);
      setIsLoadingDemoDecaScenario(false);
      return;
    }

    let active = true;

    const loadOldestPublishedScenario = async () => {
      setIsLoadingDemoDecaScenario(true);

      try {
        const catalog = await getPublicDecaCatalog(wizardState.decaEventCode);
        if (!active) {
          return;
        }

        const oldestScenario = selectOldestPublicDecaCatalogScenario(catalog.scenarios);
        if (!oldestScenario) {
          throw new Error("No published demo DECA scenario is available for this event.");
        }

        const scenario = await getPublicDecaCatalogScenario(oldestScenario.id);
        if (!active) {
          return;
        }

        setDemoDecaScenario(scenario);
      } catch (loadError) {
        if (!active) {
          return;
        }

        console.warn("[DemoSession] Failed to load oldest published DECA scenario:", loadError);
        setDemoDecaScenario(null);
        setError(
          loadError instanceof Error
            ? loadError.message
            : "Unable to load the demo DECA scenario."
        );
      } finally {
        if (active) {
          setIsLoadingDemoDecaScenario(false);
        }
      }
    };

    void loadOldestPublishedScenario();

    return () => {
      active = false;
    };
  }, [wizardState]);

  useEffect(() => {
    let active = true;

    const hydrate = async () => {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        router.replace("/demo/auth?next=/demo/session");
        return;
      }

      const { data } = await supabase.auth.getUser();
      if (!active) return;

      if (!data.user) {
        router.replace("/demo/auth?next=/demo/session");
        return;
      }

      const isVerified = Boolean(
        data.user.email_confirmed_at ?? data.user.confirmed_at
      );
      if (!isVerified) {
        router.replace("/demo/check-email");
        return;
      }

      try {
        const demoState = await getDemoState();
        if (!active) return;

        if (demoState.billing.isPaid) {
          router.replace("/app");
          return;
        }

        if (demoState.demo.status === "completed" || demoState.demo.status === "expired") {
          router.replace("/demo/results");
          return;
        }

        const storedWizardState = readDemoWizardState();
        const existingDraft = getDraft();

        if (demoState.demo.status === "in_progress" && demoState.demo.sessionId) {
          try {
            await restoreDemoDraftFromSession({
              sessionId: demoState.demo.sessionId,
              existingDraft,
              fallbackWizardState: storedWizardState,
            });
          } catch (restoreError) {
            console.warn("[DemoSession] Failed to restore in-progress demo draft:", restoreError);
            if (existingDraft?.origin === "demo") {
              setWizardState(storedWizardState);
              setStep("live");
              return;
            }
          }

          setWizardState(storedWizardState);
          setStep("live");
          return;
        }

        if (existingDraft?.origin === "demo") {
          clearDraft();
        }
        clearCompletedSession();

        setWizardState(storedWizardState);
        setPrepRemainingSeconds(prepSecondsForWizard(storedWizardState));
        setStep(prepSecondsForWizard(storedWizardState) > 0 ? "prep" : "starting");
      } catch (stateError) {
        console.warn("[DemoSession] Failed to fetch demo state:", stateError);
        const storedWizardState = readDemoWizardState();
        clearDraft();
        clearCompletedSession();
        setWizardState(storedWizardState);
        setPrepRemainingSeconds(prepSecondsForWizard(storedWizardState));
        setStep(prepSecondsForWizard(storedWizardState) > 0 ? "prep" : "starting");
      }
    };

    void hydrate();
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (step !== "prep" || isPaused || prepRemainingSeconds <= 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      setPrepRemainingSeconds((current) => Math.max(0, current - 1));
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [isPaused, prepRemainingSeconds, step]);

  const launchDemo = useCallback(async () => {
    if (!wizardState) return;

    setError(null);
    setStep("starting");

    try {
      if (wizardState.track === "deca") {
        if (!demoDecaScenario) {
          throw new Error("The demo DECA scenario is still loading. Please wait a moment.");
        }

        saveDraft({
          mode: "deca",
          subject: buildGeneratedDecaScenarioText(demoDecaScenario),
          targetDurationSeconds: 5 * 60,
          decaCluster: demoDecaScenario.cluster,
          autoEndEnabled: true,
          origin: "demo",
          generatedDrill: {
            ...demoDecaScenario,
            type: "deca",
          },
        });
      } else {
        const scenario = findDemoInterviewScenario(
          wizardState.interviewCluster,
          wizardState.interviewMode
        );
        if (!scenario) {
          throw new Error("Demo interview scenario is unavailable for that cluster.");
        }

        saveDraft({
          mode: "jobInterviewPrep",
          subject: buildInterviewScenarioPrompt(scenario),
          targetDurationSeconds: 5 * 60,
          interviewCluster: scenario.category,
          interviewScenarioId: scenario.id,
          interviewScenarioMode: wizardState.interviewMode,
          interviewQuestions: scenario.questions.slice(0, 3),
          autoEndEnabled: true,
          origin: "demo",
        });
      }

      setStep("live");
    } catch (launchError) {
      setError(
        launchError instanceof Error
          ? launchError.message
          : "Unable to start the demo session."
      );
      setStep(prepRequired ? "prep" : "loading");
    }
  }, [demoDecaScenario, prepRequired, wizardState]);

  useEffect(() => {
    if (step === "prep" && prepRemainingSeconds === 0) {
      void launchDemo();
    }
  }, [launchDemo, prepRemainingSeconds, step]);

  useEffect(() => {
    if (step === "starting" && wizardState && !prepRequired) {
      void launchDemo();
    }
  }, [launchDemo, prepRequired, step, wizardState]);

  const renderLoadingState = (title: string, subtitle: string) => (
    <div className={styles.loadingState} aria-live="polite">
      <Loader2 size={42} className={styles.loadingSpinner} />
      <div className={styles.loadingCopy}>
        <p className={styles.loadingText}>{title}</p>
        <p className={styles.loadingSubtext}>{subtitle}</p>
      </div>
    </div>
  );

  if (step === "live") {
    return <SessionPage />;
  }

  if (step === "loading") {
    return renderLoadingState(
      "Loading demo session",
      "Pulling your account state and preparing the right demo flow."
    );
  }

  if (!wizardState) {
    return renderLoadingState(
      "Preparing your demo configuration",
      "Restoring your setup so you can jump back in."
    );
  }

  if (step === "starting") {
    return renderLoadingState(
      "Preparing your practice",
      "Configuring camera, audio, and your shortened demo session."
    );
  }

  if (wizardState.track === "deca" && isLoadingDemoDecaScenario && !demoDecaScenario) {
    return renderLoadingState(
      "Loading demo roleplay",
      "Pulling the oldest published DECA scenario for this event."
    );
  }

  return (
    <div className={styles.root}>
      {wizardState.track !== "deca" ? (
        <div className={styles.headerArea}>
          <header className={styles.header}>
            <div className={styles.titleRow}>
              <h1 className={styles.title}>Interview demo prep</h1>
              <span className={styles.prepBadge}>
                <Clock size={14} />
                9 min prep
              </span>
            </div>
            <p className={styles.subtitle}>{buildDemoSessionSummary(wizardState)}</p>
          </header>
        </div>
      ) : null}

      {wizardState.track === "deca" && demoDecaScenario ? (
        <div className={prepareStyles.questionsSection}>
          <div className={prepareStyles.packetShell}>
            <section className={prepareStyles.packetHero}>
              <div className={prepareStyles.packetHeroRow}>
                <span className={prepareStyles.generatedPacketCode}>{demoDecaScenario.eventCode}</span>
                <span className={prepareStyles.packetHeroTag}>DECA demo roleplay</span>
              </div>
              <h2 className={prepareStyles.generatedPacketTitle}>{demoDecaScenario.title}</h2>
              <p className={prepareStyles.generatedPacketMeta}>{demoDecaScenario.eventName}</p>
              <p className={prepareStyles.packetHeroSummary}>
                Demo prep uses the oldest published scenario for this event. Read the
                packet, isolate the performance indicators, and reveal the judge follow-up
                when you want to pressure-test your response.
              </p>
            </section>

            <div className={prepareStyles.packetLayout}>
              <aside className={prepareStyles.packetSidebar}>
                <section className={prepareStyles.sidebarSection}>
                  <span className={prepareStyles.generatedLabel}>Participant Instructions</span>
                  <ol className={prepareStyles.instructionList}>
                    {demoDecaScenario.participantInstructions.map((instruction, index) => (
                      <li key={index} className={prepareStyles.instructionItem}>
                        {instruction}
                      </li>
                    ))}
                  </ol>
                </section>

                <section className={prepareStyles.sidebarSection}>
                  <span className={prepareStyles.generatedLabel}>21st Century Skills</span>
                  <ul className={prepareStyles.skillList}>
                    {demoDecaScenario.twentyFirstCenturySkills.map((skill, index) => (
                      <li key={index} className={prepareStyles.skillItem}>
                        {skill}
                      </li>
                    ))}
                  </ul>
                </section>
              </aside>

              <div className={prepareStyles.packetBody}>
                <section className={prepareStyles.packetSection}>
                  <div className={prepareStyles.sectionHeading}>
                    <span className={prepareStyles.generatedLabel}>Event Situation</span>
                    <h3 className={prepareStyles.sectionTitle}>Start with the role and the situation</h3>
                  </div>

                  <div className={prepareStyles.situationMeta}>
                    <div className={prepareStyles.metaBlock}>
                      <span className={prepareStyles.metaLabel}>Your Role</span>
                      <p className={prepareStyles.metaValue}>{demoDecaScenario.eventSituation.role}</p>
                    </div>
                    <div className={prepareStyles.metaBlock}>
                      <span className={prepareStyles.metaLabel}>Organization</span>
                      <p className={prepareStyles.metaValue}>{demoDecaScenario.eventSituation.organization}</p>
                    </div>
                  </div>

                  <div className={prepareStyles.situationNarrative}>
                    {demoDecaScenario.eventSituation.context.map((paragraph, index) => (
                      <p key={index} className={prepareStyles.generatedText}>{paragraph}</p>
                    ))}
                  </div>

                  <div className={prepareStyles.inlineSection}>
                    <span className={prepareStyles.generatedSubLabel}>Your Task</span>
                    <p className={prepareStyles.generatedText}>{demoDecaScenario.eventSituation.task}</p>
                  </div>

                  <div className={prepareStyles.inlineSection}>
                    <span className={prepareStyles.generatedSubLabel}>Presentation Setup</span>
                    <p className={prepareStyles.generatedText}>
                      {demoDecaScenario.eventSituation.presentationSetup}
                    </p>
                  </div>
                </section>

                <section className={prepareStyles.packetSection}>
                  <div className={prepareStyles.sectionHeading}>
                    <span className={prepareStyles.generatedLabel}>Performance Indicators</span>
                    <h3 className={prepareStyles.sectionTitle}>What the judge is scoring you on</h3>
                  </div>

                  <ol className={prepareStyles.piList}>
                    {demoDecaScenario.performanceIndicators.map((indicator, index) => (
                      <li key={index} className={prepareStyles.piItem}>
                        <span className={prepareStyles.piNumber}>PI {index + 1}</span>
                        <p className={prepareStyles.piText}>{indicator}</p>
                      </li>
                    ))}
                  </ol>
                </section>

                <section className={prepareStyles.packetSection}>
                  <div className={prepareStyles.sectionHeading}>
                    <span className={prepareStyles.generatedLabel}>Judge Role-Play</span>
                    <h3 className={prepareStyles.sectionTitle}>Keep the follow-up hidden until you want it</h3>
                  </div>

                  <div className={prepareStyles.judgeSummary}>
                    <p className={prepareStyles.generatedText}>
                      <strong>Judge role:</strong> {demoDecaScenario.judgeRolePlay.role}
                    </p>
                    <p className={prepareStyles.generatedText}>{demoDecaScenario.judgeRolePlay.motivation}</p>
                    <p className={prepareStyles.generatedText}>{demoDecaScenario.judgeRolePlay.openingLine}</p>
                  </div>

                  <div className={prepareStyles.revealPanel}>
                    <div className={prepareStyles.revealPanelHeader}>
                      <div>
                        <span className={prepareStyles.generatedSubLabel}>Judge Questions</span>
                        <p className={prepareStyles.revealHint}>
                          Reveal these when you&apos;re ready to simulate the follow-up.
                        </p>
                      </div>
                      <button
                        type="button"
                        className={prepareStyles.revealButton}
                        onClick={() => setAreJudgeQuestionsRevealed((current) => !current)}
                        aria-expanded={areJudgeQuestionsRevealed}
                      >
                        {areJudgeQuestionsRevealed ? "Hide questions" : "Reveal questions"}
                      </button>
                    </div>

                    <div
                      className={`${prepareStyles.revealBody} ${!areJudgeQuestionsRevealed ? prepareStyles.revealBodyHidden : ""}`}
                    >
                      {!areJudgeQuestionsRevealed && (
                        <div className={prepareStyles.revealMask}>
                          <p className={prepareStyles.revealMaskText}>
                            Hidden until you choose to reveal the judge follow-up.
                          </p>
                        </div>
                      )}
                      <ol className={prepareStyles.revealQuestionList} aria-hidden={!areJudgeQuestionsRevealed}>
                        {demoDecaScenario.judgeRolePlay.followUpQuestions.map((question, index) => (
                          <li key={index} className={prepareStyles.revealQuestionItem}>
                            {question}
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>

                  <p className={prepareStyles.generatedText}>{demoDecaScenario.judgeRolePlay.closingLine}</p>
                </section>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {wizardState.track === "deca" ? (
        <div className={styles.questionCard}>
          <div className={styles.questionHeader}>
            <span className={styles.questionNumber}>Notes</span>
            <p className={styles.questionText}>Use this scratch pad to sketch your recommendation, support, and closing.</p>
          </div>
          <div className={styles.notesArea}>
            <label className={styles.notesLabel}>
              <PenLine size={13} />
              Scratch pad
            </label>
            <textarea
              className={styles.notesInput}
              placeholder="Jot down your recommendation, evidence, and close..."
              rows={6}
            />
            <p className={styles.notesDisclaimer}>Not saved — this is just for prep.</p>
          </div>
        </div>
      ) : null}

      {wizardState.track === "interview" && demoInterviewScenario ? (
        <div className={styles.questionsSection}>
          <p className={styles.scenarioDescription}>{demoInterviewScenario.description}</p>
          <div className={styles.questionsGrid}>
            {demoInterviewScenario.questions.slice(0, 3).map((question, index) => (
              <div key={`${question.text}-${index}`} className={styles.questionCard}>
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
                    placeholder="Jot down key points, examples, or an outline..."
                    rows={3}
                  />
                  <p className={styles.notesDisclaimer}>Not saved — this is just for prep.</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      <div className={styles.timerArea}>
        <div className={`${styles.timer} ${prepRemainingSeconds <= 30 ? styles.timerRed : prepRemainingSeconds <= 60 ? styles.timerYellow : styles.timerGreen}`}>
          <span className={styles.timerLabel}>{isPaused ? "Paused" : "Time Remaining"}</span>
          <span className={styles.timerValue}>{formatTime(prepRemainingSeconds)}</span>
        </div>
        <button type="button" className={styles.pauseButton} onClick={() => setIsPaused((current) => !current)}>
          {isPaused ? (
            <>
              <Play size={18} />
              Resume
            </>
          ) : (
            <>
              <Pause size={18} />
              Pause
            </>
          )}
        </button>
      </div>

      <div className={styles.actionsArea}>
        <Button type="button" size="lg" onClick={() => void launchDemo()}>
          Start Practice
        </Button>
      </div>

      {error ? <p className={styles.error}>{error}</p> : null}
    </div>
  );
}
