import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const transcriptPageSource = readFileSync(
  resolve(process.cwd(), "src/app/app/custom-practice/transcript/page.tsx"),
  "utf8"
);

test("team roleplay transcript fetch does not prefer merged streamed checkpoints", () => {
  assert.match(
    transcriptPageSource,
    /session\.isTeamRoleplay !== true[\s\S]*session\.streaming\?\.attempted/
  );
  assert.match(
    transcriptPageSource,
    /session\.isTeamRoleplay !== true\s*\|\|\s*utterances\.length > 0\s*\|\|\s*!audioBlob/
  );
});
