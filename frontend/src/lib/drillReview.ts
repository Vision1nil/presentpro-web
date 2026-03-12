import type { CompletedSessionContext } from "./types/practice.js";

export interface DrillReviewContent {
  buttonLabel: string;
  intro: string;
  modalTitle: string;
  contentLabel: string;
  content: string;
  sourceUrl?: string;
}

export function getDrillReviewContent(
  session: CompletedSessionContext | null
): DrillReviewContent | null {
  const content = session?.subject?.trim();
  if (!session || session.origin !== "drills" || !content) {
    return null;
  }

  if (session.mode === "deca") {
    return {
      buttonLabel: "View Roleplay",
      intro:
        session.drillSourceUrl
          ? "Open the original DECA roleplay PDF used for this session so you can compare your response against the actual packet."
          : "Open the exact roleplay brief that was loaded into this session so you can compare your response against the prompt.",
      modalTitle: "Original Roleplay",
      contentLabel: session.drillSourceUrl ? "Roleplay PDF" : "Roleplay Brief",
      content,
      sourceUrl: session.drillSourceUrl,
    };
  }

  if (session.mode === "jobInterviewPrep") {
    return {
      buttonLabel: "View Scenario",
      intro:
        "Open the exact scenario packet that was loaded into this session so you can review the prompt alongside your transcript.",
      modalTitle: "Original Scenario",
      contentLabel: "Scenario Packet",
      content,
    };
  }

  return {
    buttonLabel: "View Prompt",
    intro:
      "Open the original prompt that was loaded into this session so you can compare it against your completed practice.",
    modalTitle: "Original Prompt",
    contentLabel: "Prompt",
    content,
  };
}
