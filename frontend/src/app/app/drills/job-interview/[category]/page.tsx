"use client";

import { useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { getScenariosByCategory, searchScenarios } from "@/lib/data/interview-scenarios";
import { getInterviewCategory, InterviewScenario, InterviewCategory } from "@/lib/types/drills";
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

  // Get category from URL
  const categoryId = params.category as InterviewCategory;

  // State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedScenario, setSelectedScenario] = useState<InterviewScenario | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Get category info
  const categoryInfo = getInterviewCategory(categoryId);

  // Get scenarios, optionally filtered by search
  const scenarios = useMemo(() => {
    if (searchQuery.trim()) {
      return searchScenarios(searchQuery, categoryId);
    }
    return getScenariosByCategory(categoryId);
  }, [categoryId, searchQuery]);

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
  const handleStart = (prepTimeMinutes: number) => {
    if (!selectedScenario) return;

    // Navigate to prepare page with drill config
    const params = new URLSearchParams({
      type: "interview",
      id: selectedScenario.id,
      prepTime: prepTimeMinutes.toString(),
    });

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
      >
        {selectedScenario && (
          <div className={styles.questionsList}>
            <h3 className={styles.questionsTitle}>Questions</h3>
            <ol className={styles.questionsOl}>
              {selectedScenario.questions.map((question, index) => (
                <li key={index} className={styles.questionItem}>
                  <span className={styles.questionNumber}>{index + 1}</span>
                  <span className={styles.questionText}>{question.text}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </DrillModal>
    </div>
  );
}
