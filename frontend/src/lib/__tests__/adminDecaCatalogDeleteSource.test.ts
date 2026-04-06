import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const apiSource = readSource("src/lib/services/api.ts");
const adminClientSource = readSource("src/app/app/admin/AdminClient.tsx");
const adminTypesSource = readSource("src/lib/types/adminDecaCatalog.ts");

test("admin DECA catalog API exposes a delete-all client", () => {
  assert.match(apiSource, /export async function deleteAllAdminDecaCatalogScenarios/);
  assert.match(adminTypesSource, /export interface AdminDecaCatalogDeleteAllResponse/);
});

test("admin dashboard wires the delete-all DECA catalog control", () => {
  assert.match(adminClientSource, /deleteAllAdminDecaCatalogScenarios/);
  assert.match(adminClientSource, /Delete All Roleplays/);
  assert.match(adminClientSource, /window\.confirm/);
});
