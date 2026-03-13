"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SessionPage from "@/app/app/custom-practice/session/page";
import { Button } from "@/components/ui/button";
import { saveDraft, getDraft } from "@/lib/storage/draftStorage";
import { getDemoState, extractPdfFromUrl } from "@/lib/services/api";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  buildDemoSessionSummary,
  type DemoWizardState,
} from "@/lib/demo/wizardState";
import { readDemoWizardState } from "@/lib/demo/wizardStorage";
import {
  buildDemoDecaPrompt,
  buildInterviewScenarioPrompt,
  findDemoInterviewScenario,
  findDemoRoleplay,
} from "@/lib/demo/sessionBuilder";
import styles from "./session.module.css";

type Step = "loading" | "prep" | "starting" | "live";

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
  const [isPending, startTransition] = useTransition();
  const [wizardState, setWizardState] = useState<DemoWizardState | null>(null);
  const [step, setStep] = useState<Step>("loading");
  const [prepRemainingSeconds, setPrepRemainingSeconds] = useState(0);
  const [prepStarted, setPrepStarted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const prepRequired = useMemo(
    () => (wizardState ? prepSecondsForWizard(wizardState) > 0 : false),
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
      } catch (stateError) {
        console.warn("[DemoSession] Failed to fetch demo state:", stateError);
      }

      const existingDraft = getDraft();
      if (existingDraft?.origin === "demo") {
        setStep("live");
        return;
      }

      const storedWizardState = readDemoWizardState();
      setWizardState(storedWizardState);
      setPrepRemainingSeconds(prepSecondsForWizard(storedWizardState));
      setStep(prepSecondsForWizard(storedWizardState) > 0 ? "prep" : "starting");
    };

    void hydrate();
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (step !== "prep" || !prepStarted || prepRemainingSeconds <= 0) {
      return;
    }

    const timer = window.setTimeout(() => {
      setPrepRemainingSeconds((current) => Math.max(0, current - 1));
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [prepRemainingSeconds, prepStarted, step]);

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

        const extracted = await extractPdfFromUrl(roleplay.pdfUrl, "demo");
        saveDraft({
          mode: "deca",
          subject: buildDemoDecaPrompt({
            eventCode: wizardState.decaEventCode,
            extractedText: extracted.text,
          }),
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
    if (step === "prep" && prepStarted && prepRemainingSeconds === 0) {
      void launchDemo();
    }
  }, [launchDemo, prepRemainingSeconds, prepStarted, step]);

  if (step === "live") {
    return <SessionPage />;
  }

  if (step === "loading") {
    return <p className={styles.loading}>Loading your demo session...</p>;
  }

  if (!wizardState) {
    return <p className={styles.loading}>Preparing your demo configuration...</p>;
  }

  if (step === "starting") {
    return <p className={styles.loading}>Preparing your live demo session...</p>;
  }

  return (
    <div className={styles.root}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>Demo prep</p>
        <h1 className={styles.title}>
          {wizardState.track === "deca" ? "Shortened DECA demo" : "Shortened interview demo"}
        </h1>
        <p className={styles.subtitle}>{buildDemoSessionSummary(wizardState)}</p>
      </header>

      <div className={styles.grid}>
        <section className={styles.card}>
          <h2>Before the live session</h2>
          <ul>
            <li>Prep time is available here before your shortened live practice begins.</li>
            <li>Speaking time is capped at 5 minutes in the demo.</li>
            <li>The recording UI matches the paid app, but demo video is not saved.</li>
          </ul>
        </section>
        <section className={styles.card}>
          <h2>After the session</h2>
          <ul>
            <li>You will get coach notes on the `/demo/results` screen.</li>
            <li>Coach chat is limited to 2 user messages.</li>
            <li>Upgrade after the demo to unlock full session timing and paid routes.</li>
          </ul>
        </section>
      </div>

      <div className={styles.actions}>
        {!prepStarted ? (
          <Button size="lg" onClick={() => setPrepStarted(true)} disabled={isPending}>
            Start Prep Timer
          </Button>
        ) : (
          <div className={styles.runtimeNotice}>
            <p className={styles.timerLabel}>Prep time remaining</p>
            <p className={styles.timerValue}>{formatTime(prepRemainingSeconds)}</p>
          </div>
        )}

        <Button size="lg" variant="secondary" onClick={() => startTransition(() => void launchDemo())}>
          Skip to Live Demo
        </Button>
      </div>

      {error ? <p className={styles.error}>{error}</p> : null}

      <p className={styles.termsHint}>
        Need a different setup? <Link href="/demo">Go back to the demo configurator</Link>.
      </p>
    </div>
  );
}
