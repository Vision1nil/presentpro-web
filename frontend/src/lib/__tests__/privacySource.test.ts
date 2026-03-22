import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const footerSource = readSource("src/components/site/Footer.tsx");
const legalSource = readSource("src/lib/content/legal.ts");
const privacyPagePath = resolve(process.cwd(), "src/app/privacy/page.tsx");
const privacyPageSource = readSource("src/app/privacy/page.tsx");

test("footer exposes a privacy link", () => {
  assert.match(footerSource, /href="\/privacy"/);
});

test("legal content exports dedicated privacy sections", () => {
  assert.match(legalSource, /export const privacyIntro/);
  assert.match(legalSource, /export const privacySections/);
});

test("privacy page exists and renders the shared privacy content", () => {
  assert.ok(existsSync(privacyPagePath));
  assert.match(privacyPageSource, /privacySections/);
  assert.match(privacyPageSource, /Privacy Policy/);
});
