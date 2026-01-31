/**
 * PoseSmoother
 * Reduces jitter in pose detection by averaging landmarks over a sliding window.
 * Based on phase_2.md specification.
 */

import type { BodyPose, PoseLandmark } from '../types/practice';
import { POSE_LANDMARKS } from '../types/practice';

export class PoseSmoother {
  private buffer: BodyPose[] = [];
  private readonly bufferSize: number;
  private readonly maxMissingFrames: number;
  private missingCount = 0;

  constructor(bufferSize = 5, maxMissingFrames = 3) {
    this.bufferSize = bufferSize;
    this.maxMissingFrames = maxMissingFrames;
  }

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

  private average(): BodyPose {
    if (this.buffer.length === 0) {
      throw new Error('Cannot average empty buffer');
    }

    if (this.buffer.length === 1) {
      return this.buffer[0];
    }

    const numLandmarks = this.buffer[0].landmarks.length;
    const averagedLandmarks: PoseLandmark[] = [];

    for (let i = 0; i < numLandmarks; i++) {
      let sumX = 0;
      let sumY = 0;
      let sumZ = 0;
      let sumVisibility = 0;
      let count = 0;

      for (const pose of this.buffer) {
        const landmark = pose.landmarks[i];
        if (landmark && landmark.visibility > 0.5) {
          sumX += landmark.x;
          sumY += landmark.y;
          sumZ += landmark.z;
          sumVisibility += landmark.visibility;
          count++;
        }
      }

      if (count > 0) {
        averagedLandmarks.push({
          x: sumX / count,
          y: sumY / count,
          z: sumZ / count,
          visibility: sumVisibility / count,
        });
      } else {
        // Fall back to the most recent valid landmark
        const lastPose = this.buffer[this.buffer.length - 1];
        averagedLandmarks.push(lastPose.landmarks[i]);
      }
    }

    return createBodyPose(averagedLandmarks);
  }

  reset(): void {
    this.buffer = [];
    this.missingCount = 0;
  }
}

/**
 * Create a BodyPose from raw landmarks array with convenience accessors
 */
export function createBodyPose(landmarks: PoseLandmark[]): BodyPose {
  const getLandmark = (index: number): PoseLandmark | null => {
    const lm = landmarks[index];
    return lm && lm.visibility > 0.5 ? lm : null;
  };

  return {
    landmarks,
    nose: getLandmark(POSE_LANDMARKS.NOSE),
    leftShoulder: getLandmark(POSE_LANDMARKS.LEFT_SHOULDER),
    rightShoulder: getLandmark(POSE_LANDMARKS.RIGHT_SHOULDER),
    leftElbow: getLandmark(POSE_LANDMARKS.LEFT_ELBOW),
    rightElbow: getLandmark(POSE_LANDMARKS.RIGHT_ELBOW),
    leftWrist: getLandmark(POSE_LANDMARKS.LEFT_WRIST),
    rightWrist: getLandmark(POSE_LANDMARKS.RIGHT_WRIST),
    leftHip: getLandmark(POSE_LANDMARKS.LEFT_HIP),
    rightHip: getLandmark(POSE_LANDMARKS.RIGHT_HIP),
  };
}
