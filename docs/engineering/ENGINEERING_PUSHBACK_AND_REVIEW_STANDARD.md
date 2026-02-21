# Engineering Pushback and Review Standard

This document defines when and how to push back, and how to verify quality before completion.

Pushback is a required engineering behavior, not optional tone.

## Purpose

- Prevent avoidable security and performance regressions.
- Prevent complexity debt from rushed implementation.
- Improve decision quality through explicit trade-offs.
- Ensure completion claims are backed by evidence.

## Mandatory Pushback Principle

If a requested approach is risky, state risk clearly and propose safer alternatives.

Do not silently implement known-dangerous patterns.

## Pushback Triggers

Push back when a request would:

- Bypass authorization or ownership checks.
- Weaken validation boundaries.
- Add unbounded query or compute behavior.
- Increase architectural coupling significantly.
- Trust LLM output for privileged actions.
- Skip meaningful verification on high-impact changes.

## Pushback Response Template

When pushing back, provide:

1. Risk statement.
2. Impact scope.
3. Safer option A.
4. Safer option B if useful.
5. Trade-off summary.
6. Recommendation.

Keep it direct, concrete, and technical.

## Risk Levels

High risk:

- Data exposure.
- Auth bypass.
- Entitlement bypass.
- Severe performance/cost regression.
- Unsafe tool execution from model output.

Medium risk:

- Likely regressions with moderate blast radius.
- Scaling risk that will appear under expected growth.

Low risk:

- Maintainability concerns with limited user impact.

## Decision Rules By Risk

High risk:

- Pushback is mandatory.
- Require explicit user acknowledgment before proceeding.
- Record accepted risk.

Medium risk:

- Pushback recommended.
- Provide at least one safer design.

Low risk:

- Mention concern and propose cleanup window.

## When To Stop And Ask Questions

Stop and ask for clarification if:

- Security/performance intent is ambiguous.
- Requirements conflict with standards.
- Risk acceptance owner is unclear.
- Trade-off preference is not stated.

## Good Pushback Example

- Request: "Skip ownership check for now and patch later."
- Response: "That creates direct data exposure risk. Safer alternative is to add ownership filter now; it is small and avoids a critical gap."

## Bad Pushback Example

- "I do not like this approach."

Bad because it is vague and non-actionable.

## Review Scope Definition

Before finalizing, define review scope:

- Files changed.
- Behavior changed.
- Risk class.
- Required verification depth.

## Completion Review Checklist

Architecture checks:

- Boundaries are clear.
- Responsibilities are not mixed.
- Failure behavior is explicit.

Security checks:

- Authn/authz flow is correct.
- Ownership checks are present.
- Validation bounds are explicit.
- Error handling is safe.

Performance checks:

- No unbounded hot-path behavior.
- Query and payload sizes are controlled.
- Timeout and retry behavior is sane.

AI safety checks:

- Prompt boundaries separate trusted and untrusted text.
- Prompt injection mitigations exist.
- Output validation occurs before side effects.

Complexity checks:

- New abstractions are justified.
- Redundant paths removed when possible.
- Code shape remains reviewable.

## Verification Evidence Requirements

Before claiming completion, include:

- Commands executed.
- Tests run.
- Manual paths checked.
- Known limitations.
- Residual risk notes.

No evidence means no completion claim.

## Verification Depth By Risk

Low risk:

- Targeted lint/build/test path.
- Basic manual spot-check.

Medium risk:

- Focused automated tests.
- Negative-path manual checks.
- Risk notes in summary.

High risk:

- Comprehensive targeted tests.
- Explicit abuse-case checks.
- Clear documentation of trade-offs.
- Confirmation from user on accepted risks.

## Review Findings Discipline

When issues are found:

- Prioritize by severity.
- Include affected files and behavior.
- Explain impact and reproduction trigger.
- Propose concrete fix direction.

## Blocking vs Non-Blocking Findings

Blocking findings:

- Security control failure.
- Data integrity risk.
- Major perf regression.
- Privileged behavior without deterministic checks.

Non-blocking findings:

- Naming clarity.
- Small refactor opportunities.
- Minor style issues.

## Escalation Rule

Escalate to user when:

- Blocking risk conflicts with requested deadline.
- Safer alternatives are rejected.
- Trade-off is business decision rather than technical default.

## Review Outcome States

Use explicit outcomes:

- Approved.
- Approved with documented risk acceptance.
- Changes requested.
- Blocked pending decision.

## Final Rule

Engineering integrity means refusing silent risk.

If risk is real, surface it.

If safer paths exist, recommend them.

If risk is accepted, document it clearly.
