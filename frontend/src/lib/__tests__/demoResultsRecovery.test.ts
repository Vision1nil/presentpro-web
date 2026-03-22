import test from "node:test";
import assert from "node:assert/strict";
import type { CompletedSessionContext } from "../types/practice.js";
import { resolveDemoResultsRecovery } from "../demo/demoResultsRecovery.js";

function buildCompletedSession(
  overrides: Partial<CompletedSessionContext> = {}
): CompletedSessionContext {
  return {
    sessionId: "local-demo-session",
    draftId: "draft-123",
    actualDurationSeconds: 300,
    targetDurationSeconds: 300,
    completedAt: Date.now(),
    origin: "demo",
    ...overrides,
  };
}

test("resolveDemoResultsRecovery prefers the explicit sessionId query parameter", () => {
  assert.deepEqual(
    resolveDemoResultsRecovery({
      localSession: buildCompletedSession({ sessionId: "old-local-session" }),
      sessionIdParam: "query-session",
      demoSessionId: "backend-session",
    }),
    {
      targetSessionId: "query-session",
      shouldHydrateFromServer: true,
    }
  );
});

test("resolveDemoResultsRecovery rehydrates from the backend when the local demo session is stale", () => {
  assert.deepEqual(
    resolveDemoResultsRecovery({
      localSession: buildCompletedSession({ sessionId: "stale-local-session" }),
      sessionIdParam: null,
      demoSessionId: "backend-session",
    }),
    {
      targetSessionId: "backend-session",
      shouldHydrateFromServer: true,
    }
  );
});

test("resolveDemoResultsRecovery keeps the local demo session when it already matches the backend record", () => {
  assert.deepEqual(
    resolveDemoResultsRecovery({
      localSession: buildCompletedSession({ sessionId: "backend-session" }),
      sessionIdParam: null,
      demoSessionId: "backend-session",
    }),
    {
      targetSessionId: "backend-session",
      shouldHydrateFromServer: false,
    }
  );
});

test("resolveDemoResultsRecovery falls back to the local demo session when backend state is unavailable", () => {
  assert.deepEqual(
    resolveDemoResultsRecovery({
      localSession: buildCompletedSession({ sessionId: "local-demo-session" }),
      sessionIdParam: null,
      demoSessionId: null,
    }),
    {
      targetSessionId: "local-demo-session",
      shouldHydrateFromServer: false,
    }
  );
});
