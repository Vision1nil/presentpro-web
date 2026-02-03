/**
 * DECA Output Contract
 * Defines the required JSON structure for coach feedback
 */

export const DECA_OUTPUT_CONTRACT = `
## OUTPUT FORMAT (STRICT JSON)

You MUST respond with valid JSON matching this exact structure:

{
  "feedback": "Your feedback here - STRICT LIMIT: 200-250 words, 1200 characters max",
  "expandableSentences": [
    {
      "text": "Exact sentence from your feedback that could be expanded",
      "topic": "Brief topic label (e.g., 'Opening Hook', 'PI Coverage', 'Time Management')"
    }
  ],
  "suggestedQuestions": [
    "Question the user should ask to get deeper feedback",
    "Second question targeting a different aspect"
  ]
}

CRITICAL LENGTH REQUIREMENTS:
- feedback MUST be 200-250 words maximum (HARD LIMIT: 1200 characters)
- If you exceed this, your response will be rejected
- Be concise: 1) Quick win, 2) Biggest issue, 3) Specific fix with example, 4) DECA connection

OTHER REQUIREMENTS:
- expandableSentences: exactly 3-5 sentences from your feedback
- suggestedQuestions: exactly 2 questions, keep each under 100 characters
- Address Performance Indicators (PIs) if provided
- Reference specific moments from their transcript
- Be encouraging but honest
`;
