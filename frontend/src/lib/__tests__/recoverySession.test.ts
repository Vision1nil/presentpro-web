import test from "node:test";
import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { sessionHasRecoveryAuthentication } from "../auth/recoverySession";

function b64urlPayload(obj: object) {
  return Buffer.from(JSON.stringify(obj)).toString("base64url");
}

function tokenWithPayload(payload: object) {
  return `e.${b64urlPayload(payload)}.s`;
}

test("sessionHasRecoveryAuthentication is true when amr contains recovery object", () => {
  const token = tokenWithPayload({ amr: [{ method: "recovery", timestamp: 1 }] });
  assert.equal(sessionHasRecoveryAuthentication(token), true);
});

test("sessionHasRecoveryAuthentication is true when amr contains recovery string", () => {
  const token = tokenWithPayload({ amr: ["password", "recovery"] });
  assert.equal(sessionHasRecoveryAuthentication(token), true);
});

test("sessionHasRecoveryAuthentication is false for password-only amr", () => {
  const token = tokenWithPayload({ amr: [{ method: "password", timestamp: 1 }] });
  assert.equal(sessionHasRecoveryAuthentication(token), false);
});

test("sessionHasRecoveryAuthentication is false for missing amr", () => {
  const token = tokenWithPayload({ sub: "x" });
  assert.equal(sessionHasRecoveryAuthentication(token), false);
});
