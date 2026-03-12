# Architecture Implementation Guide

This guide defines the proper way to shape features in PresentPro Web.

Use it before implementing any non-trivial behavior.

## Goals

- Keep boundaries clear across frontend, backend, storage, and providers.
- Keep behavior predictable under failure and load.
- Keep change scope understandable and reviewable.
- Keep future maintenance cost low.

## Architecture Principles

- Design for correctness first, then ergonomics.
- Keep modules cohesive and interfaces explicit.
- Prefer composition over central god modules.
- Keep side effects isolated.
- Keep user-scoped behavior explicit and testable.

## Required Pre-Implementation Design

Before coding, write these seven items:

1. Problem statement.
2. User-visible outcome.
3. Explicit non-goals.
4. Data flow summary.
5. Failure behavior summary.
6. Security implications.
7. Performance considerations.

If any item is missing, design is incomplete.

## Project Layer Boundaries

Frontend responsibilities:

- Route composition.
- View state and interaction logic.
- Client-side media handling where intended.
- API invocation and response rendering.

Backend responsibilities:

- Authn/authz checks.
- Input validation and normalization.
- Business rule enforcement.
- Safe provider orchestration.
- Persistence and domain transitions.

Database responsibilities:

- Durable state.
- Query performance.
- Row-level protection policies.
- Referential integrity.

Provider responsibilities:

- External capability only.
- Never final authority for authz decisions.
- Never direct source of trusted control without verification.

## API Route Shape Standard

Each route should follow this skeleton:

1. Parse and validate input.
2. Resolve authenticated user context.
3. Authorize ownership or entitlement.
4. Call a service function for domain logic.
5. Translate known errors to safe responses.
6. Return minimal response contract.

Avoid route handlers with mixed concerns.

## Service Layer Standard

Service modules should:

- Own domain operations.
- Encapsulate provider details.
- Return typed outcomes.
- Surface operationally meaningful errors.

Service modules should not:

- Depend on HTTP request objects.
- Read raw environment at arbitrary call sites.
- Perform unrelated side effects.

## Frontend Architecture Standard

For each feature page:

- Keep route file focused on orchestration.
- Extract reusable behavior into hooks or lib modules.
- Keep UI components presentational when possible.
- Avoid broad global state unless multiple routes require it.

For client/server component boundaries:

- Default to server components unless client state is required.
- Keep client islands small.
- Do not push heavy compute into render paths.

## Data Modeling Standard

When adding or changing tables:

- Include ownership mapping for user-scoped entities.
- Define migration strategy with backward-compatible steps.
- Add indexes for anticipated access paths.
- Define cleanup and retention behavior for temporary data.

For schema evolution:

1. Add columns and backfill safely.
2. Deploy code that reads old and new where needed.
3. Flip writes to new shape.
4. Remove deprecated shape after verification.

## Dependency Direction Rules

Allowed direction:

- Route -> service -> storage/provider.
- UI page -> domain hook/lib -> API client.

Disallowed direction:

- Provider-specific code spread directly in route files.
- Circular dependencies between domain modules.
- UI components directly owning data access policies.

## Failure Handling Design

Every feature should define:

- Timeout behavior.
- Retry behavior.
- User-facing fallback behavior.
- Logging behavior.
- Abort/cancel behavior where applicable.

Prefer deterministic failure to silent partial success.

## Operational Readiness

Architecture is not complete without:

- Basic observability points.
- Error classification strategy.
- Idempotency where retries can duplicate work.
- Cleanup plans for temp artifacts.

## Complexity Control

Use a complexity budget per change:

- Count new modules.
- Count new interfaces/contracts.
- Count new branches/fallback paths.

If the budget spikes, simplify before merging.

## Architecture Review Questions

Ask these before coding:

- Is ownership of each concern obvious?
- Can this be tested without full end-to-end setup?
- Are failure paths first-class, not afterthoughts?
- Is the design resilient to provider latency/failure?
- Is rollback path clear?

## Common Architecture Smells

- Many routes repeating similar authorization code.
- Hidden side effects in utility functions.
- Data shape conversions scattered across files.
- Ad hoc retries without limits.
- Provider-specific assumptions leaking into UI.

## Preferred Refactoring Moves

- Introduce narrow service functions.
- Extract shared validation schemas.
- Consolidate repeated access checks.
- Centralize provider adapters.
- Remove dead branches during touch-ups.

## Architecture Decisions Record

For high-impact changes, record:

- Chosen option.
- Alternatives considered.
- Why rejected.
- Expected risks.
- Rollback trigger.

Use a plan doc in `docs/plans/`.

## Pushback Triggers

Push back when asked to:

- Skip architecture design for high-risk changes.
- Mix authorization and UI concerns in one layer.
- Add broad abstraction before concrete need.
- Accept brittle coupling for speed.

## Example Decision Pattern

Scenario:

- Need a new AI-assisted session insight endpoint.

Good shape:

- Route validates payload and auth context.
- Service builds prompt with safety boundaries.
- Provider adapter handles timeout and retries.
- Storage write is idempotent and user-scoped.

Bad shape:

- Route builds prompt inline and writes directly.
- No timeout behavior.
- No output validation.

## Completion Standard

Before completing architecture work:

- Confirm design docs are updated.
- Confirm boundaries are enforced by code shape.
- Confirm tests cover core domain transitions.
- Confirm failure paths were manually inspected.

Architecture quality is measured by clarity under change.

Optimize for that outcome.
