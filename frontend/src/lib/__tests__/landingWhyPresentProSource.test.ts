import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const landingPageSource = readSource("src/app/page.tsx");
const whyPresentProSource = readSource("src/components/landing/LandingWhyPresentPro.tsx");
const whyPresentProStylesSource = readSource("src/components/landing/LandingWhyPresentPro.module.css");

test("landing page uses the combined why presentpro section instead of the old plan and personas sections", () => {
  assert.match(landingPageSource, /import \{ LandingWhyPresentPro \} from "@\/components\/landing\/LandingWhyPresentPro";/);
  assert.match(landingPageSource, /<LandingWhyPresentPro \/>/);
  assert.doesNotMatch(landingPageSource, /<LandingImprovementPlan \/>/);
  assert.doesNotMatch(landingPageSource, /<LandingPersonas \/>/);
});

test("why presentpro section uses the requested messaging and benefit points", () => {
  assert.match(whyPresentProSource, /Why PresentPro/);
  assert.match(whyPresentProSource, /Practice smarter than just recording yourself/);
  assert.match(
    whyPresentProSource,
    /PresentPro shows what is weak in your response,\s+helps you improve without\s+needing another person,\s+and keeps your prep in one place\./
  );
  assert.match(whyPresentProSource, /Practice without needing a partner/);
  assert.match(whyPresentProSource, /Feedback beyond delivery/);
  assert.match(whyPresentProSource, /Built for real speaking scenarios/);
  assert.match(whyPresentProSource, /id="improvement-plan"/);
});

test("why presentpro styles overlay the benefit cards across the dashboard edge", () => {
  assert.match(
    whyPresentProSource,
    /Screenshot 2026-03-09 at 2\.53\.26 PM\.png/
  );
  assert.doesNotMatch(whyPresentProSource, /lucide-react/);
  assert.doesNotMatch(whyPresentProStylesSource, /perspective\(/);
  assert.match(
    whyPresentProStylesSource,
    /\.composition\s*\{[\s\S]*padding-bottom:\s*88px;/s
  );
  assert.match(
    whyPresentProStylesSource,
    /\.benefits\s*\{[\s\S]*margin:\s*-24px auto 0;[\s\S]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/s
  );
  assert.match(
    whyPresentProStylesSource,
    /\.benefitCard\s*\{[\s\S]*border:\s*1px solid rgba\(13,\s*61,\s*13,\s*0\.72\);/s
  );
  assert.doesNotMatch(whyPresentProStylesSource, /\.benefitCard:nth-child\(1\)\s*\{[\s\S]*transform:/s);
  assert.doesNotMatch(whyPresentProStylesSource, /\.benefitCard:nth-child\(3\)\s*\{[\s\S]*transform:/s);
  assert.doesNotMatch(whyPresentProStylesSource, /\.iconWrap\s*\{/);
  assert.match(whyPresentProStylesSource, /mask-image:/);
});

test("why presentpro dashboard keeps only the bottom fade and removes top shading", () => {
  assert.match(
    whyPresentProStylesSource,
    /\.visualTilt::after\s*\{[\s\S]*linear-gradient\(180deg,\s*rgba\(242,\s*242,\s*240,\s*0\)\s*0%,\s*rgba\(242,\s*242,\s*240,\s*0\)\s*70%,\s*rgba\(242,\s*242,\s*240,\s*1\)\s*100%\)/s
  );
  assert.match(
    whyPresentProStylesSource,
    /mask-image:\s*linear-gradient\(180deg,\s*black\s*0%,\s*black\s*78%,\s*transparent\s*100%\);/s
  );
  assert.doesNotMatch(
    whyPresentProStylesSource,
    /linear-gradient\(180deg,\s*rgba\(242,\s*242,\s*240,\s*0\.18\)\s*0%/s
  );
  assert.doesNotMatch(
    whyPresentProStylesSource,
    /linear-gradient\(90deg,\s*rgba\(242,\s*242,\s*240,\s*0\.92\)\s*0%/s
  );
  assert.doesNotMatch(
    whyPresentProStylesSource,
    /linear-gradient\(90deg,\s*transparent\s*0%,\s*black\s*10%,\s*black\s*90%,\s*transparent\s*100%\)/s
  );
});
