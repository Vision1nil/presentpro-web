import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const adminClientSource = readSource("src/app/app/admin/AdminClient.tsx");
const apiSource = readSource("src/lib/services/api.ts");

test("admin import UI exposes plan and duration controls", () => {
  assert.match(adminClientSource, /importPlan/);
  assert.match(adminClientSource, /importDurationMonths/);
  assert.match(adminClientSource, /id="importPlan"/);
  assert.match(adminClientSource, /value="base_monthly"/);
  assert.match(adminClientSource, /value="premium_monthly"/);
  assert.match(adminClientSource, /id="importDuration"/);
  assert.match(adminClientSource, /max="120"/);
});

test("admin import API request type accepts optional plan and duration", () => {
  assert.match(apiSource, /interface ImportUsersRequest \{[\s\S]*plan\?: 'base_monthly' \| 'premium_monthly';/);
  assert.match(apiSource, /interface ImportUsersRequest \{[\s\S]*durationMonths\?: number;/);
  assert.match(adminClientSource, /importUsers\(\{[\s\S]*plan: importPlan,[\s\S]*durationMonths,/);
});
