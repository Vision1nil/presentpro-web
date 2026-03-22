import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const transcriptPageSource = readSource("src/app/app/custom-practice/transcript/page.tsx");
const demoPricingClientSource = readSource("src/app/demo/pricing/DemoPricingClient.tsx");
const appShellStylesSource = readSource("src/app/app/app.module.css");
const profileStylesSource = readSource("src/app/app/profile/profile.module.css");

test("demo transcript upgrade modal embeds the shared demo pricing plans inline", () => {
  assert.match(transcriptPageSource, /<DemoPricingClient variant="modal" \/>/);
  assert.match(demoPricingClientSource, /variant\?: "page" \| "modal"/);
});

test("demo transcript side panel appears only after the upgrade modal is dismissed", () => {
  assert.match(
    transcriptPageSource,
    /const \[demoUpgradePanelDismissed, setDemoUpgradePanelDismissed\] = useState\(false\);/
  );
  assert.match(
    transcriptPageSource,
    /isDemoSession && coachNotesState\.status === "complete" && demoUpgradePanelDismissed/
  );
});

test("demo transcript actions link to feature exploration instead of returning to demo home", () => {
  assert.match(transcriptPageSource, /href=\{isDemoSession \? "\/" : "\/app"\}/);
  assert.match(transcriptPageSource, /\{isDemoSession \? "Explore Features" : "Back to Dashboard"\}/);
  assert.doesNotMatch(transcriptPageSource, /Back to Demo Home/);
});

test("app shell sign out button uses the green primary treatment", () => {
  assert.match(appShellStylesSource, /\.signOutBtn \{[\s\S]*background: var\(--pp-primary\);/);
  assert.match(appShellStylesSource, /\.signOutBtn \{[\s\S]*color: white;/);
  assert.match(profileStylesSource, /\.signOutBtn \{[\s\S]*background: var\(--pp-primary\);/);
  assert.match(profileStylesSource, /\.signOutBtn \{[\s\S]*color: white;/);
});
