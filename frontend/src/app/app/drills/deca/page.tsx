"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DECA_CLUSTERS, DecaClusterInfo, DecaEventInfo } from "@/lib/types/drills";
import posthog from "posthog-js";
import styles from "./deca.module.css";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
    },
  },
  exit: {
    opacity: 0,
    transition: {
      duration: 0.2,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.4,
      ease: [0.25, 0.46, 0.45, 0.94] as const,
    },
  },
};

export default function DecaSelectionPage() {
  const router = useRouter();
  const [selectedCluster, setSelectedCluster] = useState<DecaClusterInfo | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [hoveredEventIndex, setHoveredEventIndex] = useState<number | null>(null);

  const filteredEvents = useMemo(() => {
    if (!selectedCluster) return [];
    if (!searchQuery.trim()) return selectedCluster.events;

    const query = searchQuery.toLowerCase();
    return selectedCluster.events.filter(
      (event) =>
        event.name.toLowerCase().includes(query) ||
        event.code.toLowerCase().includes(query) ||
        event.shortName.toLowerCase().includes(query)
    );
  }, [selectedCluster, searchQuery]);

  const handleClusterSelect = (cluster: DecaClusterInfo) => {
    setSelectedCluster(cluster);
    setSearchQuery("");

    // Track DECA cluster selected event
    posthog.capture("deca_cluster_selected", {
      cluster_id: cluster.id,
      cluster_name: cluster.name,
      event_count: cluster.events.length,
    });
  };

  const handleBackToCluster = () => {
    setSelectedCluster(null);
    setSearchQuery("");
  };

  const handleEventSelect = (event: DecaEventInfo) => {
    // Track DECA event selected event
    posthog.capture("deca_event_selected", {
      event_code: event.code,
      event_name: event.name,
      event_short_name: event.shortName,
      cluster_id: selectedCluster?.id,
      cluster_name: selectedCluster?.name,
    });

    router.push(`/app/drills/deca/${event.code.toLowerCase()}`);
  };

  const pageTitle = selectedCluster
    ? selectedCluster.name
    : "Select a Cluster";

  const pageSubtitle = selectedCluster
    ? `Choose an event to practice`
    : `DECA events are organized into ${DECA_CLUSTERS.length} career clusters.`;

  return (
    <div className={styles.container}>
      <Link href="/app/drills" prefetch={false} className={styles.backLink}>
        <ArrowLeft size={16} />
        Back to Drills
      </Link>

      <header className={styles.header}>
        <AnimatePresence mode="wait">
          <motion.h1
            key={pageTitle}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.2 }}
            className={styles.title}
          >
            {pageTitle}
          </motion.h1>
        </AnimatePresence>
        <p className={styles.subtitle}>{pageSubtitle}</p>
      </header>

      <AnimatePresence mode="wait">
        {!selectedCluster ? (
          <motion.div
            key="clusters"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className={styles.clusterGrid}
          >
            {DECA_CLUSTERS.map((cluster) => {
              return (
                <motion.div
                  key={cluster.id}
                  variants={itemVariants}
                  className="group relative transition-all duration-500"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 overflow-hidden rounded-none"
                  >
                    <span
                      className="absolute top-0 left-[40px] h-full w-[calc(50%-20px)] transform skew-x-[15deg] transition-all duration-500 group-hover:left-0 group-hover:w-full group-hover:skew-x-0"
                      style={{ backgroundColor: "var(--pp-primary)" }}
                    />
                  </div>

                  {/* Card content */}
                  <div
                    onClick={() => handleClusterSelect(cluster)}
                    className="relative z-20 block h-full rounded-none border border-[var(--pp-border)] bg-[rgba(255,255,255,0.95)] p-6 text-[var(--pp-text)] shadow-lg backdrop-blur-[10px] transition-all duration-500 transform-gpu cursor-pointer hover:border-[rgba(21,89,21,0.3)] group-hover:-translate-x-[8px] group-hover:-translate-y-[8px] group-hover:p-7"
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleClusterSelect(cluster);
                      }
                    }}
                  >
                    <h2 className="text-lg font-semibold mb-2 font-[family-name:var(--pp-font-display)]">
                      {cluster.name}
                    </h2>
                    <p className="text-sm leading-relaxed mb-4 text-[var(--pp-text-muted)]">
                      {cluster.description}
                    </p>
                    <span className="inline-block text-sm font-semibold text-[var(--pp-primary)] px-3 py-1.5 border border-[var(--pp-primary)] hover:bg-[var(--pp-primary)] hover:text-white transition-all">
                      Continue →
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        ) : (
          <motion.div
            key="events"
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
            className={styles.eventsContainer}
          >
            <div className={styles.eventsHeader}>
              <button
                onClick={handleBackToCluster}
                className={styles.changeClusterBtn}
              >
                <ArrowLeft size={16} />
                Change Cluster
              </button>

              <div className={styles.searchContainer}>
                <Search size={18} className={styles.searchIcon} />
                <input
                  type="text"
                  placeholder="Search events..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className={styles.searchInput}
                />
              </div>
            </div>

            <motion.div className={styles.eventsGrid} variants={containerVariants}>
              {filteredEvents.length > 0 ? (
                filteredEvents.map((event, idx) => {
                  return (
                    <motion.div
                      key={event.code}
                      variants={itemVariants}
                      className="group relative transition-all duration-500"
                    >
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 overflow-hidden rounded-none"
                      >
                        <span
                          className="absolute top-0 left-[24px] h-full w-[calc(50%-12px)] transform skew-x-[15deg] transition-all duration-500 group-hover:left-0 group-hover:w-full group-hover:skew-x-0"
                          style={{ backgroundColor: "var(--pp-primary)" }}
                        />
                      </div>

                      {/* Card content */}
                      <div
                        onClick={() => handleEventSelect(event)}
                        onMouseEnter={() => {
                          setHoveredEventIndex(idx);
                        }}
                        onMouseLeave={() => setHoveredEventIndex(null)}
                        className="relative z-20 block h-full rounded-none border border-[var(--pp-border)] bg-[rgba(255,255,255,0.95)] p-5 text-[var(--pp-text)] shadow-lg backdrop-blur-[10px] transition-all duration-500 transform-gpu cursor-pointer hover:border-[rgba(21,89,21,0.3)] group-hover:-translate-x-[6px] group-hover:-translate-y-[6px] group-hover:p-6"
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            handleEventSelect(event);
                          }
                        }}
                      >
                        <span className={styles.eventCode}>{event.code}</span>
                        <h3 className="text-base font-semibold mb-1 font-[family-name:var(--pp-font-display)]">{event.shortName}</h3>
                        <p className="text-xs leading-relaxed text-[var(--pp-text-muted)]">{event.name}</p>
                      </div>
                    </motion.div>
                  );
                })
              ) : (
                <motion.div
                  variants={itemVariants}
                  className={styles.noResults}
                >
                  <p>No events found matching &quot;{searchQuery}&quot;</p>
                </motion.div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
