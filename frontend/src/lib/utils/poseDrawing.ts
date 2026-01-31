/**
 * Pose Drawing Utilities
 * Handles drawing pose landmarks and connections on a canvas overlay.
 */

import type { BodyPose, PoseLandmark, FramingHint } from '../types/practice';
import { POSE_LANDMARKS } from '../types/practice';

// MediaPipe Pose connections for drawing skeleton
const POSE_CONNECTIONS: Array<[number, number]> = [
  // Face
  [POSE_LANDMARKS.NOSE, POSE_LANDMARKS.LEFT_EYE_INNER],
  [POSE_LANDMARKS.LEFT_EYE_INNER, POSE_LANDMARKS.LEFT_EYE],
  [POSE_LANDMARKS.LEFT_EYE, POSE_LANDMARKS.LEFT_EYE_OUTER],
  [POSE_LANDMARKS.LEFT_EYE_OUTER, POSE_LANDMARKS.LEFT_EAR],
  [POSE_LANDMARKS.NOSE, POSE_LANDMARKS.RIGHT_EYE_INNER],
  [POSE_LANDMARKS.RIGHT_EYE_INNER, POSE_LANDMARKS.RIGHT_EYE],
  [POSE_LANDMARKS.RIGHT_EYE, POSE_LANDMARKS.RIGHT_EYE_OUTER],
  [POSE_LANDMARKS.RIGHT_EYE_OUTER, POSE_LANDMARKS.RIGHT_EAR],
  [POSE_LANDMARKS.MOUTH_LEFT, POSE_LANDMARKS.MOUTH_RIGHT],
  // Upper body
  [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.RIGHT_SHOULDER],
  [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.LEFT_ELBOW],
  [POSE_LANDMARKS.LEFT_ELBOW, POSE_LANDMARKS.LEFT_WRIST],
  [POSE_LANDMARKS.RIGHT_SHOULDER, POSE_LANDMARKS.RIGHT_ELBOW],
  [POSE_LANDMARKS.RIGHT_ELBOW, POSE_LANDMARKS.RIGHT_WRIST],
  // Hands
  [POSE_LANDMARKS.LEFT_WRIST, POSE_LANDMARKS.LEFT_PINKY],
  [POSE_LANDMARKS.LEFT_WRIST, POSE_LANDMARKS.LEFT_INDEX],
  [POSE_LANDMARKS.LEFT_WRIST, POSE_LANDMARKS.LEFT_THUMB],
  [POSE_LANDMARKS.LEFT_PINKY, POSE_LANDMARKS.LEFT_INDEX],
  [POSE_LANDMARKS.RIGHT_WRIST, POSE_LANDMARKS.RIGHT_PINKY],
  [POSE_LANDMARKS.RIGHT_WRIST, POSE_LANDMARKS.RIGHT_INDEX],
  [POSE_LANDMARKS.RIGHT_WRIST, POSE_LANDMARKS.RIGHT_THUMB],
  [POSE_LANDMARKS.RIGHT_PINKY, POSE_LANDMARKS.RIGHT_INDEX],
  // Torso
  [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.LEFT_HIP],
  [POSE_LANDMARKS.RIGHT_SHOULDER, POSE_LANDMARKS.RIGHT_HIP],
  [POSE_LANDMARKS.LEFT_HIP, POSE_LANDMARKS.RIGHT_HIP],
  // Lower body
  [POSE_LANDMARKS.LEFT_HIP, POSE_LANDMARKS.LEFT_KNEE],
  [POSE_LANDMARKS.LEFT_KNEE, POSE_LANDMARKS.LEFT_ANKLE],
  [POSE_LANDMARKS.RIGHT_HIP, POSE_LANDMARKS.RIGHT_KNEE],
  [POSE_LANDMARKS.RIGHT_KNEE, POSE_LANDMARKS.RIGHT_ANKLE],
  // Feet
  [POSE_LANDMARKS.LEFT_ANKLE, POSE_LANDMARKS.LEFT_HEEL],
  [POSE_LANDMARKS.LEFT_HEEL, POSE_LANDMARKS.LEFT_FOOT_INDEX],
  [POSE_LANDMARKS.LEFT_ANKLE, POSE_LANDMARKS.LEFT_FOOT_INDEX],
  [POSE_LANDMARKS.RIGHT_ANKLE, POSE_LANDMARKS.RIGHT_HEEL],
  [POSE_LANDMARKS.RIGHT_HEEL, POSE_LANDMARKS.RIGHT_FOOT_INDEX],
  [POSE_LANDMARKS.RIGHT_ANKLE, POSE_LANDMARKS.RIGHT_FOOT_INDEX],
];

// Focus on upper body for presentation coaching
const UPPER_BODY_CONNECTIONS: Array<[number, number]> = [
  // Face
  [POSE_LANDMARKS.NOSE, POSE_LANDMARKS.LEFT_EYE],
  [POSE_LANDMARKS.NOSE, POSE_LANDMARKS.RIGHT_EYE],
  [POSE_LANDMARKS.LEFT_EYE, POSE_LANDMARKS.LEFT_EAR],
  [POSE_LANDMARKS.RIGHT_EYE, POSE_LANDMARKS.RIGHT_EAR],
  // Upper body
  [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.RIGHT_SHOULDER],
  [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.LEFT_ELBOW],
  [POSE_LANDMARKS.LEFT_ELBOW, POSE_LANDMARKS.LEFT_WRIST],
  [POSE_LANDMARKS.RIGHT_SHOULDER, POSE_LANDMARKS.RIGHT_ELBOW],
  [POSE_LANDMARKS.RIGHT_ELBOW, POSE_LANDMARKS.RIGHT_WRIST],
  // Torso
  [POSE_LANDMARKS.LEFT_SHOULDER, POSE_LANDMARKS.LEFT_HIP],
  [POSE_LANDMARKS.RIGHT_SHOULDER, POSE_LANDMARKS.RIGHT_HIP],
  [POSE_LANDMARKS.LEFT_HIP, POSE_LANDMARKS.RIGHT_HIP],
];

export interface PoseDrawingOptions {
  landmarkColor?: string;
  landmarkRadius?: number;
  connectionColor?: string;
  connectionWidth?: number;
  visibilityThreshold?: number;
  upperBodyOnly?: boolean;
  glowEffect?: boolean;
}

const DEFAULT_OPTIONS: PoseDrawingOptions = {
  landmarkColor: '#74c044',
  landmarkRadius: 5,
  connectionColor: 'rgba(116, 192, 68, 0.7)',
  connectionWidth: 3,
  visibilityThreshold: 0.5,
  upperBodyOnly: true,
  glowEffect: true,
};

let drawCount = 0;

/**
 * Draw pose landmarks and connections on a canvas
 */
export function drawPose(
  ctx: CanvasRenderingContext2D,
  pose: BodyPose,
  width: number,
  height: number,
  options: PoseDrawingOptions = {}
): void {
  drawCount++;
  if (drawCount <= 3 || drawCount % 60 === 0) {
    console.log("[PoseDrawing] drawPose #", drawCount, "canvas:", width, "x", height, "landmarks:", pose.landmarks.length);
  }

  const opts = { ...DEFAULT_OPTIONS, ...options };
  const connections = opts.upperBodyOnly ? UPPER_BODY_CONNECTIONS : POSE_CONNECTIONS;

  // Clear previous frame
  ctx.clearRect(0, 0, width, height);

  // Apply glow effect
  if (opts.glowEffect) {
    ctx.shadowColor = opts.landmarkColor!;
    ctx.shadowBlur = 10;
  }

  // Draw connections first (behind landmarks)
  ctx.strokeStyle = opts.connectionColor!;
  ctx.lineWidth = opts.connectionWidth!;
  ctx.lineCap = 'round';

  for (const [startIdx, endIdx] of connections) {
    const start = pose.landmarks[startIdx];
    const end = pose.landmarks[endIdx];

    if (
      start &&
      end &&
      start.visibility >= opts.visibilityThreshold! &&
      end.visibility >= opts.visibilityThreshold!
    ) {
      ctx.beginPath();
      ctx.moveTo(start.x * width, start.y * height);
      ctx.lineTo(end.x * width, end.y * height);
      ctx.stroke();
    }
  }

  // Draw landmarks
  ctx.fillStyle = opts.landmarkColor!;

  const landmarksToRender = opts.upperBodyOnly
    ? [
        POSE_LANDMARKS.NOSE,
        POSE_LANDMARKS.LEFT_EYE,
        POSE_LANDMARKS.RIGHT_EYE,
        POSE_LANDMARKS.LEFT_EAR,
        POSE_LANDMARKS.RIGHT_EAR,
        POSE_LANDMARKS.LEFT_SHOULDER,
        POSE_LANDMARKS.RIGHT_SHOULDER,
        POSE_LANDMARKS.LEFT_ELBOW,
        POSE_LANDMARKS.RIGHT_ELBOW,
        POSE_LANDMARKS.LEFT_WRIST,
        POSE_LANDMARKS.RIGHT_WRIST,
        POSE_LANDMARKS.LEFT_HIP,
        POSE_LANDMARKS.RIGHT_HIP,
      ]
    : Object.values(POSE_LANDMARKS);

  for (const idx of landmarksToRender) {
    const landmark = pose.landmarks[idx];
    if (landmark && landmark.visibility >= opts.visibilityThreshold!) {
      ctx.beginPath();
      ctx.arc(
        landmark.x * width,
        landmark.y * height,
        opts.landmarkRadius!,
        0,
        2 * Math.PI
      );
      ctx.fill();
    }
  }

  // Reset shadow
  if (opts.glowEffect) {
    ctx.shadowBlur = 0;
  }
}

/**
 * Calculate visibility score for the entire pose
 */
export function calculatePoseVisibility(pose: BodyPose): number {
  const keyLandmarks = [
    pose.nose,
    pose.leftShoulder,
    pose.rightShoulder,
    pose.leftElbow,
    pose.rightElbow,
    pose.leftWrist,
    pose.rightWrist,
  ];

  const visibleCount = keyLandmarks.filter((lm) => lm !== null).length;
  return visibleCount / keyLandmarks.length;
}

/**
 * Get a framing hint based on pose position
 */
export function getFramingHint(
  pose: BodyPose,
  frameWidth: number,
  frameHeight: number
): FramingHint {
  const leftShoulder = pose.leftShoulder;
  const rightShoulder = pose.rightShoulder;

  if (!leftShoulder || !rightShoulder) {
    return 'none';
  }

  // Calculate shoulder span as percentage of frame
  const shoulderSpan = Math.abs(rightShoulder.x - leftShoulder.x);

  // Check if person is too close (shoulders span more than 60% of frame)
  if (shoulderSpan > 0.6) {
    return 'moveBack';
  }

  // Check if person is too far (shoulders span less than 20% of frame)
  if (shoulderSpan < 0.2) {
    return 'moveCloser';
  }

  // Check if person is off-center
  const centerX = (leftShoulder.x + rightShoulder.x) / 2;
  if (centerX < 0.35 || centerX > 0.65) {
    return 'centerYourself';
  }

  return 'none';
}
