import test from "node:test";
import assert from "node:assert/strict";
import {
  resolveDemoLifecyclePageRedirect,
  resolveDemoRedirectPath,
} from "../demo/demoLifecycleRoute.js";

test("resolveDemoRedirectPath keeps eligible demos on the setup flow", () => {
  assert.equal(resolveDemoRedirectPath("eligible", null), "/demo");
});

test("resolveDemoLifecyclePageRedirect keeps eligible users on the review page", () => {
  assert.equal(
    resolveDemoLifecyclePageRedirect({
      pathname: "/demo/review",
      status: "eligible",
      expiresAt: null,
    }),
    null
  );
});

test("resolveDemoLifecyclePageRedirect sends in-progress demos from review to session", () => {
  assert.equal(
    resolveDemoLifecyclePageRedirect({
      pathname: "/demo/review",
      status: "in_progress",
      expiresAt: null,
    }),
    "/demo/session"
  );
});

test("resolveDemoLifecyclePageRedirect sends completed demos from review to results", () => {
  assert.equal(
    resolveDemoLifecyclePageRedirect({
      pathname: "/demo/review",
      status: "completed",
      expiresAt: null,
    }),
    "/demo/results"
  );
});
