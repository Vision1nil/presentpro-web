/**
 * DECA Output Contract
 * Defines the structure of feedback output
 */

export const DECA_OUTPUT_CONTRACT = `
## Output Requirements
Return feedback that is prioritized, specific, actionable, and judge-aligned. Use markdown formatting.

Structure your response as:

**Summary** (2-3 sentences)
What the student did and the biggest opportunity for improvement.

**What Judges Would Score High**
- List 2-3 specific things done well, with evidence from transcript

**Top Fixes (prioritized)**
1. [Most important fix] - Quote the problematic phrase, explain why, provide rewrite
2. [Second fix] - Quote, explain, rewrite
3. [Third fix if needed] - Quote, explain, rewrite

**Content Upgrade**
- One specific recommendation to add or strengthen
- Include: what to say, why it matters, conservative quantification example

**Delivery Note** (one paragraph)
- Combine pace/filler observations with posture notes
- Only mention if metrics show issues

**Rewrite: Opening** (if weak)
Provide an improved 2-3 sentence opening that establishes the problem and objective.

**Rewrite: Close** (if weak)
Provide an improved close with summary and clear ask.

**Q&A Prep**
One likely skeptical judge question and a structured answer outline.

Do not write a full script. Keep total response under 600 words.`;
