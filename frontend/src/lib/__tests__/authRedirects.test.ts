import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { resolvePostAuthPath } from "../auth/resolvePostAuthPath";

const middlewareSource = fs.readFileSync(
  path.join(process.cwd(), "middleware.ts"),
  "utf8"
);
const loginFormSource = fs.readFileSync(
  path.join(process.cwd(), "src/app/login/LoginForm.tsx"),
  "utf8"
);
const demoWizardSource = fs.readFileSync(
  path.join(process.cwd(), "src/app/demo/DemoWizardClient.tsx"),
  "utf8"
);
const demoAuthClientSource = fs.readFileSync(
  path.join(process.cwd(), "src/app/demo/auth/DemoAuthClient.tsx"),
  "utf8"
);
const appLayoutSource = fs.readFileSync(
  path.join(process.cwd(), "src/app/app/layout.tsx"),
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

test("resolvePostAuthPath preserves safe demo routes for unpaid users", () => {
  assert.equal(
    resolvePostAuthPath({
      isPaid: false,
      requestedPath: "/demo/session",
    }),
    "/demo/session"
  );

  assert.equal(
    resolvePostAuthPath({
      isPaid: false,
      requestedPath: "/demo/pricing",
    }),
    "/demo/pricing"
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

test("middleware does not leave an unpaid /app/profile exception in place", () => {
  assert.doesNotMatch(middlewareSource, /pathname !== '\/app\/profile'/);
});

test("login form does not hard-code authenticated users into the paid app", () => {
  assert.doesNotMatch(
    loginFormSource,
    /router\.replace\(next\.startsWith\('\/app'\) \? next : '\/app'\)/
  );
});

test("demo wizard hydrates from client storage after a stable initial render", () => {
  assert.match(
    demoWizardSource,
    /useState<DemoWizardState>\(\(\) => DEFAULT_DEMO_WIZARD_STATE\)/
  );
  assert.match(demoWizardSource, /useEffect\(\(\) => \{\s*setState\(readDemoWizardState\(\)\);/);
});

test("unpaid app redirects resolve to the right demo destination instead of a generic demo root", () => {
  assert.match(
    middlewareSource,
    /function resolveDemoRedirectPath\(status: string \| null \| undefined, expiresAt\?: string \| null\): string/
  );
  assert.match(middlewareSource, /status === "in_progress"/);
  assert.match(middlewareSource, /status === "completed" \|\| status === "expired"/);
  assert.match(
    middlewareSource,
    /new URL\(resolveDemoRedirectPath\(profileDemoStatus, profileDemoExpiresAt\), request\.url\)/
  );
  assert.match(
    appLayoutSource,
    /redirect\(resolveDemoRedirectPath\(\s*profileResponse\.profile\?\.demo_status,\s*profileResponse\.profile\?\.demo_expires_at\s*\)\)/
  );
});

test("demo auth client does not call Supabase browser auth methods directly", () => {
  assert.doesNotMatch(demoAuthClientSource, /\.auth\.signUp\(/);
  assert.doesNotMatch(demoAuthClientSource, /\.auth\.signInWithPassword\(/);
});

test("middleware and app layout normalize expired demo routing using demo_expires_at", () => {
  assert.match(middlewareSource, /demo_expires_at/);
  assert.match(middlewareSource, /Date\.parse\(expiresAt\)/);
  assert.match(appLayoutSource, /demo_expires_at/);
});
