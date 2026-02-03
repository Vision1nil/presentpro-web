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

    // Determine best supported MIME type with codec fallback chain
    let mimeType = 'video/webm';
    if (MediaRecorder.isTypeSupported('video/webm;codecs=vp9')) {
      mimeType = 'video/webm;codecs=vp9';
    } else if (MediaRecorder.isTypeSupported('video/webm;codecs=vp8')) {
      mimeType = 'video/webm;codecs=vp8';
    } else if (!MediaRecorder.isTypeSupported('video/webm')) {
      // WebM not supported at all (rare, but possible on some browsers)
      console.error('[VideoRecorder] WebM recording not supported on this browser');
      return;
    }

    this.mediaRecorder = new MediaRecorder(stream, {
      mimeType,
      videoBitsPerSecond: 1500000, // 1.5 Mbps for 720p
    });

    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        this.chunks.push(event.data);
      }
    };

    this.mediaRecorder.onerror = (event) => {
      console.error('[VideoRecorder] Recording error:', event);
      this.reset();
    };

    // Request data every 10 seconds to avoid memory issues
    this.mediaRecorder.start(10000);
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

      // Timeout to prevent hanging if onstop never fires
      const timeout = setTimeout(() => {
        console.warn('[VideoRecorder] Stop timeout, resolving with collected chunks');
        const blob = this.chunks.length > 0
          ? new Blob(this.chunks, { type: 'video/webm' })
          : null;
        this.chunks = [];
        resolve(blob);
      }, 5000);

      this.mediaRecorder.onstop = () => {
        clearTimeout(timeout);
        const blob = new Blob(this.chunks, { type: 'video/webm' });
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
