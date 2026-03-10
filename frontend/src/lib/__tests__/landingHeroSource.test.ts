import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const landingHeroSource = readSource("src/components/landing/LandingHero.tsx");
const landingHeroStylesSource = readSource("src/components/landing/LandingHero.module.css");
const whyPresentProSource = readSource("src/components/landing/LandingWhyPresentPro.tsx");

test("landing hero uses the redesigned messaging and CTA labels", () => {
  assert.match(
    landingHeroSource,
    /Find out exactly what(?:'|&apos;)s weakening your presentation/
  );
  assert.match(
    landingHeroSource,
    /PresentPro analyzes your practice runs for structure,\s+clarity,\s+detail,\s+and focus/
  );
  assert.match(landingHeroSource, /See how feedback works/);
  assert.match(landingHeroSource, /Try PresentPro/);
  assert.match(
    landingHeroSource,
    /<WaitlistButtonLink[\s\S]*className=\{styles\.ctaPrimary\}[\s\S]*?>\s*Try PresentPro\s*<\/WaitlistButtonLink>[\s\S]*<ButtonLink[\s\S]*className=\{styles\.ctaSecondary\}[\s\S]*?>\s*See how feedback works\s*<\/ButtonLink>/
  );
});

test("landing hero points the primary CTA at the sample feedback section and removes the old hero copy", () => {
  assert.match(landingHeroSource, /href="#improvement-plan"/);
  assert.match(whyPresentProSource, /<section[\s\S]*id="improvement-plan"/);
  assert.doesNotMatch(
    landingHeroSource,
    /<span className=\{styles\.line\}>your<\/span>/
  );
  assert.doesNotMatch(landingHeroSource, />\s*Waitlist\s*<\/WaitlistButtonLink>/);
  assert.doesNotMatch(landingHeroSource, /DashboardMock/);
  assert.doesNotMatch(landingHeroSource, /panelBadge/);
});

test("landing hero card uses the simplified two-score layout and updated issue guidance", () => {
  assert.match(landingHeroSource, /score:\s*82/);
  assert.match(landingHeroSource, /score:\s*71/);
  assert.doesNotMatch(landingHeroSource, /score:\s*62/);
  assert.doesNotMatch(landingHeroSource, /score:\s*48/);
  assert.match(landingHeroSource, /Clear start, weak middle/);
  assert.match(landingHeroSource, /Needs stronger examples/);
  assert.doesNotMatch(landingHeroSource, /Mostly clear/);
  assert.doesNotMatch(landingHeroSource, /Can be tighter/);
  assert.doesNotMatch(landingHeroSource, /Clarity/);
  assert.doesNotMatch(landingHeroSource, /Focus/);
  assert.match(
    landingHeroSource,
    /Strong opening, but your pamphlet example is too\s+surface-level\.\s*Explain what it includes,\s*how it helps the\s+customer,\s*and why it would improve results\./
  );
  assert.doesNotMatch(landingHeroSource, /insightUnderline/);
  assert.doesNotMatch(landingHeroSource, /Fix next/);
});

test("landing hero styles keep the panel flatter with sharper corners and a green primary CTA", () => {
  assert.match(
    landingHeroStylesSource,
    /\.visualPanel\s*\{[\s\S]*border-radius:\s*var\(--pp-radius\);[\s\S]*background:\s*var\(--pp-surface\);/s
  );
  assert.match(landingHeroSource, /className=\{styles\.metricTrack\}/);
  assert.match(landingHeroSource, /className=\{styles\.metricFill\}/);
  assert.match(
    landingHeroStylesSource,
    /\.ctaPrimary\s*\{[\s\S]*background:\s*var\(--pp-primary\)\s*!important;/s
  );
  assert.match(
    landingHeroStylesSource,
    /\.hero\s*\{[\s\S]*padding:\s*48px 0 96px 0;/s
  );
  assert.match(
    landingHeroStylesSource,
    /\.metrics\s*\{[\s\S]*grid-template-columns:\s*1fr;/s
  );
  assert.match(
    landingHeroStylesSource,
    /\.insightCard\s*\{[\s\S]*background:\s*var\(--pp-bg-subtle\);[\s\S]*color:\s*var\(--pp-text\);/s
  );
  assert.doesNotMatch(landingHeroStylesSource, /\.panelBadge\s*\{/);
  assert.match(
    landingHeroStylesSource,
    /\.metricFill\s*\{[\s\S]*background:\s*linear-gradient\(90deg,\s*var\(--pp-navy\)\s*0%,\s*var\(--pp-primary\)\s*100%\);/s
  );
  assert.doesNotMatch(landingHeroStylesSource, /\.insightUnderline\s*\{/);
});
