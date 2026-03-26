import { DECA_ROLEPLAYS } from "@/lib/data/deca-roleplays";
import { INTERVIEW_SCENARIOS } from "@/lib/data/interview-scenarios";
import { getDecaEvent, type DecaRoleplay, type GeneratedDecaScenario, type InterviewScenario } from "@/lib/types/drills";
import type { PublicDecaCatalogScenarioSummary } from "@/lib/types/publicDecaCatalog";
import type { DemoWizardState } from "./wizardState";

export function findDemoRoleplay(eventCode: DemoWizardState["decaEventCode"]) {
  const roleplays = DECA_ROLEPLAYS.filter((roleplay) => roleplay.eventCode === eventCode);
  if (roleplays.length === 0) return null;

  const officialDistrictRoleplays = roleplays
    .map((roleplay) => {
      const yearMatch = roleplay.title.match(/\b(20\d{2})\b/);
      return {
        roleplay,
        year: yearMatch ? Number(yearMatch[1]) : 0,
        isOfficialDistrict: /district/i.test(roleplay.title) || /district/i.test(roleplay.pdfUrl),
      };
    })
    .filter((entry) => entry.isOfficialDistrict)
    .sort((left, right) => left.year - right.year);

  return officialDistrictRoleplays[0]?.roleplay ?? roleplays[0] ?? null;
}

export function selectOldestPublicDecaCatalogScenario(
  scenarios: PublicDecaCatalogScenarioSummary[]
): PublicDecaCatalogScenarioSummary | null {
  if (scenarios.length === 0) {
    return null;
  }

  return [...scenarios].sort(
    (left, right) =>
      new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime()
  )[0] ?? null;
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

export function buildDemoDecaScenarioText(roleplay: DecaRoleplay): string {
  const eventInfo = getDecaEvent(roleplay.eventCode);
  const eventHeader = eventInfo
    ? `DECA Event: ${roleplay.eventCode} - ${eventInfo.name}`
    : `DECA Event: ${roleplay.eventCode}`;

  return [
    eventHeader,
    `Scenario Title: ${roleplay.title}`,
    `Primary Focus: ${roleplay.topic}`,
    "",
    "Demo Scenario:",
    roleplay.description,
    "",
    "Roleplay Instructions:",
    "You are participating in a shortened DECA roleplay demo.",
    "Present a clear recommendation, explain your reasoning, and speak as if you are responding to the judge in competition.",
    "This built-in demo scenario is intentionally shorter than the full PresentPro experience.",
  ].join("\n");
}

export function buildGeneratedDecaScenarioText(scenario: GeneratedDecaScenario): string {
  return [
    scenario.eventCode,
    "CAREER CLUSTER",
    scenario.cluster,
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
