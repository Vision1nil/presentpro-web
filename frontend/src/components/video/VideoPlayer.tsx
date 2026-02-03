"use client";

import { useRef, useState, useEffect } from "react";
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
  const [error, setError] = useState<string | null>(null);

  // Sync fullscreen state with browser (handles Escape key exit)
  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsFullscreen(!!document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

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
    } else {
      await document.exitFullscreen();
    }
    // State is updated by fullscreenchange event listener
  };

  const handleVideoError = () => {
    setError('Video unavailable. The link may have expired or the video was deleted.');
  };

  if (error) {
    return (
      <div className={styles.container}>
        <div className={styles.errorState}>
          <p>{error}</p>
          <p className={styles.errorHint}>Try refreshing the page to get a new video link.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <video
        ref={videoRef}
        src={src}
        poster={poster}
        controls
        className={styles.video}
        playsInline
        onError={handleVideoError}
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
