import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const transcriptPageSource = readSource("src/app/app/custom-practice/transcript/page.tsx");
const apiSource = readSource("src/lib/services/api.ts");

test("demo transcript reconstructs the saved session subject instead of the demo title", () => {
  assert.match(transcriptPageSource, /subject: practiceSessionResponse\.session\.subject \?\? undefined,/);
  assert.doesNotMatch(transcriptPageSource, /subject: practiceSessionResponse\.session\.title \?\? undefined,/);
});

test("coach note deletion supports demo-scoped history routes", () => {
  assert.match(
    apiSource,
    /export async function deleteCoachNoteById\(\s*noteId: string,\s*routeScope: RouteScope = 'default'\s*\): Promise<void>/
  );
  assert.match(
    apiSource,
    /fetchWithTimeout\(`\$\{API_BASE_URL\}\$\{scopePrefix\(routeScope\)\}\/coach-history\/note\/\$\{noteId\}`/
  );
});
