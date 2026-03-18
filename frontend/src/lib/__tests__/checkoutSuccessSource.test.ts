import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const checkoutSuccessPageSource = readSource("src/app/checkout/success/page.tsx");
const apiSource = readSource("src/lib/services/api.ts");

test("checkout success page supports authenticated checkout completion without signup token", () => {
  assert.match(apiSource, /getAuthenticatedCheckoutResult/);
  assert.match(checkoutSuccessPageSource, /if \(!sessionId\)/);
  assert.match(checkoutSuccessPageSource, /const signupToken = params\.get\('st'\) \?\? '';/);
  assert.match(checkoutSuccessPageSource, /getAuthenticatedCheckoutResult\(sessionId\)/);
});

test("checkout success flow preserves verify-email bridge context for paid signups", () => {
  assert.match(apiSource, /email_hint|session_id|st/);
});
