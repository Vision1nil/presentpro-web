/**
 * Phase 2 Practice Types
 * Based on phase_2.md architecture specification
 */

import type {
  GeneratedInterviewQuestionCount,
  QuestionTiming,
  QuestionType,
  ScenarioMode,
} from './drills';

// ============================================================================
// Pose Models (DEPRECATED - kept for backwards compatibility)
// Pose detection was removed on 2026-02-03. These types are retained
// because existing session records may reference them.
// ============================================================================

/**
 * MediaPipe provides 33 pose landmarks; focus on upper body for presentation coaching
 */
export interface PoseLandmark {
  x: number;        // Normalized 0-1
  y: number;        // Normalized 0-1
  z: number;        // Depth (relative)
  visibility: number; // Confidence 0-1
}

export interface BodyPose {
  landmarks: PoseLandmark[];  // All 33 landmarks
  // Convenience accessors for key points
  nose: PoseLandmark | null;
  leftShoulder: PoseLandmark | null;
  rightShoulder: PoseLandmark | null;
  leftElbow: PoseLandmark | null;
  rightElbow: PoseLandmark | null;
  leftWrist: PoseLandmark | null;
  rightWrist: PoseLandmark | null;
  leftHip: PoseLandmark | null;
  rightHip: PoseLandmark | null;
}

// MediaPipe Pose Landmark indices
export const POSE_LANDMARKS = {
  NOSE: 0,
  LEFT_EYE_INNER: 1,
  LEFT_EYE: 2,
  LEFT_EYE_OUTER: 3,
  RIGHT_EYE_INNER: 4,
  RIGHT_EYE: 5,
  RIGHT_EYE_OUTER: 6,
  LEFT_EAR: 7,
  RIGHT_EAR: 8,
  MOUTH_LEFT: 9,
  MOUTH_RIGHT: 10,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  LEFT_ELBOW: 13,
  RIGHT_ELBOW: 14,
  LEFT_WRIST: 15,
  RIGHT_WRIST: 16,
  LEFT_PINKY: 17,
  RIGHT_PINKY: 18,
  LEFT_INDEX: 19,
  RIGHT_INDEX: 20,
  LEFT_THUMB: 21,
  RIGHT_THUMB: 22,
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
  LEFT_HEEL: 29,
  RIGHT_HEEL: 30,
  LEFT_FOOT_INDEX: 31,
  RIGHT_FOOT_INDEX: 32,
} as const;

// ============================================================================
// Session Models
// ============================================================================

export type PracticeSubject =
  | 'jobInterviewPrep'
  | 'deca'
  | 'generalPresentation';

export type DecaCluster =
  | 'marketing'
  | 'finance'
  | 'hospitalityTourism'
  | 'businessManagementAdmin'
  | 'entrepreneurship';

export type InterviewCluster =
  | 'general'
  | 'finance'
  | 'consulting'
  | 'technical';

export interface GeneratedInterviewDrillContext {
  role: string;
  setting: string;
  openingLine: string;
}

export interface GeneratedInterviewDrill {
  type: 'interview';
  title: string;
  description: string;
  mode: ScenarioMode;
  questionCount: GeneratedInterviewQuestionCount;
  interviewerContext: GeneratedInterviewDrillContext;
}

export interface GeneratedDecaEventSituation {
  role: string;
  organization: string;
  context: string[];
  task: string;
  presentationSetup: string;
}

export interface GeneratedDecaJudgeRolePlay {
  role: string;
  motivation: string;
  openingLine: string;
  followUpQuestions: string[];
  closingLine: string;
}

export interface GeneratedDecaDrill {
  type: 'deca';
  title: string;
  summary: string;
  eventCode: string;
  eventName: string;
  participantInstructions: string[];
  twentyFirstCenturySkills: string[];
  performanceIndicators: string[];
  eventSituation: GeneratedDecaEventSituation;
  judgeRolePlay: GeneratedDecaJudgeRolePlay;
}

export type GeneratedDrill = GeneratedInterviewDrill | GeneratedDecaDrill;

export interface SelfPracticeConfig {
  subject: PracticeSubject;
  prompt: string;
  durationSeconds: number;
  decaCluster?: DecaCluster;
  isTeamRoleplay?: boolean;
  expectedSpeakerCount?: 2;
}

// Session state machine (matches iOS phases)
export type SessionPhase =
  | { type: 'idle' }
  | { type: 'initializing' }
  | { type: 'countdown'; remaining: number }
  | { type: 'running' }
  | { type: 'finalizing' }
  | { type: 'finished' }
  | { type: 'error'; message: string };

// ============================================================================
// Transcript Models
// ============================================================================

export interface TranscriptToken {
  text: string;
  timeOffsetSeconds: number;
  durationSeconds?: number;
}

export interface TranscriptUtterance {
  speakerId: 'speaker_1' | 'speaker_2';
  text: string;
  startTimeSeconds: number;
  endTimeSeconds: number;
  tokens?: TranscriptToken[];
}

export interface TranscriptResult {
  fullText: string;
  tokens: TranscriptToken[];
  utterances?: TranscriptUtterance[];
}

export interface SpeechLocationEvent {
  text: string;
  timeOffsetSeconds: number;
  type: 'filler' | 'weakLanguage';
}

export interface WPMBucket {
  startSeconds: number;
  endSeconds: number;
  wpm: number;
  wordCount: number;
}

export interface PracticeSpeechStats {
  wordCount: number;
  fillerWordCount: number;
  fillerEvents: SpeechLocationEvent[];
  weakLanguageCount: number;
  weakLanguageEvents: SpeechLocationEvent[];
  averageWPM: number;
  wpmSeries: WPMBucket[];
}

// ============================================================================
// Event Models
// ============================================================================

export type PostureState =
  | 'good'
  | 'armsCrossed'
  | 'handsHidden'
  | 'slouching'
  | 'unknown';

export type FramingHint = 'none' | 'moveBack' | 'moveCloser' | 'centerYourself';

export type SessionEvent =
  | { type: 'session_start'; timestamp: number }
  | { type: 'session_end'; timestamp: number; durationSeconds: number }
  | { type: 'posture_change'; timestamp: number; from: PostureState; to: PostureState }
  | { type: 'framing_hint'; timestamp: number; hint: FramingHint }
  | { type: 'filler_word'; timestamp: number; word: string }
  | { type: 'weak_language'; timestamp: number; phrase: string };

export interface SessionAggregates {
  totalDurationSeconds: number;
  postureBreakdownSeconds: Record<PostureState, number>;
  framingHintCount: number;
  speechStats: PracticeSpeechStats | null;
}

export interface SessionRecord {
  events: SessionEvent[];
  aggregates: SessionAggregates;
  config: SelfPracticeConfig;
  startTime: number;
  endTime: number;
}

// ============================================================================
// Draft / State Handoff Models
// ============================================================================

export interface SelfPracticeDraft {
  draftId: string;
  mode: PracticeSubject;
  decaCluster?: DecaCluster;
  isTeamRoleplay?: boolean;
  expectedSpeakerCount?: 2;
  interviewCluster?: InterviewCluster;
  subject?: string;
  targetDurationSeconds: number;
  createdAt: number;
  expiresAt: number;
  // Interview context for personalized questions/coaching
  interviewerRole?: string;
  interviewingFor?: string;
  // Interview drill metadata for question-runner sessions
  interviewScenarioId?: string;
  interviewScenarioMode?: ScenarioMode;
  interviewQuestions?: Array<{
    text: string;
    type: QuestionType;
  }>;
  // Controls whether the recording auto-ends when targetDurationSeconds is reached
  autoEndEnabled?: boolean;
  // Where the session was started from
  origin?: 'drills' | 'custom-practice' | 'demo';
  // Optional structured metadata for generated drill flows
  generatedDrill?: GeneratedDrill;
}

export interface CompletedSessionContext {
  sessionId: string;
  draftId: string;
  actualDurationSeconds: number;
  targetDurationSeconds: number;  // User's selected session length
  completedAt: number;
  mode?: PracticeSubject;
  subject?: string;
  title?: string;  // AI-generated session label
  decaCluster?: DecaCluster;
  isTeamRoleplay?: boolean;
  expectedSpeakerCount?: 2;
  interviewCluster?: InterviewCluster;
  postureStats?: PracticePostureStats;
  // Interview context for personalized coaching
  interviewerRole?: string;
  interviewingFor?: string;
  // Real-time interview drill timing data
  questionTimings?: QuestionTiming[];
  // Where the session was started from
  origin?: 'drills' | 'custom-practice' | 'demo';
  // Optional structured metadata for generated drill flows
  generatedDrill?: GeneratedDrill;
  transcriptResult?: TranscriptResult;
  // Streaming transcription metadata
  streaming?: {
    attempted: boolean;
    finalSequence: number;
    coveragePercent: number;
    shouldFallback: boolean;
    clientStreamElapsedSeconds?: number;
  };
}

export interface PracticePostureStats {
  goodSeconds: number;
  armsCrossedSeconds: number;
  handsHiddenSeconds: number;
  slouchingSeconds: number;
  unknownSeconds: number;
  framingHintCount?: number;
}

// ============================================================================
// Service Interfaces
// ============================================================================

export interface CameraService {
  readonly stream: MediaStream | null;
  readonly isActive: boolean;
  onFrame: ((video: HTMLVideoElement, timestamp: number) => void) | null;
  start(constraints?: MediaStreamConstraints): Promise<void>;
  stop(): void;
  getZoomCapabilities(): { min: number; max: number } | null;
  setZoom(factor: number): void;
}

export interface SpeechService {
  readonly isAvailable: boolean;
  readonly isRecording: boolean;
  onAvailabilityChange: ((available: boolean) => void) | null;
  startRecording(sourceStream?: MediaStream): Promise<void>;
  refreshAudioStream(sourceStream?: MediaStream): Promise<MediaStream | null>;
  stopRecording(): void;
  finalize(): Promise<TranscriptResult>;
  reset(): void;
  getAudioStream(): MediaStream | null;
}

export interface VisionService {
  readonly isReady: boolean;
  onPoseUpdate: ((pose: BodyPose | null) => void) | null;
  onError: ((error: Error) => void) | null;
  initialize(): Promise<void>;
  process(video: HTMLVideoElement, timestamp: number): void;
  setTargetFPS(fps: number): void;
  reset(): void;
  dispose(): void;
}

export interface SessionRecorderService {
  readonly events: SessionEvent[];
  readonly aggregates: SessionAggregates;
  startSession(config: SelfPracticeConfig): void;
  appendEvent(event: SessionEvent): void;
  endSession(): SessionRecord;
  reset(): void;
}
