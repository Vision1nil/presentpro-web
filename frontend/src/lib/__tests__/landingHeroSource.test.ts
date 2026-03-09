import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const landingHeroSource = readSource("src/components/landing/LandingHero.tsx");
const improvementPlanSource = readSource("src/components/landing/LandingImprovementPlan.tsx");

test("landing hero uses the redesigned messaging and CTA labels", () => {
  assert.match(
    landingHeroSource,
    /Find out exactly what(?:'|&apos;)s weakening your presentation/
  );
  assert.match(
    landingHeroSource,
    /PresentPro analyzes your practice runs for structure,\s+clarity,\s+detail,\s+and focus/
  );
  assert.match(landingHeroSource, /See sample feedback/);
  assert.match(landingHeroSource, /Join the beta/);
});

test("landing hero points the primary CTA at the sample feedback section and removes the old hero copy", () => {
  assert.match(landingHeroSource, /href="#improvement-plan"/);
  assert.match(improvementPlanSource, /<section[\s\S]*id="improvement-plan"/);
  assert.doesNotMatch(
    landingHeroSource,
    /<span className=\{styles\.line\}>your<\/span>/
  );
  assert.doesNotMatch(landingHeroSource, />\s*Waitlist\s*<\/WaitlistButtonLink>/);
  assert.doesNotMatch(landingHeroSource, /DashboardMock/);
});
