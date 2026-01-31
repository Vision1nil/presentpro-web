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

**Content & Strategy Critique** (HIGHEST PRIORITY - 25-30% of your feedback)
This is the most important section. Evaluate the quality of their actual business ideas and strategy:
- Is their core idea/recommendation sound? Would it actually work?
- Are there flaws in their business logic or assumptions?
- What's missing from their strategy that judges would expect?
- Are their recommendations too generic, unrealistic, or poorly prioritized?
- Do they understand the customer/market problem correctly?
- Are their numbers/projections credible or did they pull them from thin air?

For each issue: Quote what they said → Explain why it's weak → Provide a stronger alternative

**Top Fixes (prioritized, minimum 3, maximum 10)**
List specific problems from the transcript that need fixing:
1. [Fix] - Quote the problematic phrase, explain why, provide rewrite
2. [Fix] - Quote, explain, rewrite
3. [Fix] - Quote, explain, rewrite
...continue up to 10 if needed

Focus on: weak arguments, missing evidence, vague language, poor transitions, hedging, rambling, missing constraints, no quantification, weak close/ask.

**Delivery Note** (one paragraph)
- Combine pace/filler observations with posture notes
- Only mention if metrics show issues

**Rewrite: Opening** (if weak)
Provide an improved 2-3 sentence opening that establishes the problem and objective.

**Rewrite: Close** (if weak)
Provide an improved close with summary and clear ask.

**Q&A Prep**
One likely skeptical judge question and a structured answer outline.

Do not write a full script. Keep total response under 750 words. Prioritize content quality over delivery, but both matter.`;
