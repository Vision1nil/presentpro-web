import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const topbarSource = readSource("src/components/site/Topbar.tsx");
const loginPageSource = readSource("src/app/login/page.tsx");
const startSignupPageSource = readSource("src/app/start-signup/page.tsx");

test("shared topbar defaults do not include a terms link", () => {
  assert.doesNotMatch(
    topbarSource,
    /const defaultLinks:[\s\S]*\{ href: "\/terms", label: "Terms" \}/
  );
  assert.match(topbarSource, /\{ href: "\/pricing", label: "Pricing" \}/);
  assert.match(topbarSource, /\{ href: "\/contact", label: "Contact" \}/);
});

test("login page topbar does not inject a terms link", () => {
  assert.doesNotMatch(loginPageSource, /\{ href: "\/terms", label: "Terms" \}/);
});

test("start signup page keeps the terms link in its topbar", () => {
  assert.match(startSignupPageSource, /\{ href: '\/terms', label: 'Terms' \}/);
});
