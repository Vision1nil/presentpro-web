"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { getGeneratedDrill, markGeneratedDrillOpened } from "@/lib/services/api";
import { getGeneratedDrillBackPath } from "@/lib/drillNavigation";
import type { GeneratedAIScenario } from "@/lib/types/drills";
import { GeneratedScenarioPreview } from "../GeneratedScenarioPreview";
import { createGeneratedScenarioDraft, getGeneratedScenarioLaunchPath } from "../generatedScenarioDraft";
import styles from "../aiScenarios.module.css";

export default function GeneratedDrillDetailPage() {
  const params = useParams();
  const router = useRouter();
  const generatedDrillId = typeof params.generatedDrillId === "string" ? params.generatedDrillId : "";
  const [scenario, setScenario] = useState<GeneratedAIScenario | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!generatedDrillId) {
      setError("Generated drill not found");
      setIsLoading(false);
      return;
    }

    let cancelled = false;

    const load = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const record = await getGeneratedDrill(generatedDrillId);
        if (cancelled) return;
        setScenario(record.payload);
        void markGeneratedDrillOpened(generatedDrillId).catch(() => {});
      } catch (loadError) {
        if (cancelled) return;
        setError(loadError instanceof Error ? loadError.message : "Failed to load generated drill");
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [generatedDrillId]);

  const handleStart = async () => {
    if (!scenario) return;

    setIsStarting(true);
    try {
      const draft = createGeneratedScenarioDraft(scenario);
      router.push(getGeneratedScenarioLaunchPath({
        scenario,
        draftId: draft.draftId,
      }));
    } finally {
      setIsStarting(false);
    }
  };

  return (
    <div className={styles.container}>
      <Link href={scenario ? getGeneratedDrillBackPath(scenario) : "/app/drills"} prefetch={false} className={styles.backLink}>
        <ArrowLeft size={16} />
        Back
      </Link>

      {isLoading && (
        <section className={styles.section}>
          <div className={styles.loadingState}>
            <Loader2 size={28} className={`${styles.spin} ${styles.loadingIcon}`} />
            <p className={styles.loadingCopy}>Loading saved scenario...</p>
          </div>
        </section>
      )}

      {!isLoading && error && (
        <section className={styles.section}>
          <p className={styles.error}>{error}</p>
        </section>
      )}

      {!isLoading && scenario && (
        <GeneratedScenarioPreview
          generatedScenario={scenario}
          isStarting={isStarting}
          onStart={handleStart}
        />
      )}
    </div>
  );
}
