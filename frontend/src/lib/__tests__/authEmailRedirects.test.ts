import test from "node:test";
import assert from "node:assert/strict";
import {
  getConfirmationRedirectUrl,
  getRecoveryRedirectUrl,
  getPostConfirmationDestination,
} from "../auth/authEmailRedirects";

test("getConfirmationRedirectUrl builds a URL pointing to /auth/confirm", () => {
  const url = getConfirmationRedirectUrl("http://localhost:3000");
  assert.match(url, /\/auth\/confirm/);
  assert.ok(url.startsWith("http://localhost:3000"));
});

test("getRecoveryRedirectUrl builds a URL pointing to /reset-password", () => {
  const url = getRecoveryRedirectUrl("http://localhost:3000");
  assert.match(url, /\/reset-password/);
  assert.ok(url.startsWith("http://localhost:3000"));
});

test("getPostConfirmationDestination routes demo origin to /demo/check-email?verified=1", () => {
  const dest = getPostConfirmationDestination("demo");
  assert.equal(dest, "/demo/check-email?verified=1");
});

test("getPostConfirmationDestination routes paid_signup origin to /verify-email?verified=1", () => {
  const dest = getPostConfirmationDestination("paid_signup");
  assert.equal(dest, "/verify-email?verified=1");
});

test("getPostConfirmationDestination falls back to /login for unknown origin", () => {
  const dest = getPostConfirmationDestination("unknown");
  assert.equal(dest, "/login?error=confirmation_failed");
  const dest2 = getPostConfirmationDestination(undefined);
  assert.equal(dest2, "/login?error=confirmation_failed");
  const dest3 = getPostConfirmationDestination(null);
  assert.equal(dest3, "/login?error=confirmation_failed");
});
