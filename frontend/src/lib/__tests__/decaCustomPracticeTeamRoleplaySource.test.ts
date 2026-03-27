import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const setupPageSource = readFileSync(
  new URL("../../app/app/custom-practice/setup/page.tsx", import.meta.url),
  "utf8"
);
const draftStorageSource = readFileSync(
  new URL("../storage/draftStorage.ts", import.meta.url),
  "utf8"
);
const practiceTypesSource = readFileSync(
  new URL("../types/practice.ts", import.meta.url),
  "utf8"
);

test("DECA custom practice setup and persistence expose team roleplay support", () => {
  assert.ok(setupPageSource.includes("Is this a team roleplay?"));
  assert.ok(draftStorageSource.includes("isTeamRoleplay"));
  assert.ok(practiceTypesSource.includes("isTeamRoleplay?: boolean"));
});
