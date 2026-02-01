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
