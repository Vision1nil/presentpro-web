"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import {
  DEMO_DECA_EVENTS,
  DEMO_INTERVIEW_CLUSTERS,
  DEFAULT_DEMO_WIZARD_STATE,
  type DemoTrack,
  type DemoWizardState,
} from "@/lib/demo/wizardState";
import { readDemoWizardState, saveDemoWizardState } from "@/lib/demo/wizardStorage";
import styles from "./demo.module.css";

export function DemoWizardClient() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [state, setState] = useState<DemoWizardState>(() => DEFAULT_DEMO_WIZARD_STATE);

  useEffect(() => {
    setState(readDemoWizardState());
  }, []);

  const persist = (nextState: DemoWizardState) => {
    const persisted = saveDemoWizardState(nextState);
    setState(persisted);
  };

  const onTrackChange = (track: DemoTrack) => {
    persist({ ...state, track });
  };

  const onStartDemo = () => {
    const persisted = saveDemoWizardState(state);
    setState(persisted);

    startTransition(async () => {
      const supabase = getSupabaseBrowserClient();
      const { data } = await supabase?.auth.getUser() ?? {};
      const user = data?.user;
      if (user) {
        const isVerified = Boolean(user.email_confirmed_at ?? user.confirmed_at);
        if (!isVerified) {
          router.push("/demo/check-email");
          return;
        }
        router.push("/demo/session");
        return;
      }
      router.push("/demo/auth?next=/demo/session");
    });
  };

  return (
    <div className={styles.wizardRoot}>
      <div className={styles.trackRow} role="tablist" aria-label="Demo type">
        <button
          type="button"
          className={`${styles.trackPill} ${state.track === "deca" ? styles.trackPillActive : ""}`}
          onClick={() => onTrackChange("deca")}
        >
          DECA
        </button>
        <button
          type="button"
          className={`${styles.trackPill} ${state.track === "interview" ? styles.trackPillActive : ""}`}
          onClick={() => onTrackChange("interview")}
        >
          Interview
        </button>
      </div>

      {state.track === "deca" ? (
        <div className={styles.optionGroup}>
          <label className={styles.label} htmlFor="demo-deca-event">
            Select event
          </label>
          <select
            id="demo-deca-event"
            className={styles.select}
            value={state.decaEventCode}
            onChange={(event) => persist({ ...state, decaEventCode: event.target.value as DemoWizardState["decaEventCode"] })}
          >
            {DEMO_DECA_EVENTS.map((event) => (
              <option key={event.code} value={event.code}>
                {event.code} - {event.shortName}
              </option>
            ))}
          </select>
          <p className={styles.helperText}>
            Start with a fixed built-in scenario for your selected event and test out the feedback flow.
          </p>
        </div>
      ) : (
        <>
          <div className={styles.optionGroup}>
            <span className={styles.label}>Interview cluster</span>
            <div className={styles.chipGrid}>
              {DEMO_INTERVIEW_CLUSTERS.map((cluster) => (
                <button
                  key={cluster.id}
                  type="button"
                  className={`${styles.chip} ${state.interviewCluster === cluster.id ? styles.chipActive : ""}`}
                  onClick={() => persist({ ...state, interviewCluster: cluster.id })}
                >
                  {cluster.name}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.optionGroup}>
            <span className={styles.label}>Interview timing mode</span>
            <div className={styles.modeRow}>
              <button
                type="button"
                className={`${styles.modeCard} ${state.interviewMode === "prep-time" ? styles.modeCardActive : ""}`}
                onClick={() => persist({ ...state, interviewMode: "prep-time" })}
              >
                <strong>Prep time</strong>
                <span>9 minutes to prepare, then a shortened response set.</span>
              </button>
              <button
                type="button"
                className={`${styles.modeCard} ${state.interviewMode === "real-time" ? styles.modeCardActive : ""}`}
                onClick={() => persist({ ...state, interviewMode: "real-time" })}
              >
                <strong>Real time</strong>
                <span>Start right away and jump straight into the feedback flow.</span>
              </button>
            </div>
          </div>
        </>
      )}

      <div className={styles.wizardActions}>
        <Button size="lg" onClick={onStartDemo} disabled={isPending}>
          {isPending ? "Checking account..." : "Start Demo"}
        </Button>
        <p className={styles.termsHint}>
          You will complete quick signup/sign-in before the demo starts.
        </p>
      </div>
    </div>
  );
}
