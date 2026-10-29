import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const liveTranscriptServiceSource = readFileSync(
  resolve(process.cwd(), "src/lib/services/LiveTranscriptService.ts"),
  "utf8"
);

test("live transcription pins the AssemblyAI Universal Streaming model", () => {
  assert.match(liveTranscriptServiceSource, /speech_model=\$\{ASSEMBLYAI_STREAMING_MODEL\}/);
  assert.match(liveTranscriptServiceSource, /const ASSEMBLYAI_STREAMING_MODEL = 'universal-streaming-english'/);
});
