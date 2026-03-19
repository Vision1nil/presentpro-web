import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

function readSource(rel: string) {
  return readFileSync(resolve(process.cwd(), rel), "utf8");
}

const confirmRouteSource = readSource("src/app/auth/confirm/route.ts");
const callbackRouteSource = readSource("src/app/auth/callback/route.ts");
const resetPasswordPageSource = readSource("src/app/reset-password/page.tsx");
const resetPasswordClientSource = readSource("src/app/reset-password/ResetPasswordClient.tsx");
const resetPasswordActionsSource = readSource("src/app/reset-password/actions.ts");
const emptyCallbackBranch =
  confirmRouteSource.match(
    /if \(!tokenHash && !code && !token && !type\) \{([\s\S]*?)\n  \}\n\n  if \(!type && !code\)/
  )?.[1] ?? "";

// --- /auth/confirm route ---
test("auth confirm route exists", () => {
  assert.ok(existsSync(resolve(process.cwd(), "src/app/auth/confirm/route.ts")));
});

test("auth confirm route verifies token_hash via Supabase", () => {
  assert.match(confirmRouteSource, /token_hash/);
  assert.match(confirmRouteSource, /verifyOtp/);
});

test("auth confirm route supports code exchange links", () => {
  assert.match(confirmRouteSource, /exchangeCodeForSession/);
  assert.match(confirmRouteSource, /searchParams\.get\("code"\)/);
});

test("auth confirm route handles code-only links without requiring type", () => {
  assert.match(confirmRouteSource, /if\s*\(code\s*&&\s*!type\)/);
  assert.match(confirmRouteSource, /\/reset-password/);
});

test("auth confirm route reads auth_flow_origin from user metadata", () => {
  assert.match(confirmRouteSource, /auth_flow_origin/);
});

test("auth confirm route uses getPostConfirmationDestination for redirect", () => {
  assert.match(confirmRouteSource, /getPostConfirmationDestination/);
});

test("auth confirm route delegates demo and paid redirects through authEmailRedirects helper", () => {
  // The helper (tested separately) returns /demo/check-email?verified=1 and /verify-email?verified=1
  assert.match(confirmRouteSource, /import.*getPostConfirmationDestination.*authEmailRedirects/);
});

test("auth confirm route redirects recovery type to /reset-password", () => {
  assert.match(confirmRouteSource, /\/reset-password/);
});

test("auth confirm route handles invalid tokens with safe redirect", () => {
  assert.match(confirmRouteSource, /error|invalid|expired/i);
});

test("auth confirm route handles empty post-verify callbacks without invalid_link", () => {
  assert.match(confirmRouteSource, /if \(!tokenHash && !code && !token && !type\)/);
  assert.match(confirmRouteSource, /\/login\?success=email_confirmed/);
});

test("auth confirm route treats param-less recovery landings as password reset continuation", () => {
  assert.match(emptyCallbackBranch, /recovery_sent_at|recovery/i);
  assert.match(emptyCallbackBranch, /\/reset-password/);
});

test("auth confirm route does not send failed signup confirmations back to /login", () => {
  assert.doesNotMatch(confirmRouteSource, /\/login\?error=confirmation_failed/);
});

// --- /auth/callback remains OAuth-only ---
test("auth callback route still handles OAuth code exchange", () => {
  assert.match(callbackRouteSource, /exchangeCodeForSession/);
});

test("auth callback route does not handle token_hash or verifyOtp", () => {
  assert.doesNotMatch(callbackRouteSource, /token_hash/);
  assert.doesNotMatch(callbackRouteSource, /verifyOtp/);
});

// --- /reset-password route ---
test("reset-password page exists and renders client component", () => {
  assert.match(resetPasswordPageSource, /ResetPasswordClient/);
});

test("reset-password page wraps client in Suspense", () => {
  assert.match(resetPasswordPageSource, /Suspense/);
});

test("ResetPasswordClient renders password inputs", () => {
  assert.match(resetPasswordClientSource, /password/i);
});

test("ResetPasswordClient calls updatePassword action", () => {
  assert.match(resetPasswordClientSource, /updatePassword/);
});

test("reset-password actions call supabase updateUser for password", () => {
  assert.match(resetPasswordActionsSource, /updateUser/);
});

test("reset-password actions require recovery JWT before updateUser", () => {
  assert.match(resetPasswordActionsSource, /sessionHasRecoveryAuthentication/);
});

test("reset-password success redirects to /login", () => {
  assert.match(resetPasswordActionsSource, /\/login/);
});
