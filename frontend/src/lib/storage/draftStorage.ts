/**
 * Draft Storage
 * Handles localStorage-based state handoff between setup → session → transcript pages.
 * Implements TTL-based expiration for drafts.
 */

import type {
  SelfPracticeDraft,
  CompletedSessionContext,
  PracticeSubject,
  DecaCluster,
  InterviewCluster,
} from '../types/practice';
import { clearAllTranscriptCheckpointsLocal } from './transcriptCheckpointStorage';

const DRAFT_KEY = 'presentpro_practice_draft';
const SESSION_KEY = 'presentpro_completed_session';
const DRAFT_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

/**
 * Generate a unique draft ID
 */
function generateDraftId(): string {
  return `draft_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Create and save a new practice draft
 */
export function saveDraft(params: {
  mode: PracticeSubject;
  decaCluster?: DecaCluster;
  interviewCluster?: InterviewCluster;
  subject?: string;
  targetDurationSeconds: number;
  interviewerRole?: string;
  interviewingFor?: string;
  interviewScenarioId?: SelfPracticeDraft["interviewScenarioId"];
  interviewScenarioMode?: SelfPracticeDraft["interviewScenarioMode"];
  interviewQuestions?: SelfPracticeDraft["interviewQuestions"];
  drillSourceUrl?: SelfPracticeDraft["drillSourceUrl"];
  autoEndEnabled?: boolean;
  origin?: SelfPracticeDraft["origin"];
  generatedDrill?: SelfPracticeDraft["generatedDrill"];
}): SelfPracticeDraft {
  const now = Date.now();
  const draft: SelfPracticeDraft = {
    draftId: generateDraftId(),
    mode: params.mode,
    decaCluster: params.decaCluster,
    interviewCluster: params.interviewCluster,
    subject: params.subject,
    targetDurationSeconds: params.targetDurationSeconds,
    createdAt: now,
    expiresAt: now + DRAFT_TTL_MS,
    interviewerRole: params.interviewerRole,
    interviewingFor: params.interviewingFor,
    interviewScenarioId: params.interviewScenarioId,
    interviewScenarioMode: params.interviewScenarioMode,
    interviewQuestions: params.interviewQuestions,
    drillSourceUrl: params.drillSourceUrl,
    autoEndEnabled: params.autoEndEnabled,
    origin: params.origin,
    generatedDrill: params.generatedDrill,
  };

  if (typeof window !== 'undefined') {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  }

  return draft;
}

/**
 * Get the current draft if valid (not expired)
 */
export function getDraft(): SelfPracticeDraft | null {
  if (typeof window === 'undefined') return null;

  try {
    const stored = localStorage.getItem(DRAFT_KEY);
    if (!stored) return null;

    const draft: SelfPracticeDraft = JSON.parse(stored);

    // Check expiration
    if (Date.now() > draft.expiresAt) {
      clearDraft();
      return null;
    }

    return draft;
  } catch {
    clearDraft();
    return null;
  }
}

/**
 * Clear the current draft
 */
export function clearDraft(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(DRAFT_KEY);
  }
}

/**
 * Save completed session context for transcript page
 */
export function saveCompletedSession(params: {
  sessionId: string;
  draftId: string;
  actualDurationSeconds: number;
  targetDurationSeconds: number;
  mode?: PracticeSubject;
  subject?: string;
  title?: string;
  decaCluster?: DecaCluster;
  interviewCluster?: InterviewCluster;
  postureStats?: CompletedSessionContext["postureStats"];
  interviewerRole?: string;
  interviewingFor?: string;
  drillSourceUrl?: CompletedSessionContext["drillSourceUrl"];
  questionTimings?: CompletedSessionContext["questionTimings"];
  origin?: CompletedSessionContext["origin"];
  streaming?: CompletedSessionContext["streaming"];
}): CompletedSessionContext {
  const context: CompletedSessionContext = {
    sessionId: params.sessionId,
    draftId: params.draftId,
    actualDurationSeconds: params.actualDurationSeconds,
    targetDurationSeconds: params.targetDurationSeconds,
    completedAt: Date.now(),
    mode: params.mode,
    subject: params.subject,
    title: params.title,
    decaCluster: params.decaCluster,
    interviewCluster: params.interviewCluster,
    postureStats: params.postureStats,
    interviewerRole: params.interviewerRole,
    interviewingFor: params.interviewingFor,
    drillSourceUrl: params.drillSourceUrl,
    questionTimings: params.questionTimings,
    origin: params.origin,
    streaming: params.streaming,
  };

  if (typeof window !== 'undefined') {
    localStorage.setItem(SESSION_KEY, JSON.stringify(context));
  }

  return context;
}

/**
 * Get completed session context
 */
export function getCompletedSession(): CompletedSessionContext | null {
  if (typeof window === 'undefined') return null;

  try {
    const stored = localStorage.getItem(SESSION_KEY);
    if (!stored) return null;

    return JSON.parse(stored);
  } catch {
    clearCompletedSession();
    return null;
  }
}

/**
 * Clear completed session context
 */
export function clearCompletedSession(): void {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(SESSION_KEY);
  }
}

/**
 * Clear all practice-related storage
 */
export async function clearAllPracticeStorage(): Promise<void> {
  clearDraft();
  clearCompletedSession();
  // Also clear IndexedDB transcript checkpoints
  await clearAllTranscriptCheckpointsLocal();
}

/**
 * Clear stale session data when entering setup flow
 * Used to prevent state carryover from previous sessions
 */
export function clearStaleSessionData(): void {
  clearDraft();
  clearCompletedSession();
}
