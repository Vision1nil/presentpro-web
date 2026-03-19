import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(rel: string) {
  return readFileSync(resolve(process.cwd(), rel), "utf8");
}

const actionsSource = readSource("src/app/demo/auth/actions.ts");
const clientSource = readSource("src/app/demo/auth/DemoAuthClient.tsx");
const rateLimitSource = readSource("src/lib/utils/rateLimit.ts");
const allDemoAuthSource = actionsSource + "\n" + clientSource;

// --- demo signup delegates to backend (demo-signup) which sets auth_flow_origin: "demo" ---
test("demo signup action uses signupDemoUser which delegates to backend", () => {
  assert.match(actionsSource, /signupDemoUser/);
});

// --- demo signup stores pending email state and redirects to /demo/check-email ---
test("demo signup flow saves pending demo email state", () => {
  assert.match(clientSource, /savePendingDemoEmailState/);
});

test("demo signup flow redirects to /demo/check-email on new signup", () => {
  assert.match(clientSource, /\/demo\/check-email/);
});

test("demo auth client defaults wizard signup return path to /demo/review", () => {
  assert.match(clientSource, /\/demo\/review/);
});

// --- server action returns pendingEmail for the client to handle ---
test("demo signup action returns pendingEmail for the client to handle", () => {
  assert.match(actionsSource, /pendingEmail/);
});

// --- demo signup does NOT auto-sign-in unverified users ---
test("demo signup action does not call signInWithPassword after new signUp", () => {
  const lines = actionsSource.split("\n");
  let signInCalls = 0;
  for (const line of lines) {
    if (line.includes("signInWithPassword")) signInCalls++;
  }
  assert.ok(signInCalls <= 1, `Expected at most 1 signInWithPassword call, found ${signInCalls}`);
});

// --- existing-account handling stays generic ---
test("demo signup existing-account branch does not expose email confirmation state", () => {
  assert.doesNotMatch(actionsSource, /email_confirmed|is_confirmed|confirmed_at/);
});

test("demo signup existing-account branch offers reset path", () => {
  assert.match(actionsSource, /reset|forgot|try again/i);
});

// --- Google auth remains available ---
test("DemoAuthClient still renders GoogleOAuthButton", () => {
  assert.match(clientSource, /GoogleOAuthButton/);
});

test("DemoAuthClient does not gate Google button behind confirmation logic", () => {
  assert.doesNotMatch(clientSource, /emailConfirmed.*GoogleOAuthButton|GoogleOAuthButton.*emailConfirmed/);
});

// --- forgot-password link present on demo auth ---
test("DemoAuthClient includes a forgot-password link", () => {
  assert.match(clientSource, /forgot-password/);
});

// --- rate limit configs exist for resend and reset ---
test("rate limit module exports RESEND_CONFIRMATION_RATE_LIMIT", () => {
  assert.match(rateLimitSource, /RESEND_CONFIRMATION_RATE_LIMIT/);
});

test("rate limit module exports FORGOT_PASSWORD_RATE_LIMIT", () => {
  assert.match(rateLimitSource, /FORGOT_PASSWORD_RATE_LIMIT/);
});

// --- demo signup delegates to backend which creates user and sends confirmation ---
test("demo signup does not call signUp directly (backend handles user creation)", () => {
  assert.doesNotMatch(actionsSource, /\.auth\.signUp\(/);
});

test("demo signup source does not include localhost debug beacons", () => {
  assert.doesNotMatch(actionsSource, /127\.0\.0\.1:7504|X-Debug-Session-Id|ingest\/8ce5d383/);
});
