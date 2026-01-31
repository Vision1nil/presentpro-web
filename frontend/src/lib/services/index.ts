/**
 * Services barrel export
 */

export { CameraServiceImpl, getCameraService, CameraServiceImpl as CameraService } from './CameraService';
export type { CameraPermissionState, CameraServiceOptions } from './CameraService';

export { VisionServiceImpl, getVisionService, VisionServiceImpl as VisionService } from './VisionService';

export { SpeechServiceImpl, getSpeechService, SpeechServiceImpl as SpeechService } from './SpeechService';

export { SessionRecorderImpl, getSessionRecorder, SessionRecorderImpl as SessionRecorder } from './SessionRecorder';

export { PoseSmoother, createBodyPose } from './PoseSmoother';
