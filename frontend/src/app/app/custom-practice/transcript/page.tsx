"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { CompletedSessionContext, TranscriptResult, PracticeSpeechStats, SpeechLocationEvent, WPMBucket } from "@/lib/types/practice";
import type { QuestionTiming } from "@/lib/types/drills";
import { getCompletedSession, clearCompletedSession } from "@/lib/storage/draftStorage";
import { getSessionAudio, deleteSessionAudio } from "@/lib/storage/audioStorage";
import {
  getTranscriptCheckpointLocal,
  deleteTranscriptCheckpointLocal,
} from "@/lib/storage/transcriptCheckpointStorage";
import {
  transcribeAudio,
  getCoachNotes,
  checkHealth,
  getCoachConversation,
  getPracticeSession,
  patchPracticeSessionSpeechStats,
  patchPracticeSessionEditedTranscript,
  deleteCoachNoteById,
  getLatestTranscriptCheckpoint,
} from "@/lib/services/api";
import { isUuid } from "@/lib/utils/isUuid";
import { analyzeTranscript } from "@/lib/utils/speechAnalysis";
import { ChatInterface } from "@/components/coach/ChatInterface";
import type { CoachFeedbackResponse, FullConversation } from "@/lib/types/coach";
import posthog from "posthog-js";
import styles from "./transcript.module.css";

type TranscriptSource = "streamed" | "checkpoint" | "fallback" | "database";

type TranscriptState =
  | { status: "idle" }
  | { status: "transcribing"; source?: TranscriptSource }
  | { status: "analyzing"; source?: TranscriptSource }
  | { status: "complete"; transcript: TranscriptResult; stats: PracticeSpeechStats; source?: TranscriptSource }
  | { status: "error"; message: string }
  | { status: "unavailable" }; // Backend not configured

type CoachNotesState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "complete"; response: CoachFeedbackResponse }
  | { status: "error"; message: string };

type SavedCoachNote = {
  id: string;
  notes: string;
  createdAt: string | null;
};

type CoachSaveState =
  | { status: "idle" }
  | { status: "saving" }
  | { status: "saved" }
  | { status: "error"; message: string };

const TRANSCRIPT_FETCH_CACHE_TTL_MS = 30_000;
const ReactMarkdown = dynamic(() => import("react-markdown"));
const inFlightTranscriptFetchBySession = new Map<
  string,
  Promise<{ transcript: TranscriptResult; source: TranscriptSource }>
>();
const cachedTranscriptFetchBySession = new Map<
  string,
  { expiresAtMs: number; value: { transcript: TranscriptResult; source: TranscriptSource } }
>();

const TRANSCRIPT_WORD_REGEX = /[A-Za-z0-9']+/g;

function countWords(text: string): number {
  if (!text || text.trim().length === 0) return 0;
  const matches = text.match(TRANSCRIPT_WORD_REGEX);
  return matches ? matches.length : 0;
}

async function tryUpdatePracticeSessionSpeechStats(
  sessionId: string,
  stats: PracticeSpeechStats,
  transcript: string
): Promise<boolean> {
  try {
    await patchPracticeSessionSpeechStats(sessionId, {
      wordCount: stats.wordCount,
      fillerWordCount: stats.fillerWordCount,
      weakLanguageCount: stats.weakLanguageCount,
      averageWPM: stats.averageWPM,
      transcript,
      fillerEvents: stats.fillerEvents,
      weakLanguageEvents: stats.weakLanguageEvents,
      wpmSeries: stats.wpmSeries,
    });
    return true;
  } catch (error) {
    console.warn("[Transcript] Failed to update practice_sessions speech stats:", error);
    return false;
  }
}

interface SavedSessionData {
  transcript: string | null;
  wordCount: number | null;
  fillerWordCount: number | null;
  weakLanguageCount: number | null;
  avgWpm: number | null;
  fillerEvents: SpeechLocationEvent[] | null;
  weakLanguageEvents: SpeechLocationEvent[] | null;
  wpmSeries: WPMBucket[] | null;
  transcriptEditLocked: boolean | null;
  transcriptEditWordLimit: number | null;
  editedTranscript: string | null;
}

async function tryLoadSavedSessionData(sessionId: string): Promise<SavedSessionData | null> {
  try {
    const { session } = await getPracticeSession(sessionId);
    if (!session) return null;

    return {
      transcript: session.transcript,
      wordCount: session.word_count,
      fillerWordCount: session.filler_word_count,
      weakLanguageCount: session.weak_language_count,
      avgWpm: session.avg_wpm,
      fillerEvents: session.filler_events as SpeechLocationEvent[] | null,
      weakLanguageEvents: session.weak_language_events as SpeechLocationEvent[] | null,
      wpmSeries: session.wpm_series as WPMBucket[] | null,
      transcriptEditLocked: session.transcript_edit_locked,
      transcriptEditWordLimit: session.transcript_edit_word_limit,
      editedTranscript: session.edited_transcript,
    };
  } catch {
    return null;
  }
}

async function tryLoadQuestionTimings(sessionId: string): Promise<QuestionTiming[] | null> {
  try {
    const { session } = await getPracticeSession(sessionId);
    return session.question_timings ?? null;
  } catch {
    return null;
  }
}

/**
 * Get transcript with priority fallback logic:
 * 1. Streamed transcript aggregate (if coverage >= 85% and shouldFallback is false)
 * 2. Local checkpoint recovery (if session was interrupted)
 * 3. Audio transcription fallback
 */
async function fetchTranscriptWithPriority(
  session: CompletedSessionContext,
  audioBlob: Blob | null
): Promise<{ transcript: TranscriptResult; source: TranscriptSource }> {
  // 1. Check if streaming was attempted and succeeded
  if (
    session.streaming?.attempted &&
    !session.streaming.shouldFallback &&
    session.streaming.coveragePercent >= 85
  ) {
    try {
      const streamed = await getLatestTranscriptCheckpoint(session.sessionId);
      console.log("[Transcript] Using streamed transcript from server");
      return { transcript: streamed, source: "streamed" };
    } catch (e) {
      console.warn("[Transcript] Failed to get streamed transcript, falling back:", e);
    }
  }

  // 2. Try local checkpoint recovery
  try {
    const local = await getTranscriptCheckpointLocal(session.sessionId);
    if (local && local.fullText) {
      console.log("[Transcript] Using local checkpoint recovery");
      return {
        transcript: { fullText: local.fullText, tokens: local.tokens },
        source: "checkpoint",
      };
    }
  } catch (e) {
    console.warn("[Transcript] Failed to get local checkpoint:", e);
  }

  // 3. Fallback to audio transcription
  if (audioBlob) {
    console.log("[Transcript] Using audio transcription fallback");
    const fallback = await transcribeAudio(audioBlob);
    return { transcript: fallback, source: "fallback" };
  }

  throw new Error("No transcript source available");
}

async function getTranscriptWithPriority(
  session: CompletedSessionContext,
  audioBlob: Blob | null
): Promise<{ transcript: TranscriptResult; source: TranscriptSource }> {
  const now = Date.now();
  const cached = cachedTranscriptFetchBySession.get(session.sessionId);
  if (cached && cached.expiresAtMs > now) {
    return cached.value;
  }

  const existing = inFlightTranscriptFetchBySession.get(session.sessionId);
  if (existing) {
    return existing;
  }

  const fetchPromise = fetchTranscriptWithPriority(session, audioBlob)
    .then((result) => {
      cachedTranscriptFetchBySession.set(session.sessionId, {
        expiresAtMs: Date.now() + TRANSCRIPT_FETCH_CACHE_TTL_MS,
        value: result,
      });
      return result;
    })
    .finally(() => {
      inFlightTranscriptFetchBySession.delete(session.sessionId);
    });

  inFlightTranscriptFetchBySession.set(session.sessionId, fetchPromise);
  return fetchPromise;
}

/**
 * Clean up session-related storage after successful transcript retrieval
 */
async function cleanupSessionStorage(sessionId: string): Promise<void> {
  try {
    // Delete local checkpoint
    await deleteTranscriptCheckpointLocal(sessionId);
    console.log("[Transcript] Cleaned up local checkpoint");
  } catch (e) {
    console.warn("[Transcript] Failed to clean up local checkpoint:", e);
  }

  try {
    // Delete audio blob
    await deleteSessionAudio(sessionId);
    console.log("[Transcript] Cleaned up audio blob");
  } catch (e) {
    console.warn("[Transcript] Failed to clean up audio blob:", e);
  }
}

async function tryDeleteCoachNote(noteId: string): Promise<void> {
  await deleteCoachNoteById(noteId);
}

export default function TranscriptPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const sessionIdParam = searchParams.get("sessionId");

  const [session, setSession] = useState<CompletedSessionContext | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasAudio, setHasAudio] = useState(false);
  const [transcriptState, setTranscriptState] = useState<TranscriptState>({ status: "idle" });
  const [coachNotesState, setCoachNotesState] = useState<CoachNotesState>({ status: "idle" });
  const [cloudStatsSaved, setCloudStatsSaved] = useState<boolean | null>(null);
  const [savedCoachNote, setSavedCoachNote] = useState<SavedCoachNote | null>(null);
  const [coachSaveState, setCoachSaveState] = useState<CoachSaveState>({ status: "idle" });
  const [coachReviewOpen, setCoachReviewOpen] = useState(false);
  const [questionTimings, setQuestionTimings] = useState<QuestionTiming[] | null>(null);
  const [hoveredTimingIndex, setHoveredTimingIndex] = useState<number | null>(null);
  const [expandedTimingIndex, setExpandedTimingIndex] = useState<number | null>(null);
  const [loadedConversation, setLoadedConversation] = useState<FullConversation | null>(null);
  const [transcriptSource, setTranscriptSource] = useState<TranscriptSource | null>(null);
  const [isTranscriptLocked, setIsTranscriptLocked] = useState(false);
  const [editableTranscript, setEditableTranscript] = useState("");
  const [transcriptWordLimit, setTranscriptWordLimit] = useState(0);
  const [transcriptWordCount, setTranscriptWordCount] = useState(0);
  const [editError, setEditError] = useState<string | null>(null);
  const [isSavingTranscript, setIsSavingTranscript] = useState(false);
  const transcriptFullText = transcriptState.status === "complete" ? transcriptState.transcript.fullText : "";
  const sessionDurationSeconds = session?.actualDurationSeconds ?? 0;
  const cloudSessionId = session?.sessionId;

  // Initialize editable transcript when transcript loads
  useEffect(() => {
    if (transcriptState.status === "complete") {
      setEditableTranscript(transcriptFullText);
      const limit = Math.floor((sessionDurationSeconds * 250) / 60);
      setTranscriptWordLimit(limit);
      setTranscriptWordCount(countWords(transcriptFullText));
    }
  }, [transcriptState.status, transcriptFullText, sessionDurationSeconds]);

  // Validate session context on mount and auto-transcribe
  useEffect(() => {
    let cancelled = false;

    const loadSessionAndTranscribe = async () => {
      const loadedSession = getCompletedSession();

      if (!loadedSession || (sessionIdParam && loadedSession.sessionId !== sessionIdParam)) {
        router.replace("/app/custom-practice/setup");
        return;
      }
      if (cancelled) return;

      setSession(loadedSession);

      // Check if audio is available
      let audioAvailable = false;
      try {
        const audio = await getSessionAudio(loadedSession.sessionId);
        audioAvailable = !!audio;
        setHasAudio(audioAvailable);
      } catch {
        setHasAudio(false);
      }
      if (cancelled) return;

      setIsLoading(false);

      // Auto-transcribe if audio is available or streaming was attempted
      const streamingAttempted = loadedSession.streaming?.attempted ?? false;
      const shouldUseStreaming = streamingAttempted && 
        !loadedSession.streaming?.shouldFallback && 
        (loadedSession.streaming?.coveragePercent ?? 0) >= 85;

      if (audioAvailable || shouldUseStreaming || streamingAttempted) {
        setTranscriptState({ status: "transcribing" });

        try {
          const localCheckpoint = await getTranscriptCheckpointLocal(loadedSession.sessionId);
          const isHealthy = await checkHealth();
          if (cancelled) return;
          if (!isHealthy && !shouldUseStreaming && !localCheckpoint?.fullText) {
            setTranscriptState({ status: "unavailable" });
            return;
          }

          // Get audio blob (may be null if only streaming was used)
          let audioBlob: Blob | null = null;
          try {
            audioBlob = await getSessionAudio(loadedSession.sessionId);
          } catch {
            // Audio may not be available if streaming-only session
          }

          if (audioBlob) {
            console.log("[Transcript] Audio blob retrieved:", audioBlob.size, "bytes, type:", audioBlob.type);

            if (audioBlob.size < 1000) {
              console.warn("[Transcript] Audio blob is very small - may be empty recording");
              // Don't fail immediately - try streaming first
            }
          } else if (!shouldUseStreaming && !streamingAttempted) {
            setTranscriptState({ status: "error", message: "No audio recording found" });
            return;
          }

          // Use priority-based transcript retrieval
          const { transcript, source } = await getTranscriptWithPriority(loadedSession, audioBlob);
          if (cancelled) return;
          setTranscriptSource(source);
          setTranscriptState({ status: "analyzing", source });

          const stats = analyzeTranscript(transcript.tokens, loadedSession.actualDurationSeconds);
          if (cancelled) return;
          setTranscriptState({ status: "complete", transcript, stats, source });

          if (isUuid(loadedSession.sessionId)) {
            const saved = await tryUpdatePracticeSessionSpeechStats(
              loadedSession.sessionId,
              stats,
              transcript.fullText
            );
            if (cancelled) return;
            setCloudStatsSaved(saved);
          } else {
            setCloudStatsSaved(false);
          }

          // Clean up storage after successful transcript retrieval
          await cleanupSessionStorage(loadedSession.sessionId);
        } catch (error) {
          console.error("[Transcript] Error:", error);
          if (cancelled) return;
          setTranscriptState({
            status: "error",
            message: error instanceof Error ? error.message : "Transcription failed",
          });
        }
      } else if (isUuid(loadedSession.sessionId)) {
        // No audio available - try to load saved transcript and stats from database
        console.log("[Transcript] No audio, attempting to load saved data from database");
        const savedData = await tryLoadSavedSessionData(loadedSession.sessionId);
        if (cancelled) return;

        if (savedData?.transcript && savedData.wordCount !== null) {
          // Reconstruct transcript and stats from saved data
          const transcript: TranscriptResult = {
            fullText: savedData.transcript,
            tokens: [], // Tokens aren't saved, but we don't need them for display
          };

          const stats: PracticeSpeechStats = {
            wordCount: savedData.wordCount ?? 0,
            fillerWordCount: savedData.fillerWordCount ?? 0,
            fillerEvents: savedData.fillerEvents ?? [],
            weakLanguageCount: savedData.weakLanguageCount ?? 0,
            weakLanguageEvents: savedData.weakLanguageEvents ?? [],
            averageWPM: savedData.avgWpm ?? 0,
            wpmSeries: savedData.wpmSeries ?? [],
          };

          setTranscriptState({ status: "complete", transcript, stats });
          setCloudStatsSaved(true);
          console.log("[Transcript] Loaded saved transcript and stats from database");
          setTranscriptSource("database");

          // Hydrate transcript edit state from saved data
          const isLocked = Boolean(savedData.transcriptEditLocked);
          setIsTranscriptLocked(isLocked);

          const wordLimit = typeof savedData.transcriptEditWordLimit === "number"
            ? savedData.transcriptEditWordLimit
            : Math.floor((loadedSession.actualDurationSeconds * 250) / 60);
          setTranscriptWordLimit(wordLimit);

          const persistedTranscript = savedData.editedTranscript ?? savedData.transcript;
          if (persistedTranscript) {
            setEditableTranscript(persistedTranscript);
            setTranscriptWordCount(countWords(persistedTranscript));
          }
        }
      }
    };

    void loadSessionAndTranscribe();

    return () => {
      cancelled = true;
    };
  }, [sessionIdParam, router]);

  useEffect(() => {
    const loadSavedCoachNote = async () => {
      if (!session) return;
      if (!isUuid(session.sessionId)) return;
      try {
        const conversation = await getCoachConversation(session.sessionId);
        setSavedCoachNote({
          id: String(conversation.noteId ?? conversation.sessionId),
          notes: String(conversation.notes),
          createdAt: conversation.date ?? null,
        });
        setCoachSaveState({ status: "saved" });
        setLoadedConversation(conversation);
        setCoachNotesState({
          status: "complete",
          response: {
            feedback: conversation.notes,
            expandableSentences: conversation.expandableSentences || [],
            suggestedQuestions: [],
            transcriptContext: null,
            transcriptContextPending: false,
          },
        });
      } catch {
        // If loading conversation fails, fall back to showing saved notes normally
      }
    };
    loadSavedCoachNote();
  }, [session]);

  useEffect(() => {
    const loadQuestionTimings = async () => {
      if (!session) return;

      const localTimings = session.questionTimings && session.questionTimings.length > 0
        ? session.questionTimings
        : null;
      setQuestionTimings(localTimings);

      if (!isUuid(session.sessionId)) return;

      const timings = await tryLoadQuestionTimings(session.sessionId);
      if (timings && timings.length > 0) {
        setQuestionTimings(timings);
      }
    };
    loadQuestionTimings();
  }, [session]);

  // Request coach notes
  const handleOpenCoachReview = useCallback(() => {
    if (!session || transcriptState.status !== "complete") return;
    setCoachReviewOpen(true);
  }, [session, transcriptState.status]);

  const handleSaveTranscript = useCallback(async () => {
    if (!session || transcriptState.status !== "complete") return;
    if (!isUuid(session.sessionId)) return;
    if (isTranscriptLocked) return;

    setIsSavingTranscript(true);
    setEditError(null);

    try {
      await patchPracticeSessionEditedTranscript(session.sessionId, {
        editedTranscript: editableTranscript,
      });
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to save transcript');
    } finally {
      setIsSavingTranscript(false);
    }
  }, [session, transcriptState.status, isTranscriptLocked, editableTranscript]);

  const handleTranscriptChange = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    setEditableTranscript(text);
    setTranscriptWordCount(countWords(text));
    setEditError(null);
  }, []);

  const handleGenerateCoachNotes = useCallback(async () => {
    if (!session || transcriptState.status !== "complete") return;
    if (coachNotesState.status === "loading") return;
    if (!isUuid(session.sessionId)) {
      setCoachNotesState({
        status: "error",
        message: "This session was saved locally only. Coach notes require a cloud-saved session.",
      });
      return;
    }

    if (transcriptWordCount > transcriptWordLimit) {
      setEditError("Edited transcript exceeds the allowed word limit for this session duration.");
      setCoachNotesState({
        status: "error",
        message: "Edited transcript exceeds the allowed word limit for this session duration.",
      });
      return;
    }

    // Lock transcript immediately on click
    setIsTranscriptLocked(true);

    setCoachNotesState({ status: "loading" });
    setCoachReviewOpen(false);
    setLoadedConversation(null);

    try {
      const response = await getCoachNotes({
        sessionId: session.sessionId,
        transcript: editableTranscript || transcriptState.transcript.fullText,
        durationSeconds: session.actualDurationSeconds,
        targetDurationSeconds: session.targetDurationSeconds,
        subject: session.subject ?? undefined,
        mode: session.mode,
        decaCluster: session.decaCluster,
        interviewCluster: session.interviewCluster,
        interviewerRole: session.interviewerRole,
        interviewingFor: session.interviewingFor,
        speechStats: {
          wordCount: transcriptState.stats.wordCount,
          fillerWordCount: transcriptState.stats.fillerWordCount,
          weakLanguageCount: transcriptState.stats.weakLanguageCount,
          averageWPM: transcriptState.stats.averageWPM
        },
        postureStats: session.postureStats
          ? {
              goodSeconds: session.postureStats.goodSeconds,
              armsCrossedSeconds: session.postureStats.armsCrossedSeconds,
              handsHiddenSeconds: session.postureStats.handsHiddenSeconds,
              slouchingSeconds: session.postureStats.slouchingSeconds
            }
          : undefined,
        questionTimings: questionTimings ?? undefined,
        origin: session.origin
      });

      setCoachNotesState({ status: "complete", response });

      // Track coach notes generated event
      posthog.capture("coach_notes_generated", {
        session_id: session.sessionId,
        mode: session.mode,
        duration_seconds: session.actualDurationSeconds,
        word_count: transcriptState.stats.wordCount,
        filler_word_count: transcriptState.stats.fillerWordCount,
        has_suggested_questions: response.suggestedQuestions.length > 0,
        has_expandable_sentences: response.expandableSentences.length > 0,
      });

      // Backend already saves coach notes - just update UI state
      if (isUuid(session.sessionId)) {
        try {
          const conversation = await getCoachConversation(session.sessionId);
          setSavedCoachNote({
            id: String(conversation.noteId ?? conversation.sessionId),
            notes: String(conversation.notes),
            createdAt: conversation.date ?? null,
          });
          setLoadedConversation(conversation);
          setCoachSaveState({ status: "saved" });
        } catch {
          setCoachSaveState({ status: "saved" });
        }
      } else {
        setCoachSaveState({ status: "idle" });
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Failed to get coach notes";
      const isLockConflict = errorMessage.toLowerCase().includes("locked");

      if (isLockConflict && isUuid(session.sessionId)) {
        // 409 means coach notes were already generated — try to load them
        try {
          const conversation = await getCoachConversation(session.sessionId);
          setSavedCoachNote({
            id: String(conversation.noteId ?? conversation.sessionId),
            notes: String(conversation.notes),
            createdAt: conversation.date ?? null,
          });
          setLoadedConversation(conversation);
          setCoachSaveState({ status: "saved" });
          setCoachNotesState({
            status: "complete",
            response: {
              feedback: conversation.notes,
              expandableSentences: conversation.expandableSentences || [],
              suggestedQuestions: [],
              transcriptContext: null,
              transcriptContextPending: false,
            },
          });
          return;
        } catch {
          // Fall through to error state if loading fails
        }
      }

      console.error("[CoachNotes] Error:", error);
      posthog.captureException(error);
      setCoachNotesState({
        status: "error",
        message: isLockConflict
          ? "Coach notes were already generated for this session."
          : errorMessage,
      });
    }
  }, [session, transcriptState, questionTimings, coachNotesState.status, editableTranscript, transcriptWordCount, transcriptWordLimit]);

  const handleDeleteSavedCoachNotes = useCallback(async () => {
    if (!savedCoachNote) return;

    // Confirm before deletion
    if (!window.confirm("Delete saved coach notes?")) return;

    // Store the note for potential rollback
    const noteToDelete = savedCoachNote;

    // Optimistically update UI immediately
    setSavedCoachNote(null);
    setCoachSaveState({ status: "idle" });

    try {
      await tryDeleteCoachNote(noteToDelete.id);
      // Success - UI already updated
    } catch (error) {
      // Revert on error - restore the note
      setSavedCoachNote(noteToDelete);
      setCoachSaveState({
        status: "error",
        message: error instanceof Error ? error.message : "Failed to delete coach notes"
      });
    }
  }, [savedCoachNote]);

  const handleNewSession = async () => {
    clearCompletedSession();

    // Clean up any remaining audio data
    if (session?.sessionId) {
      try {
        await deleteSessionAudio(session.sessionId);
      } catch {
        // Ignore - audio may already be deleted
      }
    }

    const destination = session?.origin === 'drills'
      ? '/app/drills'
      : '/app/custom-practice';
    router.push(destination);
  };

  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins === 0) return `${secs}s`;
    return secs > 0 ? `${mins}m ${secs}s` : `${mins}m`;
  };

  const formatDateTime = (timestamp: number): string => {
    return new Date(timestamp).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
  };

  const formatTimecode = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const formatQuestionType = (type: QuestionTiming["questionType"]): string =>
    type.charAt(0).toUpperCase() + type.slice(1);

  if (isLoading) {
    return (
      <div className={styles.container}>
        <div className={styles.placeholder}>
          <div className={styles.placeholderIcon}>
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <polyline points="12 6 12 12 16 14"/>
            </svg>
          </div>
          <h2 className={styles.placeholderTitle}>Loading session...</h2>
        </div>
      </div>
    );
  }

  if (!session) return null;

  const isCloudSession = isUuid(session.sessionId);
  const hasTranscript = transcriptState.status === "complete";
  const stats = hasTranscript ? transcriptState.stats : null;
  const transcriptPreview =
    hasTranscript ? transcriptState.transcript.fullText.slice(0, 800) : "";
  const maxQuestionDuration = questionTimings && questionTimings.length > 0
    ? Math.max(...questionTimings.map((timing) => timing.durationSeconds), 1)
    : 1;
  const totalQuestionDuration = questionTimings
    ? questionTimings.reduce((sum, timing) => sum + timing.durationSeconds, 0)
    : 0;
  const wordCount = stats?.wordCount ?? null;

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>Great job practicing!</h1>
        <p className={styles.subtitle}>
          {hasTranscript
            ? "Here's your transcript and speech analysis."
            : "Review your session and get AI-powered feedback."}
        </p>
        {!isCloudSession && (
          <p className={styles.cloudNote}>
            This session is saved locally only (not synced to your account).
          </p>
        )}
        {isCloudSession && cloudStatsSaved === false && hasTranscript && (
          <p className={styles.cloudNote}>
            We couldn&apos;t save speech stats to your account. Your analysis is shown locally.
          </p>
        )}
      </header>

      {/* Stats Grid */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statValue}>
            {formatDuration(session.actualDurationSeconds)}
          </div>
          <div className={styles.statLabel}>Duration</div>
        </div>
        <div className={styles.statCard}>
          <div
            className={`${styles.statValue} ${styles.wordCountValue} ${
              typeof wordCount === "number" && wordCount > 30 ? styles.wordCountValueGood : ""
            }`}
          >
            {typeof wordCount === "number" ? `${wordCount} words` : "—"}
          </div>
          <div className={styles.statLabel}>Words</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statValue}>{stats?.averageWPM ?? "—"}</div>
          <div className={styles.statLabel}>Avg WPM</div>
        </div>
        <div className={styles.statCard}>
          <div className={styles.statValue}>{stats?.fillerWordCount ?? "—"}</div>
          <div className={styles.statLabel}>Filler Words</div>
        </div>
      </div>

      {/* Question Breakdown */}
      {questionTimings && questionTimings.length > 0 && (
        <div className={styles.card} style={{ marginTop: 24 }}>
          <div className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>
              <svg className={styles.cardTitleIcon} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <polyline points="12 6 12 12 16 14"/>
              </svg>
              Question Breakdown
            </h2>
          </div>
          <div className={styles.cardBody}>
            <div className={styles.timingBreakdown}>
              {questionTimings.map((timing, index) => {
                const percentage = (timing.durationSeconds / maxQuestionDuration) * 100;
                const isExpanded = expandedTimingIndex === index || hoveredTimingIndex === index;
                const detailId = `timing-detail-${timing.questionNumber}`;

                return (
                  <div
                    key={index}
                    className={styles.timingItem}
                    onMouseEnter={() => setHoveredTimingIndex(index)}
                    onMouseLeave={() => setHoveredTimingIndex((prev) => (prev === index ? null : prev))}
                  >
                    <button
                      type="button"
                      className={styles.timingRowButton}
                      onClick={() =>
                        setExpandedTimingIndex((prev) => (prev === index ? null : index))
                      }
                      onFocus={() => setHoveredTimingIndex(index)}
                      onBlur={() => setHoveredTimingIndex((prev) => (prev === index ? null : prev))}
                      aria-expanded={isExpanded}
                      aria-controls={detailId}
                    >
                      <span className={styles.timingLabel}>Q{timing.questionNumber}</span>
                      <div className={styles.timingBarContainer}>
                        <div
                          className={styles.timingBar}
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                      <span className={styles.timingValue}>
                        {formatDuration(timing.durationSeconds)}
                      </span>
                    </button>
                    <div
                      id={detailId}
                      className={`${styles.timingDetails} ${isExpanded ? styles.timingDetailsVisible : ""}`}
                      aria-hidden={!isExpanded}
                    >
                      <p className={styles.timingQuestionText}>{timing.questionText}</p>
                      <div className={styles.timingMeta}>
                        <span>{formatQuestionType(timing.questionType)}</span>
                        <span>{formatTimecode(timing.startTime)} to {formatTimecode(timing.endTime)}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className={styles.timingTotal}>
              Total: {formatDuration(totalQuestionDuration)} / {formatDuration(session?.targetDurationSeconds ?? 0)}
            </div>
          </div>
        </div>
      )}

      {/* Transcript Card */}
      <div className={styles.card}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>
            <svg className={styles.cardTitleIcon} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="16" y1="13" x2="8" y2="13"/>
              <line x1="16" y1="17" x2="8" y2="17"/>
              <polyline points="10 9 9 9 8 9"/>
            </svg>
            Transcript
          </h2>
        </div>
        <div className={styles.cardBody}>
          {/* Idle state - no audio available */}
          {transcriptState.status === "idle" && !hasAudio && (
            <div className={styles.placeholder}>
              <div className={styles.placeholderIcon}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                  <line x1="12" y1="19" x2="12" y2="23"/>
                  <line x1="8" y1="23" x2="16" y2="23"/>
                </svg>
              </div>
              <h3 className={styles.placeholderTitle}>No audio available</h3>
              <p className={styles.placeholderText}>
                Audio recording was not saved for this session.
              </p>
            </div>
          )}

          {/* Transcribing state */}
          {(transcriptState.status === "transcribing" || transcriptState.status === "analyzing") && (
            <div className={styles.placeholder}>
              <div className={styles.spinner} />
              <h3 className={styles.placeholderTitle}>
                {transcriptState.status === "transcribing" ? "Transcribing audio..." : "Analyzing speech..."}
              </h3>
              <p className={styles.placeholderText}>
                This may take a moment depending on the length of your recording.
              </p>
            </div>
          )}

          {/* Error state */}
          {transcriptState.status === "error" && (
            <div className={styles.placeholder}>
              <div className={styles.placeholderIcon} style={{ background: "rgba(244, 67, 54, 0.1)", color: "#f44336" }}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <line x1="12" y1="8" x2="12" y2="12"/>
                  <line x1="12" y1="16" x2="12.01" y2="16"/>
                </svg>
              </div>
              <h3 className={styles.placeholderTitle}>Transcription failed</h3>
              <p className={styles.placeholderText}>{transcriptState.message}</p>
            </div>
          )}

          {/* Unavailable state */}
          {transcriptState.status === "unavailable" && (
            <div className={styles.placeholder}>
              <div className={styles.placeholderIcon}>
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/>
                  <path d="M19 10v2a7 7 0 0 1-14 0v-2"/>
                  <line x1="12" y1="19" x2="12" y2="23"/>
                  <line x1="8" y1="23" x2="16" y2="23"/>
                </svg>
              </div>
              <h3 className={styles.placeholderTitle}>Transcription unavailable</h3>
              <p className={styles.placeholderText}>
                The transcription service is not configured. Please contact support or try again later.
              </p>
            </div>
          )}

          {/* Transcript display */}
          {hasTranscript && (
            <div className={styles.transcriptContent}>
              {isTranscriptLocked ? (
                <p className={styles.transcriptText}>{editableTranscript}</p>
              ) : (
                <>
                  <textarea
                    className={styles.transcriptTextarea}
                    value={editableTranscript}
                    onChange={handleTranscriptChange}
                    rows={10}
                    placeholder="Edit your transcript here..."
                  />
                  <div className={styles.wordCountRow}>
                    <span className={transcriptWordCount > transcriptWordLimit ? styles.wordCountError : styles.wordCountOk}>
                      {transcriptWordCount} / {transcriptWordLimit} words
                    </span>
                    {transcriptWordCount > transcriptWordLimit && (
                      <span className={styles.wordLimitWarning}>Exceeds limit</span>
                    )}
                  </div>
                  {editError && <p className={styles.editError}>{editError}</p>}
                  <button
                    className={styles.saveBtn}
                    onClick={handleSaveTranscript}
                    disabled={isSavingTranscript || transcriptWordCount > transcriptWordLimit}
                  >
                    {isSavingTranscript ? "Saving..." : "Save Transcript"}
                  </button>
                </>
              )}

              {/* Speech analysis details */}
              {stats && (stats.fillerWordCount > 0 || stats.weakLanguageCount > 0) && (
                <div className={styles.analysisSection}>
                  {stats.fillerWordCount > 0 && (
                    <div className={styles.analysisItem}>
                      <span className={styles.analysisLabel}>Filler words detected:</span>
                      <span className={styles.analysisTags}>
                        {[...new Set(stats.fillerEvents.map(e => e.text))].map((word, i) => (
                          <span key={i} className={styles.tag}>{word}</span>
                        ))}
                      </span>
                    </div>
                  )}
                  {stats.weakLanguageCount > 0 && (
                    <div className={styles.analysisItem}>
                      <span className={styles.analysisLabel}>Weak language:</span>
                      <span className={styles.analysisTags}>
                        {[...new Set(stats.weakLanguageEvents.map(e => e.text))].slice(0, 5).map((phrase, i) => (
                          <span key={i} className={styles.tag}>{phrase}</span>
                        ))}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Coach Notes Card - only show after transcription */}
      {hasTranscript && (
        <div className={styles.card} style={{ marginTop: 24 }}>
          <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>
            <svg className={styles.cardTitleIcon} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
            </svg>
            AI Coach Notes
          </h2>
          <div className={styles.cardHeaderMeta}>
            {coachNotesState.status === "complete" && coachSaveState.status === "saved" && savedCoachNote && (
              <p className={styles.savedNotesIndicatorInline}>Notes saved to your account</p>
            )}
          </div>
        </div>
          {/* Non-chat states use cardBody padding */}
          {coachNotesState.status !== "complete" && (
            <div className={styles.cardBody}>
              {coachNotesState.status === "idle" && (
                <div className={styles.placeholder}>
                  <p className={styles.placeholderText}>
                    Get personalized feedback on your presentation.
                    Your transcript will be sent to our AI service for analysis.
                  </p>
                  <button className={styles.primaryBtn} onClick={handleOpenCoachReview} style={{ marginTop: 16 }}>
                    Generate Coach Notes
                  </button>
                  {savedCoachNote && (
                    <p className={styles.cloudNote} style={{ marginTop: 14 }}>
                      You have saved coach notes for this session.
                    </p>
                  )}
                </div>
              )}

              {coachNotesState.status === "loading" && (
                <div className={styles.placeholder}>
                  <div className={styles.spinner} />
                  <h3 className={styles.placeholderTitle}>Generating feedback...</h3>
                </div>
              )}

              {coachNotesState.status === "error" && (
                <div className={styles.placeholder}>
                  <p className={styles.placeholderText} style={{ color: "#f44336" }}>
                    {coachNotesState.message}
                  </p>
                  <button className={styles.retryBtn} onClick={handleOpenCoachReview}>
                    Try Again
                  </button>
                </div>
              )}

              {savedCoachNote && (
                <div className={styles.comingSoon} style={{ marginTop: 16 }}>
                  <h3 className={styles.comingSoonTitle}>Saved coach notes</h3>
                  <div className={styles.coachNotes} style={{ marginTop: 12 }}>
                    <ReactMarkdown>{savedCoachNote.notes}</ReactMarkdown>
                  </div>
                  {coachSaveState.status === "error" && (
                    <p className={styles.cloudNote} style={{ color: "#f44336", marginTop: 12 }}>
                      {coachSaveState.message}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Chat interface renders flush inside the card — no extra padding/border */}
          {coachNotesState.status === "complete" && (
            <>
              {coachSaveState.status === "error" && (
                <p className={styles.cloudNote} style={{ color: "#f44336", padding: "16px 32px 0" }}>
                  {coachSaveState.message}
                </p>
              )}
              {isCloudSession && (
                <ChatInterface
                  sessionId={session.sessionId}
                  initialNotes={coachNotesState.response.feedback}
                  initialMessages={loadedConversation?.messages ?? []}
                  initialMessageCount={loadedConversation?.messageCount ?? 0}
                  initialMessageLimit={loadedConversation?.messageLimit}
                  initialLimitReached={loadedConversation?.limitReached ?? false}
                  expiresAt={loadedConversation?.expiresAt}
                  suggestedQuestions={coachNotesState.response.suggestedQuestions}
                  expandableSentences={coachNotesState.response.expandableSentences}
                  transcriptContextPending={!!coachNotesState.response.transcriptContextPending}
                  embedded
                />
              )}
              {!isCloudSession && (
                <div className={styles.cardBody}>
                  <div className={styles.coachNotes}>
                    <p>{coachNotesState.response.feedback}</p>
                    <p className={styles.cloudNote} style={{ marginTop: 16 }}>
                      Sign in to continue the conversation with your AI coach.
                    </p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {coachReviewOpen && hasTranscript && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true">
          <div className={styles.modal}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Review payload</h3>
              <button className={styles.modalClose} onClick={() => setCoachReviewOpen(false)} aria-label="Close">
                ×
              </button>
            </div>
            <div className={styles.modalBody}>
              <p className={styles.modalText}>
                We’ll send the following to the AI coach (post-session only). Nothing is sent during your recording.
              </p>
              <div className={styles.payloadGrid}>
                <div className={styles.payloadItem}>
                  <div className={styles.payloadLabel}>Duration</div>
                  <div className={styles.payloadValue}>{formatDuration(session.actualDurationSeconds)}</div>
                </div>
                <div className={styles.payloadItem}>
                  <div className={styles.payloadLabel}>Words / Avg WPM</div>
                  <div className={styles.payloadValue}>
                    {stats?.wordCount ?? "—"} / {stats?.averageWPM ?? "—"}
                  </div>
                </div>
                <div className={styles.payloadItem}>
                  <div className={styles.payloadLabel}>Filler / Weak language</div>
                  <div className={styles.payloadValue}>
                    {stats?.fillerWordCount ?? "—"} / {stats?.weakLanguageCount ?? "—"}
                  </div>
                </div>
              </div>

              <div className={styles.payloadBlock}>
                <div className={styles.payloadLabel}>Transcript (preview)</div>
                <pre className={styles.payloadPre}>
{transcriptPreview}{transcriptState.transcript.fullText.length > 800 ? "\n…(truncated)" : ""}
                </pre>
              </div>
            </div>
            <div className={styles.modalActions}>
              <button className={styles.secondaryBtn} onClick={() => setCoachReviewOpen(false)}>
                Cancel
              </button>
              <button
                className={styles.primaryBtn}
                onClick={handleGenerateCoachNotes}
                disabled={transcriptWordCount > transcriptWordLimit}
              >
                Send to AI & Generate
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Session Details Card */}
      <div className={styles.card} style={{ marginTop: 24 }}>
        <div className={styles.cardHeader}>
          <h2 className={styles.cardTitle}>
            <svg className={styles.cardTitleIcon} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="20" x2="18" y2="10"/>
              <line x1="12" y1="20" x2="12" y2="4"/>
              <line x1="6" y1="20" x2="6" y2="14"/>
            </svg>
            Session Details
          </h2>
        </div>
        <div className={styles.cardBody}>
          <div className={styles.detailsGrid}>
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>Session</span>
              <span className={styles.detailValue}>
                {session.title || session.sessionId.slice(0, 16) + "..."}
              </span>
            </div>
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>Completed At</span>
              <span className={styles.detailValue}>
                {formatDateTime(session.completedAt)}
              </span>
            </div>
            <div className={styles.detailRow}>
              <span className={styles.detailLabel}>Actual Duration</span>
              <span className={styles.detailValue}>
                {formatDuration(session.actualDurationSeconds)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className={styles.actions}>
        <button className={styles.primaryBtn} onClick={handleNewSession}>
          Practice Again
        </button>
        <Link href="/app" className={styles.secondaryBtn}>
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
