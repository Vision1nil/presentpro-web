"use client";

import type { RefObject } from "react";
import { QuestionModal } from "@/components/ui/question-modal";
import type { InterviewQuestion } from "@/lib/types/drills";
import type { SessionPhase } from "@/lib/types/practice";
import styles from "./session.module.css";

interface SessionViewProps {
  layoutScope: "app-shell" | "embedded";
  phase: SessionPhase;
  videoRef: RefObject<HTMLVideoElement | null>;
  sessionDisplayLabel: string | null;
  interviewOverlayEyebrow?: string;
  interviewOverlayContext?: string;
  interviewOpeningLine?: string;
  isLoading: boolean;
  isFinalizing: boolean;
  isError: boolean;
  showSession: boolean;
  isInterviewQuestionFlow: boolean;
  currentQuestionIndex: number;
  interviewQuestions: InterviewQuestion[];
  isQuestionModalVisible: boolean;
  isRealTimeMode: boolean;
  isAutoEndEnabled: boolean;
  elapsedSeconds: number;
  remainingSeconds: number;
  targetDuration: number;
  isLastQuestion: boolean;
  formatTime: (seconds: number) => string;
  isPermissionError: (message: string | undefined) => boolean;
  onRetry: () => void;
  onDismissQuestion: () => void;
  onShowQuestion: () => void;
  onEndSession: () => void;
  onNextQuestion: () => void;
}

function LoadingOverlay({ phase }: { phase: SessionPhase }) {
  return (
    <div className={styles.loadingState}>
      <div className={styles.spinner} />
      <div className={styles.loadingText}>
        {phase.type === "idle" ? "Loading session..." : "Initializing camera and AI..."}
      </div>
      <div className={styles.loadingSubtext}>
        Setting up your camera and microphone
      </div>
    </div>
  );
}

function FinalizingOverlay() {
  return (
    <div className={styles.loadingState}>
      <div className={styles.spinner} />
      <div className={styles.loadingText}>Processing your session...</div>
      <div className={styles.loadingSubtext}>
        Saving your practice data and preparing feedback
      </div>
    </div>
  );
}

interface ErrorStateProps {
  message: string | undefined;
  isPermissionError: (message: string | undefined) => boolean;
  onRetry: () => void;
}

function ErrorState({ message, isPermissionError, onRetry }: ErrorStateProps) {
  return (
    <div className={styles.errorState}>
      <div className={styles.errorIcon}>!</div>
      <h2 className={styles.errorTitle}>
        {isPermissionError(message) ? "Camera Access Required" : "Something went wrong"}
      </h2>
      <p className={styles.errorMessage}>{message}</p>
      {isPermissionError(message) && (
        <div className={styles.permissionHelp}>
          <p>To allow camera access:</p>
          <ol>
            <li>Click the camera icon in your browser&apos;s address bar</li>
            <li>Select &quot;Allow&quot; for camera access</li>
            <li>Click &quot;Try Again&quot; below</li>
          </ol>
        </div>
      )}
      <button className={styles.retryBtn} onClick={onRetry}>
        Try Again
      </button>
    </div>
  );
}

interface SessionHeaderProps {
  phaseType: SessionPhase["type"];
  sessionDisplayLabel: string | null;
  isInterviewQuestionFlow: boolean;
  currentQuestionIndex: number;
  interviewQuestionsLength: number;
  isAutoEndEnabled: boolean;
  elapsedSeconds: number;
  remainingSeconds: number;
  targetDuration: number;
  formatTime: (seconds: number) => string;
}

function SessionHeader({
  phaseType,
  sessionDisplayLabel,
  isInterviewQuestionFlow,
  currentQuestionIndex,
  interviewQuestionsLength,
  isAutoEndEnabled,
  elapsedSeconds,
  remainingSeconds,
  targetDuration,
  formatTime,
}: SessionHeaderProps) {
  return (
    <header className={styles.header}>
      <div className={styles.sessionInfo}>
        {phaseType === "countdown" ? (
          <div className={`${styles.statusBadge} ${styles.countdown}`}>
            Get Ready
          </div>
        ) : (
          <div className={`${styles.statusBadge} ${styles.recording}`}>
            <span className={styles.recordDot} />
            Recording
          </div>
        )}
        {sessionDisplayLabel && (
          <span className={styles.topicLabel}>{sessionDisplayLabel}</span>
        )}
      </div>

      <div className={styles.headerRight}>
        {isInterviewQuestionFlow && phaseType === "running" && (
          <span className={styles.questionProgress}>
            Q{currentQuestionIndex + 1} of {interviewQuestionsLength}
          </span>
        )}
        <div className={styles.timer}>
          <span className={styles.timerValue}>
            {formatTime(isAutoEndEnabled ? remainingSeconds : elapsedSeconds)}
          </span>
          {isAutoEndEnabled ? (
            <span className={styles.timerTotal}>/ {formatTime(targetDuration)}</span>
          ) : (
            <span className={styles.timerTotal}>elapsed</span>
          )}
        </div>
      </div>
    </header>
  );
}

interface VideoStageProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  isHidden: boolean;
  countdownRemaining: number | null;
  isInterviewQuestionFlow: boolean;
  isRunning: boolean;
  currentQuestionIndex: number;
  interviewQuestions: InterviewQuestion[];
  isQuestionModalVisible: boolean;
  isRealTimeMode: boolean;
  interviewOverlayEyebrow?: string;
  interviewOverlayContext?: string;
  interviewOpeningLine?: string;
  onDismissQuestion: () => void;
}

function VideoStage({
  videoRef,
  isHidden,
  countdownRemaining,
  isInterviewQuestionFlow,
  isRunning,
  currentQuestionIndex,
  interviewQuestions,
  isQuestionModalVisible,
  isRealTimeMode,
  interviewOverlayEyebrow,
  interviewOverlayContext,
  interviewOpeningLine,
  onDismissQuestion,
}: VideoStageProps) {
  return (
    <div
      className={styles.videoContainer}
      style={isHidden ? { position: "absolute", opacity: 0, pointerEvents: "none" } : undefined}
    >
      <video
        ref={videoRef}
        className={styles.video}
        autoPlay
        playsInline
        muted
      />

      {countdownRemaining !== null && (
        <div className={styles.countdownOverlay}>
          <div key={countdownRemaining} className={styles.countdownNumber}>
            {countdownRemaining}
          </div>
          <div className={styles.countdownLabel}>Starting soon...</div>
        </div>
      )}

      {isInterviewQuestionFlow && isRunning && currentQuestionIndex < interviewQuestions.length && (
        <QuestionModal
          question={interviewQuestions[currentQuestionIndex].text}
          isVisible={isQuestionModalVisible}
          onDismiss={onDismissQuestion}
          autoHideDuration={isRealTimeMode ? undefined : 10}
          eyebrow={interviewOverlayEyebrow}
          context={interviewOverlayContext}
          openingLine={currentQuestionIndex === 0 ? interviewOpeningLine : undefined}
        />
      )}
    </div>
  );
}

interface SessionControlsProps {
  isInterviewQuestionFlow: boolean;
  isRunning: boolean;
  isLastQuestion: boolean;
  onShowQuestion: () => void;
  onEndSession: () => void;
  onNextQuestion: () => void;
}

function SessionControls({
  isInterviewQuestionFlow,
  isRunning,
  isLastQuestion,
  onShowQuestion,
  onEndSession,
  onNextQuestion,
}: SessionControlsProps) {
  return (
    <div className={styles.controls}>
      {isInterviewQuestionFlow && isRunning && (
        <button
          className={styles.showQuestionBtn}
          onClick={onShowQuestion}
        >
          Show Question
        </button>
      )}

      <button
        className={styles.endBtn}
        onClick={onEndSession}
        disabled={!isRunning}
      >
        End Session
      </button>

      {isInterviewQuestionFlow && isRunning && (
        <button
          className={styles.nextQuestionBtn}
          onClick={onNextQuestion}
          disabled={isLastQuestion}
        >
          {isLastQuestion ? "Final Question" : "Next Question \u2192"}
        </button>
      )}
    </div>
  );
}

export function SessionView({
  layoutScope,
  phase,
  videoRef,
  sessionDisplayLabel,
  interviewOverlayEyebrow,
  interviewOverlayContext,
  interviewOpeningLine,
  isLoading,
  isFinalizing,
  isError,
  showSession,
  isInterviewQuestionFlow,
  currentQuestionIndex,
  interviewQuestions,
  isQuestionModalVisible,
  isRealTimeMode,
  isAutoEndEnabled,
  elapsedSeconds,
  remainingSeconds,
  targetDuration,
  isLastQuestion,
  formatTime,
  isPermissionError,
  onRetry,
  onDismissQuestion,
  onShowQuestion,
  onEndSession,
  onNextQuestion,
}: SessionViewProps) {
  const errorMessage = phase.type === "error" ? phase.message : undefined;
  const countdownRemaining = phase.type === "countdown" ? phase.remaining : null;
  const isRunning = phase.type === "running";

  return (
    <div className={`${styles.container} ${layoutScope === "embedded" ? styles.embeddedContainer : ""}`}>
      {isLoading && <LoadingOverlay phase={phase} />}

      {isFinalizing && <FinalizingOverlay />}

      {isError && (
        <ErrorState
          message={errorMessage}
          isPermissionError={isPermissionError}
          onRetry={onRetry}
        />
      )}

      {showSession && (
        <SessionHeader
          phaseType={phase.type}
          sessionDisplayLabel={sessionDisplayLabel}
          isInterviewQuestionFlow={isInterviewQuestionFlow}
          currentQuestionIndex={currentQuestionIndex}
          interviewQuestionsLength={interviewQuestions.length}
          isAutoEndEnabled={isAutoEndEnabled}
          elapsedSeconds={elapsedSeconds}
          remainingSeconds={remainingSeconds}
          targetDuration={targetDuration}
          formatTime={formatTime}
        />
      )}

      <VideoStage
        videoRef={videoRef}
        isHidden={isLoading || isError || isFinalizing}
        countdownRemaining={countdownRemaining}
        isInterviewQuestionFlow={isInterviewQuestionFlow}
        isRunning={isRunning}
        currentQuestionIndex={currentQuestionIndex}
        interviewQuestions={interviewQuestions}
        isQuestionModalVisible={isQuestionModalVisible}
        isRealTimeMode={isRealTimeMode}
        interviewOverlayEyebrow={interviewOverlayEyebrow}
        interviewOverlayContext={interviewOverlayContext}
        interviewOpeningLine={interviewOpeningLine}
        onDismissQuestion={onDismissQuestion}
      />

      {showSession && (
        <SessionControls
          isInterviewQuestionFlow={isInterviewQuestionFlow}
          isRunning={isRunning}
          isLastQuestion={isLastQuestion}
          onShowQuestion={onShowQuestion}
          onEndSession={onEndSession}
          onNextQuestion={onNextQuestion}
        />
      )}
    </div>
  );
}
