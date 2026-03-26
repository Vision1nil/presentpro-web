"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { getImprovementAnalysis, refreshImprovementAnalysis } from "@/lib/services/api";
import type { AnalysisResponse, ImprovementMode, ModeAnalysis } from "@/lib/types/improvements";
import { ImprovementCard } from "./ImprovementCard";
import { ModeToggle } from "./ModeToggle";
import { ResourcesSection } from "./ResourcesSection";
import styles from "./improvements.module.css";

function formatSessionLabel(count: number): string {
  return count === 1 ? "session" : "sessions";
}

function buildUnlockText(params: {
  decaNeeded: number;
  interviewNeeded: number;
  minimumRequired: number;
}): string {
  const { decaNeeded, interviewNeeded, minimumRequired } = params;

  if (decaNeeded > 0 && interviewNeeded > 0) {
    return `You need ${decaNeeded} more DECA ${formatSessionLabel(decaNeeded)} or ${interviewNeeded} more interview ${formatSessionLabel(interviewNeeded)} to unlock insights for that mode.`;
  }

  if (decaNeeded > 0) {
    return `You need ${decaNeeded} more DECA ${formatSessionLabel(decaNeeded)} to unlock DECA insights.`;
  }

  if (interviewNeeded > 0) {
    return `You need ${interviewNeeded} more interview ${formatSessionLabel(interviewNeeded)} to unlock interview insights.`;
  }

  return `Complete at least ${minimumRequired} practice sessions in either DECA or Interview mode to receive personalized improvement recommendations.`;
}

function formatAnalysisDate(value: string): string {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function ImprovementsPage() {
  const router = useRouter();
  const hasFetchedRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResponse | null>(null);
  const [mode, setMode] = useState<ImprovementMode>("deca");

  const fetchAnalysis = useCallback(async () => {
    try {
      setError(null);
      setRefreshError(null);
      const data = await getImprovementAnalysis();
      setAnalysis(data);

      // Auto-select available mode
      if (data.deca && !data.interview) {
        setMode("deca");
      } else if (data.interview && !data.deca) {
        setMode("interview");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load analysis");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (hasFetchedRef.current) return;
    hasFetchedRef.current = true;
    fetchAnalysis();
  }, [fetchAnalysis]);

  const handleRefresh = async () => {
    if (!analysis) return;

    setRefreshing(true);
    setRefreshError(null);
    try {
      const refreshed = await refreshImprovementAnalysis(mode);
      setAnalysis((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          [mode]: {
            topIssues: refreshed.topIssues,
            generatedAt: refreshed.generatedAt,
            hasNewSessions: refreshed.hasNewSessions,
            sessionCount: refreshed.sessionCount,
          },
        };
      });
    } catch (err) {
      setRefreshError(err instanceof Error ? err.message : "Failed to refresh");
    } finally {
      setRefreshing(false);
    }
  };

  const handleStartPlan = async () => {
    router.push(`/app/improvements/plan?mode=${mode}`);
  };

  // Determine available modes
  const availableModes: ImprovementMode[] = [];
  if (analysis?.deca) availableModes.push("deca");
  if (analysis?.interview) availableModes.push("interview");

  const currentAnalysis: ModeAnalysis | null = analysis?.[mode] || null;
  const hasPlanForMode = analysis?.planStatus?.[mode]?.hasPlan ?? false;
  const hasNoEligibleModes = !analysis?.deca && !analysis?.interview;
  const minimumRequired = analysis?.minimumSessionsRequired || 3;
  const decaNeeded = analysis?.modeProgress?.deca?.sessionsNeeded ?? minimumRequired;
  const interviewNeeded = analysis?.modeProgress?.interview?.sessionsNeeded ?? minimumRequired;
  const decaCount = analysis?.modeProgress?.deca?.sessionCount ?? 0;
  const interviewCount = analysis?.modeProgress?.interview?.sessionCount ?? 0;

  if (loading) {
    return (
      <div className={styles.pageContainer}>
        <div className={styles.loadingState}>
          <div className={styles.spinner} />
          <div className={styles.loadingCopy}>
            <p>Loading your improvement insights...</p>
            <span>If this is your first analysis, it may take a moment to generate.</span>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={styles.pageContainer}>
        <div className={styles.errorState}>
          <p>{error}</p>
          <button onClick={() => fetchAnalysis()} className={styles.retryButton}>
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (hasNoEligibleModes) {
    return (
      <div className={styles.pageContainer}>
        <div className={styles.pageHeader}>
          <h1 className={styles.pageTitle}>Your Improvements</h1>
        </div>
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>
          <h2 className={styles.emptyTitle}>Keep Practicing to Unlock Insights</h2>
          <p className={styles.emptyText}>
            {buildUnlockText({
              decaNeeded,
              interviewNeeded,
              minimumRequired,
            })}{" "}
            You currently have {decaCount} DECA {formatSessionLabel(decaCount)} and{" "}
            {interviewCount} interview {formatSessionLabel(interviewCount)}.
          </p>
          <button
            onClick={() => router.push("/app/custom-practice")}
            className={styles.primaryButton}
          >
            Start Practicing
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.pageContainer}>
      <div className={styles.pageHeader}>
        <div className={styles.pageHeaderTop}>
          <span className={styles.pageEyebrow}>Improvement analysis</span>
          {currentAnalysis && (
            <span className={styles.pageHeaderMeta}>
              Updated {formatAnalysisDate(currentAnalysis.generatedAt)}
            </span>
          )}
        </div>
        <div className={styles.pageHeaderMain}>
          <div className={styles.pageHeaderCopy}>
            <h1 className={styles.pageTitle}>Top areas to improve</h1>
            <p className={styles.pageSubtitle}>
              {currentAnalysis
                ? `Recurring issues showing up across ${currentAnalysis.sessionCount} recent ${mode === "deca" ? "DECA" : "interview"} sessions.`
                : "Review the recurring issues that are showing up across your recent sessions."}
            </p>
          </div>
          {availableModes.length > 1 && (
            <ModeToggle
              mode={mode}
              onModeChange={setMode}
              availableModes={availableModes}
            />
          )}
        </div>
      </div>

      {currentAnalysis?.hasNewSessions && (
        <div className={styles.refreshBanner}>
          <span>New sessions available since last analysis</span>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className={styles.refreshButton}
          >
            {refreshing && <span className={styles.refreshButtonSpinner} aria-hidden="true" />}
            <span>{refreshing ? "Refreshing..." : "Refresh Analysis"}</span>
          </button>
        </div>
      )}

      {refreshError && (
        <div className={styles.refreshWarning} role="status" aria-live="polite">
          <div>
            <p>{refreshError}</p>
          </div>
        </div>
      )}

      <div>
        {currentAnalysis && currentAnalysis.topIssues.length > 0 ? (
          <>
          <section className={styles.issuesSection}>
            <div className={styles.analysisSheet}>
              <div className={styles.sectionHeader}>
                <div className={styles.sectionHeadingBlock}>
                  <h2 className={styles.sectionTitle}>Recurring issues</h2>
                  <p className={styles.sectionDescription}>
                    These patterns have shown up repeatedly enough to be worth focused practice.
                    Start with the highest-scoring issue, then work down.
                  </p>
                </div>
                <div className={styles.analysisSummary}>
                  <div className={styles.summaryItem}>
                    <span className={styles.summaryLabel}>Mode</span>
                    <span className={styles.summaryValue}>{mode === "deca" ? "DECA" : "Interview"}</span>
                  </div>
                  <div className={styles.summaryItem}>
                    <span className={styles.summaryLabel}>Sessions reviewed</span>
                    <span className={styles.summaryValue}>{currentAnalysis.sessionCount}</span>
                  </div>
                  <div className={styles.summaryItem}>
                    <span className={styles.summaryLabel}>Issues identified</span>
                    <span className={styles.summaryValue}>{currentAnalysis.topIssues.length}</span>
                  </div>
                </div>
              </div>
              <div className={styles.cardsGrid}>
                {currentAnalysis.topIssues.map((issue, index) => (
                  <ImprovementCard key={issue.id} issue={issue} index={index} />
                ))}
              </div>
            </div>
          </section>

          <section className={styles.planSection}>
            <div className={styles.planCard}>
              <div className={styles.planContent}>
                <h3 className={styles.planTitle}>Create/View your Improvement Plan</h3>
                <p className={styles.planDescription}>
                  Get a personalized practice plan based on your top improvement areas
                  with specific exercises and goals.
                </p>
              </div>
              <button onClick={handleStartPlan} className={styles.planButton}>
                {hasPlanForMode ? "View Plan" : "Create Plan"}
              </button>
            </div>
          </section>
          </>
        ) : (
          <div className={styles.emptyAnalysis}>
            <p>No improvement areas identified yet. Keep practicing!</p>
          </div>
        )}

        <ResourcesSection mode={mode} />
      </div>
    </div>
  );
}
