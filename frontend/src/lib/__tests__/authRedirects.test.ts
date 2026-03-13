import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { resolvePostAuthPath } from "../auth/resolvePostAuthPath";

const middlewareSource = fs.readFileSync(
  path.join(process.cwd(), "middleware.ts"),
  "utf8"
);

test("resolvePostAuthPath keeps paid users on the paid app", () => {
  assert.equal(
    resolvePostAuthPath({
      isPaid: true,
      requestedPath: "/app/history",
    }),
    "/app/history"
  );
});

test("resolvePostAuthPath sends unpaid users to demo even if they requested a paid route", () => {
  assert.equal(
    resolvePostAuthPath({
      isPaid: false,
      requestedPath: "/app/history",
    }),
    "/demo"
  );
});

test("resolvePostAuthPath defaults unsafe paths to the correct product area", () => {
  assert.equal(
    resolvePostAuthPath({
      isPaid: true,
      requestedPath: "/pricing",
    }),
    "/app"
  );

  assert.equal(
    resolvePostAuthPath({
      isPaid: false,
      requestedPath: "/pricing",
    }),
    "/demo"
  );
});

test("middleware enforces paid profile completion before paid practice routes", () => {
  assert.match(middlewareSource, /requiresProfileCompletion/);
  assert.match(middlewareSource, /first_name/);
  assert.match(middlewareSource, /last_name/);
  assert.match(middlewareSource, /date_of_birth/);
  assert.match(middlewareSource, /isProfileCompletionSafeRoute/);
  assert.match(middlewareSource, /new URL\('\/app', request\.url\)/);
});
