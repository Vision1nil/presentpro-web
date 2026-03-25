import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

function readSource(path: string) {
  return readFileSync(resolve(process.cwd(), path), "utf8");
}

const demoSessionClientSource = readSource("src/app/demo/session/DemoSessionClient.tsx");
const sessionBuilderSource = readSource("src/lib/demo/sessionBuilder.ts");
const sharedSessionPageSource = readSource("src/app/app/custom-practice/session/page.tsx");
const sharedSessionViewSource = readSource("src/app/app/custom-practice/session/SessionView.tsx");
const sharedSessionStylesSource = readSource("src/app/app/custom-practice/session/session.module.css");
const sessionFinalizationSource = readSource("src/app/app/custom-practice/session/hooks/useSessionFinalization.ts");
const speechServiceSource = readSource("src/lib/services/SpeechService.ts");
const apiSource = readSource("src/lib/services/api.ts");

test("demo DECA session launch uses a published structured scenario instead of runtime PDF extraction", () => {
  assert.doesNotMatch(demoSessionClientSource, /extractPdfFromUrl/);
  assert.match(demoSessionClientSource, /getPublicDecaCatalog\(/);
  assert.match(demoSessionClientSource, /getPublicDecaCatalogScenario\(/);
  assert.match(demoSessionClientSource, /buildGeneratedDecaScenarioText/);
  assert.match(sessionBuilderSource, /export function buildGeneratedDecaScenarioText/);
});

test("demo DECA roleplay selection prefers the oldest published scenario for the chosen event", () => {
  assert.match(sessionBuilderSource, /export function selectOldestPublicDecaCatalogScenario/);
  assert.match(sessionBuilderSource, /new Date\(left\.createdAt\)\.getTime\(\) - new Date\(right\.createdAt\)\.getTime\(\)/);
  assert.match(demoSessionClientSource, /selectOldestPublicDecaCatalogScenario\(catalog\.scenarios\)/);
});

test("demo interview real-time path launches immediately after entering the starting step", () => {
  assert.match(
    demoSessionClientSource,
    /if \(step === "starting" && wizardState && !prepRequired\) \{\s*void launchDemo\(\);\s*\}/
  );
});

test("demo session only resumes from a server-backed in-progress demo and clears stale local state otherwise", () => {
  assert.match(demoSessionClientSource, /demoState\.demo\.status === "in_progress" && demoState\.demo\.sessionId/);
  assert.match(demoSessionClientSource, /restoreDemoDraftFromSession/);
  assert.match(demoSessionClientSource, /clearDraft\(\);/);
  assert.match(demoSessionClientSource, /clearCompletedSession\(\);/);
});

test("shared session flow does not start a demo recording before the server demo lifecycle succeeds", () => {
  assert.match(sharedSessionPageSource, /if \(draft\.origin === "demo"\)/);
  assert.match(sharedSessionPageSource, /await startLocalRecording\(lifecycle\.sessionId\)/);
  assert.match(sharedSessionPageSource, /Failed to start demo session lifecycle/);
  assert.match(sharedSessionPageSource, /Unable to start the demo session/);
});

test("demo live session layout does not pull the shared session container under the public topbar", () => {
  assert.match(sharedSessionPageSource, /layoutScope=\{isDemoRoute \? "embedded" : "app-shell"\}/);
  assert.match(sharedSessionViewSource, /layoutScope === "embedded" \? styles\.embeddedContainer : ""/);
  assert.match(sharedSessionStylesSource, /\.embeddedContainer \{[\s\S]*margin: 0;/);
});

test("speech service preserves the recorder mime type instead of hard-coding audio/webm", () => {
  assert.doesNotMatch(speechServiceSource, /new Blob\(this\._audioChunks, \{ type: 'audio\/webm' \}\)/);
  assert.match(speechServiceSource, /private _recordingMimeType = "audio\/webm"/);
  assert.match(speechServiceSource, /this\._recordingMimeType = this\._normalizeAudioMimeType\(recorder\.mimeType \|\| mimeType\);/);
  assert.match(speechServiceSource, /private _normalizeAudioMimeType\(mimeType: string\): string/);
});

test("transcription upload does not always name the file recording.webm", () => {
  assert.doesNotMatch(apiSource, /formData\.append\('audio', audioBlob, 'recording\.webm'\)/);
  assert.match(apiSource, /prepareAudioUploadBlob\(audioBlob\)/);
  assert.match(apiSource, /inferAudioMimeTypeFromSignature/);
  assert.match(apiSource, /resolveAudioUploadFilename\(preparedAudioBlob\)/);
});

test("authenticated demo session does not expose a configuration back button", () => {
  assert.doesNotMatch(demoSessionClientSource, /Back to demo configuration/);
  assert.doesNotMatch(demoSessionClientSource, /Change demo setup/);
});

test("demo session finalization does not call the paid-only label generator", () => {
  assert.match(sessionFinalizationSource, /draft\.origin === "demo"/);
  assert.match(sessionFinalizationSource, /demoSessionTitle\(draft\)/);
  assert.match(sessionFinalizationSource, /await generateSessionLabel\(draft\.subject\)/);
});
