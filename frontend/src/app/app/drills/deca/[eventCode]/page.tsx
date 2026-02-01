"use client";

import { useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { getRoleplaysByEvent, searchRoleplays } from "@/lib/data/deca-roleplays";
import { getDecaEvent, getDecaCluster, DecaRoleplay, DecaEvent } from "@/lib/types/drills";
import { HoverEffect, HoverEffectItem } from "@/components/ui/card-hover-effect";
import DrillModal from "@/components/ui/drill-modal";
import SearchInput from "@/components/ui/search-input";
import styles from "./roleplayList.module.css";

export default function DecaRoleplayListPage() {
  const params = useParams();
  const router = useRouter();

  // Get event code from URL (lowercase in URL, uppercase for lookup)
  const eventCode = (params.eventCode as string).toUpperCase() as DecaEvent;

  // State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedRoleplay, setSelectedRoleplay] = useState<DecaRoleplay | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Get event info
  const eventInfo = getDecaEvent(eventCode);
  const clusterInfo = eventInfo ? getDecaCluster(eventInfo.cluster) : undefined;

  // Get roleplays, optionally filtered by search
  const roleplays = useMemo(() => {
    if (searchQuery.trim()) {
      return searchRoleplays(searchQuery, eventCode);
    }
    return getRoleplaysByEvent(eventCode);
  }, [eventCode, searchQuery]);

  // Convert roleplays to HoverEffect items
  const hoverEffectItems: HoverEffectItem[] = useMemo(() => {
    return roleplays.map((roleplay) => ({
      id: roleplay.id,
      title: roleplay.title,
      description: roleplay.description,
      badges: [{ label: roleplay.topic }],
      onClick: () => {
        setSelectedRoleplay(roleplay);
        setIsModalOpen(true);
      },
    }));
  }, [roleplays]);

  // Handle modal start
  const handleStart = (prepTimeMinutes: number) => {
    if (!selectedRoleplay) return;

    // Navigate to prepare page with drill config
    const params = new URLSearchParams({
      type: "deca",
      id: selectedRoleplay.id,
      prepTime: prepTimeMinutes.toString(),
    });

    router.push(`/app/drills/prepare?${params.toString()}`);
  };

  // Handle modal close
  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedRoleplay(null);
  };

  // If event not found, show error state
  if (!eventInfo) {
    return (
      <div className={styles.container}>
        <Link href="/app/drills/deca" className={styles.backLink}>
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

  return (
    <div className={styles.container}>
      <Link href="/app/drills/deca" className={styles.backLink}>
        <ArrowLeft size={16} />
        Back to DECA Events
      </Link>

      <header className={styles.header}>
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <div className={styles.badge}>
            <span className={styles.badgeDot} />
            {eventCode}
          </div>
          <h1 className={styles.title}>{eventInfo.name}</h1>
          <p className={styles.subtitle}>
            Select a roleplay scenario to practice. You&apos;ll have time to prepare before the simulation begins.
          </p>
        </motion.div>
      </header>

      <div className={styles.searchSection}>
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search roleplays by topic or title..."
          className={styles.searchInput}
        />
        <span className={styles.resultCount}>
          {roleplays.length} roleplay{roleplays.length !== 1 ? "s" : ""} available
        </span>
      </div>

      {roleplays.length > 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          <HoverEffect items={hoverEffectItems} />
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className={styles.noResults}
        >
          <p>No roleplays found matching &quot;{searchQuery}&quot;</p>
          <button
            onClick={() => setSearchQuery("")}
            className={styles.clearSearchBtn}
          >
            Clear search
          </button>
        </motion.div>
      )}

      {/* Drill Modal */}
      <DrillModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        onStart={handleStart}
        title={selectedRoleplay?.title ?? ""}
        subtitle={eventInfo.shortName}
        badges={
          selectedRoleplay
            ? [
                { label: selectedRoleplay.topic },
                { label: clusterInfo?.name ?? "" },
              ]
            : []
        }
        description={selectedRoleplay?.description ?? ""}
      />
    </div>
  );
}
