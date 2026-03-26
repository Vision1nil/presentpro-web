import type { GeneratedAIScenario } from "./types/drills";
import type { SelfPracticeDraft } from "./types/practice";

export function getGeneratedDrillBackPath(scenario: GeneratedAIScenario): string {
  if (scenario.type === "deca") {
    return `/app/drills/deca/${scenario.eventCode.toLowerCase()}`;
  }

  return `/app/drills/job-interview/${scenario.cluster}`;
}

export function getPrepareBackPath(params: {
  type?: "deca" | "interview" | null;
  roleplayEventCode?: string | null;
  interviewCategory?: string | null;
  generatedDrill?: SelfPracticeDraft["generatedDrill"];
  decaCluster?: SelfPracticeDraft["decaCluster"];
  interviewCluster?: SelfPracticeDraft["interviewCluster"];
}): string {
  if (params.type === "deca" && params.roleplayEventCode) {
    return `/app/drills/deca/${params.roleplayEventCode.toLowerCase()}`;
  }

  if (params.type === "interview" && params.interviewCategory) {
    return `/app/drills/job-interview/${params.interviewCategory}`;
  }

  if (params.generatedDrill?.type === "deca") {
    return `/app/drills/deca/${params.generatedDrill.eventCode.toLowerCase()}`;
  }

  if (params.generatedDrill?.type === "interview") {
    const interviewCluster = params.interviewCluster ?? "general";
    return `/app/drills/job-interview/${interviewCluster}`;
  }

  if (params.decaCluster) {
    return "/app/drills/deca";
  }

  if (params.interviewCluster) {
    return `/app/drills/job-interview/${params.interviewCluster}`;
  }

  return "/app/drills";
}
