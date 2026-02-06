/**
 * DECA Output Contract
 * Defines the required JSON structure for coach feedback
 */

export const DECA_OUTPUT_CONTRACT = `
## OUTPUT FORMAT (STRICT JSON)

You MUST respond with valid JSON matching this exact structure:

{
  "feedback": "Your feedback here - target 140-190 words",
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
- feedback should be 140-190 words
- Keep it concise and high-signal
- Be concise: 1) Quick win, 2) Biggest issue, 3) Specific fix with example, 4) DECA connection

OTHER REQUIREMENTS:
- feedback must be clearly separated into short sections with visible spacing (use blank lines)
- Include at least 1 specific strength the user should keep doing
- Include 2-3 specific improvement actions the user can apply in their next attempt
- Do NOT use em dashes
- expandableSentences: exactly 3-5 sentences from your feedback
- suggestedQuestions: exactly 2 clickable follow-up questions the user can ask YOU
- Each suggested question must unpack a specific point from your feedback
- Suggested questions must be written as direct questions (end with "?")
- Prefer forms like "How...", "What...", "Can you...", "Could you..."
- Avoid generic intake questions unless missing context blocks actionable coaching
- keep each suggested question under 100 characters
- Address Performance Indicators (PIs) if provided
- Reference specific moments from their transcript
- Be encouraging but honest
`;
