import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const apiSource = readFileSync(
  resolve(process.cwd(), "src/lib/services/api.ts"),
  "utf8"
);

test("improvements analysis requests use an extended request timeout", () => {
  assert.match(apiSource, /const IMPROVEMENTS_ANALYSIS_REQUEST_TIMEOUT_MS = 120_000;/);
  assert.match(
    apiSource,
    /getImprovementAnalysis\(\)[\s\S]*fetchWithTimeout\([\s\S]*IMPROVEMENTS_ANALYSIS_REQUEST_TIMEOUT_MS\)/
  );
  assert.match(
    apiSource,
    /refreshImprovementAnalysis\(mode: ImprovementMode\)[\s\S]*fetchWithTimeout\([\s\S]*IMPROVEMENTS_ANALYSIS_REQUEST_TIMEOUT_MS\)/
  );
});
