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
