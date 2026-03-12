"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Loader2, Plus, Search } from "lucide-react";
import Link from "next/link";
import { listGeneratedDrills } from "@/lib/services/api";
import { type GeneratedDrillSummary } from "@/lib/types/drills";
import styles from "./aiScenarios.module.css";

function formatCatalogMeta(drill: GeneratedDrillSummary): string {
  if (drill.type === "interview") {
    const modeLabel = drill.mode === "real-time" ? "Real Time" : "Prep Time";
    return `${modeLabel} • ${drill.questionCount ?? 0} questions`;
  }

  return drill.eventName ?? "DECA Roleplay";
}

export default function AIScenariosCatalogPage() {
  const [drills, setDrills] = useState<GeneratedDrillSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const response = await listGeneratedDrills(24, 0);
        if (cancelled) return;
        setDrills(response.drills);
      } catch (loadError) {
        if (cancelled) return;
        setError(loadError instanceof Error ? loadError.message : "Failed to load generated drills");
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
  }, []);

  const filteredDrills = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    if (!normalizedQuery) {
      return drills;
    }

    return drills.filter((drill) => {
      const searchFields = [
        drill.title,
        drill.cluster,
        drill.eventCode,
        drill.eventName,
        drill.type === "interview" ? "interview" : "deca roleplay",
      ];

      return searchFields.some((field) => field?.toLowerCase().includes(normalizedQuery));
    });
  }, [drills, searchQuery]);

  const hasSavedDrills = drills.length > 0;
  const hasFilteredResults = filteredDrills.length > 0;

  return (
    <div className={styles.container}>
      <Link href="/app/drills" prefetch={false} className={styles.backLink}>
        <ArrowLeft size={16} />
        Back to Drills
      </Link>

      <section className={styles.toolbar}>
        <label className={styles.searchContainer} aria-label="Search generated scenarios">
          <Search size={16} className={styles.searchIcon} />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search generated scenarios"
            className={styles.searchInput}
          />
        </label>
        <Link href="/app/drills/ai-scenarios/new" className={styles.generateButton}>
          <Plus size={16} />
          Create New Scenario
        </Link>
      </section>

      {isLoading && (
        <section className={styles.section}>
          <div className={styles.loadingState}>
            <Loader2 size={28} className={`${styles.spin} ${styles.loadingIcon}`} />
            <p className={styles.loadingCopy}>Loading generated drills...</p>
          </div>
        </section>
      )}

      {!isLoading && error && (
        <section className={styles.section}>
          <p className={styles.error}>{error}</p>
        </section>
      )}

      {!isLoading && !error && drills.length === 0 && (
        <section className={styles.section}>
          <div className={styles.emptyState}>
            <h2 className={styles.sectionTitle}>No generated drills yet</h2>
            <p className={styles.sectionDescription}>
              Create your first interview scenario or DECA roleplay and it will appear here as a saved drill you can reopen later.
            </p>
            <Link href="/app/drills/ai-scenarios/new" className={styles.generateButton}>
              <Plus size={16} />
              Create New Scenario
            </Link>
          </div>
        </section>
      )}

      {!isLoading && !error && hasSavedDrills && !hasFilteredResults && (
        <section className={styles.section}>
          <div className={styles.emptyState}>
            <h2 className={styles.sectionTitle}>No matching scenarios</h2>
            <p className={styles.sectionDescription}>
              Try a different search term or create a new scenario.
            </p>
          </div>
        </section>
      )}

      {!isLoading && !error && hasFilteredResults && (
        <section className={styles.section}>
          <div className={styles.sectionHeader}>
            <span className={styles.stepNumber}>1</span>
            <div>
              <h2 className={styles.sectionTitle}>Saved Scenarios</h2>
              <p className={styles.sectionDescription}>Open any saved generated drill to review it and start practice.</p>
            </div>
          </div>

          <div className={styles.catalogGrid}>
            {filteredDrills.map((drill) => (
              <Link
                key={drill.id}
                href={`/app/drills/ai-scenarios/${drill.id}`}
                className={styles.catalogCard}
              >
                <span className={styles.generatedLabel}>
                  {drill.type === "interview" ? "Interview" : drill.eventCode ?? "DECA"}
                </span>
                <h3 className={styles.previewTitle}>{drill.title}</h3>
                <p className={styles.previewMeta}>{formatCatalogMeta(drill)}</p>
                <div className={styles.previewTagRow}>
                  <span className={styles.previewTag}>
                    Created {new Date(drill.createdAt).toLocaleDateString()}
                  </span>
                  {drill.lastOpenedAt && (
                    <span className={styles.previewTag}>
                      Opened {new Date(drill.lastOpenedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
