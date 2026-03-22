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
const wizardStorageSource = readSource("src/lib/demo/wizardStorage.ts");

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

test("resend action surfaces invalid or expired resend tokens", () => {
  assert.match(checkEmailActionsSource, /INVALID_OR_EXPIRED_TOKEN_ERROR/);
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

// --- verified=1 bridges into the dedicated review route ---
test("DemoCheckEmailClient handles verified=1 by routing into /demo/review when confirmed", () => {
  assert.match(checkEmailClientSource, /verified/);
  assert.match(checkEmailClientSource, /\/demo\/review/);
  assert.match(checkEmailClientSource, /email_confirmed_at|confirmed_at/);
});

test("DemoCheckEmailClient hides resend and sends confirmed users to login when email is already confirmed", () => {
  assert.match(checkEmailClientSource, /Email has already been confirmed\. Please log in\./);
  assert.match(checkEmailClientSource, /Go to sign in/);
});

test("wizard storage exposes a null-returning read path for optional restore guards", () => {
  assert.match(wizardStorageSource, /readOptionalDemoWizardState/);
});

// --- page uses Suspense ---
test("check-email page wraps client in Suspense", () => {
  assert.match(checkEmailPageSource, /Suspense/);
});

// --- CSS module exists ---
test("check-email CSS module exists", () => {
  assert.ok(existsSync(resolve(process.cwd(), "src/app/demo/check-email/check-email.module.css")));
});

test("check-email source does not include localhost debug beacons", () => {
  assert.doesNotMatch(checkEmailClientSource, /127\.0\.0\.1:7504|X-Debug-Session-Id|ingest\/8ce5d383/);
});
