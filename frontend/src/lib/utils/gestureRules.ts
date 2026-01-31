/**
 * Gesture Rules
 * Pure functions for evaluating body posture from pose landmarks.
 * Ported from iOS GestureRules.swift
 */

import type { BodyPose, PoseLandmark, PostureState } from '../types/practice';
import { POSE_LANDMARKS } from '../types/practice';

// Re-export PostureState for convenience
export type { PostureState } from '../types/practice';

/**
 * Calculate Euclidean distance between two landmarks
 */
export function distance(a: PoseLandmark, b: PoseLandmark): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Calculate 3D distance between two landmarks
 */
export function distance3D(a: PoseLandmark, b: PoseLandmark): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Check if a landmark is visible (above threshold)
 */
function isVisible(landmark: PoseLandmark | null, threshold = 0.5): boolean {
  return landmark !== null && landmark.visibility >= threshold;
}

/**
 * Check if key body landmarks are visible for posture analysis
 */
export function isBodyVisible(pose: BodyPose, visibilityThreshold = 0.5): boolean {
  const keyLandmarks = [
    pose.nose,
    pose.leftShoulder,
    pose.rightShoulder,
  ];

  const visibleCount = keyLandmarks.filter(lm => isVisible(lm, visibilityThreshold)).length;
  return visibleCount >= 2; // At least 2 of 3 key landmarks visible
}

/**
 * Check if arms are crossed (wrists near opposite elbows/shoulders)
 */
export function isArmsCrossed(pose: BodyPose, visibilityThreshold = 0.5): boolean {
  const { leftWrist, rightWrist, leftElbow, rightElbow, leftShoulder, rightShoulder } = pose;

  // Need visibility of wrists and reference points
  if (!isVisible(leftWrist, visibilityThreshold) || !isVisible(rightWrist, visibilityThreshold)) {
    return false;
  }

  if (!isVisible(leftShoulder, visibilityThreshold) || !isVisible(rightShoulder, visibilityThreshold)) {
    return false;
  }

  // Calculate shoulder width as reference
  const shoulderWidth = distance(leftShoulder!, rightShoulder!);
  const crossThreshold = shoulderWidth * 0.4; // Wrists should be within 40% of shoulder width from opposite side

  // Check if left wrist is near right side of body
  const leftWristToRightElbow = rightElbow && isVisible(rightElbow, visibilityThreshold)
    ? distance(leftWrist!, rightElbow)
    : Infinity;
  const leftWristNearRightSide = leftWrist!.x > (leftShoulder!.x + rightShoulder!.x) / 2;

  // Check if right wrist is near left side of body
  const rightWristToLeftElbow = leftElbow && isVisible(leftElbow, visibilityThreshold)
    ? distance(rightWrist!, leftElbow)
    : Infinity;
  const rightWristNearLeftSide = rightWrist!.x < (leftShoulder!.x + rightShoulder!.x) / 2;

  // Arms are crossed if both wrists are on opposite sides and close to body center
  const wristsClose = distance(leftWrist!, rightWrist!) < shoulderWidth * 0.5;

  return (leftWristNearRightSide && rightWristNearLeftSide && wristsClose) ||
         (leftWristToRightElbow < crossThreshold && rightWristToLeftElbow < crossThreshold);
}

/**
 * Check if hands are hidden (wrists not visible or behind body)
 */
export function isHandsHidden(pose: BodyPose, visibilityThreshold = 0.4): boolean {
  const { leftWrist, rightWrist, leftHip, rightHip } = pose;

  // If wrists aren't visible at all
  const leftHidden = !isVisible(leftWrist, visibilityThreshold);
  const rightHidden = !isVisible(rightWrist, visibilityThreshold);

  if (leftHidden && rightHidden) {
    return true;
  }

  // Check if wrists are behind hips (z-depth check, or below hips vertically)
  if (leftHip && rightHip && isVisible(leftHip) && isVisible(rightHip)) {
    const hipY = (leftHip.y + rightHip.y) / 2;

    // Wrists below hips suggest hands at sides or behind
    const leftBelowHips = leftWrist && leftWrist.y > hipY + 0.1;
    const rightBelowHips = rightWrist && rightWrist.y > hipY + 0.1;

    if ((leftHidden || leftBelowHips) && (rightHidden || rightBelowHips)) {
      return true;
    }
  }

  return false;
}

/**
 * Check if posture is open (shoulders back, hands visible, not crossed)
 */
export function isOpenPosture(pose: BodyPose, visibilityThreshold = 0.5): boolean {
  // Must have body visible
  if (!isBodyVisible(pose, visibilityThreshold)) {
    return false;
  }

  // Arms should not be crossed
  if (isArmsCrossed(pose, visibilityThreshold)) {
    return false;
  }

  // Hands should be visible
  if (isHandsHidden(pose, visibilityThreshold)) {
    return false;
  }

  // Shoulders should be level
  if (!areShouldersLevel(pose, 0.08, visibilityThreshold)) {
    return false;
  }

  return true;
}

/**
 * Check if person is slouching (shoulders forward relative to hips, or head forward)
 */
export function isSlouching(pose: BodyPose, visibilityThreshold = 0.5): boolean {
  const { nose, leftShoulder, rightShoulder, leftHip, rightHip } = pose;

  if (!isVisible(leftShoulder, visibilityThreshold) || !isVisible(rightShoulder, visibilityThreshold)) {
    return false;
  }

  // Use z-coordinate if available - shoulders forward of hips indicates slouching
  if (leftHip && rightHip && isVisible(leftHip) && isVisible(rightHip)) {
    const avgShoulderZ = (leftShoulder!.z + rightShoulder!.z) / 2;
    const avgHipZ = (leftHip.z + rightHip.z) / 2;

    // Shoulders significantly forward of hips
    if (avgShoulderZ < avgHipZ - 0.1) {
      return true;
    }
  }

  // Head forward of shoulders (using y-position as proxy in 2D)
  if (nose && isVisible(nose, visibilityThreshold)) {
    const shoulderMidX = (leftShoulder!.x + rightShoulder!.x) / 2;
    const shoulderMidY = (leftShoulder!.y + rightShoulder!.y) / 2;

    // If nose z is significantly forward of shoulders
    const avgShoulderZ = (leftShoulder!.z + rightShoulder!.z) / 2;
    if (nose.z < avgShoulderZ - 0.15) {
      return true;
    }
  }

  return false;
}

/**
 * Check if head is tilted beyond threshold
 */
export function isHeadTilted(pose: BodyPose, thresholdDegrees = 15, visibilityThreshold = 0.5): boolean {
  const leftEar = pose.landmarks[POSE_LANDMARKS.LEFT_EAR];
  const rightEar = pose.landmarks[POSE_LANDMARKS.RIGHT_EAR];

  if (!isVisible(leftEar, visibilityThreshold) || !isVisible(rightEar, visibilityThreshold)) {
    return false;
  }

  // Calculate angle of ear line from horizontal
  const dx = rightEar.x - leftEar.x;
  const dy = rightEar.y - leftEar.y;
  const angleRadians = Math.atan2(dy, dx);
  const angleDegrees = Math.abs(angleRadians * (180 / Math.PI));

  return angleDegrees > thresholdDegrees;
}

/**
 * Check if shoulders are level (not tilted)
 */
export function areShouldersLevel(
  pose: BodyPose,
  thresholdRatio = 0.08,
  visibilityThreshold = 0.5
): boolean {
  const { leftShoulder, rightShoulder } = pose;

  if (!isVisible(leftShoulder, visibilityThreshold) || !isVisible(rightShoulder, visibilityThreshold)) {
    return true; // Assume level if we can't see
  }

  // Calculate vertical difference relative to shoulder width
  const shoulderWidth = Math.abs(rightShoulder!.x - leftShoulder!.x);
  const heightDiff = Math.abs(rightShoulder!.y - leftShoulder!.y);

  if (shoulderWidth === 0) return true;

  const ratio = heightDiff / shoulderWidth;
  return ratio <= thresholdRatio;
}

/**
 * Evaluate overall posture state from pose
 */
export function evaluatePosture(pose: BodyPose | null, visibilityThreshold = 0.5): PostureState {
  if (!pose || !isBodyVisible(pose, visibilityThreshold)) {
    return 'unknown';
  }

  // Check issues in priority order
  if (isArmsCrossed(pose, visibilityThreshold)) {
    return 'armsCrossed';
  }

  if (isHandsHidden(pose, visibilityThreshold)) {
    return 'handsHidden';
  }

  if (isSlouching(pose, visibilityThreshold)) {
    return 'slouching';
  }

  return 'good';
}

/**
 * Get human-readable feedback for posture state
 */
export function getPostureFeedback(state: PostureState): string | null {
  switch (state) {
    case 'armsCrossed':
      return 'Try uncrossing your arms';
    case 'handsHidden':
      return 'Keep your hands visible';
    case 'slouching':
      return 'Stand up straight';
    case 'good':
    case 'unknown':
    default:
      return null;
  }
}
