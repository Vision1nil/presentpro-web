# PresentPro Web — Phase 2: Vision + Transcript + Optional LLM (Architecture Plan)

This doc is the Phase 2 plan for `presentpro-web/` (web port of the PresentPro iOS app). It is based on the existing Phase 2 plan in `PresentPro/docs/presentpro_web_phase_2.md`, updated to use Google's MediaPipe Pose Landmarker for the vision pipeline.

## Privacy-first contract (non-negotiable)

- Real-time coaching runs **on-device by default**.
- Any cloud transcription or LLM features are **post-session** (never required during the session).
- Persist **events + aggregates**, not raw media or per-frame pose data.

## Browser support targets

- Must support **Chrome + Safari**.
- Where capabilities differ (e.g., Web Speech API), the UX must clearly communicate availability and accuracy limits.

## Phase 2 scope

### Goals
- Add a robust camera pipeline and a visible pose "skeleton overlay" prototype.
- Choose and implement a transcript approach that supports Chrome + Safari (accuracy-first).
- Add session recording primitives (timeline of events + aggregates).
- Add an opt-in post-session "coach notes" pipeline (server-side keys only) later in Phase 2.

### Non-goals (until later)
- No LLM during the session.
- No "always upload" media; uploads are opt-in and post-session only.
- No per-frame landmark storage.
- No ML-based gesture classification (rule-based first; ML can be added in a future phase).

## Milestones (recommended)

### Phase 2A — Skeleton Overlay (first milestone)
Deliver a client-side page that:
- Requests camera permission and plays a live preview.
- Runs MediaPipe Pose Landmarker locally.
- Draws pose landmarks + connectors on a canvas overlay.
- Includes performance controls (FPS cap, frame skipping, pose smoothing, toggle).

This milestone intentionally does **not** include scoring, gesture classification, or cloud features. It is strictly "camera + overlay + performance hygiene".

Related UX flow: see `docs/self_practice_flow.md` for the planned setup → session → transcript routing.
Route gating requirement: users must not be able to access session/transcript without completing setup (details in `docs/self_practice_flow.md`).

### Phase 2B — Deterministic Coaching (rule-based)
- Convert pose landmarks into stable posture cues using specific rule functions (see Domain Layer).
- Implement pose smoothing (5-frame averaging window) to reduce jitter.
- Debounce state changes to avoid UI flicker (require 3+ consecutive stable detections before showing feedback).
- Emit **events** with timestamps and durations.

### Phase 2C — Transcript + Speech metrics
Pick one primary transcript pipeline:
- **Recommended (accuracy + Safari support):** record audio locally during session → upload post-session → server-side Whisper-style transcription.
- Optional: Web Speech API as "Live captions (beta)" where available; treat it as best-effort with clear privacy caveat.

Track (deterministic metrics):
- Word count, average WPM, WPM time series (10-second buckets)
- Filler word detection with contextual handling
- Weak language phrase detection
- Timestamped events for each occurrence

### Phase 2D — Optional LLM coach notes (post-session)
- Explicit opt-in toggle after session ends.
- User can review payload before sending.
- Keep provider keys server-side only.
- Persist only user-approved outputs (and/or metrics summary).
- Match iOS `CoachFeedbackRequest` payload structure for consistency.

---

## Architecture (mirrors iOS layering)

### UI layer
- Next.js App Router pages + client components for camera/overlay.
- Session state displayed via clear phase indicators (countdown, running, finalizing, finished, error).

### Service layer

Services should follow TypeScript interface patterns mirroring iOS protocols:

#### CameraService
```typescript
interface CameraService {
  readonly stream: MediaStream | null;
  readonly isActive: boolean;
  onFrame: ((video: HTMLVideoElement, timestamp: number) => void) | null;
  start(constraints?: MediaStreamConstraints): Promise<void>;
  stop(): void;
  getZoomCapabilities(): { min: number; max: number } | null;
  setZoom(factor: number): void;
}
```
Responsibilities:
- `getUserMedia` lifecycle
- Permission handling with clear error states
- Start/stop with cleanup
- Handle page visibility changes (pause on background)
- Front-facing camera preference

#### VisionService
```typescript
interface VisionService {
  readonly isReady: boolean;
  onPoseUpdate: ((pose: BodyPose | null) => void) | null;
  onError: ((error: Error) => void) | null;
  initialize(): Promise<void>;
  process(video: HTMLVideoElement, timestamp: number): void;
  setTargetFPS(fps: number): void;
  reset(): void;
  dispose(): void;
}
```
Responsibilities:
- MediaPipe Pose Landmarker lifecycle
- Frame throttling (default 15 FPS, adjustable)
- Pose smoothing (5-frame averaging window)
- GPU delegate with CPU fallback
- Performance adaptation based on frame processing time

#### SpeechService
```typescript
interface SpeechService {
  readonly isAvailable: boolean;
  readonly isRecording: boolean;
  onUpdate: ((update: SpeechUpdate) => void) | null;
  onAvailabilityChange: ((available: boolean) => void) | null;
  startRecording(): Promise<void>;
  stopRecording(): void;
  finalize(): Promise<TranscriptResult>;
  reset(): void;
}
```
Responsibilities:
- Audio capture via MediaRecorder or AudioWorklet
- Optional Web Speech API streaming (where available)
- Token accumulation with timestamps
- Graceful handling of audio route changes

#### SessionRecorder
```typescript
interface SessionRecorder {
  readonly events: SessionEvent[];
  readonly aggregates: SessionAggregates;
  startSession(config: SelfPracticeConfig): void;
  appendEvent(event: SessionEvent): void;
  endSession(): SessionRecord;
  reset(): void;
}
```
Responsibilities:
- Append-only event stream
- Rolling aggregate computation
- Session lifecycle (countdown → running → finalizing → finished)
- Export for persistence

### Domain layer

Pure functions for rule evaluation and metrics computation:

#### Gesture Rules (port from iOS `GestureRules.swift`)
```typescript
// Body visibility check
function isBodyVisible(pose: BodyPose): boolean;

// Framing hints for camera positioning
type FramingHint = 'none' | 'moveBack' | 'moveCloser';
function getFramingHint(pose: BodyPose): FramingHint;

// Posture evaluations
function isArmsCrossed(pose: BodyPose): boolean;
function isHandsHidden(pose: BodyPose): boolean;
function isOpenPosture(pose: BodyPose): boolean;
function isSlouching(pose: BodyPose): boolean;
function isHeadTilted(pose: BodyPose, thresholdDegrees?: number): boolean;
function areShouldersLevel(pose: BodyPose, thresholdRatio?: number): boolean;

// Utility
function distance(a: Point, b: Point): number;
```

#### Speech Analysis (port from iOS `SpeechStatsAnalyzer.swift`)
```typescript
// Filler word detection with contextual rules
const FILLER_WORDS_SINGLE = ['um', 'uh', 'uhm', 'umm', 'er', 'ah'];
// "like" requires context: exclude "would like to", "I like", "like a/an"
function isContextualFiller(word: string, context: string[]): boolean;

// Weak language patterns
const WEAK_LANGUAGE_PATTERNS = [
  'i think', 'i believe', 'i guess', 'maybe', 'kind of', 'sort of',
  'probably', 'i feel like', 'i suppose', 'just'
];
function detectWeakLanguage(text: string): SpeechLocationEvent[];

// WPM calculation
function calculateAverageWPM(wordCount: number, durationSeconds: number): number;
function calculateWPMSeries(tokens: TranscriptToken[], bucketSeconds?: number): WPMBucket[];
```

#### Text Normalization (port from iOS `TranscriptTextNormalization.swift`)
```typescript
function normalizeText(text: string): string;
function normalizeWords(text: string): string[];
function containsNormalized(haystack: string, needle: string): boolean;
```

### Data layer (Supabase)

**Existing table:** `practice_sessions` (from iOS migrations)

The iOS schema already includes speech stats columns. Use the same schema:
```sql
-- Existing columns (do not duplicate)
word_count: integer
filler_word_count: integer
filler_events: jsonb  -- Array of SpeechLocationEvent
weak_language_count: integer
weak_language_events: jsonb  -- Array of SpeechLocationEvent
avg_wpm: numeric
wpm_series: jsonb  -- Array of WPMBucket
```

**Add in Phase 2:**
- `llm_coach_notes` table (optional, post-session):
  ```sql
  id: uuid primary key
  session_id: uuid references practice_sessions(id)
  user_id: uuid references auth.users(id)
  conversation_id: text
  notes: text
  created_at: timestamptz
  ```

Key rule: do not persist per-frame samples; persist **events + aggregates** in the existing `practice_sessions` row.

---

## Data Models

### Pose Models

```typescript
// MediaPipe provides 33 pose landmarks; focus on upper body for presentation coaching
interface BodyPose {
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

interface PoseLandmark {
  x: number;  // Normalized 0-1
  y: number;  // Normalized 0-1
  z: number;  // Depth (relative)
  visibility: number;  // Confidence 0-1
}
```

### Session Models

```typescript
interface SelfPracticeConfig {
  subject: PracticeSubject;
  prompt: string;
  durationSeconds: number;
  decaCluster?: DecaCluster;
}

type PracticeSubject = 'jobInterviewPrep' | 'classPresentation' | 'publicSpeaking' | 'deca';
type DecaCluster = 'marketing' | 'finance' | 'hospitalityTourism' | 'businessManagementAdmin' | 'entrepreneurship';

// Session state machine (matches iOS phases)
type SessionPhase =
  | { type: 'countdown'; remaining: number }
  | { type: 'running' }
  | { type: 'finalizing' }
  | { type: 'finished' }
  | { type: 'error'; message: string };
```

### Transcript Models

```typescript
interface TranscriptToken {
  text: string;
  timeOffsetSeconds: number;
  durationSeconds?: number;
}

interface TranscriptResult {
  fullText: string;
  tokens: TranscriptToken[];
}

interface SpeechLocationEvent {
  text: string;
  timeOffsetSeconds: number;
  type: 'filler' | 'weakLanguage';
}

interface WPMBucket {
  startSeconds: number;
  endSeconds: number;
  wpm: number;
  wordCount: number;
}

interface PracticeSpeechStats {
  wordCount: number;
  fillerWordCount: number;
  fillerEvents: SpeechLocationEvent[];
  weakLanguageCount: number;
  weakLanguageEvents: SpeechLocationEvent[];
  averageWPM: number;
  wpmSeries: WPMBucket[];
}
```

### Event Models

```typescript
type SessionEvent =
  | { type: 'session_start'; timestamp: number }
  | { type: 'session_end'; timestamp: number; durationSeconds: number }
  | { type: 'posture_change'; timestamp: number; from: PostureState; to: PostureState }
  | { type: 'framing_hint'; timestamp: number; hint: FramingHint }
  | { type: 'filler_word'; timestamp: number; word: string }
  | { type: 'weak_language'; timestamp: number; phrase: string };

type PostureState = 'good' | 'armsCrossed' | 'handsHidden' | 'slouching' | 'unknown';

interface SessionAggregates {
  totalDurationSeconds: number;
  postureBreakdownSeconds: Record<PostureState, number>;
  framingHintCount: number;
  speechStats: PracticeSpeechStats | null;
}
```

---

## Vision stack: Google MediaPipe Pose Landmarker (web)

### Product choice
Use Google's MediaPipe Tasks Vision Pose Landmarker (web):
- 33 pose landmarks for posture/upper-body cues
- Canvas overlay to visualize skeleton
- Runs entirely on-device (WASM + WebGL)

Note: MediaPipe also offers Hand Landmarker for hand pose detection. This could be added in a future phase for hand gesture analysis, but is not required for Phase 2.

Reference docs:
- Pose Landmarker: `https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker`

Reference demo/code:
- CodePen preview: `https://codepen.io/mediapipe-preview/pen/abRLMxN`
- The official sample code (PoseLandmarker + FilesetResolver + DrawingUtils)

### Integration notes for Next.js
The reference demo uses CDN imports. For production, prefer npm deps:
- `@mediapipe/tasks-vision` (client-side only)

WASM + model asset strategy (recommendation):
- Keep the pose model as the official `.task` asset (no custom ML model).
- Either:
  - **Dev:** load WASM + model from the same URLs as the reference demo (fastest iteration), or
  - **Prod:** copy WASM + model into `frontend/public/mediapipe/...` and load from same-origin to avoid third-party fetches.

### Minimal "skeleton overlay" pseudocode (structure)
Client-only component responsibilities:
- `createPoseLandmarker()`:
  - `FilesetResolver.forVisionTasks(wasmBaseUrl)`
  - `PoseLandmarker.createFromOptions({ baseOptions: { modelAssetPath, delegate: "GPU" }, runningMode: "VIDEO", numPoses: 1 })`
- `enableCam()`:
  - `navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } })`
  - play video + start RAF loop
- RAF loop:
  - call `detectForVideo(video, performance.now())`
  - pass result through `PoseSmoother`
  - `DrawingUtils.drawLandmarks()` + `drawConnectors()`

### Performance controls (must-have)

**Frame Throttling:**
- Default: 15 FPS (66ms minimum interval)
- Adjustable via `VisionService.setTargetFPS()`
- Implementation: skip frames if elapsed time < minimum interval

**Pose Smoothing:**
```typescript
class PoseSmoother {
  private buffer: BodyPose[] = [];
  private readonly bufferSize = 5;
  private readonly maxMissingFrames = 3;
  private missingCount = 0;

  smooth(pose: BodyPose | null): BodyPose | null {
    if (!pose) {
      this.missingCount++;
      if (this.missingCount > this.maxMissingFrames) {
        this.buffer = [];
        return null;
      }
      return this.buffer.length > 0 ? this.average() : null;
    }
    this.missingCount = 0;
    this.buffer.push(pose);
    if (this.buffer.length > this.bufferSize) {
      this.buffer.shift();
    }
    return this.average();
  }

  private average(): BodyPose { /* average landmark positions */ }
}
```

**Performance Adaptation:**
Monitor frame processing time and reduce FPS if consistently slow:
- < 50ms average: maintain target FPS
- 50-100ms average: reduce to 10 FPS
- > 100ms average: reduce to 6 FPS
- Use `performance.now()` to measure processing time per frame

**Additional:**
- Prefer `delegate: "GPU"` with fallback to CPU.
- Respect `prefers-reduced-motion` for any non-essential UI motion.
- Pause processing when page is not visible (`document.visibilityState`).

---

## Transcript approach (Chrome + Safari, accuracy-first)

### Recommended primary pipeline (post-session)
- Record audio locally during the session using MediaRecorder (no upload during session).
- After session end, go directly to the transcript step for this implementation (no opt-in gate).
- Upload audio to a backend endpoint for Whisper-style transcription (Whisper API or self-hosted).
- Return transcript + word-level timing.
- Allow "delete transcript" and "delete session data".

### Optional live captions (best-effort)
- Offer Web Speech API where available with "beta" labeling.
- Never block the session if unavailable.
- Treat as supplementary; do not rely on it for metrics.

### Speech metrics computation
After transcription (either live or post-session), compute:
1. **Word count:** Simple count from tokens
2. **Average WPM:** `wordCount / durationSeconds * 60`
3. **WPM series:** Group tokens into 10-second buckets, compute per-bucket WPM
4. **Filler words:** Scan tokens for filler patterns with contextual rules
5. **Weak language:** Scan full text for phrase patterns

---

## Deployment shape (easy to swap later)

- Frontend deploys independently (Vercel recommended).
- Backend deploys independently (Render/Fly.io recommended).
- Supabase remains the DB/Auth system.
- All keys are managed via environment variables; no client-shipped server secrets.

---

## Phase 2 deliverables checklist

### Phase 2A — Skeleton Overlay
- [ ] CameraService with start/stop, permissions, visibility handling
- [ ] VisionService with MediaPipe Pose Landmarker integration
- [ ] Frame throttling (15 FPS default)
- [ ] Pose smoothing (5-frame window)
- [ ] Canvas overlay drawing landmarks + connectors
- [ ] Performance adaptation based on processing time
- [ ] Session flow pages: setup → session → transcript (gated)

### Phase 2B — Deterministic Coaching
- [ ] Gesture rules: isBodyVisible, framingHint, isArmsCrossed, isHandsHidden, isOpenPosture
- [ ] Posture state machine with debouncing (3 stable predictions)
- [ ] Event emission: posture_change, framing_hint
- [ ] Real-time feedback UI (non-intrusive)

### Phase 2C — Transcript + Speech
- [ ] Audio recording via MediaRecorder
- [ ] Post-session Whisper transcription endpoint
- [ ] Token-based transcript with timestamps
- [ ] Filler word detection (with contextual "like" handling)
- [ ] Weak language detection
- [ ] WPM calculation (average + 10-second buckets)
- [ ] Optional Web Speech API live captions (beta)
- [ ] Persist speech stats to practice_sessions row

### Phase 2D — LLM Coach Notes
- [ ] Opt-in toggle after session
- [ ] Payload review before sending
- [ ] Backend endpoint calling LLM (server-side keys)
- [ ] Store approved notes in llm_coach_notes table
- [ ] Match iOS CoachFeedbackRequest structure

---

## Differences from iOS implementation

| Aspect | iOS | Web |
|--------|-----|-----|
| Vision framework | Apple Vision (VNDetectHumanBodyPoseRequest) | MediaPipe Pose Landmarker |
| Pose landmarks | 19 body joints + 21 per hand | 33 body landmarks (hands via separate landmarker if needed) |
| Speech recognition | SFSpeechRecognizer (on-device enforced) | Web Speech API (may use cloud) + post-session Whisper |
| ML classification | CoreML GesturePostureClassifier | Not in Phase 2 (rule-based only) |
| Local storage | SwiftData (TranscriptStore) | localStorage + optional IndexedDB |
| Thermal adaptation | ProcessInfo.thermalState | Performance.now() timing-based |

The core architecture patterns (service interfaces, event-driven recording, rule-based evaluation, privacy-first defaults) are preserved from iOS.
