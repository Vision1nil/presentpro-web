"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Clock, Loader2, Pause, PenLine, Play } from "lucide-react";
import { useRouter } from "next/navigation";
import SessionPage from "@/app/app/custom-practice/session/page";
import { Button } from "@/components/ui/button";
import { saveDraft, getDraft, clearDraft, clearCompletedSession } from "@/lib/storage/draftStorage";
import { getDemoState, getPracticeSession } from "@/lib/services/api";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  buildDemoSessionSummary,
  type DemoWizardState,
} from "@/lib/demo/wizardState";
import { readDemoWizardState } from "@/lib/demo/wizardStorage";
import {
  buildDemoDecaScenarioText,
  buildInterviewScenarioPrompt,
  findDemoInterviewScenario,
  findDemoRoleplay,
} from "@/lib/demo/sessionBuilder";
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

  const prepRequired = useMemo(
    () => (wizardState ? prepSecondsForWizard(wizardState) > 0 : false),
    [wizardState]
  );
  const demoRoleplay = useMemo(
    () => (wizardState?.track === "deca" ? findDemoRoleplay(wizardState.decaEventCode) : null),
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
        const roleplay = findDemoRoleplay(wizardState.decaEventCode);
        if (!roleplay) {
          throw new Error("Demo scenario is unavailable for that event.");
        }

        saveDraft({
          mode: "deca",
          subject: buildDemoDecaScenarioText(roleplay),
          targetDurationSeconds: 5 * 60,
          decaCluster: roleplay.cluster,
          autoEndEnabled: true,
          origin: "demo",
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
  }, [prepRequired, wizardState]);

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

  return (
    <div className={styles.root}>
      <div className={styles.headerArea}>
        <header className={styles.header}>
          <div className={styles.titleRow}>
            <h1 className={styles.title}>
              {wizardState.track === "deca" ? "DECA demo prep" : "Interview demo prep"}
            </h1>
            <span className={styles.prepBadge}>
              <Clock size={14} />
              {wizardState.track === "deca" ? "10 min prep" : "9 min prep"}
            </span>
          </div>
          <p className={styles.subtitle}>{buildDemoSessionSummary(wizardState)}</p>
        </header>
      </div>

      {wizardState.track === "deca" && demoRoleplay ? (
        <div className={styles.contentArea}>
          <iframe
            src={`${demoRoleplay.pdfUrl}#toolbar=0`}
            className={styles.pdfViewer}
            title={demoRoleplay.title}
          />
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
