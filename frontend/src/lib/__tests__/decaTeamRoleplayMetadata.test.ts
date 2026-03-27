import test from "node:test";
import assert from "node:assert/strict";
import { getDecaEvent } from "../types/drills";

const teamRoleplayEventCodes = [
  "BLTDM",
  "BTDM",
  "ETDM",
  "FTDM",
  "HTDM",
  "MTDM",
  "STDM",
  "TTDM",
] as const;

const soloEventCodes = [
  "PBM",
  "HRM",
  "BSM",
  "PEN",
  "ENT",
  "PFN",
  "ACT",
  "BFS",
  "PFL",
  "PHT",
  "HLM",
  "QSR",
  "RFSM",
  "PMK",
  "AAM",
  "ASM",
  "FMS",
  "MCS",
  "RMS",
  "SEM",
] as const;

test("TDM DECA events expose team-roleplay metadata", () => {
  for (const code of teamRoleplayEventCodes) {
    const event = getDecaEvent(code);

    assert.ok(event, `Expected ${code} to be available`);
    assert.equal(event?.isTeamRoleplay, true, `${code} should be marked as team roleplay`);
    assert.equal(event?.expectedSpeakerCount, 2, `${code} should expect two speakers`);
  }
});

test("solo DECA events do not expose team-roleplay metadata", () => {
  for (const code of soloEventCodes) {
    const event = getDecaEvent(code);

    assert.ok(event, `Expected ${code} to be available`);
    assert.equal(event?.isTeamRoleplay, undefined, `${code} should not be marked as team roleplay`);
    assert.equal(event?.expectedSpeakerCount, undefined, `${code} should not set expected speaker count`);
  }
});
