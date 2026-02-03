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
