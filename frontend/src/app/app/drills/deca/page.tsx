"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, Search, ChevronRight } from "lucide-react";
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
  const [hoveredClusterIndex, setHoveredClusterIndex] = useState<number | null>(null);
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
    : "DECA events are organized into four career clusters.";

  return (
    <div className={styles.container}>
      <Link href="/app/drills" className={styles.backLink}>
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
            {DECA_CLUSTERS.map((cluster, idx) => (
              <div
                key={cluster.id}
                className={styles.clusterCardWrapper}
              >
                <AnimatePresence>
                  {hoveredClusterIndex === idx && (
                    <motion.span
                      className={styles.hoverBackground}
                      layoutId="clusterHoverBackground"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1, transition: { duration: 0.15 } }}
                      exit={{ opacity: 0, transition: { duration: 0.15, delay: 0.2 } }}
                    />
                  )}
                </AnimatePresence>
                <motion.div
                  variants={itemVariants}
                  onClick={() => handleClusterSelect(cluster)}
                  onMouseEnter={() => setHoveredClusterIndex(idx)}
                  onMouseLeave={() => setHoveredClusterIndex(null)}
                  className={`${styles.clusterCard} ${hoveredClusterIndex === idx ? styles.clusterCardHovered : ""}`}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleClusterSelect(cluster);
                    }
                  }}
                >
                  <div className={styles.clusterContent}>
                    <h2 className={styles.clusterTitle}>{cluster.name}</h2>
                    <p className={styles.clusterDescription}>{cluster.description}</p>
                    <span className={styles.clusterCount}>
                      {cluster.events.length} event{cluster.events.length !== 1 ? "s" : ""}
                    </span>
                  </div>
                  <ChevronRight size={24} className={styles.clusterArrow} />
                </motion.div>
              </div>
            ))}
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
                filteredEvents.map((event, idx) => (
                  <div
                    key={event.code}
                    className={styles.eventCardWrapper}
                  >
                    <AnimatePresence>
                      {hoveredEventIndex === idx && (
                        <motion.span
                          className={styles.hoverBackground}
                          layoutId="eventHoverBackground"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1, transition: { duration: 0.15 } }}
                          exit={{ opacity: 0, transition: { duration: 0.15, delay: 0.2 } }}
                        />
                      )}
                    </AnimatePresence>
                    <motion.div
                      variants={itemVariants}
                      onClick={() => handleEventSelect(event)}
                      onMouseEnter={() => {
                        setHoveredEventIndex(idx);
                        router.prefetch(`/app/drills/deca/${event.code.toLowerCase()}`);
                      }}
                      onMouseLeave={() => setHoveredEventIndex(null)}
                      className={`${styles.eventCard} ${hoveredEventIndex === idx ? styles.eventCardHovered : ""}`}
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
                      <h3 className={styles.eventName}>{event.shortName}</h3>
                      <p className={styles.eventFullName}>{event.name}</p>
                    </motion.div>
                  </div>
                ))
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
