import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const adminClientSource = readFileSync(
  resolve(process.cwd(), "src/app/app/admin/AdminClient.tsx"),
  "utf8"
);

test("admin DECA catalog client enforces the 20-event batch limit used by the backend", () => {
  assert.match(adminClientSource, /MAX_CATALOG_BATCH_EVENTS\s*=\s*20/);
  assert.match(adminClientSource, /catalogSupportedEvents[\s\S]*?\.slice\(0,\s*MAX_CATALOG_BATCH_EVENTS\)/);
  assert.match(adminClientSource, /current\.length\s*>?=\s*MAX_CATALOG_BATCH_EVENTS/);
  assert.match(adminClientSource, /Select up to \$\{MAX_CATALOG_BATCH_EVENTS\} event codes per batch\./);
});
