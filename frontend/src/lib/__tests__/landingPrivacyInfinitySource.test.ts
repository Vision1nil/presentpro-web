import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const privacySource = readSource("src/components/landing/LandingPrivacyInfinity.tsx");
const geminiEffectSource = readSource("src/components/ui/google-gemini-effect.tsx");

test("landing privacy infinity uses the updated CTA messaging", () => {
  assert.match(privacySource, /Start practicing with feedback that shows what to do next/);
  assert.match(
    privacySource,
    /Use PresentPro to practice independently,\s+get specific feedback,\s+and improve with more direction each round\./
  );
  assert.match(privacySource, /ctaLabel="Get early access"/);
  assert.match(geminiEffectSource, /ctaLabel\?: string;/);
  assert.match(geminiEffectSource, /\{ctaLabel \?\? "Try PresentPro"\}/);
});
