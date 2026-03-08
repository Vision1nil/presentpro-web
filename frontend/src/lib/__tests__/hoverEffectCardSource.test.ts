import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const hoverEffectSource = readSource("src/components/ui/card-hover-effect.tsx");
const jobInterviewSource = readSource("src/app/app/drills/job-interview/page.tsx");
const decaSource = readSource("src/app/app/drills/deca/page.tsx");
const dashboardSkewCardsSource = readSource("src/components/dashboard/skew-action-cards.tsx");
const setupStylesSource = readSource("src/app/app/custom-practice/setup/setup.module.css");

test("hover effect cards clip the backing layer and keep the reveal symmetrical", () => {
  assert.match(hoverEffectSource, /overflow-hidden/);
  assert.match(hoverEffectSource, /group-hover:-translate-x-\[6px\]/);
  assert.match(hoverEffectSource, /group-hover:-translate-y-\[6px\]/);
  assert.doesNotMatch(hoverEffectSource, /group-hover:h-\[calc\(100%\+6px\)\]/);
  assert.match(hoverEffectSource, /rounded-none/);
});

test("category, deca, and dashboard reveal cards avoid overscan and use sharp corners", () => {
  for (const source of [jobInterviewSource, decaSource, dashboardSkewCardsSource]) {
    assert.doesNotMatch(source, /group-hover:h-\[calc\(100%\+6px\)\]/);
    assert.doesNotMatch(source, /group-hover:left-\[-(?:6|8)px\]/);
    assert.match(source, /overflow-hidden/);
    assert.match(source, /rounded-none/);
    assert.match(source, /group-hover:-translate-y-\[(?:6|8)px\]/);
  }
});

test("custom practice selector cards use sharp edges", () => {
  assert.match(setupStylesSource, /\.optionHoverBackground\s*\{[^}]*border-radius:\s*0;/s);
  assert.match(setupStylesSource, /\.optionCard\s*\{[^}]*border-radius:\s*0;/s);
});

test("all reveal panels use one shared backing color", () => {
  for (const source of [hoverEffectSource, jobInterviewSource, decaSource, dashboardSkewCardsSource]) {
    assert.doesNotMatch(source, /const bgColors = \[/);
    assert.doesNotMatch(source, /backgroundColor: bgColor/);
    assert.match(source, /backgroundColor:\s*"var\(--pp-primary\)"/);
  }
});
