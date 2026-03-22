import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const googleButtonSource = readSource("src/components/auth/GoogleOAuthButton.tsx");
const callbackRouteSource = readSource("src/app/auth/callback/route.ts");
const loginFormSource = readSource("src/app/login/LoginForm.tsx");
const demoAuthClientSource = readSource("src/app/demo/auth/DemoAuthClient.tsx");
const startSignupPageSource = readSource("src/app/start-signup/page.tsx");
const landingPageSource = readSource("src/app/page.tsx");

test("shared Google OAuth button uses Supabase OAuth with the app callback route", () => {
  assert.match(googleButtonSource, /signInWithOAuth\(/);
  assert.match(googleButtonSource, /provider: \"google\"/);
  assert.match(googleButtonSource, /\/auth\/callback\?/);
  assert.match(googleButtonSource, /127\.0\.0\.1/);
  assert.match(googleButtonSource, /localhost/);
});

test("Google OAuth button persists flow intent in a cookie before redirect", () => {
  assert.match(googleButtonSource, /document\.cookie/);
  assert.match(googleButtonSource, /presentpro_oauth_intent_v1/);
});

test("callback route exchanges the OAuth code for a session and resolves the redirect", () => {
  assert.match(callbackRouteSource, /exchangeCodeForSession\(code\)/);
  assert.match(callbackRouteSource, /resolvePostAuthPath\(/);
  assert.match(callbackRouteSource, /serverCreateCheckoutSession\(/);
  assert.match(callbackRouteSource, /flow === "signup"/);
  assert.match(callbackRouteSource, /NextResponse\.redirect/);
});

test("callback route falls back to cookie intent when OAuth query params are missing", () => {
  assert.match(callbackRouteSource, /request\.cookies/);
  assert.match(callbackRouteSource, /presentpro_oauth_intent_v1/);
});

test("Google OAuth is wired into login, demo auth, and start-signup", () => {
  assert.match(loginFormSource, /GoogleOAuthButton/);
  assert.match(demoAuthClientSource, /GoogleOAuthButton/);
  assert.match(startSignupPageSource, /GoogleOAuthButton/);
  assert.match(loginFormSource, /nextPath=\{next\}/);
  assert.doesNotMatch(demoAuthClientSource, /disabled=\{!acceptedTerms \|\| isPending\}/);
  assert.match(demoAuthClientSource, /TermsModal/);
  assert.match(demoAuthClientSource, /type="button"[\s\S]*Terms and Privacy Policy/);
  assert.match(
    startSignupPageSource,
    /<GoogleOAuthButton[\s\S]*flow="signup"[\s\S]*disabled=\{submitting\}/
  );
});

test("landing page forwards root-level OAuth callbacks into the auth callback route", () => {
  assert.match(landingPageSource, /searchParams/);
  assert.match(landingPageSource, /auth\/callback/);
  assert.match(landingPageSource, /code/);
  assert.match(landingPageSource, /redirect\(/);
});
