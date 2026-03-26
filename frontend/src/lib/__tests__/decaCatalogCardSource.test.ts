import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const decaCatalogPageSource = readSource("src/app/app/drills/deca/[eventCode]/page.tsx");
const publicDecaCatalogTypesSource = readSource("src/lib/types/publicDecaCatalog.ts");

test("public DECA catalog summaries include a generated short summary", () => {
  assert.match(publicDecaCatalogTypesSource, /summary: string/);
});

test("DECA catalog cards render the generated summary instead of only the topic", () => {
  assert.match(decaCatalogPageSource, /description: scenario\.summary/);
});

test("DECA drill modal uses the generated summary for the scenario description", () => {
  assert.match(decaCatalogPageSource, /selectedScenario\.summary/);
});
