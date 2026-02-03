/**
 * Services barrel export
 */

export { CameraServiceImpl, getCameraService, CameraServiceImpl as CameraService } from './CameraService';
export type { CameraPermissionState, CameraServiceOptions } from './CameraService';

export { SpeechServiceImpl, getSpeechService, resetSpeechService, SpeechServiceImpl as SpeechService } from './SpeechService';

export { SessionRecorderImpl, getSessionRecorder, resetSessionRecorder, SessionRecorderImpl as SessionRecorder } from './SessionRecorder';

export { VideoRecorderService } from './VideoRecorderService';
