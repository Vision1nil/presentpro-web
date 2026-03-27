import test from "node:test";
import assert from "node:assert/strict";
import { createGeneratedScenarioDraft } from "./generatedScenarioDraft";
import type { GeneratedDecaScenario } from "@/lib/types/drills";

function installStorageMock() {
  const storage = new Map<string, string>();
  const localStorage = {
    getItem(key: string) {
      return storage.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      storage.set(key, value);
    },
    removeItem(key: string) {
      storage.delete(key);
    },
    clear() {
      storage.clear();
    },
  };

  Object.assign(globalThis, {
    window: globalThis,
    localStorage,
  });
}

function buildDecaScenario(
  overrides: Partial<GeneratedDecaScenario> = {}
): GeneratedDecaScenario {
  return {
    type: "deca",
    title: "Generated DECA Drill",
    summary: "Summary",
    eventCode: "BLTDM",
    eventName: "Business Law and Ethics Team Decision Making",
    cluster: "businessManagementAdmin",
    participantInstructions: ["Instruction"],
    twentyFirstCenturySkills: ["Skill"],
    performanceIndicators: ["Indicator"],
    eventSituation: {
      role: "Role",
      organization: "Organization",
      context: ["Context"],
      task: "Task",
      presentationSetup: "Setup",
    },
    judgeRolePlay: {
      role: "Judge",
      motivation: "Motivation",
      openingLine: "Opening",
      followUpQuestions: ["Question"],
      closingLine: "Closing",
    },
    ...overrides,
  };
}

test("generated TDM DECA drafts persist team-roleplay metadata", () => {
  installStorageMock();

  const draft = createGeneratedScenarioDraft(buildDecaScenario());

  assert.equal(draft.isTeamRoleplay, true);
  assert.equal(draft.expectedSpeakerCount, 2);
});

test("generated solo DECA drafts remain single-speaker", () => {
  installStorageMock();

  const draft = createGeneratedScenarioDraft(buildDecaScenario({
    eventCode: "HRM",
    eventName: "Human Resources Management",
  }));

  assert.equal(draft.isTeamRoleplay, undefined);
  assert.equal(draft.expectedSpeakerCount, undefined);
});
