# Engineering Standards Hub

This folder is the implementation contract for agents and engineers working in PresentPro Web.

Use this hub when you need the proper way to build features without creating security, performance, architecture, or AI safety regressions.

This hub is intentionally opinionated.

If guidance here conflicts with convenience, convenience loses.

## Scope

These standards apply to:

- Frontend features in Next.js app routes.
- Backend endpoints in Express.
- Supabase schema and query changes.
- LLM prompt and tool-enabled flows.
- Billing, entitlement, and usage logic.
- Data handling for transcripts, notes, and session metadata.

These standards do not replace product requirements.

They define implementation quality thresholds.

## Mandatory Reading Order

1. `docs/engineering/README.md`
2. `docs/engineering/ARCHITECTURE_IMPLEMENTATION_GUIDE.md`
3. `docs/engineering/SECURITY_AND_AI_SAFETY_STANDARD.md`
4. `docs/engineering/PERFORMANCE_AND_COMPLEXITY_STANDARD.md`
5. `docs/engineering/ENGINEERING_PUSHBACK_AND_REVIEW_STANDARD.md`

If you skip the order, you increase risk of design mistakes.

## How To Use This Hub During Real Work

1. Start by writing a one-paragraph intent summary.
2. Identify whether the change is low, medium, or high risk.
3. Read the sections relevant to that risk class.
4. Design first, then implement.
5. Verify with the review standard before completion.

If the request is ambiguous and risk is meaningful, stop and ask clarifying questions.

## Risk Classification

Low risk:

- Text-only UI changes.
- Styling updates.
- Non-sensitive copy edits.

Medium risk:

- New endpoints.
- Data model updates.
- New provider integrations without privileged side effects.

High risk:

- Auth, billing, entitlements, or usage enforcement changes.
- Any data-access policy changes.
- LLM flows that can trigger tool actions.
- New paths that process files, URLs, or user-generated content.

High risk requires stricter review.

## Documentation Pattern

`AGENTS.md` should stay a concise map.

Deep guidance belongs in focused docs in this folder.

When creating critical guidance, update both:

- The focused standard document.
- The reference list in `AGENTS.md`.

Do this in the same commit.

## Change Documentation Rules

Every non-trivial engineering change should include:

- Problem statement.
- Scope and explicit non-goals.
- Constraints.
- Trade-off decision.
- Security implications.
- Performance implications.
- Rollback considerations.

Put this in a plan doc or PR notes.

## Default Implementation Sequence

1. Define requirements and success criteria.
2. Produce data flow and control flow sketch.
3. Identify threat model and misuse paths.
4. Estimate load and performance hotspots.
5. Choose implementation shape.
6. Add tests and instrumentation.
7. Verify with checklist.

Skipping these steps is allowed only for trivial cosmetic changes.

## Project-Specific Non-Negotiables

- Real-time coaching remains on-device by default.
- User-scoped data reads and writes must enforce user ownership.
- Sensitive operations must fail closed.
- Provider integrations need timeout and failure handling.
- LLM inputs are always untrusted by default.

## Acceptance Criteria Baseline

No change is complete if any of these are missing:

- Correct authorization behavior.
- Input validation with explicit bounds.
- Safe and minimal error handling.
- Clear risk notes for non-trivial changes.
- Verification evidence.

## Expected Evidence Before Marking Complete

At minimum, capture:

- Commands run.
- Test scope.
- Manual paths checked.
- Known residual risks.

Do not claim confidence without evidence.

## Versioning And Maintenance

When standards evolve:

- Prefer additive updates over silent rewrites.
- Add a short rationale near changed sections.
- Keep guidance specific and testable.
- Remove stale guidance quickly.

## Guidance Quality Bar

Good guidance is:

- Actionable.
- Verifiable.
- Context-aware.
- Explicit about trade-offs.

Bad guidance is:

- Generic.
- Unbounded.
- Contradictory.
- Detached from this codebase.

## Anti-Patterns To Avoid

- Overly clever abstractions without real reuse.
- Silent risk acceptance.
- Security checks postponed "for later".
- Heavy provider work in latency-critical paths.
- Treating LLM output as trusted control input.

## Escalation Rule

Escalate and ask the user when:

- Requirements conflict with standards.
- A higher-risk shortcut is requested.
- Ownership of a risky decision is unclear.

Escalation is a quality control, not a blocker tactic.

## Working Agreement

The expected behavior is constructive pushback.

Do not rubber-stamp unsafe or slow designs.

State risk clearly.

Offer safer alternatives.

Proceed only after direction is explicit.

## Relationship To AGENTS.md

`AGENTS.md` should contain:

- Project map.
- Reference links.
- High-level rules.

This folder should contain:

- Full implementation standards.
- Checklists.
- Decision criteria.
- Quality gates.

## Document Inventory Constraint

Keep this folder intentionally small.

Target exactly five standards files unless there is a strong reason to expand.

If a sixth file is proposed, consolidate first.

## Line-Length Constraint

Each standards doc should stay between 150 and 300 lines.

If a doc grows too large, split by concern and consolidate elsewhere to preserve the five-file cap.

## Final Reminder

The point of these standards is predictable quality.

They exist to protect users, maintain velocity, and keep the system understandable.

Follow them by default.

Deviate only with explicit reasoning and documented trade-offs.
