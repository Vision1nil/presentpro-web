import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const practiceTypesSource = readSource("src/lib/types/practice.ts");
const draftStorageSource = readSource("src/lib/storage/draftStorage.ts");
const transcriptPageSource = readSource("src/app/app/custom-practice/transcript/page.tsx");
const sessionFinalizationSource = readSource("src/app/app/custom-practice/session/hooks/useSessionFinalization.ts");
const preparePageSource = readSource("src/app/app/drills/prepare/page.tsx");

test("completed session context preserves generated drill metadata", () => {
  assert.match(practiceTypesSource, /generatedDrill\?: GeneratedDrill/);
  assert.match(draftStorageSource, /generatedDrill: params\.generatedDrill/);
});

test("session finalization carries generated drill metadata into completed session storage", () => {
  assert.match(sessionFinalizationSource, /generatedDrill: draft\.generatedDrill/);
});

test("transcript coach request uses generated DECA performance indicators directly", () => {
  assert.match(
    transcriptPageSource,
    /performanceIndicators:\s*session\.generatedDrill\?\.type === "deca"\s*\?\s*session\.generatedDrill\.performanceIndicators\s*:\s*undefined/
  );
});

test("DECA drill prep no longer depends on PDF extraction and redirects legacy links back to the event catalog", () => {
  assert.doesNotMatch(preparePageSource, /extractPdfFromUrl/);
  assert.match(
    preparePageSource,
    /router\.replace\(`\/app\/drills\/deca\/\$\{found\.eventCode\.toLowerCase\(\)\}`\)/
  );
});
