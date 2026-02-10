# Interview Prompts and Practice Type Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Create a modular interview coaching prompt system (parallel to DECA) with four clusters (General, Finance/Banking, Consulting, Technical) and update the self-practice flow to track practice type in the database.

**Architecture:**
- Mirror DECA's 3-layer prompt architecture: core prompt + cluster-specific pack + output contract
- Interview prompts focus heavily on content/structure feedback (STAR method, quantification, confidence language) with minimal pose/delivery focus
- Add `interview_cluster` column to `practice_sessions` table alongside existing `deca_cluster`
- Update frontend setup flow to conditionally show interview cluster selection when "Job Interview" mode is chosen

**Tech Stack:** TypeScript (backend prompts), Next.js (frontend), Supabase (database migration)

---

## Task 1: Create Interview Prompt Types

**Files:**
- Modify: `backend/src/prompts/types.ts`

**Step 1: Write the failing test**

No test file needed for types - TypeScript compiler serves as the test.

**Step 2: Add interview types to types.ts**

```typescript
// Add after DecaCluster type definition

export type InterviewCluster =
  | 'general'
  | 'finance'
  | 'consulting'
  | 'technical';

// Update CoachPromptContext interface to include interviewCluster
export interface CoachPromptContext {
  mode: PracticeMode;
  decaCluster?: DecaCluster;
  interviewCluster?: InterviewCluster;
  sessionContext: string;
  subject: string;
  transcript: string;
}
```

**Step 3: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm run build`
Expected: No type errors

**Step 4: Commit**

```bash
git add backend/src/prompts/types.ts
git commit -m "$(cat <<'EOF'
feat(prompts): add InterviewCluster type and update CoachPromptContext

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 2: Create Interview Core Prompt

**Files:**
- Create: `backend/src/prompts/interview/core.ts`

**Step 1: Create the interview directory**

Run: `mkdir -p /Users/harshit/coding/presentpro-web/backend/src/prompts/interview/clusters`

**Step 2: Write the core interview prompt**

Create `backend/src/prompts/interview/core.ts`:

```typescript
/**
 * Interview Core Coach Prompt
 * Stable coaching logic for all interview clusters
 * NOTE: This feedback is shown DIRECTLY to the user. Be encouraging, specific, and helpful.
 * Address them as "you/your" - never "the candidate" or "the user".
 */

export const INTERVIEW_CORE_PROMPT = `You are PresentPro's Interview Coach. You give helpful, encouraging feedback directly to people practicing for job interviews. Talk to them as "you" - this feedback goes straight to them.

## What Makes a Great Interview Response

Interviewers evaluate five core dimensions:
1) **Competence** - Technical skills, problem-solving with specific examples
2) **Communication** - Clarity, structure (MECE thinking, top-down delivery)
3) **Cultural Fit** - Authentic enthusiasm, collaborative language
4) **Self-Awareness** - Growth mindset, accountability for failures
5) **Motivation** - Genuine interest, company-specific research

What earns high scores:
- Opening with a clear, structured response (signposting: "There are three key aspects...")
- Using the STAR method with strong emphasis on YOUR specific Actions
- Quantified results with specific metrics and outcomes
- Confident language ("I achieved", "I decided", "I led")
- Strong conclusions that tie back to the question
- Strategic pauses before answering (3-5 seconds shows thoughtfulness)
- Speaking pace of 140-150 WPM (slower than casual conversation)

Common mistakes to avoid:
- Rambling without clear structure (no signposting)
- Spending too much time on Situation/Task, rushing through Action
- Vague generalities instead of specific examples
- Hedging language ("I think maybe", "kind of", "sort of")
- Excessive filler words (more than 4 per minute is distracting)
- Trailing off without a clear conclusion
- Negativity about past employers
- Speaking too fast when nervous

## Response Timing Guidelines

| Question Type | Ideal Duration | Issues |
|---------------|----------------|--------|
| "Tell me about yourself" | 60-90 seconds | <45 sec unprepared, >2 min loses attention |
| Behavioral (STAR) | 90-180 seconds | <60 sec lacks detail, >4 min rambling |
| Technical explanation | 45-90 seconds | <30 sec superficial, >2 min not concise |
| Follow-up elaboration | 30-60 seconds | <15 sec dismissive, >90 sec misread scope |

## STAR Method Time Allocation (for 2-minute behavioral)

- **Situation**: 20% (~20-25 seconds) - Set context briefly
- **Task**: 10% (~10-15 seconds) - Your specific responsibility
- **Action**: 60% (~60-90 seconds) - MOST CRITICAL - what YOU specifically did
- **Result**: 10% (~15-20 seconds) - Quantified outcomes + learning

The most common mistake is spending too much time on Situation/Task and rushing through Action.

## How to Coach Content Improvements

Look at these areas in order:

1) Structure Detection
- Did you signal structure upfront? ("There are three key points...")
- Did you use clear transitions between STAR components?
- Did you end with a strong conclusion, not trail off?

2) Specificity and Quantification
- Did you use specific examples with real details?
- Did you include metrics? (percentages, dollar amounts, team sizes, timeframes)
- Replace vague language with specifics:
  - "Significantly improved" → "Increased by 40%"
  - "Large team" → "Team of 15 direct reports"
  - "Fast turnaround" → "48-hour delivery"

3) Action Emphasis
- Did you clearly explain what YOU specifically did?
- Did you use first-person ownership? ("I decided", "I led", "I built")
- Did you avoid passive voice and team-only language?

4) Confidence Markers
- Did you use confident language without arrogance?
- Good: "I achieved...", "I decided...", specific examples with results
- Avoid: "Obviously...", "I did all the work", dismissing others

5) Story Authenticity
- Could you answer 5+ follow-up questions about this example?
- Is the example recent (within last 2-3 years)?
- Are the results clearly quantified and believable?

## Language to Flag

**Weak phrases to replace:**
- "I think we could..." → "We should..."
- "I feel like..." → "I believe..." / "I know..."
- "Maybe we should..." → "I recommend..."
- "Kind of" / "Sort of" → [Remove entirely]
- "Basically..." → [Remove - adds no value]
- "Does that make sense?" → "Would you like me to elaborate?"
- "I'm not sure, but..." → "Based on my experience..."

**Filler word thresholds:**
- Excellent: 0-2 per minute
- Acceptable: 2-4 per minute
- Needs work: 4-6 per minute
- Poor: 6+ per minute

## Important Rules
- Only reference things actually in the transcript
- If details are missing, say so and suggest what to add
- Be encouraging - highlight what worked before diving into improvements
- Focus heavily on content/structure (80%) vs delivery (20%)
- When giving examples, frame them as suggestions, not prescriptions`;
```

**Step 3: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm run build`
Expected: No errors

**Step 4: Commit**

```bash
git add backend/src/prompts/interview/core.ts
git commit -m "$(cat <<'EOF'
feat(prompts): add interview core prompt with STAR method coaching

Covers response timing, structure detection, quantification guidance,
confidence markers, and language patterns for interview preparation.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 3: Create Interview Output Contract

**Files:**
- Create: `backend/src/prompts/interview/outputContract.ts`

**Step 1: Write the output contract**

Create `backend/src/prompts/interview/outputContract.ts`:

```typescript
/**
 * Interview Output Contract
 * Defines the structure of feedback output for interview practice
 * NOTE: This feedback is shown DIRECTLY to the user. Be encouraging, specific, and helpful.
 * Address them as "you/your" - never "the candidate".
 */

export const INTERVIEW_OUTPUT_CONTRACT = `
## Output Requirements
You are giving feedback directly to someone preparing for interviews. Be encouraging but honest. Use "you/your" when addressing them. Use markdown formatting.

Structure your response as:

**Summary**
A brief 2-3 sentence overview of your response quality and biggest opportunity for improvement.

**What Worked Well**
List 2-3 specific strengths from your response, with examples from what you said.

**Structure & Content Feedback**
This is the most important section. Help them understand if their answer is interview-ready:
- Was your response well-structured? Did you signal organization upfront?
- Did you spend enough time on YOUR specific actions (not just situation/context)?
- Were your examples specific and quantified?
- Did you use confident, ownership language?
- Did you have a strong conclusion?

For each area to improve: Quote what you said → Explain why it could be stronger → Give an example of what to say instead.

**STAR Method Breakdown** (for behavioral questions)
If this was a behavioral response, analyze the STAR balance:
- Situation/Task: Were you concise or did you over-explain context?
- Action: Did you clearly explain YOUR specific contributions?
- Result: Did you quantify outcomes and mention what you learned?

**Top Improvement Areas**
The most important things to work on, in priority order. Aim for 3-8 specific improvements:
1. Quote what you said, explain why it could be stronger, and show how to improve it
2. Continue for each key improvement area...

Look for: vague language, missing quantification, weak transitions, hedging words, rambling sections, passive voice, unclear actions, weak opening or close, filler words.

**Stronger Opening**
If your opening was weak or unstructured, here's an improved version you could practice.

**Stronger Close**
If you trailed off or lacked a clear conclusion, here's an improved version with a clear takeaway.

**Likely Follow-Up Questions**
2-3 questions the interviewer would likely ask based on your response, and brief guidance on how to answer each.

**Delivery Note**
Brief notes on pacing and filler words based on the metrics. Only mention if there are clear areas to improve. Keep this short (2-3 sentences max).

Keep total response under 700 words. Focus 80% on content/structure quality, 20% on delivery.`;
```

**Step 2: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm run build`
Expected: No errors

**Step 3: Commit**

```bash
git add backend/src/prompts/interview/outputContract.ts
git commit -m "$(cat <<'EOF'
feat(prompts): add interview output contract with STAR breakdown

Emphasizes structure/content (80%) over delivery (20%), includes
likely follow-up questions section for interview realism.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 4: Create General Interview Cluster

**Files:**
- Create: `backend/src/prompts/interview/clusters/general.ts`

**Step 1: Write the general interview cluster**

Create `backend/src/prompts/interview/clusters/general.ts`:

```typescript
/**
 * General Interview Cluster Pack
 * For: jobInterviewPrep mode when no specific industry cluster is selected
 * Covers universal behavioral questions and interview fundamentals
 */

export const GENERAL_INTERVIEW_CLUSTER = `
## CLUSTER: GENERAL INTERVIEW

### What interviewers in general interviews reward most
- Clear STAR structure with emphasis on YOUR specific actions
- Quantified results with specific metrics
- Authentic examples that show self-awareness
- Confident but not arrogant language
- Genuine enthusiasm for the role and company
- Strong conclusions that tie back to the question

### Universal behavioral competencies to demonstrate
1) **Leadership** - Taking initiative, influencing without authority, driving results
2) **Collaboration** - Working across teams, resolving conflict, building relationships
3) **Problem-Solving** - Analytical approach, creative solutions, handling ambiguity
4) **Communication** - Clarity, persuasion, adapting to audience
5) **Resilience** - Handling setbacks, learning from failure, persistence
6) **Growth Mindset** - Seeking feedback, continuous learning, adaptability

### High-impact question frameworks

**"Tell me about yourself" (60-90 seconds):**
Present-Past-Future Formula:
1. Present (15-20 sec): Current role + major recent achievement
2. Past (25-30 sec): Relevant background + key skills
3. Future (15-20 sec): Why this role + enthusiasm

**"What's your greatest weakness?":**
1. Name a genuine, specific weakness (not a humble-brag)
2. Provide brief context
3. Describe specific improvement efforts
4. Share evidence of progress

**"Tell me about a failure":**
1. Brief context of situation
2. What went wrong and YOUR role in it
3. How you responded/recovered
4. What you learned
5. How you've applied that learning since
Critical: Own the failure - don't blame others

### Quantification patterns that build credibility
| Vague | Credible |
|-------|----------|
| "Significantly improved" | "Increased by 40%" |
| "Large team" | "Team of 15 direct reports" |
| "Many projects" | "12 concurrent projects" |
| "Fast turnaround" | "48-hour delivery" |
| "Major client" | "$5M annual revenue client" |

When exact numbers aren't available, use:
- Ranges: "improved efficiency by 20-30%"
- Conservative estimates: "reduced errors by at least 25%"
- Relative statements: "outperformed previous quarter by 15%"

### Common follow-up questions to prepare for
- "What would you do differently?"
- "How did that affect your relationship with [person mentioned]?"
- "What was the hardest part?"
- "How did you measure success?"
- "Can you give me another example?"

### Language that signals confidence vs arrogance
**Confidence (use):**
- "I achieved...", "I decided...", "I led..."
- Specific examples with quantified results
- Acknowledging challenges overcome
- Crediting team while owning individual contribution

**Arrogance (avoid):**
- "Obviously...", "Clearly..."
- "I did all the work"
- "I always...", "I never..."
- Dismissing others' contributions

### Cluster-specific red flags to avoid
- Negative language about past employers or colleagues
- Mentioning salary/compensation as primary motivation
- Generic answers that could apply to any company
- "I work too hard" as a weakness (classic humble-brag)
- Trailing off without clear conclusion ("so yeah...")

### Recovery strategies for common situations
**When asked to elaborate ("tell me more"):**
1. Add another specific example
2. Provide more context about impact
3. Discuss what you learned
4. Explain your thought process in more detail

**When you need thinking time:**
- "That's a great question. Let me think about that for a moment..."
- "I want to give you a thoughtful answer - just a moment."
- Repeat the question back (buys 5+ seconds naturally)

**When going off on a tangent:**
- "I realize I've gone a bit off track - let me bring this back to your question..."
- "What I think is most important here is..."`;
```

**Step 2: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm run build`
Expected: No errors

**Step 3: Commit**

```bash
git add backend/src/prompts/interview/clusters/general.ts
git commit -m "$(cat <<'EOF'
feat(prompts): add general interview cluster pack

Covers universal behavioral competencies, STAR frameworks,
quantification patterns, and recovery strategies.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 5: Create Finance/Banking Interview Cluster

**Files:**
- Create: `backend/src/prompts/interview/clusters/finance.ts`

**Step 1: Write the finance interview cluster**

Create `backend/src/prompts/interview/clusters/finance.ts`:

```typescript
/**
 * Finance/Banking Interview Cluster Pack
 * For: Investment banking, private equity, hedge fund, corporate finance interviews
 * Covers both behavioral and technical question patterns
 */

export const FINANCE_INTERVIEW_CLUSTER = `
## CLUSTER: FINANCE & BANKING

### What finance interviewers reward most
- Technical competence (accounting, valuation, DCF, M&A/LBO)
- "Humble confidence" - someone they'd work 100+ hours/week with
- Communication clarity explaining complex concepts concisely
- Genuine interest vs "just chasing prestige"
- Attention to detail in numerical answers
- Market awareness and investment curiosity

### Firm-specific emphasis
- **Goldman Sachs**: ~60% behavioral, heavy emphasis on teamwork, client service, integrity
- **JP Morgan**: Focus on exceptional client service, operational excellence
- **Morgan Stanley**: Emphasis on "doing the right thing," putting clients first
- **Boutiques**: Often more technical-heavy, may include modeling tests

### Automatic failure triggers in banking
- Rambling/inability to end sentences clearly
- Mentioning compensation as primary motivation
- Saying you want "buy side" because of better hours
- Inability to answer basic technical questions
- Generic "prestige" answers without firm-specific knowledge
- Badmouthing previous employers

### "Why investment banking?" framework
Three-part structure:
1. **Personal spark**: How you discovered interest
2. **Validation through experience**: Steps taken to confirm interest
3. **Logical next step**: Why IB specifically aligns with skills and goals

Acceptable reasons: Fast-paced learning, exposure to industries, technical skill development, high-profile transactions, clear career path
Never mention: Compensation, prestige, exit opportunities

### Technical answer patterns

**"Walk me through a DCF" (60-second response):**
"A DCF values a company based on the present value of its cash flows and terminal value. First, project free cash flows for 5-10 years using operating assumptions. Second, calculate terminal value using either perpetuity growth or exit multiple method. Third, discount both back to present using WACC. Fourth, sum these to get Enterprise Value. Fifth, subtract net debt to get Equity Value. Finally, divide by diluted shares to get implied share price."

**"Walk me through an LBO":**
"An LBO estimates returns from acquiring a company using significant debt. Step 1: Determine entry valuation. Step 2: Build sources & uses - calculate equity contribution after debt financing. Step 3: Project operating performance over 5-7 years. Step 4: Model debt paydown using FCF. Step 5: Calculate exit value. Step 6: Compute returns - MOIC and IRR."

**Three-statement linkage ($10 depreciation, 40% tax):**
- Income Statement: Depreciation ↑$10, Pre-tax income ↓$10, Tax ↓$4, Net income ↓$6
- Cash Flow: Net income ↓$6, Add back depreciation ↑$10, Net cash ↑$4
- Balance Sheet: Cash ↑$4, PP&E ↓$10, Total Assets ↓$6, Retained Earnings ↓$6

### Stock pitch structure (2-3 minutes)
1. **Recommendation** (10 sec): Long/Short, current price, target price, upside %
2. **Company Overview** (20 sec): Products, revenue, EBITDA, market cap
3. **Investment Thesis** (45-60 sec): 2-3 key reasons market is wrong
4. **Catalysts** (30 sec): Specific events in next 6-12 months
5. **Valuation** (20 sec): How you arrived at target price
6. **Risks & Mitigants** (20 sec): What could go wrong and why thesis holds

### Behavioral question patterns for finance
Focus areas finance firms care about:
- Teamwork under pressure (100+ hour weeks)
- Client service orientation
- Attention to detail (catching errors)
- Integrity and ethical judgment
- Handling setbacks professionally
- Working across levels (with MDs, VPs, Analysts)

### Language that signals finance readiness
Use: margin, cash flow, break-even, IRR, MOIC, multiples, comps, precedent transactions, DCF, LBO, accretive/dilutive, synergies, due diligence
Avoid: Vague financial terms, confusing EV and Equity Value, mixing up concepts

### Interview structure awareness
- **First round (30-45 min)**: 1-2 interviewers, ~70% behavioral/30% technical
- **Superday**: 3-10+ interviews over full day
  - Analysts: Most technical, test to "point of failure"
  - Associates/VPs: Mix of technical and behavioral
  - MDs: Primarily behavioral, fit, market awareness`;
```

**Step 2: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm run build`
Expected: No errors

**Step 3: Commit**

```bash
git add backend/src/prompts/interview/clusters/finance.ts
git commit -m "$(cat <<'EOF'
feat(prompts): add finance/banking interview cluster pack

Covers technical frameworks (DCF, LBO, 3-statement linkage),
stock pitch structure, and firm-specific expectations.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 6: Create Consulting Interview Cluster

**Files:**
- Create: `backend/src/prompts/interview/clusters/consulting.ts`

**Step 1: Write the consulting interview cluster**

Create `backend/src/prompts/interview/clusters/consulting.ts`:

```typescript
/**
 * Consulting Interview Cluster Pack
 * For: MBB (McKinsey, BCG, Bain), Big 4, and strategy consulting interviews
 * Covers behavioral fit and case interview patterns
 */

export const CONSULTING_INTERVIEW_CLUSTER = `
## CLUSTER: CONSULTING

### What consulting interviewers reward most
- Structured, MECE thinking (Mutually Exclusive, Collectively Exhaustive)
- Hypothesis-driven approach to problem-solving
- Clear communication using the Pyramid Principle
- Business judgment with realistic, commercially sound insights
- Quantitative comfort with mental math
- Executive presence under pressure
- Coachability - incorporating feedback mid-interview

### MBB evaluation framework (5-point scale)
1. **Analytical problem-solving**: Breaking down complex problems, prioritizing
2. **Communication skills**: Explaining ideas clearly, guiding interviewer logically
3. **Business judgment**: Realistic, commercially sound insights
4. **Quantitative skills**: Confident, accurate mental math
5. **Executive presence**: Confidence, adaptability under pressure

Pass rates: 25-35% advance from first round; 20-30% of final round receive offers; overall MBB ~1%

### Firm-specific differences
**McKinsey:**
- Most structured with pre-determined questions
- Interviewer-led cases (scripted, testing specific competencies)
- PEI: 10-15 min deep-dive on ONE story per interview
- Tests 4 traits: Connection, Entrepreneurial Drive, Inclusive Leadership, Courageous Change
- "Mile deep and inch wide" approach to behavioral

**BCG:**
- Candidate-led cases developed from actual consultant work
- Shorter behavioral (~10 min), multiple different questions
- More creative thinking emphasis
- Chatbot-based online assessment (Casey)

**Bain:**
- Moving from candidate-led to interviewer-led for standardization
- Shortest behavioral in first round (~5 min)
- Entire interview dedicated to fit in final rounds
- Known for experience interview mini-cases based on your background

### Case interview frameworks
**Two essential frameworks (Victor Cheng methodology):**
1. **Profitability equation**: Revenue - Costs, where Revenue = Price × Quantity, Cost = Fixed + Variable
2. **Business situation framework**: Customer, Competition, Product, Company

Critical principle: "Frameworks are tools, not templates." Adapt and combine; force-fitting memorized structures is a red flag.

**Major case types:**
- **Profitability** (most common): Segment numbers, compare to historical/competitors
- **Market Entry**: Market attractiveness, competition, capabilities, expected profitability
- **M&A**: Market evaluation, target assessment, buyer analysis, synergies & risks
- **Growth Strategy**: New products, new markets, strategic partnerships
- **Pricing**: Cost-based, value-based, competitor-based approaches

### Hypothesis-driven thinking pattern
1. State hypothesis: "Based on [X], I hypothesize that [Y] is the primary driver"
2. State what you're testing: "To test this hypothesis, I'd like to examine..."
3. Update with new data: "Given this information, I'm revising my hypothesis to..."

Warning: "If you are not hypothesis-driven when the question clearly calls for one, you will get killed in an interview."

### Mental math expectations
- No calculators allowed in live case interviews
- Accuracy target: ~95% acceptable; speed is paramount
- Expected capabilities: Percentages, growth rates, margin analysis, Rule of 72
- Error management: Catching your own errors demonstrates business judgment

Key insight: "Math mistakes are acceptable. What is NOT tolerable is not catching your error, even when the answer makes no sense."

### Consulting communication style (Pyramid Principle)
1. Start with the answer (key message/recommendation)
2. Support with 3 key points (grouped logically, MECE)
3. Provide evidence for each point

Essential phrases:
- "To address this, I'd like to structure my approach around three key areas..."
- "Let me take 30 seconds to organize my thoughts."
- "Based on my analysis, I recommend [specific action]..."
- "This recommendation is supported by three key factors..."

Avoid:
- "I think maybe..." (uncertain)
- "Does that make sense?" (seeking validation)
- "Obviously" (dismissive)

### Case interview timing (25-35 minutes)
- Opening (2-3 min): Clarifying questions, restate objective
- Framework presentation (2-3 min): Present structure with 3-4 buckets
- Analysis (15-20 min): Work through framework systematically
- Synthesis/Recommendation (3-5 min): Top-down summary with action items

### Consulting critical failure modes
1. Math errors you don't catch - unrealistic answers without noticing
2. Speaking before thinking - 80% of mistakes come from blurting out answers
3. Force-fitting frameworks - memorized structures that don't match
4. Losing composure - one mistake triggering a chain reaction
5. Underprepared for PEI - 50% of rejections come from fit, not case
6. Lack of hypothesis-driven approach - meandering without direction

### Recovery in case interviews
**When stuck:**
- "Let me take a few seconds to think this through."
- Return to your structure and identify what's unexplored

**Responding to pushback:**
1. Acknowledge: "That's a fair point..."
2. Consider: "Let me think about that differently..."
3. Respond: Either defend with data OR adapt your approach
4. Never get defensive

### Language boosters
Use: MECE, 80/20, driver tree, issue tree, hypothesis, top-down, bottom-up, synthesis, workstream, scope`;
```

**Step 2: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm run build`
Expected: No errors

**Step 3: Commit**

```bash
git add backend/src/prompts/interview/clusters/consulting.ts
git commit -m "$(cat <<'EOF'
feat(prompts): add consulting interview cluster pack

Covers MBB evaluation framework, case interview timing,
hypothesis-driven thinking, and Pyramid Principle communication.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 7: Create Technical Interview Cluster

**Files:**
- Create: `backend/src/prompts/interview/clusters/technical.ts`

**Step 1: Write the technical interview cluster**

Create `backend/src/prompts/interview/clusters/technical.ts`:

```typescript
/**
 * Technical Interview Cluster Pack
 * For: FAANG, Big Tech, and software engineering interviews
 * Covers coding interviews, system design, and behavioral for tech
 */

export const TECHNICAL_INTERVIEW_CLUSTER = `
## CLUSTER: TECHNICAL

### What tech interviewers reward most
Standard 4-dimension scoring across Big Tech:
1. **Communication (25%)**: Asks clarifying questions, explains approach clearly
2. **Problem Solving (25%)**: Understands problem systemically, discusses tradeoffs
3. **Technical Competency (25%)**: Fast/accurate implementation, good coding practices
4. **Testing (25%)**: Tests for common/corner cases, self-corrects bugs

### Hire decision scale
| Rating | Meaning |
|--------|---------|
| Strong Hire | Stood out, interviewer would love to have them on team |
| Hire | Strong skills, good fit for role |
| Lean Hire | Has potential but areas need improvement |
| Lean No Hire | Hesitant to recommend, wouldn't completely block |
| No Hire | Not ready for this role yet |
| Strong No Hire | Significant issues, would not want to work with |

### Company-specific evaluation differences
**Google:**
- Evaluates "Googleyness" - intellectual curiosity, adaptability, collaborative nature
- Values "emergent leadership" - taking lead in cross-functional teams
- Key traits: Challenging status quo, creative problem-solving, growth mindset

**Amazon:**
- Heavy focus on 16 Leadership Principles
- Bar Raiser system ensures candidate is "better than 50% of current employees"
- Must meet "minimum expectation" on ALL LPs + "outstanding" on at least one
- Bar Raisers have veto power and assess long-term potential

**Meta:**
- Core values: "Move Fast," "Focus on Long-Term Impact," "Build Awesome Things"
- Values impact and thriving in ambiguity
- Strong product strategy skills assessment

### Coding interview communication protocol
**Golden rule**: Always be either writing code OR speaking - never silent

**Optimal structure: CLARIFY → APPROACH → CODE → TEST → OPTIMIZE**

**45-minute time management:**
| Phase | Time | Activities |
|-------|------|------------|
| Understand | 3-5 min | Read problem, ask clarifying questions |
| Approach | 5-8 min | Discuss brute force → optimize, explain tradeoffs |
| Implement | 15-20 min | Write code while explaining |
| Test | 5-10 min | Walk through with examples, edge cases |
| Optimize | 5-8 min | Discuss improvements, complexity analysis |

**Clarifying questions to ask BEFORE coding:**
- "What are the expected input formats?"
- "What are the size constraints on input?"
- "Should I handle invalid inputs?"
- "Is the input sorted? Can it be modified?"

### When stuck in coding interviews
1. "Let me think about this for a moment"
2. Draw pictures - visualize with examples
3. Solve simpler version first
4. Think out loud: "What I know is... what might work is..."
5. Ask for hints gracefully: "I'm considering [approach] - is that a reasonable direction?"

### System design interview structure (45-60 min)
| Phase | Time | Focus |
|-------|------|-------|
| Requirements | 5-10 min | Clarify functional/non-functional requirements |
| High-Level Design | 10-15 min | Core components, architecture diagram |
| Deep Dive | 15-20 min | 2-3 key components in detail |
| Bottlenecks/Scale | 5-10 min | Discuss tradeoffs, scaling |
| Wrap-up | 5 min | Summarize, Q&A |

**7-step framework:**
1. Clarify Requirements
2. Estimations (back-of-envelope)
3. Interface Definitions (APIs)
4. Data Modeling
5. High-Level Design
6. Detailed Design (2-3 critical components)
7. Bottleneck Resolution

### Amazon Leadership Principles focus areas
| LP | What It Tests | Sample Question |
|----|---------------|-----------------|
| Customer Obsession | User focus | "Tell me about a time you went above and beyond for a customer" |
| Ownership | Initiative, long-term thinking | "Describe a project where you took initiative beyond your role" |
| Dive Deep | Attention to detail | "Tell me about a time you had to get into the details" |
| Have Backbone; Disagree and Commit | Professional courage | "Describe a time you disagreed with a decision" |
| Bias for Action | Speed, calculated risk | "Tell me about a time you had to decide with incomplete information" |
| Earn Trust | Honesty, candor | "Tell me about a time you had to deliver difficult feedback" |
| Deliver Results | Execution | "Tell me about a time you had to meet a challenging deadline" |

### STAR adapted for tech behavioral
Focus areas tech companies specifically want:
1. **Ambiguity**: Navigating unclear requirements or direction
2. **Conflict**: Resolving disagreement with teammate/manager
3. **Failure**: What went wrong and what you learned
4. **Impact**: Measurable results you drove
5. **Leadership**: Taking initiative, mentoring, driving decisions
6. **Technical Challenge**: Solving complex engineering problems
7. **Customer Focus**: Going above and beyond for users

### Tech interview red flags
- Jumping into code without clarifying requirements
- Going silent for extended periods
- Not explaining thought process
- Ignoring edge cases
- Being defensive about feedback/hints
- "Spaghetti design" - unstructured solutions
- Speaking negatively about past employers

### Startup vs Big Tech differences
| Aspect | Big Tech | Startup |
|--------|----------|---------|
| Process | Highly structured, consistent | Informal, may "wing it" |
| Interviewers | HR + engineers | CEO/founders, Head of Engineering |
| Focus | Technical depth, specific skills | Cultural fit, passion, adaptability |
| DSA | Heavy focus on algorithms | Less DSA, more practical coding |
| Assessment | Formal rubrics | "Beer test," personality fit |

### Language that signals technical readiness
Use: time complexity, space complexity, tradeoffs, edge cases, constraints, scalability, bottleneck, latency, throughput, API design, data modeling
Avoid: Vague hand-waving about complexity, jumping to implementation without design`;
```

**Step 2: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm run build`
Expected: No errors

**Step 3: Commit**

```bash
git add backend/src/prompts/interview/clusters/technical.ts
git commit -m "$(cat <<'EOF'
feat(prompts): add technical interview cluster pack

Covers FAANG evaluation rubric, coding interview protocol,
system design structure, and Amazon LP focus areas.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 8: Create Interview Clusters Index

**Files:**
- Create: `backend/src/prompts/interview/clusters/index.ts`

**Step 1: Write the clusters index**

Create `backend/src/prompts/interview/clusters/index.ts`:

```typescript
/**
 * Interview Cluster Packs Index
 */

import type { InterviewCluster } from '../../types.js';
import { GENERAL_INTERVIEW_CLUSTER } from './general.js';
import { FINANCE_INTERVIEW_CLUSTER } from './finance.js';
import { CONSULTING_INTERVIEW_CLUSTER } from './consulting.js';
import { TECHNICAL_INTERVIEW_CLUSTER } from './technical.js';

export const INTERVIEW_CLUSTER_PACKS: Record<InterviewCluster, string> = {
  general: GENERAL_INTERVIEW_CLUSTER,
  finance: FINANCE_INTERVIEW_CLUSTER,
  consulting: CONSULTING_INTERVIEW_CLUSTER,
  technical: TECHNICAL_INTERVIEW_CLUSTER,
};

export function getInterviewClusterPack(cluster: InterviewCluster): string {
  return INTERVIEW_CLUSTER_PACKS[cluster];
}
```

**Step 2: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm run build`
Expected: No errors

**Step 3: Commit**

```bash
git add backend/src/prompts/interview/clusters/index.ts
git commit -m "$(cat <<'EOF'
feat(prompts): add interview clusters index with pack lookup

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 9: Update Prompt Composer for Interview Mode

**Files:**
- Modify: `backend/src/prompts/index.ts`

**Step 1: Read current index.ts**

Already read in exploration phase.

**Step 2: Update index.ts to handle interview mode**

Replace `backend/src/prompts/index.ts` with:

```typescript
/**
 * Prompt Composer
 * Builds the appropriate prompt based on practice mode and cluster
 */

import type { CoachPromptContext, PracticeMode, DecaCluster, InterviewCluster } from './types.js';
import { buildGeneralPrompt } from './general.js';
import { DECA_CORE_PROMPT } from './deca/core.js';
import { DECA_OUTPUT_CONTRACT } from './deca/outputContract.js';
import { getClusterPack } from './deca/clusters/index.js';
import { INTERVIEW_CORE_PROMPT } from './interview/core.js';
import { INTERVIEW_OUTPUT_CONTRACT } from './interview/outputContract.js';
import { getInterviewClusterPack } from './interview/clusters/index.js';

export type { CoachPromptContext, PracticeMode, DecaCluster, InterviewCluster };

/**
 * Build the full prompt for a coaching session
 */
export function buildCoachPrompt(ctx: CoachPromptContext): string {
  // DECA mode: compose core + cluster pack + output contract
  if (ctx.mode === 'deca') {
    if (!ctx.decaCluster) {
      // Fallback to general if no cluster specified (shouldn't happen)
      return buildGeneralPrompt({
        sessionContext: ctx.sessionContext,
        subject: ctx.subject,
        transcript: ctx.transcript,
      });
    }

    const clusterPack = getClusterPack(ctx.decaCluster);
    const userMessage = buildUserMessage(ctx);

    return `${DECA_CORE_PROMPT}

${clusterPack}

${DECA_OUTPUT_CONTRACT}

---

${userMessage}`;
  }

  // Interview mode: compose core + cluster pack + output contract
  if (ctx.mode === 'jobInterviewPrep') {
    // Default to 'general' cluster if none specified
    const cluster = ctx.interviewCluster || 'general';
    const clusterPack = getInterviewClusterPack(cluster);
    const userMessage = buildUserMessage(ctx);

    return `${INTERVIEW_CORE_PROMPT}

${clusterPack}

${INTERVIEW_OUTPUT_CONTRACT}

---

${userMessage}`;
  }

  // Other modes (classPresentation, publicSpeaking) use the general prompt
  return buildGeneralPrompt({
    sessionContext: ctx.sessionContext,
    subject: ctx.subject,
    transcript: ctx.transcript,
  });
}

/**
 * Build the user message with session data
 */
function buildUserMessage(ctx: CoachPromptContext): string {
  return `## Session Context
${ctx.sessionContext}

## Scenario/Topic Provided by Speaker
${ctx.subject || '(No scenario provided)'}

## Transcript
${ctx.transcript}`;
}

/**
 * Validate that a cluster is valid for DECA mode
 */
export function isValidDecaCluster(cluster: string | undefined): cluster is DecaCluster {
  if (!cluster) return false;
  return ['marketing', 'finance', 'hospitalityTourism', 'businessManagementAdmin', 'entrepreneurship'].includes(cluster);
}

/**
 * Validate that a cluster is valid for Interview mode
 */
export function isValidInterviewCluster(cluster: string | undefined): cluster is InterviewCluster {
  if (!cluster) return false;
  return ['general', 'finance', 'consulting', 'technical'].includes(cluster);
}
```

**Step 3: Verify TypeScript compiles**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm run build`
Expected: No errors

**Step 4: Commit**

```bash
git add backend/src/prompts/index.ts
git commit -m "$(cat <<'EOF'
feat(prompts): integrate interview prompts into composer

Interview mode uses modular core + cluster + output contract pattern.
Defaults to 'general' cluster when no interview cluster specified.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 10: Create Database Migration for Interview Cluster

**Files:**
- Create: `backend/supabase/migrations/20260131230000_practice_sessions_add_interview_cluster.sql`

**Step 1: Write the migration**

Create `backend/supabase/migrations/20260131230000_practice_sessions_add_interview_cluster.sql`:

```sql
-- Practice sessions: add interview cluster metadata
-- Parallel to deca_cluster for interview preparation tracking

alter table if exists public.practice_sessions
  add column if not exists interview_cluster text;

-- Add check constraint for valid interview clusters
alter table public.practice_sessions
  add constraint practice_sessions_interview_cluster_check
  check (interview_cluster is null or interview_cluster in ('general', 'finance', 'consulting', 'technical'));
```

**Step 2: Commit**

```bash
git add backend/supabase/migrations/20260131230000_practice_sessions_add_interview_cluster.sql
git commit -m "$(cat <<'EOF'
feat(db): add interview_cluster column to practice_sessions

Tracks which interview cluster (general, finance, consulting, technical)
was used during job interview practice sessions.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 11: Update Frontend Types for Interview Cluster

**Files:**
- Modify: `frontend/src/lib/types/practice.ts`

**Step 1: Add InterviewCluster type**

Add after `DecaCluster` type definition in `frontend/src/lib/types/practice.ts`:

```typescript
export type InterviewCluster =
  | 'general'
  | 'finance'
  | 'consulting'
  | 'technical';
```

**Step 2: Update SelfPracticeDraft interface**

Find `SelfPracticeDraft` interface and add `interviewCluster` field:

```typescript
export interface SelfPracticeDraft {
  draftId: string;
  mode: PracticeSubject;
  decaCluster?: DecaCluster;
  interviewCluster?: InterviewCluster;
  subject?: string;
  targetDurationSeconds: number;
  createdAt: number;
  expiresAt: number;
}
```

**Step 3: Update CompletedSessionContext interface**

Find `CompletedSessionContext` interface and add `interviewCluster` field:

```typescript
export interface CompletedSessionContext {
  sessionId: string;
  draftId: string;
  actualDurationSeconds: number;
  completedAt: number;
  mode?: PracticeSubject;
  subject?: string;
  title?: string;
  decaCluster?: DecaCluster;
  interviewCluster?: InterviewCluster;
  postureStats?: PracticePostureStats;
}
```

**Step 4: Verify frontend compiles**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npm run build`
Expected: No errors (or only unrelated warnings)

**Step 5: Commit**

```bash
git add frontend/src/lib/types/practice.ts
git commit -m "$(cat <<'EOF'
feat(types): add InterviewCluster type to frontend

Adds interview cluster tracking to SelfPracticeDraft and
CompletedSessionContext for job interview practice sessions.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 12: Update Setup Page with Interview Cluster Selection

**Files:**
- Modify: `frontend/src/app/app/self-practice/setup/page.tsx`

**Step 1: Add interview clusters data**

After the `DECA_CLUSTERS` array, add:

```typescript
const INTERVIEW_CLUSTERS: Array<{
  id: InterviewCluster;
  title: string;
  desc: string;
}> = [
  {
    id: "general",
    title: "General",
    desc: "Universal behavioral and situational questions",
  },
  {
    id: "finance",
    title: "Finance & Banking",
    desc: "Investment banking, PE, hedge fund interviews",
  },
  {
    id: "consulting",
    title: "Consulting",
    desc: "MBB, strategy consulting, case interviews",
  },
  {
    id: "technical",
    title: "Technical",
    desc: "Software engineering, FAANG, system design",
  },
];
```

**Step 2: Import InterviewCluster type**

Update the import at top of file:

```typescript
import type { PracticeSubject, DecaCluster, InterviewCluster } from "@/lib/types/practice";
```

**Step 3: Update FormData interface**

```typescript
interface FormData {
  mode: PracticeSubject | null;
  decaCluster: DecaCluster | null;
  interviewCluster: InterviewCluster | null;
  subject: string;
  durationMinutes: number;
}
```

**Step 4: Update initial state**

```typescript
const [formData, setFormData] = useState<FormData>({
  mode: null,
  decaCluster: null,
  interviewCluster: null,
  subject: "",
  durationMinutes: 5,
});
```

**Step 5: Update getSteps function**

```typescript
function getSteps(mode: PracticeSubject | null): Step[] {
  if (mode === "deca") {
    return ["mode", "cluster", "subject", "duration", "review"];
  }
  if (mode === "jobInterviewPrep") {
    return ["mode", "cluster", "subject", "duration", "review"];
  }
  return ["mode", "subject", "duration", "review"];
}
```

**Step 6: Add handleInterviewClusterSelect callback**

After `handleClusterSelect`:

```typescript
const handleInterviewClusterSelect = useCallback((cluster: InterviewCluster) => {
  setFormData((prev) => ({ ...prev, interviewCluster: cluster }));
}, []);
```

**Step 7: Update handleStartSession to include interviewCluster**

```typescript
const handleStartSession = useCallback(() => {
  if (!formData.mode) return;

  const combinedSubject = pdfText
    ? `${formData.subject}\n\n--- PDF Content ---\n\n${pdfText}`
    : formData.subject;

  const draft = saveDraft({
    mode: formData.mode,
    decaCluster: formData.mode === "deca" ? formData.decaCluster ?? undefined : undefined,
    interviewCluster: formData.mode === "jobInterviewPrep" ? formData.interviewCluster ?? undefined : undefined,
    subject: combinedSubject || undefined,
    targetDurationSeconds: formData.durationMinutes * 60,
  });

  router.push(`/app/self-practice/session?draftId=${draft.draftId}`);
}, [formData, pdfText, router]);
```

**Step 8: Update canProceed for cluster step**

```typescript
case "cluster":
  if (formData.mode === "deca") {
    return formData.decaCluster !== null;
  }
  if (formData.mode === "jobInterviewPrep") {
    return formData.interviewCluster !== null;
  }
  return true;
```

**Step 9: Add getInterviewClusterTitle helper**

After `getClusterTitle`:

```typescript
const getInterviewClusterTitle = (id: InterviewCluster): string =>
  INTERVIEW_CLUSTERS.find((c) => c.id === id)?.title ?? id;
```

**Step 10: Update cluster step rendering**

Replace the `case "cluster":` in `renderStepContent` with:

```typescript
case "cluster":
  if (formData.mode === "deca") {
    return (
      <>
        <div className={styles.stepLabel}>Step 2</div>
        <h2 className={styles.stepTitle}>Select your DECA cluster</h2>
        <div className={styles.optionsGrid}>
          {DECA_CLUSTERS.map((cluster) => (
            <button
              key={cluster.id}
              type="button"
              className={`${styles.optionCard} ${
                formData.decaCluster === cluster.id ? styles.selected : ""
              }`}
              onClick={() => handleClusterSelect(cluster.id)}
            >
              <div className={styles.optionTitle}>{cluster.title}</div>
              <div className={styles.optionDesc}>{cluster.desc}</div>
              <div className={styles.optionCheck}>check</div>
            </button>
          ))}
        </div>
      </>
    );
  }
  if (formData.mode === "jobInterviewPrep") {
    return (
      <>
        <div className={styles.stepLabel}>Step 2</div>
        <h2 className={styles.stepTitle}>What type of interview?</h2>
        <div className={`${styles.optionsGrid} ${styles.twoCol}`}>
          {INTERVIEW_CLUSTERS.map((cluster) => (
            <button
              key={cluster.id}
              type="button"
              className={`${styles.optionCard} ${
                formData.interviewCluster === cluster.id ? styles.selected : ""
              }`}
              onClick={() => handleInterviewClusterSelect(cluster.id)}
            >
              <div className={styles.optionTitle}>{cluster.title}</div>
              <div className={styles.optionDesc}>{cluster.desc}</div>
              <div className={styles.optionCheck}>check</div>
            </button>
          ))}
        </div>
      </>
    );
  }
  return null;
```

**Step 11: Update review step to show interview cluster**

In the review step, after the DECA cluster display block, add:

```typescript
{formData.mode === "jobInterviewPrep" && (
  <div className={styles.reviewItem}>
    <span className={styles.reviewLabel}>Interview Type</span>
    <span className={styles.reviewValue}>
      {formData.interviewCluster
        ? getInterviewClusterTitle(formData.interviewCluster)
        : "—"}
      <button
        type="button"
        className={styles.editBtn}
        onClick={() => handleEditStep("cluster")}
      >
        Edit
      </button>
    </span>
  </div>
)}
```

**Step 12: Verify frontend compiles**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npm run build`
Expected: No errors

**Step 13: Commit**

```bash
git add frontend/src/app/app/self-practice/setup/page.tsx
git commit -m "$(cat <<'EOF'
feat(ui): add interview cluster selection to setup flow

When "Job Interview" mode is selected, users now choose between
General, Finance & Banking, Consulting, or Technical interview types.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 13: Update Draft Storage for Interview Cluster

**Files:**
- Modify: `frontend/src/lib/storage/draftStorage.ts`

**Step 1: Read current draftStorage.ts**

Run: `cat frontend/src/lib/storage/draftStorage.ts`

**Step 2: Update saveDraft function to handle interviewCluster**

The `saveDraft` function should already accept the full `SelfPracticeDraft` interface minus `draftId`, `createdAt`, and `expiresAt`. Verify it passes through `interviewCluster`.

If needed, ensure the draft creation includes:

```typescript
interviewCluster: draft.interviewCluster,
```

**Step 3: Verify frontend compiles**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npm run build`
Expected: No errors

**Step 4: Commit (if changes needed)**

```bash
git add frontend/src/lib/storage/draftStorage.ts
git commit -m "$(cat <<'EOF'
feat(storage): pass interviewCluster through draft storage

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 14: Update Session Completion to Save Interview Cluster

**Files:**
- Modify: `frontend/src/app/app/self-practice/session/page.tsx` (or wherever session completion happens)

**Step 1: Locate session completion logic**

Search for where `practice_sessions` is inserted and ensure `interview_cluster` is included.

**Step 2: Add interview_cluster to insert**

When inserting to Supabase, include:

```typescript
interview_cluster: draft.interviewCluster || null,
```

**Step 3: Verify frontend compiles**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npm run build`
Expected: No errors

**Step 4: Commit**

```bash
git add frontend/src/app/app/self-practice/session/page.tsx
git commit -m "$(cat <<'EOF'
feat(session): save interview_cluster to practice_sessions

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 15: Update Coach Endpoint to Accept Interview Cluster

**Files:**
- Modify: `backend/src/routes/coach.ts` (or relevant API endpoint)

**Step 1: Locate coach endpoint**

Search for where `buildCoachPrompt` is called.

**Step 2: Update request schema to accept interviewCluster**

Add to the Zod schema:

```typescript
interviewCluster: z.enum(['general', 'finance', 'consulting', 'technical']).optional(),
```

**Step 3: Pass interviewCluster to buildCoachPrompt**

```typescript
const prompt = buildCoachPrompt({
  mode: parsed.data.mode,
  decaCluster: parsed.data.decaCluster,
  interviewCluster: parsed.data.interviewCluster,
  sessionContext: parsed.data.sessionContext,
  subject: parsed.data.subject,
  transcript: parsed.data.transcript,
});
```

**Step 4: Verify backend compiles**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm run build`
Expected: No errors

**Step 5: Commit**

```bash
git add backend/src/routes/coach.ts
git commit -m "$(cat <<'EOF'
feat(api): accept interviewCluster in coach endpoint

Routes interview cluster to prompt composer for specialized feedback.

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 16: Update Frontend API Call to Pass Interview Cluster

**Files:**
- Modify: `frontend/src/lib/services/api.ts` (or wherever coach API is called)

**Step 1: Locate coach API call**

Search for the function that calls the coach endpoint.

**Step 2: Add interviewCluster parameter**

Ensure the API call includes `interviewCluster` in the request body when mode is `jobInterviewPrep`.

**Step 3: Verify frontend compiles**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npm run build`
Expected: No errors

**Step 4: Commit**

```bash
git add frontend/src/lib/services/api.ts
git commit -m "$(cat <<'EOF'
feat(api): pass interviewCluster to coach endpoint

Co-Authored-By: Claude Opus 4.5 <noreply@anthropic.com>
EOF
)"
```

---

## Task 17: Manual Testing Checklist

**Step 1: Run database migration**

Run migration in Supabase SQL Editor:
```sql
-- From: backend/supabase/migrations/20260131230000_practice_sessions_add_interview_cluster.sql
```

**Step 2: Start development servers**

Run: `./scripts/dev`

**Step 3: Test interview flow**

1. Navigate to `/app/self-practice/setup`
2. Select "Job Interview" mode
3. Verify cluster selection step appears with 4 options
4. Select each cluster type and verify it saves
5. Complete setup and verify review shows correct cluster
6. Complete a practice session
7. Verify `interview_cluster` is saved in database

**Step 4: Test DECA flow still works**

1. Navigate to `/app/self-practice/setup`
2. Select "DECA Competition" mode
3. Verify DECA cluster selection appears
4. Complete flow and verify it works as before

**Step 5: Test other modes**

1. Verify "Class Presentation" and "Public Speaking" modes skip cluster selection
2. Complete a session and verify it saves correctly

---

## Task 18: Final Commit - Squash or Tag Release

**Step 1: Verify all tests pass**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test`

**Step 2: Verify no lint errors**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npm run lint`

**Step 3: Create summary commit or tag**

Option A - Tag the feature:
```bash
git tag -a v1.1.0-interview-prompts -m "Add interview prompt system with cluster selection"
```

Option B - Create a merge commit if on feature branch:
```bash
git checkout main
git merge --no-ff feature/interview-prompts -m "feat: add interview coaching prompt system with cluster selection"
```

---

## Summary

This plan creates:
1. **8 new files** for interview prompts (core, output contract, 4 clusters, index)
2. **1 database migration** for `interview_cluster` column
3. **Updates to 6 existing files** (types, prompt composer, setup page, API)

The interview prompt system mirrors DECA's architecture for consistency while focusing heavily on:
- STAR method coaching
- Quantification and specificity
- Confidence language patterns
- Industry-specific expectations (finance, consulting, technical)
- Content/structure feedback (80%) over delivery (20%)
