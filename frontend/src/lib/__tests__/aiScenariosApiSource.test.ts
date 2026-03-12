import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const apiSource = readFileSync(
  resolve(process.cwd(), "src/lib/services/api.ts"),
  "utf8"
);

test("AI scenario generation uses auth recovery", () => {
  assert.match(
    apiSource,
    /generateAIScenario\(payload: GenerateAIScenarioRequest\)[\s\S]*fetchWithAuthRecovery\([\s\S]*\/v1\/ai-scenarios\/generate/
  );
});
