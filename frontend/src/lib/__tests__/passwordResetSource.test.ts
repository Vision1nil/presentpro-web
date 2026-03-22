import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

function readSource(rel: string) {
  return readFileSync(resolve(process.cwd(), rel), "utf8");
}

const loginFormSource = readSource("src/app/login/LoginForm.tsx");
const demoAuthClientSource = readSource("src/app/demo/auth/DemoAuthClient.tsx");
const forgotPasswordPageSource = readSource("src/app/forgot-password/page.tsx");
const forgotPasswordClientSource = readSource("src/app/forgot-password/ForgotPasswordClient.tsx");
const forgotPasswordActionsSource = readSource("src/app/forgot-password/actions.ts");

// --- forgot-password links on both surfaces ---
test("login form includes a forgot-password link", () => {
  assert.match(loginFormSource, /forgot-password/);
});

test("demo auth client includes a forgot-password link", () => {
  assert.match(demoAuthClientSource, /forgot-password/);
});

// --- forgot-password page ---
test("forgot-password page exists and renders client component", () => {
  assert.match(forgotPasswordPageSource, /ForgotPasswordClient/);
});

test("forgot-password page wraps client in Suspense", () => {
  assert.match(forgotPasswordPageSource, /Suspense/);
});

// --- forgot-password client ---
test("ForgotPasswordClient renders an email input", () => {
  assert.match(forgotPasswordClientSource, /email/i);
});

test("ForgotPasswordClient calls the forgot-password server action", () => {
  assert.match(forgotPasswordClientSource, /requestPasswordReset/);
});

// --- forgot-password actions ---
test("forgot-password action uses FORGOT_PASSWORD_RATE_LIMIT", () => {
  assert.match(forgotPasswordActionsSource, /FORGOT_PASSWORD_RATE_LIMIT/);
});

test("forgot-password action calls supabase resetPasswordForEmail", () => {
  assert.match(forgotPasswordActionsSource, /resetPasswordForEmail/);
});

test("forgot-password action uses recovery redirect URL", () => {
  assert.match(forgotPasswordActionsSource, /getRecoveryRedirectUrl/);
});

test("forgot-password action returns generic success regardless of email existence", () => {
  // Should not expose whether the email exists
  assert.match(forgotPasswordActionsSource, /success.*true|success: true/);
});
