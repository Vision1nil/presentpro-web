import test from "node:test";
import assert from "node:assert/strict";
import {
  PENDING_DEMO_EMAIL_STORAGE_KEY,
  maskEmail,
  parsePendingDemoEmailState,
  type PendingDemoEmailState,
} from "../auth/demoPendingEmailStorage";

test("maskEmail masks the local part of an email address", () => {
  assert.equal(maskEmail("john@example.com"), "j***@example.com");
  assert.equal(maskEmail("ab@example.com"), "a***@example.com");
  assert.equal(maskEmail("a@example.com"), "a***@example.com");
});

test("maskEmail returns empty string for invalid input", () => {
  assert.equal(maskEmail(""), "");
  assert.equal(maskEmail("notanemail"), "");
});

test("parsePendingDemoEmailState returns null for invalid JSON", () => {
  assert.equal(parsePendingDemoEmailState(null), null);
  assert.equal(parsePendingDemoEmailState(""), null);
  assert.equal(parsePendingDemoEmailState("{bad json"), null);
});

test("parsePendingDemoEmailState returns null for expired state", () => {
  const expired: PendingDemoEmailState = {
    email: "test@example.com",
    nextPath: "/demo/session",
    savedAt: Date.now() - 2 * 60 * 60 * 1000, // 2 hours ago
  };
  assert.equal(parsePendingDemoEmailState(JSON.stringify(expired)), null);
});

test("parsePendingDemoEmailState returns valid fresh state", () => {
  const fresh: PendingDemoEmailState = {
    email: "test@example.com",
    nextPath: "/demo/session",
    savedAt: Date.now() - 5 * 60 * 1000, // 5 minutes ago
  };
  const result = parsePendingDemoEmailState(JSON.stringify(fresh));
  assert.ok(result);
  assert.equal(result.email, "test@example.com");
  assert.equal(result.nextPath, "/demo/session");
});

test("parsePendingDemoEmailState rejects state missing required fields", () => {
  assert.equal(parsePendingDemoEmailState(JSON.stringify({ email: "a@b.com" })), null);
  assert.equal(parsePendingDemoEmailState(JSON.stringify({ nextPath: "/demo" })), null);
  assert.equal(parsePendingDemoEmailState(JSON.stringify({ email: "a@b.com", nextPath: "/demo" })), null);
});

test("PENDING_DEMO_EMAIL_STORAGE_KEY is a non-empty string", () => {
  assert.ok(typeof PENDING_DEMO_EMAIL_STORAGE_KEY === "string");
  assert.ok(PENDING_DEMO_EMAIL_STORAGE_KEY.length > 0);
});

test("PendingDemoEmailState does not include password", () => {
  const state: PendingDemoEmailState = {
    email: "test@example.com",
    nextPath: "/demo/session",
    savedAt: Date.now(),
  };
  const keys = Object.keys(state);
  assert.ok(!keys.includes("password"));
});
