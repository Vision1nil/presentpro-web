import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(rel: string) {
  return readFileSync(resolve(process.cwd(), rel), "utf8");
}

const pageSource = readSource("src/app/start-signup/page.tsx");
const billingTypesSource = readSource("src/lib/types/billing.ts");
const apiSource = readSource("src/lib/services/api.ts");

// --- /start-signup collects only email, password, confirm password, legal ---
test("start-signup page renders email input", () => {
  assert.match(pageSource, /name="email"/);
});

test("start-signup page renders password input", () => {
  assert.match(pageSource, /name="password"/);
});

test("start-signup page renders confirm password input", () => {
  assert.match(pageSource, /name="confirmPassword"/);
});

test("start-signup page renders legal acceptance checkbox", () => {
  assert.match(pageSource, /acceptedLegal/);
});

// --- /start-signup does NOT collect first name, last name, or date of birth ---
test("start-signup page does not collect firstName before checkout", () => {
  assert.doesNotMatch(pageSource, /name="firstName"/);
});

test("start-signup page does not collect lastName before checkout", () => {
  assert.doesNotMatch(pageSource, /name="lastName"/);
});

test("start-signup page does not collect dateOfBirth before checkout", () => {
  assert.doesNotMatch(pageSource, /name="dateOfBirth"/);
});

// --- StartSignupCheckoutRequest type is minimal ---
test("StartSignupCheckoutRequest does not include firstName", () => {
  // Find the interface definition and ensure it doesn't require firstName
  const interfaceMatch = billingTypesSource.match(
    /interface\s+StartSignupCheckoutRequest\s*\{([^}]+)\}/
  );
  assert.ok(interfaceMatch, "StartSignupCheckoutRequest interface should exist");
  const body = interfaceMatch![1];
  assert.doesNotMatch(body, /firstName/);
});

test("StartSignupCheckoutRequest does not include lastName", () => {
  const interfaceMatch = billingTypesSource.match(
    /interface\s+StartSignupCheckoutRequest\s*\{([^}]+)\}/
  );
  assert.ok(interfaceMatch);
  const body = interfaceMatch![1];
  assert.doesNotMatch(body, /lastName/);
});

test("StartSignupCheckoutRequest does not include dateOfBirth", () => {
  const interfaceMatch = billingTypesSource.match(
    /interface\s+StartSignupCheckoutRequest\s*\{([^}]+)\}/
  );
  assert.ok(interfaceMatch);
  const body = interfaceMatch![1];
  assert.doesNotMatch(body, /dateOfBirth/);
});

test("StartSignupCheckoutRequest still includes planCode, email, password, acceptedLegal", () => {
  const interfaceMatch = billingTypesSource.match(
    /interface\s+StartSignupCheckoutRequest\s*\{([^}]+)\}/
  );
  assert.ok(interfaceMatch);
  const body = interfaceMatch![1];
  assert.match(body, /planCode/);
  assert.match(body, /email/);
  assert.match(body, /password/);
  assert.match(body, /acceptedLegal/);
});

// --- api.ts startSignupCheckout does not send profile fields ---
test("startSignupCheckout call does not send firstName/lastName/dateOfBirth", () => {
  // Find the function body
  const fnStart = apiSource.indexOf("async function startSignupCheckout");
  assert.ok(fnStart > -1, "startSignupCheckout function should exist");
  const fnBody = apiSource.slice(fnStart, fnStart + 500);
  assert.doesNotMatch(fnBody, /firstName/);
  assert.doesNotMatch(fnBody, /lastName/);
  assert.doesNotMatch(fnBody, /dateOfBirth/);
});
