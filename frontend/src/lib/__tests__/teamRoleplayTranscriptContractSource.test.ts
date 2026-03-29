import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const practiceTypesSource = readFileSync(
  new URL("../types/practice.ts", import.meta.url),
  "utf8"
);
const apiSource = readFileSync(
  new URL("../services/api.ts", import.meta.url),
  "utf8"
);

test("transcript contract supports speaker-labeled utterances", () => {
  assert.match(practiceTypesSource, /export interface TranscriptUtterance/);
  assert.match(practiceTypesSource, /speakerId: 'speaker_1' \| 'speaker_2'/);
  assert.match(practiceTypesSource, /utterances\?: TranscriptUtterance\[\]/);
  assert.match(apiSource, /expectedSpeakerCount\?: 2/);
});
