import test from "node:test";
import assert from "node:assert/strict";
import { selectOldestPublicDecaCatalogScenario } from "../demo/sessionBuilder.js";

test("selectOldestPublicDecaCatalogScenario returns the earliest created scenario", () => {
  const selected = selectOldestPublicDecaCatalogScenario([
    {
      id: "newer",
      title: "Newer scenario",
      topic: "Topic",
      summary: "Summary",
      createdAt: "2026-03-20T12:00:00.000Z",
      batchId: "batch-2",
    },
    {
      id: "oldest",
      title: "Oldest scenario",
      topic: "Topic",
      summary: "Summary",
      createdAt: "2026-03-15T08:30:00.000Z",
      batchId: "batch-1",
    },
    {
      id: "middle",
      title: "Middle scenario",
      topic: "Topic",
      summary: "Summary",
      createdAt: "2026-03-18T09:00:00.000Z",
      batchId: "batch-1",
    },
  ]);

  assert.equal(selected?.id, "oldest");
});

test("selectOldestPublicDecaCatalogScenario returns null when no scenarios are available", () => {
  assert.equal(selectOldestPublicDecaCatalogScenario([]), null);
});
