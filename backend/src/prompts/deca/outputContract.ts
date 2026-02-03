/**
 * DECA Output Contract
 * Defines the required JSON structure for coach feedback
 */

export const DECA_OUTPUT_CONTRACT = `
## OUTPUT FORMAT (STRICT JSON)

You MUST respond with valid JSON matching this exact structure:

{
  "feedback": "Your ~300 word feedback here. Be specific, reference their actual words. Structure: 1) Quick win they did well, 2) The biggest issue holding them back, 3) Specific fix with example phrasing, 4) How this connects to DECA judging criteria.",
  "expandableSentences": [
    {
      "text": "Exact sentence from your feedback that could be expanded",
      "topic": "Brief topic label (e.g., 'Opening Hook', 'PI Coverage', 'Time Management')"
    }
  ],
  "suggestedQuestions": [
    "Question the user should ask to get deeper feedback (e.g., 'How can I better demonstrate the financial analysis PI?')",
    "Second question targeting a different aspect of their performance"
  ]
}

REQUIREMENTS:
- feedback: ~300 words maximum, direct and actionable
- expandableSentences: exactly 3-5 sentences from your feedback worth expanding on
- suggestedQuestions: exactly 2 questions that would help them improve most
- Address Performance Indicators (PIs) if provided in the scenario
- Reference specific moments from their transcript
- Be encouraging but honest - they need real feedback to improve
`;
