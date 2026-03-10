import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const landingFeaturesStylesSource = readSource("src/components/landing/LandingFeatures.module.css");

test("landing features use matching scroll spans for each stage", () => {
  assert.match(
    landingFeaturesStylesSource,
    /\.sentinel\s*\{[\s\S]*height:\s*90vh;/s
  );
  assert.doesNotMatch(
    landingFeaturesStylesSource,
    /\.sentinel\[data-stage-index="1"\]\s*\{[\s\S]*height:\s*320vh;/s
  );
  assert.match(
    landingFeaturesStylesSource,
    /\.sentinels\s*\{[\s\S]*height:\s*270vh;/s
  );
});
