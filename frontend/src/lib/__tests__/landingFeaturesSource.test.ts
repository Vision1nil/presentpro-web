import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const featuresSource = readSource("src/components/landing/LandingFeatures.tsx");
const featuresStylesSource = readSource("src/components/landing/LandingFeatures.module.css");
const whyPresentProSource = readSource("src/components/landing/LandingWhyPresentPro.tsx");
const whyPresentProStylesSource = readSource("src/components/landing/LandingWhyPresentPro.module.css");

test("landing features render as a static three-column snapshot instead of a scroll-driven stage system", () => {
  assert.doesNotMatch(featuresSource, /IntersectionObserver/);
  assert.doesNotMatch(featuresSource, /scrollIntoView/);
  assert.doesNotMatch(featuresSource, /role="tablist"/);
  assert.match(featuresSource, /const pillars = \[/);
  assert.match(featuresSource, /eyebrow: "Practice"/);
  assert.match(featuresSource, /eyebrow: "Track"/);
  assert.match(featuresSource, /eyebrow: "Improve"/);
  assert.match(featuresSource, /proof: "200\+"/);
  assert.match(featuresSource, /proof: "Deeper"/);
  assert.match(featuresSource, /proof: "Visible"/);
  assert.match(featuresSource, /title: "Open the exact scenario you need and start rehearsing\."?/);
  assert.match(featuresSource, /title: "Go beyond a basic post-session diagnostic\."?/);
  assert.match(featuresSource, /title: "See what is improving across sessions and what still shows up\."?/);
  assert.match(featuresSource, /ctaLabel: "Start practicing"/);
  assert.match(featuresSource, /ctaLabel: "Keep improving"/);
  assert.match(featuresSource, /ctaLabel: "See progress"/);
  assert.match(featuresSource, /href: "\/signup"/);
  assert.match(featuresSource, /href: "\/pricing"/);
  assert.doesNotMatch(featuresSource, /href: "\/app\//);
});

test("landing features styling uses an editorial premium composition rather than basic cards", () => {
  assert.match(featuresStylesSource, /\.grid\s*\{[^}]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/s);
  assert.match(featuresStylesSource, /\.feature:nth-child\(2\)\s*\{[^}]*transform:/s);
  assert.match(featuresStylesSource, /\.featureBody\s*\{[^}]*min-height:/s);
  assert.match(featuresStylesSource, /\.cta\s*\{[^}]*text-transform:\s*uppercase/s);
  assert.match(featuresStylesSource, /\.cta\s*\{[^}]*width:\s*calc\(100% - 48px\);/s);
  assert.match(featuresStylesSource, /\.detailRow\s*\{[^}]*grid-template-columns:\s*minmax\(110px,\s*132px\)\s+minmax\(0,\s*1fr\);/s);
  assert.doesNotMatch(featuresStylesSource, /\.railItem/);
  assert.doesNotMatch(featuresStylesSource, /\.sentinel/);
});

test("landing features header removes the explanatory paragraph and aligns practice and improve at the same level", () => {
  assert.doesNotMatch(featuresSource, /className=\{styles\.lede\}/);
  assert.match(featuresStylesSource, /\.feature:nth-child\(1\)\s*\{[^}]*padding-top:\s*32px;/s);
  assert.match(featuresStylesSource, /\.feature:nth-child\(3\)\s*\{[^}]*padding-top:\s*32px;/s);
});

test("interactive demo section does not render the redundant benefits card row beneath the embed", () => {
  assert.doesNotMatch(whyPresentProSource, /const benefits = \[/);
  assert.doesNotMatch(whyPresentProSource, /styles\.benefits/);
  assert.doesNotMatch(whyPresentProStylesSource, /\.benefits\s*\{/);
  assert.doesNotMatch(whyPresentProStylesSource, /\.benefitCard\s*\{/);
});
