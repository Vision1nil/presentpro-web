import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const drillsPageSource = readSource("src/app/app/drills/page.tsx");
const apiSource = readSource("src/lib/services/api.ts");

test("drills landing fetches the DECA scenario count from the public catalog summary endpoint", () => {
  assert.match(drillsPageSource, /getPublicDecaCatalogSummary/);
  assert.match(apiSource, /\/v1\/deca-catalog\/summary/);
  assert.doesNotMatch(drillsPageSource, /count:\s*"183 scenarios"/);
});
