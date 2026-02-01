/**
 * VisionService
 * Handles MediaPipe Pose Landmarker lifecycle, frame throttling, pose smoothing,
 * GPU delegate with CPU fallback, and performance adaptation.
 */

import type { BodyPose, VisionService as IVisionService } from '../types/practice';
import { PoseSmoother, createBodyPose } from './PoseSmoother';

// MediaPipe types (will be loaded dynamically)
type PoseLandmarker = {
  detectForVideo: (video: HTMLVideoElement, timestamp: number) => PoseLandmarkerResult;
  close: () => void;
};

type PoseLandmarkerResult = {
  landmarks: Array<Array<{ x: number; y: number; z: number; visibility?: number }>>;
  worldLandmarks: Array<Array<{ x: number; y: number; z: number; visibility?: number }>>;
};

type FilesetResolver = {
  forVisionTasks: (wasmFilePath: string) => Promise<unknown>;
};

type PoseLandmarkerStatic = {
  createFromOptions: (
    vision: unknown,
    options: {
      baseOptions: {
        modelAssetPath: string;
        delegate: 'GPU' | 'CPU';
      };
      runningMode: 'VIDEO' | 'IMAGE';
      numPoses: number;
    }
  ) => Promise<PoseLandmarker>;
};

// CDN URLs for MediaPipe assets
const MEDIAPIPE_CDN_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
const MEDIAPIPE_WASM_URL = `${MEDIAPIPE_CDN_URL}/wasm`;
const MEDIAPIPE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';

// Cache for loaded MediaPipe module
let mediapipeModule: {
  FilesetResolver: FilesetResolver;
  PoseLandmarker: PoseLandmarkerStatic;
} | null = null;

/**
 * Load MediaPipe from CDN to avoid Next.js webpack bundling issues
 */
async function loadMediaPipeFromCDN(): Promise<{
  FilesetResolver: FilesetResolver;
  PoseLandmarker: PoseLandmarkerStatic;
}> {
  if (mediapipeModule) return mediapipeModule;

  // Load the ESM bundle from CDN
  const scriptUrl = `${MEDIAPIPE_CDN_URL}/vision_bundle.mjs`;
  const vision = await import(/* webpackIgnore: true */ scriptUrl);

  mediapipeModule = {
    FilesetResolver: vision.FilesetResolver,
    PoseLandmarker: vision.PoseLandmarker,
  };

  return mediapipeModule;
}

export class VisionServiceImpl implements IVisionService {
  private _isReady = false;
  private _poseLandmarker: PoseLandmarker | null = null;
  private _poseSmoother = new PoseSmoother(5, 3);
  private _targetFPS = 15;
  private _minFrameInterval: number;
  private _lastFrameTime = 0;
  private _processingTimes: number[] = [];
  private _adaptedFPS: number;

  onPoseUpdate: ((pose: BodyPose | null) => void) | null = null;
  onError: ((error: Error) => void) | null = null;

  constructor() {
    this._minFrameInterval = 1000 / this._targetFPS;
    this._adaptedFPS = this._targetFPS;
  }

  get isReady(): boolean {
    return this._isReady;
  }

  /**
   * Initialize MediaPipe Pose Landmarker
   */
  async initialize(): Promise<void> {
    if (this._isReady) return;

    try {
      console.log('[VisionService] Starting MediaPipe initialization...');

      // Load MediaPipe from CDN to avoid Next.js bundling issues
      const { FilesetResolver, PoseLandmarker } = await loadMediaPipeFromCDN();
      console.log('[VisionService] MediaPipe module loaded from CDN');

      // Initialize WASM
      console.log('[VisionService] Loading WASM from:', MEDIAPIPE_WASM_URL);
      const visionFileset = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
      console.log('[VisionService] WASM loaded successfully');

      // Try GPU first, fall back to CPU
      console.log('[VisionService] Creating PoseLandmarker with GPU delegate...');
      console.log('[VisionService] Model URL:', MEDIAPIPE_MODEL_URL);
      try {
        this._poseLandmarker = await PoseLandmarker.createFromOptions(visionFileset, {
          baseOptions: {
            modelAssetPath: MEDIAPIPE_MODEL_URL,
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
        console.log('[VisionService] PoseLandmarker created with GPU');
      } catch (gpuError) {
        console.warn('[VisionService] GPU delegate failed, falling back to CPU:', gpuError);
        this._poseLandmarker = await PoseLandmarker.createFromOptions(visionFileset, {
          baseOptions: {
            modelAssetPath: MEDIAPIPE_MODEL_URL,
            delegate: 'CPU',
          },
          runningMode: 'VIDEO',
          numPoses: 1,
        });
        console.log('[VisionService] PoseLandmarker created with CPU');
      }

      this._isReady = true;
      console.log('[VisionService] Initialization complete, isReady:', this._isReady);
    } catch (error) {
      this._isReady = false;
      const err = error instanceof Error ? error : new Error('Failed to initialize MediaPipe');
      this.onError?.(err);
      throw err;
    }
  }

  private _frameCount = 0;
  private _lastLogTime = 0;

  /**
   * Process a video frame for pose detection
   */
  process(video: HTMLVideoElement, timestamp: number): void {
    if (!this._isReady || !this._poseLandmarker) {
      if (this._frameCount === 0) {
        console.log('[VisionService] Skipping process - not ready:', { isReady: this._isReady, hasLandmarker: !!this._poseLandmarker });
      }
      return;
    }

    // Frame throttling
    const elapsed = timestamp - this._lastFrameTime;
    if (elapsed < this._minFrameInterval) {
      return;
    }

    this._lastFrameTime = timestamp;

    // Skip if video not ready
    if (video.readyState < 2) {
      if (this._frameCount === 0) {
        console.log('[VisionService] Video not ready, readyState:', video.readyState);
      }
      return;
    }

    this._frameCount++;
    const startTime = performance.now();

    try {
      const result = this._poseLandmarker.detectForVideo(video, timestamp);
      const processingTime = performance.now() - startTime;

      // Track processing times for performance adaptation
      this._trackProcessingTime(processingTime);

      // Log every 2 seconds
      if (timestamp - this._lastLogTime > 2000) {
        console.log('[VisionService] Processing frame', this._frameCount, '- landmarks found:', result.landmarks?.length ?? 0);
        this._lastLogTime = timestamp;
      }

      if (result.landmarks && result.landmarks.length > 0) {
        const rawLandmarks = result.landmarks[0].map((lm) => ({
          x: lm.x,
          y: lm.y,
          z: lm.z,
          visibility: lm.visibility ?? 1,
        }));

        const rawPose = createBodyPose(rawLandmarks);
        const smoothedPose = this._poseSmoother.smooth(rawPose);
        this.onPoseUpdate?.(smoothedPose);
      } else {
        const smoothedPose = this._poseSmoother.smooth(null);
        this.onPoseUpdate?.(smoothedPose);
      }
    } catch (error) {
      console.error('[VisionService] Pose detection error:', error);
      this.onError?.(error instanceof Error ? error : new Error('Pose detection failed'));
    }
  }

  /**
   * Set target FPS for frame throttling
   */
  setTargetFPS(fps: number): void {
    this._targetFPS = Math.max(1, Math.min(30, fps));
    this._minFrameInterval = 1000 / this._adaptedFPS;
  }

  /**
   * Reset the service state
   */
  reset(): void {
    this._poseSmoother.reset();
    this._lastFrameTime = 0;
    this._processingTimes = [];
    this._adaptedFPS = this._targetFPS;
    this._minFrameInterval = 1000 / this._adaptedFPS;
  }

  /**
   * Dispose of resources
   */
  dispose(): void {
    if (this._poseLandmarker) {
      this._poseLandmarker.close();
      this._poseLandmarker = null;
    }
    this._isReady = false;
    this.reset();
  }

  /**
   * Track processing time and adapt FPS if needed
   */
  private _trackProcessingTime(time: number): void {
    this._processingTimes.push(time);

    // Keep last 10 samples
    if (this._processingTimes.length > 10) {
      this._processingTimes.shift();
    }

    // Only adapt after we have enough samples
    if (this._processingTimes.length < 5) {
      return;
    }

    const avgTime = this._processingTimes.reduce((a, b) => a + b, 0) / this._processingTimes.length;

    // Performance adaptation based on phase_2.md spec
    let newFPS = this._targetFPS;
    if (avgTime > 100) {
      newFPS = 6;
    } else if (avgTime > 50) {
      newFPS = 10;
    }

    if (newFPS !== this._adaptedFPS) {
      this._adaptedFPS = newFPS;
      this._minFrameInterval = 1000 / this._adaptedFPS;
      console.log(`Performance adaptation: FPS adjusted to ${this._adaptedFPS} (avg processing: ${avgTime.toFixed(1)}ms)`);
    }
  }

  /**
   * Get current performance stats
   */
  getPerformanceStats(): { adaptedFPS: number; avgProcessingTime: number } {
    const avgTime =
      this._processingTimes.length > 0
        ? this._processingTimes.reduce((a, b) => a + b, 0) / this._processingTimes.length
        : 0;

    return {
      adaptedFPS: this._adaptedFPS,
      avgProcessingTime: avgTime,
    };
  }
}

// Singleton instance
let visionServiceInstance: VisionServiceImpl | null = null;

export function getVisionService(): VisionServiceImpl {
  if (!visionServiceInstance) {
    visionServiceInstance = new VisionServiceImpl();
  }
  return visionServiceInstance;
}
