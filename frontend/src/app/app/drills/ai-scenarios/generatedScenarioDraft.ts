"use client";

import { saveDraft } from "@/lib/storage/draftStorage";
import type { PublicDecaCatalogScenario } from "@/lib/types/publicDecaCatalog";
import {
  DECA_CLUSTERS,
  getDecaEvent,
  type GeneratedAIScenario,
  type GeneratedDecaScenario,
  type GeneratedInterviewScenario,
} from "@/lib/types/drills";

export const DEFAULT_PREP_MINUTES = 10;

function formatInterviewSubject(scenario: GeneratedInterviewScenario): string {
  return [
    `Interview Scenario: ${scenario.title}`,
    "",
    `Cluster: ${scenario.cluster}`,
    `Mode: ${scenario.mode}`,
    "",
    scenario.description,
    "",
    "Interviewer Context",
    `Role: ${scenario.interviewerContext.role}`,
    `Setting: ${scenario.interviewerContext.setting}`,
    `Opening Line: ${scenario.interviewerContext.openingLine}`,
    "",
    "Questions",
    ...scenario.questions.flatMap((question, index) => [
      `${index + 1}. ${question.text}`,
      "",
    ]),
  ].join("\n").trim();
}

function formatDecaSubject(scenario: GeneratedDecaScenario): string {
  return [
    scenario.eventCode,
    "CAREER CLUSTER",
    DECA_CLUSTERS.find((cluster) => cluster.id === scenario.cluster)?.name ?? scenario.cluster,
    scenario.eventName.toUpperCase(),
    "",
    "PARTICIPANT INSTRUCTIONS",
    ...scenario.participantInstructions,
    "",
    "21st CENTURY SKILLS",
    ...scenario.twentyFirstCenturySkills,
    "",
    "PERFORMANCE INDICATORS",
    ...scenario.performanceIndicators,
    "",
    "EVENT SITUATION",
    `You are the ${scenario.eventSituation.role} for ${scenario.eventSituation.organization}.`,
    ...scenario.eventSituation.context,
    scenario.eventSituation.task,
    scenario.eventSituation.presentationSetup,
    "",
    "JUDGE ROLE-PLAY CHARACTERIZATION",
    `The judge is the ${scenario.judgeRolePlay.role}.`,
    scenario.judgeRolePlay.motivation,
    scenario.judgeRolePlay.openingLine,
    "",
    "JUDGE QUESTIONS",
    ...scenario.judgeRolePlay.followUpQuestions.map((question, index) => `${index + 1}. ${question}`),
    "",
    scenario.judgeRolePlay.closingLine,
  ].join("\n").trim();
}

function getDecaDraftRoleplayMetadata(eventCode: GeneratedDecaScenario["eventCode"]) {
  const event = getDecaEvent(eventCode);

  return {
    isTeamRoleplay: event?.isTeamRoleplay,
    expectedSpeakerCount: event?.expectedSpeakerCount,
  };
}

export function createGeneratedScenarioDraft(scenario: GeneratedAIScenario) {
  if (scenario.type === "interview") {
    return saveDraft({
      mode: "jobInterviewPrep",
      interviewCluster: scenario.cluster,
      subject: formatInterviewSubject(scenario),
      targetDurationSeconds: scenario.questionCount * 180,
      interviewerRole: scenario.interviewerContext.role,
      interviewQuestions: scenario.questions,
      interviewScenarioMode: scenario.mode,
      autoEndEnabled: true,
      origin: "drills",
      generatedDrill: {
        type: "interview",
        title: scenario.title,
        description: scenario.description,
        mode: scenario.mode,
        questionCount: scenario.questionCount,
        interviewerContext: scenario.interviewerContext,
      },
    });
  }

  const roleplayMetadata = getDecaDraftRoleplayMetadata(scenario.eventCode);

  return saveDraft({
    mode: "deca",
    decaCluster: scenario.cluster,
    isTeamRoleplay: roleplayMetadata.isTeamRoleplay,
    expectedSpeakerCount: roleplayMetadata.expectedSpeakerCount,
    subject: formatDecaSubject(scenario),
    targetDurationSeconds: 10 * 60,
    origin: "drills",
    generatedDrill: {
      type: "deca",
      title: scenario.title,
      summary: scenario.summary,
      eventCode: scenario.eventCode,
      eventName: scenario.eventName,
      participantInstructions: scenario.participantInstructions,
      twentyFirstCenturySkills: scenario.twentyFirstCenturySkills,
      performanceIndicators: scenario.performanceIndicators,
      eventSituation: scenario.eventSituation,
      judgeRolePlay: scenario.judgeRolePlay,
    },
  });
}

export function createGeneratedScenarioDraftFromPublicCatalogScenario(
  scenario: PublicDecaCatalogScenario
) {
  return createGeneratedScenarioDraft(scenario);
}

export function getGeneratedScenarioLaunchPath(params: {
  scenario: GeneratedAIScenario;
  draftId: string;
  prepTimeMinutes?: number;
}): string {
  const { scenario, draftId, prepTimeMinutes = DEFAULT_PREP_MINUTES } = params;

  if (scenario.type === "interview") {
    if (scenario.mode === "prep-time") {
      return `/app/drills/prepare?draftId=${draftId}&prepTime=${prepTimeMinutes}`;
    }

    return `/app/custom-practice/session?draftId=${draftId}`;
  }

  return `/app/drills/prepare?draftId=${draftId}&prepTime=${prepTimeMinutes}`;
}
