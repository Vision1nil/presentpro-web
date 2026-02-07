"use client";

import { useState, useMemo } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { getScenariosByCategoryAndMode, getScenarioCountsByMode, searchScenarios } from "@/lib/data/interview-scenarios";
import { getInterviewCategory, InterviewScenario, InterviewCategory, ScenarioMode } from "@/lib/types/drills";
import { HoverEffect, HoverEffectItem } from "@/components/ui/card-hover-effect";
import DrillModal from "@/components/ui/drill-modal";
import SearchInput from "@/components/ui/search-input";
import styles from "./scenarioList.module.css";

type QuestionCountGroup = 3 | 5 | 7;

const QUESTION_GROUP_LABELS: Record<QuestionCountGroup, string> = {
  3: "Quick Practice (3 questions)",
  5: "Standard Practice (5 questions)",
  7: "Deep Dive (7 questions)",
};

export default function InterviewScenarioListPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();

  // Get category from URL
  const categoryId = params.category as InterviewCategory;

  // Mode state - default to prep-time, but read from URL if available
  const modeParam = searchParams.get('mode') as ScenarioMode | null;
  const [selectedMode, setSelectedMode] = useState<ScenarioMode>(
    modeParam === 'real-time' ? 'real-time' : 'prep-time'
  );

  // State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedScenario, setSelectedScenario] = useState<InterviewScenario | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Get category info
  const categoryInfo = getInterviewCategory(categoryId);

  // Get scenario counts by mode
  const scenarioCounts = useMemo(() => getScenarioCountsByMode(categoryId), [categoryId]);

  // Get scenarios, optionally filtered by search
  const scenarios = useMemo(() => {
    if (searchQuery.trim()) {
      return searchScenarios(searchQuery, categoryId, selectedMode);
    }
    return getScenariosByCategoryAndMode(categoryId, selectedMode);
  }, [categoryId, selectedMode, searchQuery]);

  // Handle mode change
  const handleModeChange = (mode: ScenarioMode) => {
    setSelectedMode(mode);
    const params = new URLSearchParams(window.location.search);
    params.set('mode', mode);
    window.history.replaceState({}, '', `${window.location.pathname}?${params.toString()}`);
  };

  // Group scenarios by question count
  const groupedScenarios = useMemo(() => {
    const groups: Record<QuestionCountGroup, InterviewScenario[]> = {
      3: [],
      5: [],
      7: [],
    };

    scenarios.forEach((scenario) => {
      groups[scenario.questionCount].push(scenario);
    });

    return groups;
  }, [scenarios]);

  // Convert scenarios to HoverEffect items for a specific group
  const getHoverEffectItems = (scenarioGroup: InterviewScenario[]): HoverEffectItem[] => {
    return scenarioGroup.map((scenario) => ({
      id: scenario.id,
      title: scenario.title,
      description: scenario.description,
      badges: [
        {
          label: `${scenario.questionCount} questions`,
          color: "bg-[var(--pp-accent)]/10 text-[var(--pp-accent-2)]",
        },
      ],
      onClick: () => {
        setSelectedScenario(scenario);
        setIsModalOpen(true);
      },
    }));
  };

  // Handle modal start
  const handleStart = (prepTimeMinutes: number, interviewerRole?: string, interviewingFor?: string) => {
    if (!selectedScenario) return;

    // For real-time mode, skip prep page and go directly to session
    if (selectedScenario.mode === 'real-time') {
      const params = new URLSearchParams({
        type: 'interview',
        id: selectedScenario.id,
        mode: 'real-time',
      });
      if (interviewerRole) params.set('interviewerRole', interviewerRole);
      if (interviewingFor) params.set('interviewingFor', interviewingFor);
      router.push(`/app/custom-practice/session?${params.toString()}`);
      return;
    }

    // Navigate to prepare page with drill config and context
    const params = new URLSearchParams({
      type: "interview",
      id: selectedScenario.id,
      prepTime: prepTimeMinutes.toString(),
    });

    if (interviewerRole) {
      params.set("interviewerRole", interviewerRole);
    }
    if (interviewingFor) {
      params.set("interviewingFor", interviewingFor);
    }

    router.push(`/app/drills/prepare?${params.toString()}`);
  };

  // Handle modal close
  const handleCloseModal = () => {
    setIsModalOpen(false);
    setSelectedScenario(null);
  };

  // If category not found, show error state
  if (!categoryInfo) {
    return (
      <div className={styles.container}>
        <Link href="/app/drills/job-interview" className={styles.backLink}>
          <ArrowLeft size={16} />
          Back to Categories
        </Link>
        <div className={styles.errorState}>
          <h1 className={styles.errorTitle}>Category Not Found</h1>
          <p className={styles.errorMessage}>
            The category &quot;{categoryId}&quot; does not exist.
          </p>
        </div>
      </div>
    );
  }

  // Check if there are any scenarios to display
  const hasScenarios = scenarios.length > 0;

  return (
    <div className={styles.container}>
      <Link href="/app/drills/job-interview" className={styles.backLink}>
        <ArrowLeft size={16} />
        Back to Categories
      </Link>

      <header className={styles.header}>
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
        >
          <div className={styles.badge}>
            <span className={styles.badgeDot} />
            {categoryInfo.name}
          </div>
          <h1 className={styles.title}>Interview Scenarios</h1>
          <p className={styles.subtitle}>
            Select a scenario to practice. Choose from quick, standard, or deep dive sessions based on your available time.
          </p>
        </motion.div>
      </header>

      <div className={styles.modeTabs}>
        <button
          className={`${styles.modeTab} ${selectedMode === 'prep-time' ? styles.modeTabActive : ''}`}
          onClick={() => handleModeChange('prep-time')}
        >
          Prep Time ({scenarioCounts.prepTime})
        </button>
        <button
          className={`${styles.modeTab} ${selectedMode === 'real-time' ? styles.modeTabActive : ''}`}
          onClick={() => handleModeChange('real-time')}
        >
          Real-Time ({scenarioCounts.realTime})
        </button>
      </div>

      <div className={styles.searchSection}>
        <SearchInput
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Search scenarios by title or topic..."
          className={styles.searchInput}
        />
        <span className={styles.resultCount}>
          {scenarios.length} scenario{scenarios.length !== 1 ? "s" : ""} available
        </span>
      </div>

      {hasScenarios ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          {([3, 5, 7] as QuestionCountGroup[]).map((count) => {
            const groupScenarios = groupedScenarios[count];
            if (groupScenarios.length === 0) return null;

            return (
              <section key={count} className={styles.section}>
                <h2 className={styles.sectionHeader}>
                  {QUESTION_GROUP_LABELS[count]}
                </h2>
                <HoverEffect items={getHoverEffectItems(groupScenarios)} />
              </section>
            );
          })}
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className={styles.noResults}
        >
          <p>No scenarios found matching &quot;{searchQuery}&quot;</p>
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
        title={selectedScenario?.title ?? ""}
        subtitle={categoryInfo.name}
        badges={
          selectedScenario
            ? [{ label: `${selectedScenario.questionCount} questions` }]
            : []
        }
        description={selectedScenario?.description ?? ""}
        showInterviewContext
        isRealTimeMode={selectedScenario?.mode === 'real-time'}
      />
    </div>
  );
}
