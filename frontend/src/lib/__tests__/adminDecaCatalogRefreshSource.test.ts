import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const adminClientSource = readFileSync(
  resolve(process.cwd(), "src/app/app/admin/AdminClient.tsx"),
  "utf8"
);

test("admin DECA catalog summary refresh clears stale batch and start errors on success", () => {
  const refreshHandlerMatch = adminClientSource.match(
    /const handleCatalogRefreshSummary = async \(\) => \{([\s\S]*?)\n  \};/
  );

  assert.ok(refreshHandlerMatch, "expected handleCatalogRefreshSummary to exist");

  const refreshHandlerBody = refreshHandlerMatch[1] ?? "";
  assert.match(refreshHandlerBody, /setCatalogStartError\(''\)/);
  assert.match(refreshHandlerBody, /setCatalogBatchError\(''\)/);
});
