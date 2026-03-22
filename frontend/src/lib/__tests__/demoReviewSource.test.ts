import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

function readSource(rel: string) {
  return readFileSync(resolve(process.cwd(), rel), "utf8");
}

const reviewPageSource = readSource("src/app/demo/review/page.tsx");
const reviewClientSource = readSource("src/app/demo/review/DemoReviewClient.tsx");
const wizardStateSource = readSource("src/lib/demo/wizardState.ts");

test("demo review page exists and wraps DemoReviewClient", () => {
  assert.ok(existsSync(resolve(process.cwd(), "src/app/demo/review/page.tsx")));
  assert.match(reviewPageSource, /DemoReviewClient/);
});

test("demo review client restores wizard from metadata or storage and can launch session", () => {
  assert.match(reviewClientSource, /demo_wizard_state/);
  assert.match(reviewClientSource, /readOptionalDemoWizardState/);
  assert.match(reviewClientSource, /prepareDemoFromWizardState/);
  assert.match(reviewClientSource, /\/demo\/session/);
  assert.match(reviewClientSource, /buildDemoSessionSummary/);
});

test("demo review page sign-in preserves return to review", () => {
  assert.match(reviewPageSource, /\/login\?next=\/demo\/review/);
});

test("buildDemoSessionSummary remains available for review copy", () => {
  assert.match(wizardStateSource, /export function buildDemoSessionSummary/);
});
