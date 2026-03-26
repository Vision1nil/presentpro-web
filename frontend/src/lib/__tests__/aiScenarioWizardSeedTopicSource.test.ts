import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const wizardSource = readSource("src/app/app/drills/ai-scenarios/AIScenarioWizard.tsx");
const drillsTypesSource = readSource("src/lib/types/drills.ts");

test("DECA AI scenario wizard exposes a random-or-topic seed preference instead of the old internal seed placeholder", () => {
  assert.match(wizardSource, /Topic preference/);
  assert.match(wizardSource, /Random/);
  assert.match(wizardSource, /getPublicDecaCatalogTopics/);
  assert.doesNotMatch(wizardSource, /Internal seed selection/);
});

test("DECA AI scenario requests can carry an optional seed topic preference", () => {
  assert.match(drillsTypesSource, /seedTopic\?: string/);
  assert.match(wizardSource, /seedTopic: decaSeedTopic \?\? undefined/);
});
