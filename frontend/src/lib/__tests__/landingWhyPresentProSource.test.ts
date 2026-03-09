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
    /PresentPro does more than track sessions\.\s+It shows what is weak in your\s+response,\s+helps you improve without needing another person,\s+and keeps your\s+prep in one place\./
  );
  assert.match(whyPresentProSource, /Practice without needing a partner/);
  assert.match(whyPresentProSource, /Feedback beyond delivery/);
  assert.match(whyPresentProSource, /Built for real speaking scenarios/);
  assert.match(whyPresentProSource, /id="improvement-plan"/);
});

test("why presentpro styles keep the tilted image treatment and three-card layout", () => {
  assert.match(
    whyPresentProSource,
    /Screenshot 2026-03-09 at 2\.53\.26 PM\.png/
  );
  assert.doesNotMatch(whyPresentProSource, /lucide-react/);
  assert.match(
    whyPresentProStylesSource,
    /\.visualTilt\s*\{[\s\S]*transform:\s*perspective\(1500px\)\s*rotateX\(7deg\)\s*rotateY\(10deg\)\s*rotateZ\(-2deg\);/s
  );
  assert.match(
    whyPresentProStylesSource,
    /\.benefits\s*\{[\s\S]*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\);/s
  );
  assert.match(
    whyPresentProStylesSource,
    /\.title\s*\{[\s\S]*font-size:\s*clamp\(34px,\s*4\.8vw,\s*54px\);/s
  );
  assert.doesNotMatch(whyPresentProStylesSource, /\.iconWrap\s*\{/);
  assert.match(whyPresentProStylesSource, /mask-image:/);
});
