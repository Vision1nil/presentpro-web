"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { getPublicDecaCatalog } from "@/lib/services/api";
import {
  type PublicDecaCatalogResponse,
  type PublicDecaCatalogScenarioSummary,
} from "@/lib/types/publicDecaCatalog";
import { getDecaEvent, getDecaCluster, type DecaEvent } from "@/lib/types/drills";
import { HoverEffect, type HoverEffectItem } from "@/components/ui/card-hover-effect";
import DrillModal from "@/components/ui/drill-modal";
import SearchInput from "@/components/ui/search-input";
import styles from "./roleplayList.module.css";

export default function DecaRoleplayListPage() {
  const params = useParams();
  const router = useRouter();

  const eventCode = (params.eventCode as string).toUpperCase() as DecaEvent;
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedScenario, setSelectedScenario] =
    useState<PublicDecaCatalogScenarioSummary | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [catalog, setCatalog] = useState<PublicDecaCatalogResponse | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [refreshNonce, setRefreshNonce] = useState(0);

  const eventInfo = getDecaEvent(eventCode);
  const clusterInfo = eventInfo ? getDecaCluster(eventInfo.cluster) : undefined;
  const normalizedSearchQuery = searchQuery.trim();

  useEffect(() => {
    let isCancelled = false;
    const timer = window.setTimeout(() => {
      const loadCatalog = async () => {
        setCatalogLoading(true);
        setCatalogError(null);

        try {
          const response = await getPublicDecaCatalog(eventCode, normalizedSearchQuery);
          if (isCancelled) {
            return;
          }

          setCatalog(response);
        } catch (error) {
          if (isCancelled) {
            return;
          }

          setCatalog(null);
          setCatalogError(
            error instanceof Error
              ? error.message
              : "Failed to load published DECA catalog"
          );
        } finally {
          if (!isCancelled) {
            setCatalogLoading(false);
          }
        }
      };

      void loadCatalog();
    }, 150);

    return () => {
      isCancelled = true;
      window.clearTimeout(timer);
    };
  }, [eventCode, normalizedSearchQuery, refreshNonce]);

  const scenarios = useMemo(() => catalog?.scenarios ?? [], [catalog]);

  const hoverEffectItems: HoverEffectItem[] = useMemo(() => {
    return scenarios.map((scenario) => ({
      id: scenario.id,
      title: scenario.title,
      description: scenario.topic,
      badges: [{ label: scenario.topic }],
      onClick: () => {
        setSelectedScenario(scenario);
        setIsModalOpen(true);
      },
    }));
  }, [scenarios]);

  const handleStart = (prepTimeMinutes: number) => {
    if (!selectedScenario) {
      return;
    }

    setIsModalOpen(false);

    const params = new URLSearchParams({
      catalogScenarioId: selectedScenario.id,
      prepTime: prepTimeMinutes.toString(),
    });

    router.push(`/app/drills/prepare?${params.toString()}`);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedScenario(null);
  };

  if (!eventInfo) {
    return (
      <div className={styles.container}>
        <Link href="/app/drills/deca" prefetch={false} className={styles.backLink}>
          <ArrowLeft size={16} />
          Back to DECA Events
        </Link>
        <div className={styles.errorState}>
          <h1 className={styles.errorTitle}>Event Not Found</h1>
          <p className={styles.errorMessage}>
            The event code &quot;{eventCode}&quot; does not exist.
          </p>
        </div>
      </div>
    );
  }

  const isSearchActive = normalizedSearchQuery.length > 0;
  const hasCatalog = catalog !== null;
  const isEmptyCatalog = hasCatalog && scenarios.length === 0;
  const emptyMessage = isSearchActive
    ? `No scenarios match "${normalizedSearchQuery}".`
    : "No scenarios are available.";

  return (
    <div className={styles.container}>
      <Link href="/app/drills/deca" prefetch={false} className={styles.backLink}>
        <ArrowLeft size={16} />
        Back to DECA Events
      </Link>

      <header className={styles.header}>
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <h1 className={styles.title}>{eventInfo.name}</h1>
          <p className={styles.subtitle}>
            Select a published scenario for this event. You&apos;ll still land in the
            familiar DECA prep shell before starting the session.
          </p>
        </motion.div>
      </header>

      <div className={styles.searchSection}>
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search published scenarios by topic or title..."
          className={styles.searchInput}
        />
        <span className={styles.resultCount}>
          {catalogLoading
            ? "Loading scenarios..."
            : `${scenarios.length} scenario${scenarios.length === 1 ? "" : "s"} visible`}
        </span>
      </div>

      {catalogLoading ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className={styles.loadingState}
        >
          <Loader2 className={styles.loadingSpinner} size={22} />
          <p className={styles.loadingTitle}>Loading published scenarios</p>
          <p className={styles.loadingMessage}>
            Fetching the catalog for {eventInfo.shortName}.
          </p>
        </motion.div>
      ) : catalogError && !hasCatalog ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className={styles.errorState}
        >
          <h2 className={styles.errorTitle}>Unable to load scenarios</h2>
          <p className={styles.errorMessage}>{catalogError}</p>
          <button
            type="button"
            onClick={() => setRefreshNonce((value) => value + 1)}
            className={styles.clearSearchBtn}
          >
            Retry
          </button>
        </motion.div>
      ) : isEmptyCatalog ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className={styles.emptyState}
        >
          <h2 className={styles.emptyTitle}>{emptyMessage}</h2>
          <p className={styles.emptyMessage}>
            {isSearchActive
              ? "Try a different keyword or clear the search to view the full event."
              : "Published scenarios for this event will appear here once they are available."}
          </p>
          {isSearchActive && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className={styles.clearSearchBtn}
            >
              Clear search
            </button>
          )}
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          <HoverEffect items={hoverEffectItems} />
        </motion.div>
      )}

      <DrillModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onStart={handleStart}
        title={selectedScenario?.title ?? ""}
        subtitle={eventInfo.shortName}
        badges={
          selectedScenario
            ? [
                { label: selectedScenario.topic },
                { label: clusterInfo?.name ?? "" },
              ]
            : []
        }
        description={
          selectedScenario
            ? `Published DECA scenario for ${eventInfo.shortName}. Topic: ${selectedScenario.topic}.`
            : ""
        }
      />
    </div>
  );
}
