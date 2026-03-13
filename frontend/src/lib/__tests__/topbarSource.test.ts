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
const demoPageSource = readSource("src/app/demo/page.tsx");
const landingHeroSource = readSource("src/components/landing/LandingHero.tsx");
const landingSignupCtaSource = readSource("src/components/landing/LandingSignupCta.tsx");
const pricingPageSource = readSource("src/app/pricing/PricingPageClient.tsx");
const signupActionsSource = readSource("src/app/signup/actions.ts");
const legalContentSource = readSource("src/lib/content/legal.ts");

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

test("demo page topbar includes the terms link", () => {
  assert.match(demoPageSource, /\{ href: ['"]\/terms['"], label: ['"]Terms['"] \}/);
});

test("landing hero primary CTA points to the demo funnel", () => {
  assert.match(landingHeroSource, /href=["']\/demo["']/);
  assert.doesNotMatch(landingHeroSource, /WaitlistButtonLink/);
});

test("landing signup CTA removes waitlist language and points to the demo funnel", () => {
  assert.match(landingSignupCtaSource, /Try PresentPro/);
  assert.match(landingSignupCtaSource, /href=["']\/demo["']/);
  assert.doesNotMatch(landingSignupCtaSource, /waitlist/i);
});

test("start signup paused state and signup redirects no longer send users to the waitlist", () => {
  assert.doesNotMatch(startSignupPageSource, /waitlist/i);
  assert.match(signupActionsSource, /redirect\(["']\/demo["']\)/);
});

test("pricing page removes waitlist modal usage in favor of direct demo or checkout paths", () => {
  assert.doesNotMatch(pricingPageSource, /useWaitlistModal/);
  assert.doesNotMatch(pricingPageSource, /waitlist/i);
});

test("legal content no longer contains public waitlist language", () => {
  assert.doesNotMatch(legalContentSource, /waitlist/i);
});
