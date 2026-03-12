# Performance and Complexity Standard

This standard defines how to prevent avoidable slowness, cost blowups, and design complexity drift.

Apply it to backend, frontend, database, and provider integrations.

## Performance Philosophy

- Predictability is more valuable than occasional best-case speed.
- Bound worst-case behavior first.
- Optimize where users and systems feel pain.
- Prefer simple fast paths with clear limits.

## Non-Negotiable Performance Rules

- No unbounded query or loop on user-controlled input.
- No heavy provider calls in render-critical paths without justification.
- No N+1 access patterns on hot paths.
- No large payload transfers when a small projection works.
- No silent retries without limits and backoff.

## Complexity Philosophy

- Complexity is a tax paid forever.
- Add abstractions only when concrete duplication exists.
- Delete obsolete paths quickly.
- Keep mental model small and stable.

## Performance Planning Checklist

Before implementing medium/high risk changes:

1. Define expected traffic pattern.
2. Identify hot paths.
3. Define latency and throughput goals.
4. Identify likely bottlenecks.
5. Decide what to measure.

Without this, optimization choices are guesses.

## Backend Performance Rules

- Use selective column queries.
- Add pagination on potentially large lists.
- Apply server-side limits for page size.
- Prefer batched queries over repeated per-row lookups.
- Cache only when consistency requirements are explicit.
- Keep synchronous request path minimal.

## Database Performance Rules

- Index by real filter/sort patterns.
- Avoid full table scans on common user routes.
- Keep query predicates sargable.
- Track cardinality impact when adding indexes.
- Reassess indexes when query shape changes.

## Query Review Questions

- Is this query bounded?
- Is this query scoped by user and purpose?
- Are selected columns minimal?
- Does index support filter and ordering?
- Is join fanout acceptable?

## Provider Performance Rules

For external API calls:

- Set explicit timeout.
- Use bounded retries.
- Use cancellation where request lifecycle ends.
- Avoid chained provider calls unless necessary.
- Separate mandatory from optional calls.

## Frontend Performance Rules

- Keep initial bundle pressure low.
- Avoid broad client-side hydration when server rendering works.
- Defer non-essential fetches and effects.
- Guard expensive animations on low-power devices.
- Reduce layout thrashing and reflow churn.

## Rendering Complexity Rules

- Avoid deep prop drilling with unstable references.
- Keep component trees focused and composable.
- Memoize only after profiling or clear repeated cost.
- Prevent repeated network fetch on route transitions when cacheable.

## Complexity Budget Model

For each change, track:

- New files introduced.
- New interfaces introduced.
- New fallback branches introduced.
- New long-lived configuration knobs introduced.

If three or more categories spike, simplify.

## Anti-Patterns

- Feature toggles with no owner or sunset date.
- Generic framework layer for one current use case.
- Duplicate business logic split across frontend and backend.
- Overloaded utility modules that hide side effects.

## Acceptable Trade-Offs

You may accept small overhead if it buys:

- Significant security hardening.
- Clearer correctness.
- Better operational visibility.

Document why the trade-off was chosen.

## Measurement Expectations

At minimum for risky changes, capture one or more:

- Endpoint response time trend.
- Query count.
- Payload size.
- Client render time.
- Provider latency contribution.

Compare baseline and after-change results.

## Capacity and Scalability Thinking

Ask:

- What happens at 10x traffic?
- Which component saturates first?
- Which path is expensive per request?
- Can work be shifted async safely?

## Async Work Design

Prefer background work when:

- User does not need immediate result.
- External dependency is slow or unstable.
- Retry semantics are easier outside request path.

Ensure idempotency to avoid duplicate side effects.

## Cost-Aware Performance

Performance includes cloud/provider cost.

Watch for:

- Excessive token usage in LLM calls.
- Repeated expensive transformations.
- Over-fetching from storage.

Cheaper and faster often align with simpler design.

## Pushback Triggers

Push back when asked to:

- Add expensive logic in every request without need.
- Accept unbounded page sizes.
- Add deep abstractions that slow delivery and reviews.
- Skip measurements for risky changes.

## Verification Checklist

Before completion:

- Hot path behavior reviewed.
- Bounds and limits implemented.
- Key query shapes inspected.
- Provider timeout/retry policy confirmed.
- Complexity growth justified.

## Release Gate

A change is not performance-ready if:

- It has unbounded work paths.
- It materially increases p95 latency without rationale.
- It adds complexity without corresponding value.

## Final Rule

Prefer the simplest design that is secure, fast enough, and maintainable under future changes.
