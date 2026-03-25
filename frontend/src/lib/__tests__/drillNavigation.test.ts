import test from "node:test";
import assert from "node:assert/strict";
import {
  getGeneratedDrillBackPath,
  getPrepareBackPath,
} from "../drillNavigation";

test("generated DECA drill detail links back to the event page", () => {
  assert.equal(getGeneratedDrillBackPath({
    type: "deca",
    title: "Service Recovery Reset",
    eventCode: "HRM",
    eventName: "Human Resources Management",
    participantInstructions: [],
    twentyFirstCenturySkills: [],
    performanceIndicators: [],
    eventSituation: {
      role: "HR manager",
      organization: "Harbor Point Hotels",
      context: [],
      task: "Prepare a recovery plan.",
      presentationSetup: "Present to leadership.",
    },
    judgeRolePlay: {
      role: "Regional director",
      motivation: "Need a practical plan.",
      openingLine: "Walk me through it.",
      followUpQuestions: [],
      closingLine: "Thanks.",
    },
  }), "/app/drills/deca/hrm");
});

test("generated interview drill detail links back to the interview cluster page", () => {
  assert.equal(getGeneratedDrillBackPath({
    type: "interview",
    title: "Growth Strategy Pressure Test",
    description: "Final-round consulting interview.",
    mode: "real-time",
    questionCount: 4,
    cluster: "consulting",
    interviewerContext: {
      role: "Engagement Manager",
      setting: "Final round",
      openingLine: "Let's begin.",
    },
    questions: [],
  }), "/app/drills/job-interview/consulting");
});

test("generated DECA prep links back to the event page instead of saved scenarios", () => {
  assert.equal(getPrepareBackPath({
    generatedDrill: {
      type: "deca",
      title: "Service Recovery Reset",
      eventCode: "HRM",
      eventName: "Human Resources Management",
      participantInstructions: [],
      twentyFirstCenturySkills: [],
      performanceIndicators: [],
      eventSituation: {
        role: "HR manager",
        organization: "Harbor Point Hotels",
        context: [],
        task: "Prepare a recovery plan.",
        presentationSetup: "Present to leadership.",
      },
      judgeRolePlay: {
        role: "Regional director",
        motivation: "Need a practical plan.",
        openingLine: "Walk me through it.",
        followUpQuestions: [],
        closingLine: "Thanks.",
      },
    },
    decaCluster: "businessManagementAdmin",
  }), "/app/drills/deca/hrm");
});

test("generated interview prep links back to the interview cluster page", () => {
  assert.equal(getPrepareBackPath({
    generatedDrill: {
      type: "interview",
      title: "Growth Strategy Pressure Test",
      description: "Final-round consulting interview.",
      mode: "real-time",
      questionCount: 4,
      interviewerContext: {
        role: "Engagement Manager",
        setting: "Final round",
        openingLine: "Let's begin.",
      },
    },
    interviewCluster: "consulting",
  }), "/app/drills/job-interview/consulting");
});
