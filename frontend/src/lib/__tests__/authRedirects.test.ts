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
const loginActionsSource = fs.readFileSync(
  path.join(process.cwd(), "src/app/login/actions.ts"),
  "utf8"
);
const demoLifecycleRouteSource = fs.readFileSync(
  path.join(process.cwd(), "src/lib/demo/demoLifecycleRoute.ts"),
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

test("resolvePostAuthPath sends unpaid users to pricing even if they requested a paid route", () => {
  assert.equal(
    resolvePostAuthPath({
      isPaid: false,
      requestedPath: "/app/history",
    }),
    "/pricing"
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
      requestedPath: "/demo/review",
    }),
    "/demo/review"
  );

  assert.equal(
    resolvePostAuthPath({
      isPaid: false,
      requestedPath: "/demo/pricing",
    }),
    "/demo/pricing"
  );
});

test("resolvePostAuthPath preserves safe pricing routes for unpaid users", () => {
  assert.equal(
    resolvePostAuthPath({
      isPaid: false,
      requestedPath: "/pricing?plan=base_monthly&autostart=1",
    }),
    "/pricing?plan=base_monthly&autostart=1"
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
    "/pricing"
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

test("login form self-heals signed-in users with a browser auth check and shared redirect rules", () => {
  assert.match(loginFormSource, /useRouter/);
  assert.match(loginFormSource, /getSupabaseBrowserClient/);
  assert.match(loginFormSource, /supabase\.auth\.getUser\(\)/);
  assert.match(loginFormSource, /getBillingStatus\(\)/);
  assert.match(loginFormSource, /resolvePostAuthPath\(/);
  assert.match(loginFormSource, /router\.replace\(/);
});

test("login form resolves post-confirmation messaging and next-path defaults through shared flash-state logic", () => {
  assert.match(loginFormSource, /resolveLoginFlashState/);
  assert.match(loginFormSource, /window\.location\.hash/);
  assert.match(loginFormSource, /defaultNextPath/);
});

test("login server action steers unpaid demo accounts from wizard root to /demo/review", () => {
  assert.match(loginActionsSource, /\/demo\/review/);
  assert.match(loginActionsSource, /isDemoAuthUser/);
  assert.match(loginActionsSource, /pathnameOnly\(nextPath\) === "\/demo"/);
});

test("login form action area keeps a full-width submit button above left-aligned support links", () => {
  assert.match(loginFormSource, /styles\.submitButton/);
  assert.match(loginFormSource, /styles\.actionLinks/);
  assert.match(loginFormSource, /styles\.secondaryLink/);
});

test("demo wizard hydrates from client storage after a stable initial render", () => {
  assert.match(
    demoWizardSource,
    /useState<DemoWizardState>\(\(\) => DEFAULT_DEMO_WIZARD_STATE\)/
  );
  assert.match(demoWizardSource, /useEffect\(\(\) => \{\s*setState\(readDemoWizardState\(\)\);/);
});

test("unpaid app redirects resolve to pricing instead of demo routes", () => {
  assert.match(middlewareSource, /const authRequestedPath = normalizeRequestedPath/);
  assert.match(middlewareSource, /new URL\("\/pricing", request\.url\)/);
  assert.match(appLayoutSource, /redirect\("\/pricing"\)/);
});

test("demo auth client does not call Supabase browser auth methods directly", () => {
  assert.doesNotMatch(demoAuthClientSource, /\.auth\.signUp\(/);
  assert.doesNotMatch(demoAuthClientSource, /\.auth\.signInWithPassword\(/);
});

test("middleware continues to normalize expired demo routing using demo_expires_at", () => {
  assert.match(middlewareSource, /demo_expires_at/);
  assert.match(demoLifecycleRouteSource, /Date\.parse\(expiresAt\)/);
});

// --- Unverified-user gating ---
test("middleware checks email verification status via email_confirmed_at or confirmed_at", () => {
  assert.match(middlewareSource, /email_confirmed_at|confirmed_at/);
});

test("middleware redirects unverified users away from /app/* routes", () => {
  // Should have logic that gates unverified users from the app
  assert.match(middlewareSource, /isEmailVerified|emailVerified/);
  assert.match(middlewareSource, /\/verify-email/);
});

test("middleware redirects unverified users away from protected demo routes", () => {
  // Unverified users on protected demo routes should go to check-email
  assert.match(middlewareSource, /\/demo\/check-email/);
});

test("middleware treats /demo/review as a protected demo route", () => {
  assert.match(middlewareSource, /\/demo\/review/);
});

test("middleware reuses demo lifecycle routing for the review page", () => {
  assert.match(middlewareSource, /resolveDemoLifecyclePageRedirect/);
  assert.match(middlewareSource, /pathname,/);
  assert.match(middlewareSource, /profileDemoStatus/);
});

test("middleware allows unverified users to access safe verification surfaces", () => {
  // Should have a concept of verification-safe routes
  assert.match(middlewareSource, /isVerificationSafeRoute|verificationSafe/i);
});

test("middleware uses auth_flow_origin to route unverified paid users to /verify-email from demo surfaces", () => {
  assert.match(middlewareSource, /auth_flow_origin/);
});

test("middleware gates /reset-password on recovery JWT (not a generic signed-in safe route)", () => {
  assert.match(middlewareSource, /pathname === "\/reset-password"/);
  assert.match(middlewareSource, /sessionHasRecoveryAuthentication/);
});
