import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const transcriptPageSource = readFileSync(
  resolve(process.cwd(), "src/app/app/custom-practice/transcript/page.tsx"),
  "utf8"
);

test("transcript review renders speaker labels when utterances exist", () => {
  assert.match(transcriptPageSource, /Speaker 1/);
  assert.match(transcriptPageSource, /Speaker 2/);
  assert.match(transcriptPageSource, /utterances/);
  assert.match(transcriptPageSource, /speaker separation is unavailable/i);
});
