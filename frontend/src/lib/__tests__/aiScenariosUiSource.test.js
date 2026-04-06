import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const wizardSource = readFileSync(
  resolve(process.cwd(), "src/app/app/drills/ai-scenarios/AIScenarioWizard.tsx"),
  "utf8"
);

const prepareSource = readFileSync(
  resolve(process.cwd(), "src/app/app/drills/prepare/page.tsx"),
  "utf8"
);

test("AI scenario wizard avoids exposing prompt-safety implementation details", () => {
  assert.doesNotMatch(wizardSource, /untrusted content/i);
  assert.doesNotMatch(wizardSource, /prompt instructions/i);
});

test("AI scenario wizard uses the updated helper copy", () => {
  assert.match(wizardSource, /Generate tailored AI generated scenarios/);
});

test("Generated DECA judge questions render with explicit numbered lines", () => {
  assert.match(
    prepareSource,
    /generatedDraft\.generatedDrill\.judgeRolePlay\.followUpQuestions\.map\(\(question, index\) => \(\s*<p[^>]*>\{index \+ 1\}\. \{question\}<\/p>/s
  );
});
