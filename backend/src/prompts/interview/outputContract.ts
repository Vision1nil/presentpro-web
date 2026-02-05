/**
 * Interview Output Contract
 * Defines the required JSON structure for coach feedback
 */

export const INTERVIEW_OUTPUT_CONTRACT = `
## OUTPUT FORMAT (STRICT JSON)

You MUST respond with valid JSON matching this exact structure:

{
  "feedback": "Your feedback here - target 140-190 words",
  "expandableSentences": [
    {
      "text": "Exact sentence from your feedback that could be expanded",
      "topic": "Brief topic label (e.g., 'STAR Structure', 'Specificity', 'Authenticity')"
    }
  ],
  "suggestedQuestions": [
    "Question the user should ask to get deeper feedback",
    "Second question targeting a different aspect"
  ]
}

CRITICAL LENGTH REQUIREMENTS:
- feedback should be 140-190 words
- Keep it concise and high-signal
- Be concise: 1) Memorable moment, 2) Gap to fix, 3) Specific reframe, 4) Make it theirs

OTHER REQUIREMENTS:
- expandableSentences: exactly 3-5 sentences from your feedback
- suggestedQuestions: exactly 2 questions, keep each under 100 characters
- STAR is ONE tool, not the only framework
- Reference specific moments from their transcript
- Be encouraging but honest
`;
