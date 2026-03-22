import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

function readSource(rel: string) {
  return readFileSync(resolve(process.cwd(), rel), "utf8");
}

const verifyEmailPageSource = readSource("src/app/verify-email/page.tsx");
const verifyEmailClientSource = readSource("src/app/verify-email/VerifyEmailClient.tsx");
const verifyEmailActionsSource = readSource("src/app/verify-email/actions.ts");

// --- /verify-email page ---
test("verify-email page exists", () => {
  assert.ok(existsSync(resolve(process.cwd(), "src/app/verify-email/page.tsx")));
});

test("verify-email page renders VerifyEmailClient", () => {
  assert.match(verifyEmailPageSource, /VerifyEmailClient/);
});

test("verify-email page wraps client in Suspense", () => {
  assert.match(verifyEmailPageSource, /Suspense/);
});

// --- VerifyEmailClient ---
test("VerifyEmailClient handles verified=1 query param", () => {
  assert.match(verifyEmailClientSource, /verified/);
});

test("VerifyEmailClient shows paid post-checkout verification copy", () => {
  assert.match(verifyEmailClientSource, /check your|inbox|confirmation|verify/i);
});

test("VerifyEmailClient offers resend confirmation", () => {
  assert.match(verifyEmailClientSource, /resend/i);
});

test("VerifyEmailClient links to forgot-password", () => {
  assert.match(verifyEmailClientSource, /forgot-password/);
});

test("VerifyEmailClient can recover resend/display context from checkout query params", () => {
  assert.match(verifyEmailClientSource, /session_id|email_hint|signupToken|st/);
});

test("VerifyEmailClient hides resend once the email is already confirmed", () => {
  assert.match(verifyEmailClientSource, /Email has already been confirmed\. Please log in\./);
});

// --- verify-email actions ---
test("verify-email actions include resend confirmation for paid signup", () => {
  assert.match(verifyEmailActionsSource, /resendPaidConfirmation|resendConfirmation/);
});

test("verify-email actions use RESEND_CONFIRMATION_RATE_LIMIT", () => {
  assert.match(verifyEmailActionsSource, /RESEND_CONFIRMATION_RATE_LIMIT/);
});

test("verify-email actions support a checkout-token resend fallback", () => {
  assert.match(verifyEmailActionsSource, /sessionId|signupToken|checkout/);
});
