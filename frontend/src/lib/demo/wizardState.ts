import {
  DECA_CLUSTERS,
  INTERVIEW_CATEGORIES,
  type DecaEvent,
  type InterviewCategory,
  type ScenarioMode,
} from "../types/drills";

export type DemoTrack = "deca" | "interview";
export type DemoInterviewMode = Extract<ScenarioMode, "prep-time" | "real-time">;

export interface DemoWizardState {
  track: DemoTrack;
  decaEventCode: DecaEvent;
  interviewCluster: InterviewCategory;
  interviewMode: DemoInterviewMode;
  savedAt: number;
}

const FIRST_DECA_EVENT = DECA_CLUSTERS[0]?.events[0]?.code ?? "PBM";
const FIRST_INTERVIEW_CLUSTER = INTERVIEW_CATEGORIES[0]?.id ?? "general";

export const DEMO_DECA_EVENTS = DECA_CLUSTERS.flatMap((cluster) => cluster.events);
export const DEMO_INTERVIEW_CLUSTERS = INTERVIEW_CATEGORIES;

export const DEFAULT_DEMO_WIZARD_STATE: DemoWizardState = {
  track: "deca",
  decaEventCode: FIRST_DECA_EVENT,
  interviewCluster: FIRST_INTERVIEW_CLUSTER,
  interviewMode: "prep-time",
  savedAt: Date.now(),
};

export function isDemoWizardState(value: unknown): value is DemoWizardState {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Record<string, unknown>;

  const track = candidate.track;
  const interviewMode = candidate.interviewMode;
  const decaEventCode = candidate.decaEventCode;
  const interviewCluster = candidate.interviewCluster;
  const savedAt = candidate.savedAt;

  if (track !== "deca" && track !== "interview") return false;
  if (interviewMode !== "prep-time" && interviewMode !== "real-time") return false;
  if (typeof decaEventCode !== "string") return false;
  if (typeof interviewCluster !== "string") return false;
  if (typeof savedAt !== "number" || !Number.isFinite(savedAt)) return false;

  const hasEvent = DEMO_DECA_EVENTS.some((event) => event.code === decaEventCode);
  const hasCluster = DEMO_INTERVIEW_CLUSTERS.some((cluster) => cluster.id === interviewCluster);
  return hasEvent && hasCluster;
}

export function normalizeDemoWizardState(value: unknown): DemoWizardState {
  if (!isDemoWizardState(value)) return { ...DEFAULT_DEMO_WIZARD_STATE, savedAt: Date.now() };
  return value;
}

export function serializeDemoWizardState(state: DemoWizardState): string | null {
  try {
    return JSON.stringify(state);
  } catch {
    return null;
  }
}

export function deserializeDemoWizardState(raw: string | null): DemoWizardState | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    return isDemoWizardState(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function buildDemoSessionSummary(state: DemoWizardState): string {
  if (state.track === "deca") {
    return `${state.decaEventCode}: 10 min prep + 5 min speaking (shortened demo).`;
  }
  if (state.interviewMode === "prep-time") {
    return `${state.interviewCluster}: 9 min prep + 5 min speaking across 3 questions (shortened demo).`;
  }
  return `${state.interviewCluster}: real-time 3-question flow + 5 min total speaking (shortened demo).`;
}
