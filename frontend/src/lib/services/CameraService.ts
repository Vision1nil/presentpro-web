/**
 * CameraService
 * Handles getUserMedia lifecycle, permission handling, start/stop with cleanup,
 * page visibility changes (pause on background), front-facing camera preference.
 */

import type { CameraService as ICameraService } from '../types/practice';

export type CameraPermissionState = 'prompt' | 'granted' | 'denied' | 'unavailable';

export interface CameraServiceOptions {
  preferFrontFacing?: boolean;
  width?: number;
  height?: number;
}

export class CameraServiceImpl implements ICameraService {
  private _stream: MediaStream | null = null;
  private _isActive = false;
  private _videoElement: HTMLVideoElement | null = null;
  private _rafId: number | null = null;
  private _visibilityHandler: (() => void) | null = null;
  private _wasActiveBeforeHidden = false;

  onFrame: ((video: HTMLVideoElement, timestamp: number) => void) | null = null;

  get stream(): MediaStream | null {
    return this._stream;
  }

  get isActive(): boolean {
    return this._isActive;
  }

  /**
   * Check camera permission state without prompting
   */
  static async checkPermission(): Promise<CameraPermissionState> {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return 'unavailable';
    }

    try {
      const result = await navigator.permissions.query({ name: 'camera' as PermissionName });
      return result.state as CameraPermissionState;
    } catch {
      // Safari doesn't support permissions.query for camera
      // Return 'prompt' as we don't know the actual state
      return 'prompt';
    }
  }

  /**
   * Start the camera stream
   */
  async start(constraints?: MediaStreamConstraints): Promise<void> {
    if (this._isActive) {
      return;
    }

    const defaultConstraints: MediaStreamConstraints = {
      video: {
        facingMode: 'user',
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 30, max: 30 },
      },
      audio: false,
    };

    const finalConstraints = constraints ?? defaultConstraints;

    try {
      this._stream = await navigator.mediaDevices.getUserMedia(finalConstraints);
      this._isActive = true;
      this._setupVisibilityHandler();
    } catch (error) {
      this._isActive = false;
      throw this._normalizeError(error);
    }
  }

  /**
   * Attach the stream to a video element and start the frame loop
   */
  attachToVideo(video: HTMLVideoElement): void {
    if (!this._stream) {
      throw new Error('Camera not started. Call start() first.');
    }

    this._videoElement = video;
    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;

    let started = false;
    const startPlaybackAndLoop = () => {
      if (started) return;
      started = true;
      video.play().catch(console.error);
      this._startFrameLoop();
    };

    // Register handlers before assigning srcObject to avoid missing fast events.
    video.onloadedmetadata = startPlaybackAndLoop;
    video.onplaying = startPlaybackAndLoop;

    video.srcObject = this._stream;

    // If metadata is already available, kick off immediately.
    if (video.readyState >= 1) {
      queueMicrotask(startPlaybackAndLoop);
    }
  }

  /**
   * Stop the camera stream and cleanup
   */
  stop(): void {
    this._stopFrameLoop();
    this._removeVisibilityHandler();

    if (this._stream) {
      this._stream.getTracks().forEach((track) => track.stop());
      this._stream = null;
    }

    if (this._videoElement) {
      this._videoElement.srcObject = null;
      this._videoElement = null;
    }

    this._isActive = false;
  }

  /**
   * Get zoom capabilities if supported
   */
  getZoomCapabilities(): { min: number; max: number } | null {
    if (!this._stream) return null;

    const videoTrack = this._stream.getVideoTracks()[0];
    if (!videoTrack) return null;

    const capabilities = videoTrack.getCapabilities?.() as MediaTrackCapabilities & {
      zoom?: { min: number; max: number };
    };

    if (capabilities?.zoom) {
      return {
        min: capabilities.zoom.min,
        max: capabilities.zoom.max,
      };
    }

    return null;
  }

  /**
   * Set zoom level if supported
   */
  setZoom(factor: number): void {
    if (!this._stream) return;

    const videoTrack = this._stream.getVideoTracks()[0];
    if (!videoTrack) return;

    const capabilities = this.getZoomCapabilities();
    if (!capabilities) return;

    const clampedZoom = Math.max(capabilities.min, Math.min(capabilities.max, factor));

    try {
      videoTrack.applyConstraints({
        // @ts-expect-error - zoom is not in the standard type but is supported
        advanced: [{ zoom: clampedZoom }],
      });
    } catch (e) {
      console.warn('Zoom not supported:', e);
    }
  }

  /**
   * Pause the frame loop (for visibility changes)
   */
  private _pause(): void {
    this._stopFrameLoop();
  }

  /**
   * Resume the frame loop
   */
  private _resume(): void {
    if (this._isActive && this._videoElement) {
      this._startFrameLoop();
    }
  }

  private _startFrameLoop(): void {
    if (this._rafId !== null) return;

    const loop = (timestamp: number) => {
      if (this._videoElement && this.onFrame) {
        this.onFrame(this._videoElement, timestamp);
      }
      this._rafId = requestAnimationFrame(loop);
    };

    this._rafId = requestAnimationFrame(loop);
  }

  private _stopFrameLoop(): void {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  private _setupVisibilityHandler(): void {
    this._visibilityHandler = () => {
      if (document.visibilityState === 'hidden') {
        this._wasActiveBeforeHidden = this._rafId !== null;
        this._pause();
      } else if (document.visibilityState === 'visible') {
        if (this._wasActiveBeforeHidden) {
          this._resume();
        }
      }
    };

    document.addEventListener('visibilitychange', this._visibilityHandler);
  }

  private _removeVisibilityHandler(): void {
    if (this._visibilityHandler) {
      document.removeEventListener('visibilitychange', this._visibilityHandler);
      this._visibilityHandler = null;
    }
  }

  private _normalizeError(error: unknown): Error {
    if (error instanceof DOMException) {
      switch (error.name) {
        case 'NotAllowedError':
          return new Error('Camera permission denied. Please allow camera access in your browser settings.');
        case 'NotFoundError':
          return new Error('No camera found. Please connect a camera and try again.');
        case 'NotReadableError':
          return new Error('Camera is in use by another application. Please close other apps using the camera.');
        case 'OverconstrainedError':
          return new Error('Camera does not support the requested settings.');
        case 'SecurityError':
          return new Error('Camera access blocked due to security restrictions.');
        default:
          return new Error(`Camera error: ${error.message}`);
      }
    }

    if (error instanceof Error) {
      return error;
    }

    return new Error('Unknown camera error');
  }
}

// Singleton instance for convenience
let cameraServiceInstance: CameraServiceImpl | null = null;

export function getCameraService(): CameraServiceImpl {
  if (!cameraServiceInstance) {
    cameraServiceInstance = new CameraServiceImpl();
  }
  return cameraServiceInstance;
}
