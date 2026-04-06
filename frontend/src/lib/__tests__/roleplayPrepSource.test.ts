import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const preparePageSource = readSource("src/app/app/drills/prepare/page.tsx");
const demoSessionClientSource = readSource("src/app/demo/session/DemoSessionClient.tsx");

test("generated DECA roleplay prep omits participant instructions and 21st century skills sidebars", () => {
  assert.doesNotMatch(preparePageSource, /generatedDraft\.generatedDrill\.participantInstructions\.map/);
  assert.doesNotMatch(preparePageSource, /generatedDraft\.generatedDrill\.twentyFirstCenturySkills\.map/);
});

test("demo DECA roleplay prep omits participant instructions and 21st century skills sidebars", () => {
  assert.doesNotMatch(demoSessionClientSource, /demoDecaScenario\.participantInstructions\.map/);
  assert.doesNotMatch(demoSessionClientSource, /demoDecaScenario\.twentyFirstCenturySkills\.map/);
});
