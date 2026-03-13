import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const chatInterfaceStyles = readSource("src/components/coach/ChatInterface.module.css");

test("learn more tooltip opens below the highlighted sentence instead of under the sticky topbar", () => {
  assert.match(chatInterfaceStyles, /\.tooltip \{[\s\S]*top: calc\(100% \+ 8px\);/);
  assert.doesNotMatch(chatInterfaceStyles, /\.tooltip \{[\s\S]*bottom: calc\(100% \+ 8px\);/);
});
