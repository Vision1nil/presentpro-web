"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ArrowLeft, Play, Pause, Clock, AlertCircle, Loader2 } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import { DECA_ROLEPLAYS } from "@/lib/data/deca-roleplays";
import { INTERVIEW_SCENARIOS } from "@/lib/data/interview-scenarios";
import { extractPdfFromUrl } from "@/lib/services/api";
import { saveDraft } from "@/lib/storage/draftStorage";
import type { DecaRoleplay, InterviewScenario } from "@/lib/types/drills";
import styles from "./prepare.module.css";

type DrillType = "deca" | "interview";

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function formatQuestionsAsContent(scenario: InterviewScenario): string {
  const lines: string[] = [];
  lines.push(`Interview Scenario: ${scenario.title}`);
  lines.push("");
  lines.push(scenario.description);
  lines.push("");
  lines.push("Questions:");
  lines.push("");
  scenario.questions.forEach((question, index) => {
    lines.push(`${index + 1}. ${question.text}`);
    lines.push(`   Type: ${question.type}`);
    lines.push("");
  });
  return lines.join("\n");
}

export default function PreparePage() {
  const searchParams = useSearchParams();
  const router = useRouter();

  // URL params
  const type = searchParams.get("type") as DrillType | null;
  const id = searchParams.get("id");
  const prepTimeParam = searchParams.get("prepTime");
  const prepTimeMinutes = prepTimeParam ? parseInt(prepTimeParam, 10) : 10;

  // Drill data
  const [roleplay, setRoleplay] = useState<DecaRoleplay | null>(null);
  const [scenario, setScenario] = useState<InterviewScenario | null>(null);

  // State
  const [content, setContent] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [timeRemaining, setTimeRemaining] = useState<number>(prepTimeMinutes * 60);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [isFinished, setIsFinished] = useState<boolean>(false);

  // Refs
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // Load drill data based on type
  useEffect(() => {
    if (!type || !id) {
      setError("Missing drill type or ID");
      setLoading(false);
      return;
    }

    if (type === "deca") {
      const found = DECA_ROLEPLAYS.find((r) => r.id === id);
      if (!found) {
        setError(`DECA roleplay not found: ${id}`);
        setLoading(false);
        return;
      }
      setRoleplay(found);

      // Extract PDF content
      extractPdfFromUrl(found.pdfUrl)
        .then((result) => {
          setContent(result.text);
          setLoading(false);
        })
        .catch((err) => {
          console.error("PDF extraction error:", err);
          setError("Failed to load roleplay content. Please try again.");
          setLoading(false);
        });
    } else if (type === "interview") {
      const found = INTERVIEW_SCENARIOS.find((s) => s.id === id);
      if (!found) {
        setError(`Interview scenario not found: ${id}`);
        setLoading(false);
        return;
      }
      setScenario(found);
      setContent(formatQuestionsAsContent(found));
      setLoading(false);
    } else {
      setError(`Unknown drill type: ${type}`);
      setLoading(false);
    }
  }, [type, id]);

  // Timer logic
  useEffect(() => {
    if (loading || error || isPaused || isFinished) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    timerRef.current = setInterval(() => {
      setTimeRemaining((prev) => {
        if (prev <= 1) {
          setIsFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [loading, error, isPaused, isFinished]);

  // Toggle pause
  const togglePause = useCallback(() => {
    setIsPaused((prev) => !prev);
  }, []);

  // Handle continue to session
  const handleContinue = useCallback(() => {
    if (!type || !id) return;

    // Determine mode for self-practice
    const mode = type === "deca" ? "deca" : "jobInterviewPrep";

    // Get cluster for DECA
    const decaCluster = roleplay?.cluster;

    // Save draft with the content
    const draft = saveDraft({
      mode,
      subject: content,
      targetDurationSeconds: 10 * 60, // 10 minutes default presentation time
      decaCluster: decaCluster,
    });

    // Navigate to self-practice session
    router.push(`/app/self-practice/session?draftId=${draft.draftId}`);
  }, [type, id, content, roleplay, router]);

  // Get back link
  const backLink = type === "deca" && roleplay
    ? `/app/drills/deca/${roleplay.eventCode.toLowerCase()}`
    : type === "interview" && scenario
    ? `/app/drills/job-interview/${scenario.category}`
    : "/app/drills";

  // Get title
  const title = roleplay?.title ?? scenario?.title ?? "Preparation";

  // Timer color based on remaining time
  const getTimerColor = (): string => {
    if (timeRemaining <= 30) return styles.timerRed;
    if (timeRemaining <= 60) return styles.timerYellow;
    return styles.timerGreen;
  };

  // Loading state
  if (loading) {
    return (
      <div className={styles.container}>
        <div className={styles.loadingState}>
          <Loader2 size={48} className={styles.loadingSpinner} />
          <p className={styles.loadingText}>
            {type === "deca" ? "Extracting roleplay content..." : "Loading scenario..."}
          </p>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className={styles.container}>
        <Link href="/app/drills" className={styles.backLink}>
          <ArrowLeft size={16} />
          Back to Drills
        </Link>
        <div className={styles.errorState}>
          <AlertCircle size={48} className={styles.errorIcon} />
          <h1 className={styles.errorTitle}>Unable to Load Drill</h1>
          <p className={styles.errorMessage}>{error}</p>
          <Link href="/app/drills" className={styles.errorLink}>
            Return to Drills
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {/* Header */}
      <div className={styles.headerArea}>
        <Link href={backLink} className={styles.backLink}>
          <ArrowLeft size={16} />
          Back
        </Link>

        <header className={styles.header}>
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div className={styles.titleRow}>
              <h1 className={styles.title}>{title}</h1>
              <span className={styles.prepBadge}>
                <Clock size={14} />
                {prepTimeMinutes} min prep
              </span>
            </div>
            {type === "deca" && roleplay && (
              <p className={styles.subtitle}>
                {roleplay.eventCode} - {roleplay.topic}
              </p>
            )}
            {type === "interview" && scenario && (
              <p className={styles.subtitle}>
                {scenario.category.charAt(0).toUpperCase() + scenario.category.slice(1)} Interview - {scenario.questionCount} questions
              </p>
            )}
          </motion.div>
        </header>
      </div>

      {/* Content area */}
      <motion.div
        className={styles.contentArea}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.1 }}
      >
        <div className={styles.contentScroll}>
          <pre className={styles.contentText}>{content}</pre>
        </div>
      </motion.div>

      {/* Timer */}
      <motion.div
        className={styles.timerArea}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.2 }}
      >
        <div className={`${styles.timer} ${getTimerColor()}`}>
          <span className={styles.timerLabel}>
            {isFinished ? "Time's up!" : isPaused ? "Paused" : "Time Remaining"}
          </span>
          <span className={styles.timerValue}>{formatTime(timeRemaining)}</span>
        </div>

        <button
          onClick={togglePause}
          className={styles.pauseButton}
          disabled={isFinished}
        >
          {isPaused ? (
            <>
              <Play size={20} />
              Resume
            </>
          ) : (
            <>
              <Pause size={20} />
              Pause
            </>
          )}
        </button>
      </motion.div>

      {/* Actions */}
      <motion.div
        className={styles.actionsArea}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.3 }}
      >
        <Link href={backLink} className={styles.cancelButton}>
          Cancel
        </Link>
        <button onClick={handleContinue} className={styles.continueButton}>
          Continue to Practice
        </button>
      </motion.div>
    </div>
  );
}
