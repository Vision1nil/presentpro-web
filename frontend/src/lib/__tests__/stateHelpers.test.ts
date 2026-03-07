import test from "node:test";
import assert from "node:assert/strict";
import {
  resolveBootstrapAuthUserId,
  shouldApplyBootstrapAuthSnapshot,
} from "../authBoundarySync.js";
import {
  COACH_NOTE_PERSISTENCE_ERROR,
  COACH_NOTE_SAVE_VERIFICATION_ERROR,
  resolveCoachSaveResult,
} from "../coachNotePersistence.js";
import {
  MAX_COMPLETE_VIDEO_LINK_RECOVERY_ATTEMPTS,
  MAX_PENDING_VIDEO_STATUS_REFRESH_FAILURE_ATTEMPTS,
  resolveNextCompleteVideoMissingUrlAttemptsAfterRefreshFailure,
  resolveNextCompleteVideoMissingUrlAttempts,
  resolveNextPendingVideoRefreshFailureAttemptsAfterRefreshFailure,
  shouldUseSessionSplitLayout,
  shouldStartVideoPollingRequest,
  shouldContinueVideoPolling,
} from "../sessionVideoPolling.js";

test("shouldApplyBootstrapAuthSnapshot ignores stale bootstrap results after a newer auth event", () => {
  assert.equal(
    shouldApplyBootstrapAuthSnapshot({
      active: true,
      bootstrapVersion: 0,
      currentVersion: 1,
    }),
    false
  );
});

test("resolveBootstrapAuthUserId prefers the locally known session user when bootstrap getUser is null", () => {
  assert.equal(
    resolveBootstrapAuthUserId({
      bootstrapUserId: null,
      sessionUserId: "user-123",
    }),
    "user-123"
  );
});

test("resolveCoachSaveResult returns an error state when the conversation has no saved note id", () => {
  assert.deepEqual(
    resolveCoachSaveResult({
      noteId: null,
      notes: "Generated notes",
      date: "2026-03-06T00:00:00.000Z",
    }),
    {
      status: "error",
      message: COACH_NOTE_PERSISTENCE_ERROR,
    }
  );
});

test("the save verification error message is available for fetch failures", () => {
  assert.match(COACH_NOTE_SAVE_VERIFICATION_ERROR, /could not confirm/i);
});

test("shouldContinueVideoPolling stops once the complete-without-url retry budget is exhausted", () => {
  assert.equal(
    shouldContinueVideoPolling({
      videoStatus: "complete",
      videoUrl: null,
      completeMissingUrlAttempts: MAX_COMPLETE_VIDEO_LINK_RECOVERY_ATTEMPTS,
      pendingRefreshFailureAttempts: 0,
    }),
    false
  );
});

test("shouldContinueVideoPolling stops once pending-video refresh failures hit the retry cap", () => {
  assert.equal(
    shouldContinueVideoPolling({
      videoStatus: "pending",
      videoUrl: null,
      completeMissingUrlAttempts: 0,
      pendingRefreshFailureAttempts: MAX_PENDING_VIDEO_STATUS_REFRESH_FAILURE_ATTEMPTS,
    }),
    false
  );
});

test("resolveNextCompleteVideoMissingUrlAttempts increments only for complete videos without a URL", () => {
  assert.equal(
    resolveNextCompleteVideoMissingUrlAttempts({
      previousAttempts: 2,
      videoStatus: "complete",
      videoUrl: null,
      incrementForMissingCompleteUrl: true,
    }),
    3
  );

  assert.equal(
    resolveNextCompleteVideoMissingUrlAttempts({
      previousAttempts: 2,
      videoStatus: "pending",
      videoUrl: null,
      incrementForMissingCompleteUrl: true,
    }),
    0
  );
});

test("resolveNextCompleteVideoMissingUrlAttemptsAfterRefreshFailure counts failed refreshes for complete videos missing a URL", () => {
  assert.equal(
    resolveNextCompleteVideoMissingUrlAttemptsAfterRefreshFailure({
      previousAttempts: 2,
      videoStatus: "complete",
      videoUrl: null,
    }),
    3
  );
});

test("resolveNextPendingVideoRefreshFailureAttemptsAfterRefreshFailure counts failed refreshes for pending videos", () => {
  assert.equal(
    resolveNextPendingVideoRefreshFailureAttemptsAfterRefreshFailure({
      previousAttempts: 2,
      videoStatus: "pending",
    }),
    3
  );
});

test("shouldStartVideoPollingRequest blocks overlapping poll requests", () => {
  assert.equal(
    shouldStartVideoPollingRequest({
      requestInFlight: true,
    }),
    false
  );
});

test("shouldUseSessionSplitLayout only enables the split layout when a playable video URL exists", () => {
  assert.equal(
    shouldUseSessionSplitLayout({
      videoStatus: "pending",
      videoUrl: null,
    }),
    false
  );

  assert.equal(
    shouldUseSessionSplitLayout({
      videoStatus: "complete",
      videoUrl: null,
    }),
    false
  );

  assert.equal(
    shouldUseSessionSplitLayout({
      videoStatus: "none",
      videoUrl: "https://example.com/video.webm",
    }),
    true
  );

  assert.equal(
    shouldUseSessionSplitLayout({
      videoStatus: "none",
      videoUrl: null,
    }),
    false
  );
});
