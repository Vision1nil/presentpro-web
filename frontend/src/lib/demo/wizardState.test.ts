import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_DEMO_WIZARD_STATE,
  buildDemoSessionSummary,
  isDemoWizardState,
  serializeDemoWizardState,
} from "./wizardState";

test("default state is valid demo wizard state", () => {
  assert.equal(isDemoWizardState(DEFAULT_DEMO_WIZARD_STATE), true);
});

test("serialize roundtrips a valid state", () => {
  const json = serializeDemoWizardState(DEFAULT_DEMO_WIZARD_STATE);
  assert.ok(json);
  const parsed = JSON.parse(json as string) as unknown;
  assert.equal(isDemoWizardState(parsed), true);
});

test("session summary reflects selected track and timing mode", () => {
  const decaSummary = buildDemoSessionSummary({
    ...DEFAULT_DEMO_WIZARD_STATE,
    track: "deca",
  });
  assert.match(decaSummary, /10 min prep/);
  assert.match(decaSummary, /5 min speaking/);

  const interviewSummary = buildDemoSessionSummary({
    ...DEFAULT_DEMO_WIZARD_STATE,
    track: "interview",
    interviewMode: "prep-time",
  });
  assert.match(interviewSummary, /9 min prep/);
  assert.match(interviewSummary, /5 min speaking/);
});
