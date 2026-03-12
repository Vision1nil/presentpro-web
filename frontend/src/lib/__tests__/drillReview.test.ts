import test from "node:test";
import assert from "node:assert/strict";
import { getDrillReviewContent } from "../drillReview.js";
import type { CompletedSessionContext } from "../types/practice.js";

function createSession(overrides: Partial<CompletedSessionContext> = {}): CompletedSessionContext {
  return {
    sessionId: "session-123",
    draftId: "draft-123",
    actualDurationSeconds: 600,
    targetDurationSeconds: 600,
    completedAt: 1_741_398_400_000,
    ...overrides,
  };
}

test("getDrillReviewContent returns roleplay copy for completed DECA drills", () => {
  const result = getDrillReviewContent(
    createSession({
      origin: "drills",
      mode: "deca",
      subject: "DECA Event: PMK\n\nYou are meeting with the judge.",
      drillSourceUrl: "https://example.com/deca-roleplay.pdf",
    })
  );

  assert.deepEqual(result, {
    buttonLabel: "View Roleplay",
    intro:
      "Open the original DECA roleplay PDF used for this session so you can compare your response against the actual packet.",
    modalTitle: "Original Roleplay",
    contentLabel: "Roleplay PDF",
    content: "DECA Event: PMK\n\nYou are meeting with the judge.",
    sourceUrl: "https://example.com/deca-roleplay.pdf",
  });
});

test("getDrillReviewContent returns scenario copy for completed interview drills", () => {
  const result = getDrillReviewContent(
    createSession({
      origin: "drills",
      mode: "jobInterviewPrep",
      subject: "Interview Scenario: Growth Associate\n\nQuestions:\n1. Tell me about yourself.",
    })
  );

  assert.deepEqual(result, {
    buttonLabel: "View Scenario",
    intro:
      "Open the exact scenario packet that was loaded into this session so you can review the prompt alongside your transcript.",
    modalTitle: "Original Scenario",
    contentLabel: "Scenario Packet",
    content: "Interview Scenario: Growth Associate\n\nQuestions:\n1. Tell me about yourself.",
  });
});

test("getDrillReviewContent returns null when there is no drill brief to show", () => {
  assert.equal(
    getDrillReviewContent(
      createSession({
        origin: "custom-practice",
        mode: "generalPresentation",
        subject: "Pitch the new product roadmap",
      })
    ),
    null
  );

  assert.equal(
    getDrillReviewContent(
      createSession({
        origin: "drills",
        mode: "deca",
        subject: "   ",
      })
    ),
    null
  );
});
