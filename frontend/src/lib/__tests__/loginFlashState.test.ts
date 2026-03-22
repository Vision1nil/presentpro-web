import test from "node:test";
import assert from "node:assert/strict";
import {
  EXPIRED_CONFIRMATION_LINK_MESSAGE,
  resolveLoginFlashState,
} from "../auth/loginFlashState.js";

test("expired auth hash overrides stale email confirmation success", () => {
  const state = resolveLoginFlashState(
    new URLSearchParams("success=email_confirmed"),
    "#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired&sb="
  );

  assert.equal(state.error, EXPIRED_CONFIRMATION_LINK_MESSAGE);
  assert.equal(state.success, null);
  assert.equal(state.defaultNextPath, "/demo");
});

test("email confirmation success keeps the demo review default without a hash error", () => {
  const state = resolveLoginFlashState(
    new URLSearchParams("success=email_confirmed")
  );

  assert.equal(state.error, null);
  assert.equal(state.success, "Your email is confirmed now. Login to start!");
  assert.equal(state.defaultNextPath, "/demo/review");
});

test("invalid login links map to the expired confirmation message", () => {
  const state = resolveLoginFlashState(new URLSearchParams("error=invalid_link"));

  assert.equal(state.error, EXPIRED_CONFIRMATION_LINK_MESSAGE);
  assert.equal(state.success, null);
});
