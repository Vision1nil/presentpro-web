/**
 * Interview Output Contract
 * Defines the required JSON structure for coach feedback
 */

export const INTERVIEW_OUTPUT_CONTRACT = `
## OUTPUT FORMAT (STRICT JSON)

You MUST respond with valid JSON matching this exact structure:

{
  "feedback": "Your ~300 word feedback here. Be specific, reference their actual words. Structure: 1) What made their answer memorable, 2) The gap that could cost them the offer, 3) Specific reframe with example phrasing, 4) How to make it uniquely theirs.",
  "expandableSentences": [
    {
      "text": "Exact sentence from your feedback that could be expanded",
      "topic": "Brief topic label (e.g., 'STAR Structure', 'Specificity', 'Authenticity')"
    }
  ],
  "suggestedQuestions": [
    "Question the user should ask to get deeper feedback (e.g., 'How can I quantify my impact better?')",
    "Second question targeting a different aspect of their answer"
  ]
}

REQUIREMENTS:
- feedback: ~300 words maximum, direct and actionable
- expandableSentences: exactly 3-5 sentences from your feedback worth expanding on
- suggestedQuestions: exactly 2 questions that would help them improve most
- STAR is ONE tool, not the only framework - suggest creative approaches
- Reference specific moments from their transcript
- Be encouraging but honest - they need real feedback to land the job
`;
