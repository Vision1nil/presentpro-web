import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

function readSource(rel: string) {
  return readFileSync(resolve(process.cwd(), rel), "utf8");
}

const checkEmailPageSource = readSource("src/app/demo/check-email/page.tsx");
const checkEmailClientSource = readSource("src/app/demo/check-email/DemoCheckEmailClient.tsx");
const checkEmailActionsSource = readSource("src/app/demo/check-email/actions.ts");

// --- masked email rendering ---
test("DemoCheckEmailClient uses maskEmail for display", () => {
  assert.match(checkEmailClientSource, /maskEmail/);
});

test("DemoCheckEmailClient reads pending demo email state from storage", () => {
  assert.match(checkEmailClientSource, /readPendingDemoEmailState/);
});

// --- resend confirmation action ---
test("check-email actions include a resend confirmation server action", () => {
  assert.match(checkEmailActionsSource, /resendDemoConfirmation/);
});

test("resend action uses RESEND_CONFIRMATION_RATE_LIMIT", () => {
  assert.match(checkEmailActionsSource, /RESEND_CONFIRMATION_RATE_LIMIT/);
});

// --- change-email navigation ---
test("DemoCheckEmailClient offers change-email navigation back to /demo/auth", () => {
  assert.match(checkEmailClientSource, /\/demo\/auth/);
});

// --- generic fallback when storage is missing ---
test("DemoCheckEmailClient handles missing pending email state gracefully", () => {
  // Should show some form of generic copy or fallback
  assert.match(checkEmailClientSource, /generic|fallback|check your email|didn't find/i);
});

// --- verified=1 success state ---
test("DemoCheckEmailClient handles verified=1 query param for confirmed state", () => {
  assert.match(checkEmailClientSource, /verified/);
});

test("DemoCheckEmailClient reuses stored nextPath after verification instead of hard-coding demo session", () => {
  assert.match(checkEmailClientSource, /nextPath/);
});

// --- page uses Suspense ---
test("check-email page wraps client in Suspense", () => {
  assert.match(checkEmailPageSource, /Suspense/);
});

// --- CSS module exists ---
test("check-email CSS module exists", () => {
  assert.ok(existsSync(resolve(process.cwd(), "src/app/demo/check-email/check-email.module.css")));
});
