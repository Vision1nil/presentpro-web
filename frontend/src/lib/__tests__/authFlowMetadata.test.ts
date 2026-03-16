import test from "node:test";
import assert from "node:assert/strict";
import {
  AUTH_FLOW_ORIGINS,
  isValidAuthFlowOrigin,
  type AuthFlowOrigin,
} from "../auth/authFlowMetadata";

test("AUTH_FLOW_ORIGINS contains demo and paid_signup", () => {
  assert.ok(AUTH_FLOW_ORIGINS.includes("demo"));
  assert.ok(AUTH_FLOW_ORIGINS.includes("paid_signup"));
});

test("isValidAuthFlowOrigin accepts known origins", () => {
  assert.equal(isValidAuthFlowOrigin("demo"), true);
  assert.equal(isValidAuthFlowOrigin("paid_signup"), true);
});

test("isValidAuthFlowOrigin rejects unknown strings", () => {
  assert.equal(isValidAuthFlowOrigin("unknown"), false);
  assert.equal(isValidAuthFlowOrigin(""), false);
  assert.equal(isValidAuthFlowOrigin(null), false);
  assert.equal(isValidAuthFlowOrigin(undefined), false);
  assert.equal(isValidAuthFlowOrigin(42), false);
});

test("AUTH_FLOW_ORIGINS is frozen and cannot be mutated", () => {
  assert.throws(() => {
    (AUTH_FLOW_ORIGINS as string[]).push("evil");
  });
});
