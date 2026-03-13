import { DECA_ROLEPLAYS } from "@/lib/data/deca-roleplays";
import { INTERVIEW_SCENARIOS } from "@/lib/data/interview-scenarios";
import { getDecaEvent, type InterviewScenario } from "@/lib/types/drills";
import type { DemoWizardState } from "./wizardState";

export function findDemoRoleplay(eventCode: DemoWizardState["decaEventCode"]) {
  return DECA_ROLEPLAYS.find((roleplay) => roleplay.eventCode === eventCode) ?? null;
}

export function buildDemoDecaPrompt(params: {
  eventCode: DemoWizardState["decaEventCode"];
  extractedText: string;
}): string {
  const eventInfo = getDecaEvent(params.eventCode);
  const eventPrefix = eventInfo
    ? `DECA Event: ${params.eventCode} - ${eventInfo.name}\n\n`
    : `DECA Event: ${params.eventCode}\n\n`;
  return `${eventPrefix}${params.extractedText}`;
}

function firstThreeQuestionScenario(
  cluster: DemoWizardState["interviewCluster"],
  mode: DemoWizardState["interviewMode"]
): InterviewScenario | null {
  return (
    INTERVIEW_SCENARIOS.find((scenario) =>
      scenario.category === cluster &&
      scenario.mode === mode &&
      scenario.questionCount === 3
    ) ?? null
  );
}

export function findDemoInterviewScenario(
  cluster: DemoWizardState["interviewCluster"],
  mode: DemoWizardState["interviewMode"]
) {
  return firstThreeQuestionScenario(cluster, mode);
}

export function buildInterviewScenarioPrompt(scenario: InterviewScenario): string {
  const lines: string[] = [];
  lines.push(`Interview Scenario: ${scenario.title}`);
  lines.push("");
  lines.push(scenario.description);
  lines.push("");
  lines.push("Questions:");
  lines.push("");

  scenario.questions.slice(0, 3).forEach((question, index) => {
    lines.push(`${index + 1}. ${question.text}`);
    lines.push(`   Type: ${question.type}`);
    lines.push("");
  });

  return lines.join("\n");
}
