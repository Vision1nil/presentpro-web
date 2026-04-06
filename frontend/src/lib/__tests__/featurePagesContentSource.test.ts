import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const featurePagesSource = readSource("src/lib/content/featurePages.ts");

test("real-world drills feature page uses the updated AI scenario copy", () => {
  assert.match(featurePagesSource, /Generate tailored AI generated scenarios/);
});
