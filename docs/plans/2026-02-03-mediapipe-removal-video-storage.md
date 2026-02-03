# MediaPipe Removal & Video Storage Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Remove MediaPipe pose detection from the app and add opt-in video recording storage with playback in history.

**Architecture:** Two-phase approach: (1) Remove MediaPipe/pose detection while keeping camera feed, (2) Add video recording to Supabase Storage with 1-week retention, user preference in profile, and a new session detail page replacing the history modal.

**Tech Stack:** Next.js 14, Supabase Storage, MediaRecorder API, HTML5 Video Player

---

## Phase 1: MediaPipe Removal

### Task 1: Document MediaPipe Integration

**Files:**
- Create: `docs/archive/mediapipe-integration.md`

**Step 1: Write the documentation**

```markdown
# MediaPipe Pose Detection Integration (Archived)

This documents the MediaPipe pose detection feature that was removed on 2026-02-03.

## Overview
Real-time pose detection during practice sessions using MediaPipe Pose Landmarker.

## Key Files (Now Removed)
- `frontend/src/lib/services/VisionService.ts` - MediaPipe initialization, frame processing, GPU/CPU fallback
- `frontend/src/lib/services/PoseSmoother.ts` - Smoothing algorithm for pose landmarks
- `frontend/src/lib/utils/poseDrawing.ts` - Canvas rendering of skeleton overlay
- `frontend/src/lib/utils/gestureRules.ts` - Posture evaluation (arms crossed, hands hidden, slouching)

## Architecture
1. VisionService loaded MediaPipe from CDN (`@mediapipe/tasks-vision@0.10.14`)
2. CameraService sent video frames to VisionService via `onFrame` callback
3. VisionService processed frames at adaptive FPS (6-15 based on performance)
4. Pose landmarks passed through PoseSmoother (5-frame window, 3-frame min)
5. SessionRecorder tracked posture changes with timestamps

## Data Flow
```
Camera → VisionService.process() → MediaPipe.detectForVideo()
                                         ↓
                               PoseSmoother.smooth()
                                         ↓
                               SessionRecorder.recordPostureChange()
                                         ↓
                               UI: skeleton overlay + posture feedback
```

## Posture States
- `good` - Proper presentation posture
- `armsCrossed` - Arms crossed in front
- `handsHidden` - Hands below frame or behind back
- `slouching` - Shoulders hunched forward
- `unknown` - Insufficient landmark visibility

## Performance Adaptation
- Target: 15 FPS
- Degraded to 10 FPS if processing > 50ms
- Degraded to 6 FPS if processing > 100ms

## Database Columns (Retained but unused)
- `practice_sessions.posture_breakdown_seconds` - Time in each posture state
- `practice_sessions.framing_hint_count` - Number of framing hints shown

## Re-implementation Notes
To restore this feature:
1. Reinstall VisionService, PoseSmoother, poseDrawing, gestureRules
2. Add vision initialization to session page
3. Connect CameraService.onFrame to VisionService.process
4. Re-enable posture feedback UI elements
```

**Step 2: Commit**

```bash
git add docs/archive/mediapipe-integration.md
git commit -m "docs: archive MediaPipe integration before removal

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 2: Remove VisionService and Related Files

**Files:**
- Delete: `frontend/src/lib/services/VisionService.ts`
- Delete: `frontend/src/lib/services/PoseSmoother.ts`
- Delete: `frontend/src/lib/utils/poseDrawing.ts`
- Delete: `frontend/src/lib/utils/gestureRules.ts`

**Step 1: Delete the files**

```bash
rm frontend/src/lib/services/VisionService.ts
rm frontend/src/lib/services/PoseSmoother.ts
rm frontend/src/lib/utils/poseDrawing.ts
rm frontend/src/lib/utils/gestureRules.ts
```

**Step 2: Commit**

```bash
git add -A
git commit -m "chore: remove MediaPipe pose detection files

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 3: Update Session Page - Remove Pose Detection

**Files:**
- Modify: `frontend/src/app/app/self-practice/session/page.tsx`

**Step 1: Remove pose-related imports**

Remove these imports from the top of the file:
```typescript
// REMOVE these lines:
import { VisionServiceImpl } from "@/lib/services/VisionService";
import { drawPose, getFramingHint } from "@/lib/utils/poseDrawing";
import { evaluatePosture, getPostureFeedback } from "@/lib/utils/gestureRules";
```

Also remove from imports:
```typescript
// REMOVE from type imports:
import type { BodyPose, ..., PostureState, FramingHint } from "@/lib/types/practice";
// KEEP: SessionPhase, SelfPracticeDraft
```

**Step 2: Remove pose-related state and refs**

Remove these state declarations:
```typescript
// REMOVE:
const canvasRef = useRef<HTMLCanvasElement>(null);
const visionRef = useRef<VisionServiceImpl | null>(null);
const [currentPose, setCurrentPose] = useState<BodyPose | null>(null);
const [framingHint, setFramingHint] = useState<string | null>(null);
const [postureFeedback, setPostureFeedback] = useState<string | null>(null);
const [currentPosture, setCurrentPosture] = useState<PostureState>("unknown");
const [showSkeleton, setShowSkeleton] = useState(true);
const [showDebug, setShowDebug] = useState(false);
const [perfStats, setPerfStats] = useState({ fps: 0, processingTime: 0 });
```

**Step 3: Simplify initServices function**

Replace the entire `initServices` async function with a simplified version that only initializes camera and speech:

```typescript
const initServices = async () => {
  try {
    console.log("[Session] Starting initialization...");

    // Reset singleton services to ensure clean state
    resetSessionRecorder();
    resetSpeechService();

    // Wait for video element to be available
    console.log("[Session] Waiting for video element...");
    const videoElement = await waitForVideoRef();
    console.log("[Session] Video element ready");

    if (!isMountedRef.current) return;

    // Check camera permission state before attempting to start
    console.log("[Session] Checking camera permission...");
    const permissionState = await CameraServiceImpl.checkPermission();
    console.log("[Session] Camera permission state:", permissionState);

    if (permissionState === "unavailable") {
      throw new Error("Camera is not available on this device. Please use a device with a camera.");
    }

    if (permissionState === "denied" && !forcePromptCameraRef.current) {
      throw new Error("Camera access was denied. Please allow camera access in your browser settings and try again.");
    }

    forcePromptCameraRef.current = false;

    // Initialize camera
    console.log("[Session] Starting camera...");
    const camera = new CameraServiceImpl();
    cameraRef.current = camera;

    await camera.start();
    console.log("[Session] Camera started, attaching to video element...");

    camera.attachToVideo(videoElement);
    console.log("[Session] Camera attached to video");

    // Initialize speech service
    const speech = new SpeechServiceImpl();
    speechRef.current = speech;

    speech.onWebSpeechError = (error: string) => {
      console.warn("[Session] Web Speech API unavailable:", error);
      if (isMountedRef.current) {
        setLiveCaptionsAvailable(false);
      }
    };

    // Start countdown
    if (isMountedRef.current) {
      console.log("[Session] Initialization complete, starting countdown");
      retryCountRef.current = 0;
      setPhase({ type: "countdown", remaining: COUNTDOWN_SECONDS });
    }
  } catch (error) {
    console.error("[Session] Init error:", error);
    if (isMountedRef.current) {
      setPhase({
        type: "error",
        message: error instanceof Error ? error.message : "Failed to initialize",
      });
    }
  }
};
```

**Step 4: Remove pose drawing useEffect**

Remove the entire useEffect that handles pose drawing (the one with `poseCountRef` and `drawPose`).

**Step 5: Simplify cleanup**

In the cleanup useEffect (`handleBeforeUnload` and return cleanup), remove:
```typescript
// REMOVE:
visionRef.current?.dispose();
```

In `handleEndSession`, remove:
```typescript
// REMOVE:
visionRef.current?.reset();
```

In `handleRetry`, remove:
```typescript
// REMOVE:
visionRef.current?.dispose();
visionRef.current = null;
```

**Step 6: Simplify session recorder data**

In `handleEndSession`, replace the posture stats with empty defaults:
```typescript
saveCompletedSession({
  sessionId,
  draftId: draft.draftId,
  actualDurationSeconds,
  targetDurationSeconds: draft.targetDurationSeconds,
  mode: draft.mode,
  subject: draft.subject,
  title: sessionTitle,
  decaCluster: draft.decaCluster,
  interviewCluster: draft.interviewCluster,
  postureStats: {
    goodSeconds: 0,
    armsCrossedSeconds: 0,
    handsHiddenSeconds: 0,
    slouchingSeconds: 0,
    unknownSeconds: 0,
    framingHintCount: 0
  },
  interviewerRole: draft.interviewerRole,
  interviewingFor: draft.interviewingFor,
});
```

**Step 7: Remove JSX elements for pose feedback**

Remove the canvas element:
```tsx
// REMOVE:
<canvas ref={canvasRef} className={styles.canvas} />
```

Remove framing hint display:
```tsx
// REMOVE:
{framingHint && phase.type === "running" && (
  <div className={styles.framingHint}>{framingHint}</div>
)}
```

Remove posture feedback display:
```tsx
// REMOVE:
{postureFeedback && phase.type === "running" && !framingHint && (
  <div className={styles.postureFeedback}>{postureFeedback}</div>
)}
```

Remove debug stats:
```tsx
// REMOVE:
{showDebug && showSession && (
  <div className={styles.perfStats}>
    FPS: {perfStats.fps} | Processing: {perfStats.processingTime}ms | Posture: {currentPosture}
  </div>
)}
```

Remove skeleton toggle button:
```tsx
// REMOVE:
<button
  className={`${styles.toggleBtn} ${showSkeleton ? styles.active : ""}`}
  onClick={() => setShowSkeleton(!showSkeleton)}
>
  {showSkeleton ? "Skeleton On" : "Skeleton Off"}
</button>
```

Remove debug toggle button:
```tsx
// REMOVE:
<button
  className={`${styles.toggleBtn} ${showDebug ? styles.active : ""}`}
  onClick={() => setShowDebug(!showDebug)}
>
  Debug
</button>
```

**Step 8: Remove helper function**

Remove `getFramingHintText` function (no longer needed).

**Step 9: Update loading text**

Change the loading subtext from:
```tsx
<div className={styles.loadingSubtext}>
  This may take a few seconds while we load the pose detection model
</div>
```
To:
```tsx
<div className={styles.loadingSubtext}>
  Setting up your camera and microphone
</div>
```

**Step 10: Run lint and verify**

```bash
cd frontend && npm run lint
```

**Step 11: Commit**

```bash
git add frontend/src/app/app/self-practice/session/page.tsx
git commit -m "refactor: remove pose detection from session page

Keep camera feed for video recording feature coming next.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 4: Clean Up Session CSS

**Files:**
- Modify: `frontend/src/app/app/self-practice/session/session.module.css`

**Step 1: Remove pose-related CSS classes**

Remove these CSS classes if they exist:
- `.canvas`
- `.framingHint`
- `.postureFeedback`
- `.perfStats`
- `.toggleBtn` and `.toggleBtn.active` (if only used for skeleton/debug)

**Step 2: Commit**

```bash
git add frontend/src/app/app/self-practice/session/session.module.css
git commit -m "chore: remove unused pose detection CSS

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 5: Remove Posture from Backend Coach Route

**Files:**
- Modify: `backend/src/routes/coach.ts`

**Step 1: Remove posture stats processing**

Find and remove the posture stats section (around lines 137-147):
```typescript
// REMOVE this entire block:
if (postureStats) {
  const totalPostureTime = postureStats.goodSeconds + postureStats.armsCrossedSeconds +
                           postureStats.handsHiddenSeconds + postureStats.slouchingSeconds;
  if (totalPostureTime > 0) {
    const goodPercent = Math.round((postureStats.goodSeconds / totalPostureTime) * 100);
    contextParts.push(`Good posture: ${goodPercent}% of session`);
    if (postureStats.armsCrossedSeconds > 5) {
      contextParts.push(`Arms crossed: ${Math.round(postureStats.armsCrossedSeconds)}s`);
    }
    if (postureStats.handsHiddenSeconds > 5) {
      contextParts.push(`Hands hidden: ${Math.round(postureStats.handsHiddenSeconds)}s`);
    }
  }
}
```

Also remove `postureStats` from the destructured `parsed.data` if it's there, and optionally remove from the Zod schema (or leave it for backwards compatibility with old clients).

**Step 2: Run tests**

```bash
cd backend && npm test
```

**Step 3: Commit**

```bash
git add backend/src/routes/coach.ts
git commit -m "refactor: remove posture stats from coach feedback

Posture detection feature removed from frontend.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 6: Clean Up Types

**Files:**
- Modify: `frontend/src/lib/types/practice.ts`

**Step 1: Keep types but mark as deprecated**

Add a comment at the top of the pose-related sections:
```typescript
// ============================================================================
// Pose Models (DEPRECATED - kept for backwards compatibility)
// ============================================================================
```

Do NOT delete the types as they may be used by existing session records.

**Step 2: Commit**

```bash
git add frontend/src/lib/types/practice.ts
git commit -m "docs: mark pose types as deprecated

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Phase 2: Video Storage

### Task 7: Add Video Storage Preference to Profile

**Files:**
- Modify: `frontend/src/lib/types/profile.ts`
- Modify: `frontend/src/app/app/profile/page.tsx`
- Modify: `frontend/src/app/app/profile/ProfileForm.tsx`
- Modify: `frontend/src/app/app/profile/actions.ts`
- Create: `backend/supabase/migrations/20260203_profiles_add_video_storage.sql`

**Step 1: Update profile type**

In `frontend/src/lib/types/profile.ts`, add:
```typescript
export interface UserProfile {
  id: string;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  date_of_birth: string | null;
  save_practice_videos: boolean; // NEW
  created_at: string;
  updated_at: string;
}
```

**Step 2: Create migration**

Create `backend/supabase/migrations/20260203_profiles_add_video_storage.sql`:
```sql
-- Add video storage preference to profiles
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS save_practice_videos boolean DEFAULT true;

-- Comment for documentation
COMMENT ON COLUMN public.profiles.save_practice_videos IS 'User preference to save practice session videos to storage (1-week retention)';
```

**Step 3: Update ProfileForm component**

In `frontend/src/app/app/profile/ProfileForm.tsx`, add a new section after the date of birth field:

```tsx
{/* Add after the date_of_birth field div */}
<div className={styles.section}>
  <h3 className={styles.sectionHeading}>Preferences</h3>

  <div className={styles.toggleField}>
    <div className={styles.toggleInfo}>
      <Label htmlFor="save_practice_videos">Save Practice Recordings</Label>
      <p className={styles.toggleHint}>
        Record and save your practice sessions for later review. Videos are automatically deleted after 7 days.
      </p>
    </div>
    <input
      type="checkbox"
      id="save_practice_videos"
      name="save_practice_videos"
      defaultChecked={profile.save_practice_videos ?? true}
      className={styles.toggle}
    />
  </div>
</div>
```

**Step 4: Update profile page to pass the new field**

In `frontend/src/app/app/profile/page.tsx`, update the default profile:
```typescript
const userProfile: UserProfile = profile ?? {
  id: user.id,
  email: user.email ?? null,
  first_name: null,
  last_name: null,
  date_of_birth: null,
  save_practice_videos: true, // NEW - default to true
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};
```

**Step 5: Update server action**

In `frontend/src/app/app/profile/actions.ts`, add handling for the new field:
```typescript
// Add to the update object:
save_practice_videos: formData.get("save_practice_videos") === "on",
```

**Step 6: Add CSS for toggle**

In `frontend/src/app/app/profile/profile.module.css`, add:
```css
.section {
  margin-top: 2rem;
  padding-top: 1.5rem;
  border-top: 1px solid var(--border-color, #e5e7eb);
}

.sectionHeading {
  font-size: 0.875rem;
  font-weight: 600;
  color: var(--text-secondary);
  margin-bottom: 1rem;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

.toggleField {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
}

.toggleInfo {
  flex: 1;
}

.toggleHint {
  font-size: 0.875rem;
  color: var(--text-muted);
  margin-top: 0.25rem;
}

.toggle {
  width: 2.5rem;
  height: 1.5rem;
  appearance: none;
  background: var(--bg-muted);
  border-radius: 9999px;
  position: relative;
  cursor: pointer;
  transition: background 0.2s;
}

.toggle::before {
  content: '';
  position: absolute;
  top: 2px;
  left: 2px;
  width: 1.25rem;
  height: 1.25rem;
  background: white;
  border-radius: 50%;
  transition: transform 0.2s;
}

.toggle:checked {
  background: var(--primary, #74c044);
}

.toggle:checked::before {
  transform: translateX(1rem);
}
```

**Step 7: Run the migration in Supabase**

Note: This step is manual - run the SQL in Supabase SQL Editor.

**Step 8: Test the form**

```bash
cd frontend && npm run dev
```
Navigate to /app/profile and verify the toggle appears and saves correctly.

**Step 9: Commit**

```bash
git add frontend/src/lib/types/profile.ts frontend/src/app/app/profile/ backend/supabase/migrations/20260203_profiles_add_video_storage.sql
git commit -m "feat: add video storage preference to user profile

Default ON, saves practice recordings for 7-day review.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 8: Set Up Supabase Storage Bucket

**Files:**
- Create: `backend/supabase/migrations/20260203_create_videos_bucket.sql`

**Step 1: Create migration for storage bucket**

Create `backend/supabase/migrations/20260203_create_videos_bucket.sql`:
```sql
-- Create storage bucket for practice videos
-- Note: This must be run via Supabase Dashboard or CLI, not SQL Editor
-- The SQL below documents the intended configuration

-- Bucket configuration:
-- Name: practice-videos
-- Public: false (requires signed URLs)
-- File size limit: 500MB
-- Allowed MIME types: video/webm, video/mp4

-- RLS Policies for the bucket:

-- Allow authenticated users to upload their own videos
-- Path pattern: {user_id}/{session_id}.webm
CREATE POLICY "Users can upload own videos"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'practice-videos' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow users to read their own videos
CREATE POLICY "Users can read own videos"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'practice-videos' AND
  (storage.foldername(name))[1] = auth.uid()::text
);

-- Allow users to delete their own videos
CREATE POLICY "Users can delete own videos"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'practice-videos' AND
  (storage.foldername(name))[1] = auth.uid()::text
);
```

**Step 2: Create bucket via Supabase Dashboard**

Manual step: Go to Supabase Dashboard > Storage > New Bucket
- Name: `practice-videos`
- Public: OFF
- File size limit: 500MB
- Allowed MIME types: `video/webm, video/mp4`

**Step 3: Commit**

```bash
git add backend/supabase/migrations/20260203_create_videos_bucket.sql
git commit -m "docs: add storage bucket migration for practice videos

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 9: Add Video Recording to Session Page

**Files:**
- Modify: `frontend/src/app/app/self-practice/session/page.tsx`
- Create: `frontend/src/lib/services/VideoRecorderService.ts`

**Step 1: Create VideoRecorderService**

Create `frontend/src/lib/services/VideoRecorderService.ts`:
```typescript
/**
 * VideoRecorderService
 * Records video from a MediaStream using MediaRecorder API
 */

export class VideoRecorderService {
  private mediaRecorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private stream: MediaStream | null = null;

  /**
   * Start recording from the given stream
   */
  startRecording(stream: MediaStream): void {
    this.stream = stream;
    this.chunks = [];

    // Prefer WebM with VP9 for better compression, fallback to VP8
    const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
      ? 'video/webm;codecs=vp9'
      : 'video/webm;codecs=vp8';

    this.mediaRecorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 1500000, // 1.5 Mbps for 720p
    });

    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        this.chunks.push(event.data);
      }
    };

    // Request data every 10 seconds to avoid memory issues
    this.mediaRecorder.start(10000);
    console.log('[VideoRecorder] Started recording with', mimeType);
  }

  /**
   * Stop recording and return the video blob
   */
  async stopRecording(): Promise<Blob | null> {
    return new Promise((resolve) => {
      if (!this.mediaRecorder || this.mediaRecorder.state === 'inactive') {
        resolve(null);
        return;
      }

      this.mediaRecorder.onstop = () => {
        const blob = new Blob(this.chunks, { type: 'video/webm' });
        console.log('[VideoRecorder] Stopped, blob size:', blob.size);
        this.chunks = [];
        resolve(blob);
      };

      this.mediaRecorder.stop();
    });
  }

  /**
   * Check if currently recording
   */
  get isRecording(): boolean {
    return this.mediaRecorder?.state === 'recording';
  }

  /**
   * Reset the recorder
   */
  reset(): void {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
    this.mediaRecorder = null;
    this.chunks = [];
    this.stream = null;
  }
}
```

**Step 2: Add video recording to session page**

In `frontend/src/app/app/self-practice/session/page.tsx`:

Add import:
```typescript
import { VideoRecorderService } from "@/lib/services/VideoRecorderService";
```

Add ref:
```typescript
const videoRecorderRef = useRef<VideoRecorderService | null>(null);
const [saveVideos, setSaveVideos] = useState(true); // Will be loaded from profile
```

Add useEffect to load preference:
```typescript
// Load video preference from profile
useEffect(() => {
  const loadVideoPreference = async () => {
    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) return;

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: profile } = await supabase
        .from('profiles')
        .select('save_practice_videos')
        .eq('id', user.id)
        .single();

      if (profile) {
        setSaveVideos(profile.save_practice_videos ?? true);
      }
    } catch (error) {
      console.warn('[Session] Could not load video preference:', error);
    }
  };

  loadVideoPreference();
}, []);
```

In `initServices`, after camera starts, add:
```typescript
// Start video recording if enabled
if (saveVideos && camera.stream) {
  const videoRecorder = new VideoRecorderService();
  videoRecorderRef.current = videoRecorder;
  videoRecorder.startRecording(camera.stream);
}
```

In `handleEndSession`, after stopping services:
```typescript
// Stop video recording and prepare for upload
let videoBlob: Blob | null = null;
if (videoRecorderRef.current?.isRecording) {
  videoBlob = await videoRecorderRef.current.stopRecording();
}
```

After creating the session and getting `sessionId`, add background upload:
```typescript
// Background upload video if we have one
if (videoBlob && videoBlob.size > 0) {
  uploadVideoInBackground(sessionId, videoBlob);
}
```

Add the upload function:
```typescript
async function uploadVideoInBackground(sessionId: string, videoBlob: Blob) {
  try {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const filePath = `${user.id}/${sessionId}.webm`;

    const { error } = await supabase.storage
      .from('practice-videos')
      .upload(filePath, videoBlob, {
        contentType: 'video/webm',
        upsert: false,
      });

    if (error) {
      console.error('[Session] Video upload failed:', error);
    } else {
      console.log('[Session] Video uploaded successfully');
    }
  } catch (error) {
    console.error('[Session] Video upload error:', error);
  }
}
```

In cleanup, add:
```typescript
videoRecorderRef.current?.reset();
```

**Step 3: Commit**

```bash
git add frontend/src/lib/services/VideoRecorderService.ts frontend/src/app/app/self-practice/session/page.tsx
git commit -m "feat: add video recording during practice sessions

Records 720p WebM, uploads to Supabase Storage in background.
Only records if user has save_practice_videos enabled.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 10: Create Session Detail Page

**Files:**
- Create: `frontend/src/app/app/session/[sessionId]/page.tsx`
- Create: `frontend/src/app/app/session/[sessionId]/session-detail.module.css`
- Create: `frontend/src/components/video/VideoPlayer.tsx`
- Create: `frontend/src/components/video/VideoPlayer.module.css`

**Step 1: Create VideoPlayer component**

Create `frontend/src/components/video/VideoPlayer.tsx`:
```typescript
"use client";

import { useRef, useState } from "react";
import styles from "./VideoPlayer.module.css";

interface VideoPlayerProps {
  src: string;
  poster?: string;
}

const PLAYBACK_SPEEDS = [0.5, 1, 1.5, 2];

export function VideoPlayer({ src, poster }: VideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const handleSpeedChange = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  };

  const toggleFullscreen = async () => {
    const container = videoRef.current?.parentElement;
    if (!container) return;

    if (!document.fullscreenElement) {
      await container.requestFullscreen();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  return (
    <div className={styles.container}>
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        controls
        className={styles.video}
        playsInline
      />
      <div className={styles.controls}>
        <div className={styles.speedControls}>
          <span className={styles.label}>Speed:</span>
          {PLAYBACK_SPEEDS.map((speed) => (
            <button
              key={speed}
              onClick={() => handleSpeedChange(speed)}
              className={`${styles.speedBtn} ${playbackSpeed === speed ? styles.active : ""}`}
            >
              {speed}x
            </button>
          ))}
        </div>
        <button onClick={toggleFullscreen} className={styles.fullscreenBtn}>
          {isFullscreen ? "Exit Fullscreen" : "Fullscreen"}
        </button>
      </div>
    </div>
  );
}
```

**Step 2: Create VideoPlayer CSS**

Create `frontend/src/components/video/VideoPlayer.module.css`:
```css
.container {
  background: #000;
  border-radius: 8px;
  overflow: hidden;
}

.video {
  width: 100%;
  display: block;
}

.controls {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem 1rem;
  background: #111;
}

.speedControls {
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

.label {
  font-size: 0.875rem;
  color: #888;
}

.speedBtn {
  padding: 0.25rem 0.5rem;
  font-size: 0.75rem;
  background: #222;
  border: 1px solid #333;
  border-radius: 4px;
  color: #fff;
  cursor: pointer;
  transition: all 0.15s;
}

.speedBtn:hover {
  background: #333;
}

.speedBtn.active {
  background: var(--primary, #74c044);
  border-color: var(--primary, #74c044);
}

.fullscreenBtn {
  padding: 0.25rem 0.75rem;
  font-size: 0.75rem;
  background: #222;
  border: 1px solid #333;
  border-radius: 4px;
  color: #fff;
  cursor: pointer;
}

.fullscreenBtn:hover {
  background: #333;
}
```

**Step 3: Create session detail page**

Create `frontend/src/app/app/session/[sessionId]/page.tsx`:
```typescript
"use client";

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getCoachConversation } from "@/lib/services/api";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { ChatInterface } from "@/components/coach/ChatInterface";
import { VideoPlayer } from "@/components/video/VideoPlayer";
import type { FullConversation } from "@/lib/types/coach";
import styles from "./session-detail.module.css";

export default function SessionDetailPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = params.sessionId as string;

  const [conversation, setConversation] = useState<FullConversation | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch conversation data
        const data = await getCoachConversation(sessionId);
        setConversation(data);

        // Try to get video URL
        const supabase = getSupabaseBrowserClient();
        if (supabase) {
          const { data: { user } } = await supabase.auth.getUser();
          if (user) {
            const filePath = `${user.id}/${sessionId}.webm`;
            const { data: signedUrl } = await supabase.storage
              .from('practice-videos')
              .createSignedUrl(filePath, 3600); // 1 hour expiry

            if (signedUrl?.signedUrl) {
              setVideoUrl(signedUrl.signedUrl);
            }
          }
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load session");
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, [sessionId]);

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    return mins > 0 ? `${mins} min` : `${seconds}s`;
  };

  const formatMode = (mode: string) => {
    const modeLabels: Record<string, string> = {
      jobInterviewPrep: "Interview Prep",
      deca: "DECA",
    };
    return modeLabels[mode] || mode;
  };

  if (isLoading) {
    return (
      <div className={styles.container}>
        <div className={styles.loading}>
          <div className={styles.spinner} />
          <p>Loading session...</p>
        </div>
      </div>
    );
  }

  if (error || !conversation) {
    return (
      <div className={styles.container}>
        <div className={styles.error}>
          <p>{error || "Session not found"}</p>
          <button onClick={() => router.push("/app/history")} className={styles.backBtn}>
            Back to History
          </button>
        </div>
      </div>
    );
  }

  const hasVideo = !!videoUrl;

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <button onClick={() => router.push("/app/history")} className={styles.backLink}>
          <ArrowLeft size={20} />
          <span>History</span>
        </button>
        <div className={styles.headerInfo}>
          <h1 className={styles.title}>{conversation.title}</h1>
          <div className={styles.meta}>
            <span className={styles.badge}>{formatMode(conversation.mode)}</span>
            {conversation.cluster && <span>{conversation.cluster}</span>}
            <span>{formatDate(conversation.date)}</span>
            <span>{formatDuration(conversation.durationSeconds)}</span>
          </div>
        </div>
      </header>

      <div className={`${styles.content} ${hasVideo ? styles.withVideo : styles.chatOnly}`}>
        {hasVideo && (
          <div className={styles.videoSection}>
            <VideoPlayer src={videoUrl} />
          </div>
        )}
        <div className={styles.chatSection}>
          <ChatInterface
            sessionId={sessionId}
            initialNotes={conversation.notes}
            initialMessages={conversation.messages}
            initialMessageCount={conversation.messageCount}
            initialLimitReached={conversation.limitReached}
            expiresAt={conversation.expiresAt}
            expandableSentences={conversation.expandableSentences}
          />
        </div>
      </div>
    </div>
  );
}
```

**Step 4: Create session detail CSS**

Create `frontend/src/app/app/session/[sessionId]/session-detail.module.css`:
```css
.container {
  min-height: 100vh;
  background: var(--bg-page, #fafafa);
}

.header {
  background: var(--bg-card, #fff);
  border-bottom: 1px solid var(--border-color, #e5e7eb);
  padding: 1rem 1.5rem;
}

.backLink {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  color: var(--text-muted);
  font-size: 0.875rem;
  margin-bottom: 0.75rem;
  background: none;
  border: none;
  cursor: pointer;
  padding: 0;
}

.backLink:hover {
  color: var(--text-primary);
}

.headerInfo {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
}

.title {
  font-size: 1.25rem;
  font-weight: 600;
  margin: 0;
}

.meta {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  font-size: 0.875rem;
  color: var(--text-muted);
}

.badge {
  background: var(--bg-muted, #f3f4f6);
  padding: 0.125rem 0.5rem;
  border-radius: 4px;
  font-weight: 500;
}

.content {
  padding: 1.5rem;
  max-width: 1400px;
  margin: 0 auto;
}

/* Desktop: side-by-side when video exists */
.content.withVideo {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 1.5rem;
  align-items: start;
}

/* No video: chat takes full width */
.content.chatOnly {
  max-width: 800px;
}

.videoSection {
  position: sticky;
  top: 1.5rem;
}

.chatSection {
  background: var(--bg-card, #fff);
  border-radius: 8px;
  border: 1px solid var(--border-color, #e5e7eb);
  overflow: hidden;
  min-height: 500px;
}

.loading,
.error {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-height: 50vh;
  gap: 1rem;
}

.spinner {
  width: 2rem;
  height: 2rem;
  border: 2px solid var(--border-color);
  border-top-color: var(--primary);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.backBtn {
  padding: 0.5rem 1rem;
  background: var(--primary);
  color: white;
  border: none;
  border-radius: 6px;
  cursor: pointer;
}

/* Mobile: stacked layout */
@media (max-width: 1024px) {
  .content.withVideo {
    grid-template-columns: 1fr;
  }

  .videoSection {
    position: static;
  }
}
```

**Step 5: Commit**

```bash
git add frontend/src/app/app/session/ frontend/src/components/video/
git commit -m "feat: add session detail page with video playback

Desktop: video left, chat right
Mobile: video top, chat below
Sessions without video: chat expands to full width

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 11: Update History Page to Link to Session Detail

**Files:**
- Modify: `frontend/src/app/app/history/page.tsx`

**Step 1: Replace modal with navigation**

Replace the `onClick` handler on conversation cards from opening a modal to navigating:

```typescript
// Change from:
onClick={() => setSelectedSessionId(conv.sessionId)}

// To:
onClick={() => router.push(`/app/session/${conv.sessionId}`)}
```

Add router import:
```typescript
import { useRouter } from "next/navigation";
```

Add in component:
```typescript
const router = useRouter();
```

Remove the modal state and related code:
```typescript
// REMOVE:
const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

// REMOVE the modal at the bottom:
{selectedSessionId && (
  <ConversationModal
    sessionId={selectedSessionId}
    onClose={() => setSelectedSessionId(null)}
  />
)}

// REMOVE the import:
import { ConversationModal } from "@/components/history/ConversationModal";
```

**Step 2: Commit**

```bash
git add frontend/src/app/app/history/page.tsx
git commit -m "refactor: history page navigates to session detail page

Replace modal with dedicated page for better video+chat layout.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 12: Add Video Cleanup Cron Job

**Files:**
- Create: `backend/src/jobs/cleanupExpiredVideos.ts`
- Modify: `backend/src/index.ts`

**Step 1: Create cleanup job**

Create `backend/src/jobs/cleanupExpiredVideos.ts`:
```typescript
/**
 * Cleanup Expired Videos
 * Deletes videos older than 7 days from Supabase Storage
 */

import { createSupabaseAdminClient } from '../supabase.js';

const VIDEO_RETENTION_DAYS = 7;

export async function cleanupExpiredVideos(): Promise<void> {
  console.log('[VideoCleanup] Starting cleanup job...');

  const supabase = createSupabaseAdminClient();
  if (!supabase) {
    console.error('[VideoCleanup] No Supabase client available');
    return;
  }

  try {
    // Get all practice sessions older than retention period
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - VIDEO_RETENTION_DAYS);

    const { data: oldSessions, error: queryError } = await supabase
      .from('practice_sessions')
      .select('id, user_id')
      .lt('created_at', cutoffDate.toISOString());

    if (queryError) {
      console.error('[VideoCleanup] Query error:', queryError);
      return;
    }

    if (!oldSessions || oldSessions.length === 0) {
      console.log('[VideoCleanup] No expired videos to clean up');
      return;
    }

    console.log(`[VideoCleanup] Found ${oldSessions.length} sessions to check`);

    let deletedCount = 0;
    let errorCount = 0;

    for (const session of oldSessions) {
      const filePath = `${session.user_id}/${session.id}.webm`;

      const { error: deleteError } = await supabase.storage
        .from('practice-videos')
        .remove([filePath]);

      if (deleteError) {
        // File might not exist, which is fine
        if (!deleteError.message?.includes('not found')) {
          console.warn(`[VideoCleanup] Error deleting ${filePath}:`, deleteError);
          errorCount++;
        }
      } else {
        deletedCount++;
      }
    }

    console.log(`[VideoCleanup] Completed: ${deletedCount} deleted, ${errorCount} errors`);
  } catch (error) {
    console.error('[VideoCleanup] Unexpected error:', error);
  }
}
```

**Step 2: Add cron job to backend**

In `backend/src/index.ts`, add:

```typescript
import { cleanupExpiredVideos } from './jobs/cleanupExpiredVideos.js';

// Run cleanup daily at 3 AM
const CLEANUP_INTERVAL = 24 * 60 * 60 * 1000; // 24 hours

// Initial run after 1 minute, then every 24 hours
setTimeout(() => {
  cleanupExpiredVideos();
  setInterval(cleanupExpiredVideos, CLEANUP_INTERVAL);
}, 60 * 1000);
```

**Step 3: Commit**

```bash
git add backend/src/jobs/cleanupExpiredVideos.ts backend/src/index.ts
git commit -m "feat: add video cleanup job for 7-day retention

Runs daily to delete videos older than 7 days.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 13: Add Video URL to Coach History API

**Files:**
- Modify: `backend/src/routes/coachHistory.ts`

**Step 1: Add video URL generation to GET /:sessionId endpoint**

In the response object, add a `videoUrl` field:

```typescript
// After fetching the session, generate a signed URL for the video
let videoUrl: string | null = null;
const filePath = `${userId}/${sessionId}.webm`;

const { data: signedUrlData } = await supabase.storage
  .from('practice-videos')
  .createSignedUrl(filePath, 3600); // 1 hour

if (signedUrlData?.signedUrl) {
  videoUrl = signedUrlData.signedUrl;
}

// Add to response:
res.json({
  sessionId: note.session_id,
  title: session?.title || session?.subject || 'Practice Session',
  // ... other fields
  videoUrl, // NEW
});
```

**Step 2: Update frontend type**

In `frontend/src/lib/types/coach.ts`, add to `FullConversation`:
```typescript
export interface FullConversation {
  // ... existing fields
  videoUrl?: string | null; // NEW
}
```

**Step 3: Update session detail page to use API video URL**

In `frontend/src/app/app/session/[sessionId]/page.tsx`, simplify video URL fetching:

```typescript
// Remove the separate video URL fetch logic
// Just use conversation.videoUrl from the API response:
setVideoUrl(data.videoUrl || null);
```

**Step 4: Commit**

```bash
git add backend/src/routes/coachHistory.ts frontend/src/lib/types/coach.ts frontend/src/app/app/session/[sessionId]/page.tsx
git commit -m "feat: return video URL from coach history API

Signed URL generated server-side for better security.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

### Task 14: Final Testing and Cleanup

**Step 1: Run all lints**

```bash
cd frontend && npm run lint
cd ../backend && npm run lint
```

**Step 2: Run backend tests**

```bash
cd backend && npm test
```

**Step 3: Manual testing checklist**

- [ ] Practice session records video when preference is ON
- [ ] Practice session does NOT record when preference is OFF
- [ ] Video uploads successfully to Supabase Storage
- [ ] History page cards navigate to session detail page
- [ ] Session detail page shows video player when video exists
- [ ] Session detail page shows full-width chat when no video
- [ ] Video player controls work (play, pause, seek, speed, fullscreen)
- [ ] Profile page toggle saves correctly
- [ ] Old videos are cleaned up after 7 days

**Step 4: Final commit if any fixes needed**

```bash
git add -A
git commit -m "chore: final cleanup and fixes

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>"
```

---

## Summary

**Phase 1 (Tasks 1-6):** Remove MediaPipe pose detection
- Document integration for future reference
- Delete VisionService, PoseSmoother, poseDrawing, gestureRules
- Simplify session page to camera-only
- Remove posture stats from backend coach route
- Mark types as deprecated

**Phase 2 (Tasks 7-14):** Add video storage
- Add `save_practice_videos` preference to profile
- Set up Supabase Storage bucket with RLS
- Create VideoRecorderService for 720p WebM recording
- Add background upload after session ends
- Create session detail page (video + chat side-by-side)
- Update history page to navigate to detail page
- Add 7-day cleanup cron job
- Add video URL to API response
