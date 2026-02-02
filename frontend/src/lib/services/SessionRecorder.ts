/**
 * SessionRecorder
 * Manages append-only event stream, rolling aggregate computation,
 * session lifecycle (countdown → running → finalizing → finished), and export for persistence.
 */

import type {
  SessionRecorderService,
  SessionEvent,
  SessionAggregates,
  SessionRecord,
  SelfPracticeConfig,
  PostureState,
  PracticeSpeechStats,
  FramingHint,
} from '../types/practice';

export class SessionRecorderImpl implements SessionRecorderService {
  private _events: SessionEvent[] = [];
  private _aggregates: SessionAggregates;
  private _config: SelfPracticeConfig | null = null;
  private _startTime: number | null = null;
  private _currentPosture: PostureState = 'unknown';
  private _postureStartTime: number | null = null;
  private _currentFramingHint: FramingHint = 'none';

  // Debouncing for posture changes (require 3 consistent readings)
  private _pendingPosture: PostureState | null = null;
  private _pendingPostureCount = 0;
  private readonly _debounceThreshold = 3;

  // Debouncing for framing hints (require 3 consistent readings)
  private _pendingFramingHint: FramingHint | null = null;
  private _pendingFramingHintCount = 0;

  constructor() {
    this._aggregates = this._createEmptyAggregates();
  }

  get events(): SessionEvent[] {
    return [...this._events];
  }

  get aggregates(): SessionAggregates {
    return { ...this._aggregates };
  }

  /**
   * Start a new recording session
   */
  startSession(config: SelfPracticeConfig): void {
    this.reset();
    this._config = config;
    this._startTime = Date.now();
    this._postureStartTime = this._startTime;

    this.appendEvent({
      type: 'session_start',
      timestamp: this._startTime,
    });
  }

  /**
   * Append an event to the session timeline
   */
  appendEvent(event: SessionEvent): void {
    this._events.push(event);
    this._updateAggregates(event);
  }

  /**
   * End the session and return the complete record
   */
  endSession(): SessionRecord {
    if (!this._startTime || !this._config) {
      throw new Error('No active session to end');
    }

    const endTime = Date.now();
    const durationSeconds = (endTime - this._startTime) / 1000;

    // Record final posture duration
    this._recordPostureDuration(endTime);

    this.appendEvent({
      type: 'session_end',
      timestamp: endTime,
      durationSeconds,
    });

    this._aggregates.totalDurationSeconds = durationSeconds;

    return {
      events: [...this._events],
      aggregates: { ...this._aggregates },
      config: { ...this._config },
      startTime: this._startTime,
      endTime,
    };
  }

  /**
   * Record a posture observation with debouncing.
   * Returns true if a posture change event was emitted.
   */
  recordPostureChange(newPosture: PostureState): boolean {
    if (!this._startTime) return false;

    // Debounce: require consistent readings before changing state
    if (newPosture === this._pendingPosture) {
      this._pendingPostureCount++;
    } else {
      this._pendingPosture = newPosture;
      this._pendingPostureCount = 1;
    }

    // Only change state after threshold consecutive readings
    if (this._pendingPostureCount < this._debounceThreshold) {
      return false;
    }

    // Already in this state
    if (newPosture === this._currentPosture) {
      return false;
    }

    const now = Date.now();
    const previousPosture = this._currentPosture;

    // Record duration of previous posture
    this._recordPostureDuration(now);

    // Emit posture change event
    this.appendEvent({
      type: 'posture_change',
      timestamp: now,
      from: previousPosture,
      to: newPosture,
    });

    this._currentPosture = newPosture;
    this._postureStartTime = now;
    return true;
  }

  /**
   * Record a framing hint observation with debouncing.
   * Returns true if a framing hint event was emitted.
   */
  recordFramingHint(newHint: FramingHint): boolean {
    if (!this._startTime) return false;

    // Debounce: require consistent readings before emitting
    if (newHint === this._pendingFramingHint) {
      this._pendingFramingHintCount++;
    } else {
      this._pendingFramingHint = newHint;
      this._pendingFramingHintCount = 1;
    }

    if (this._pendingFramingHintCount < this._debounceThreshold) {
      return false;
    }

    // Already in this state
    if (newHint === this._currentFramingHint) {
      return false;
    }

    const now = Date.now();
    this.appendEvent({
      type: 'framing_hint',
      timestamp: now,
      hint: newHint,
    });

    this._currentFramingHint = newHint;
    return true;
  }

  /**
   * Get current posture state
   */
  get currentPosture(): PostureState {
    return this._currentPosture;
  }

  /**
   * Update speech stats in aggregates
   */
  updateSpeechStats(stats: PracticeSpeechStats): void {
    this._aggregates.speechStats = stats;
  }

  /**
   * Reset the recorder for a new session
   */
  reset(): void {
    this._events = [];
    this._aggregates = this._createEmptyAggregates();
    this._config = null;
    this._startTime = null;
    this._currentPosture = 'unknown';
    this._postureStartTime = null;
    this._currentFramingHint = 'none';
    this._pendingPosture = null;
    this._pendingPostureCount = 0;
    this._pendingFramingHint = null;
    this._pendingFramingHintCount = 0;
  }

  private _createEmptyAggregates(): SessionAggregates {
    return {
      totalDurationSeconds: 0,
      postureBreakdownSeconds: {
        good: 0,
        armsCrossed: 0,
        handsHidden: 0,
        slouching: 0,
        unknown: 0,
      },
      framingHintCount: 0,
      speechStats: null,
    };
  }

  private _updateAggregates(event: SessionEvent): void {
    switch (event.type) {
      case 'framing_hint':
        if (event.hint !== 'none') {
          this._aggregates.framingHintCount++;
        }
        break;

      case 'filler_word':
        if (this._aggregates.speechStats) {
          this._aggregates.speechStats.fillerWordCount++;
          this._aggregates.speechStats.fillerEvents.push({
            text: event.word,
            timeOffsetSeconds: this._getTimeOffset(event.timestamp),
            type: 'filler',
          });
        }
        break;

      case 'weak_language':
        if (this._aggregates.speechStats) {
          this._aggregates.speechStats.weakLanguageCount++;
          this._aggregates.speechStats.weakLanguageEvents.push({
            text: event.phrase,
            timeOffsetSeconds: this._getTimeOffset(event.timestamp),
            type: 'weakLanguage',
          });
        }
        break;
    }
  }

  private _recordPostureDuration(now: number): void {
    if (this._postureStartTime && this._currentPosture) {
      const duration = (now - this._postureStartTime) / 1000;
      this._aggregates.postureBreakdownSeconds[this._currentPosture] += duration;
    }
  }

  private _getTimeOffset(timestamp: number): number {
    if (!this._startTime) return 0;
    return (timestamp - this._startTime) / 1000;
  }
}

// Singleton instance
let sessionRecorderInstance: SessionRecorderImpl | null = null;

export function getSessionRecorder(): SessionRecorderImpl {
  if (!sessionRecorderInstance) {
    sessionRecorderInstance = new SessionRecorderImpl();
  }
  return sessionRecorderInstance;
}

export function resetSessionRecorder(): void {
  if (sessionRecorderInstance) {
    sessionRecorderInstance.reset();
  }
}
