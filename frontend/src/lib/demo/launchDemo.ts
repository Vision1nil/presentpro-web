/**
 * Prepares and saves the demo draft from wizard state.
 * Call before navigating to /demo/session so DemoSessionClient loads the correct setup.
 */
import { saveDraft } from "@/lib/storage/draftStorage";
import { saveDemoWizardState } from "@/lib/demo/wizardStorage";
import {
  buildDemoDecaScenarioText,
  buildInterviewScenarioPrompt,
  findDemoInterviewScenario,
  findDemoRoleplay,
} from "@/lib/demo/sessionBuilder";
import type { DemoWizardState } from "./wizardState";

export function prepareDemoFromWizardState(wizardState: DemoWizardState): void {
  saveDemoWizardState(wizardState);

  if (wizardState.track === "deca") {
    const roleplay = findDemoRoleplay(wizardState.decaEventCode);
    if (!roleplay) {
      throw new Error("Demo scenario is unavailable for that event.");
    }
    saveDraft({
      mode: "deca",
      subject: buildDemoDecaScenarioText(roleplay),
      targetDurationSeconds: 5 * 60,
      decaCluster: roleplay.cluster,
      autoEndEnabled: true,
      origin: "demo",
    });
    return;
  }

  const scenario = findDemoInterviewScenario(
    wizardState.interviewCluster,
    wizardState.interviewMode
  );
  if (!scenario) {
    throw new Error("Demo interview scenario is unavailable for that cluster.");
  }
  saveDraft({
    mode: "jobInterviewPrep",
    subject: buildInterviewScenarioPrompt(scenario),
    targetDurationSeconds: 5 * 60,
    interviewCluster: scenario.category,
    interviewScenarioId: scenario.id,
    interviewScenarioMode: wizardState.interviewMode,
    interviewQuestions: scenario.questions.slice(0, 3),
    autoEndEnabled: true,
    origin: "demo",
  });
}
