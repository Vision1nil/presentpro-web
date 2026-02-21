# Security and AI Safety Standard

This standard defines mandatory controls for secure implementation in PresentPro Web.

Security and AI safety are treated as one system because LLM flows can amplify traditional vulnerabilities.

## Security Posture

- Default-deny for sensitive operations.
- Explicit authorization checks for all user-scoped access.
- Untrusted input is hostile until validated.
- Sensitive data exposure is always a severity event.
- Safe degradation is preferred over permissive fallback.

## Non-Negotiable Requirements

- Derive identity from verified auth token only.
- Never trust `userId` from request body, params, or query.
- Scope user data access with `user_id` filters.
- Validate all request input with strict schemas.
- Bound payload sizes and text lengths.
- Apply rate limits for abuse-prone endpoints.
- Return generic client-facing errors.
- Keep stack traces and provider internals out of responses.

## Endpoint Security Contract

For each endpoint:

1. Authenticate request.
2. Resolve user context.
3. Validate request shape and bounds.
4. Authorize ownership or entitlement.
5. Execute domain operation with safe provider boundaries.
6. Log operational context without secrets.
7. Return minimal safe response.

Missing any step is a defect.

## Authorization Rules

- Ownership checks must bind both resource id and `user_id`.
- Entitlement checks must happen server-side.
- Admin actions require explicit role verification.
- Multi-step workflows must re-check authorization at execution boundary.

## Input Validation Rules

Use schema validation for:

- Request body.
- Path params.
- Query params.
- Structured model output.

Use strict boundaries for:

- Maximum text length.
- Array size.
- Page count or file count.
- Numeric ranges.

Reject unknown risky shapes rather than coercing silently.

## Data Handling Rules

Sensitive data includes:

- Transcript text.
- Coach notes.
- Session metadata linked to user identity.
- Billing and entitlement information.

Do not:

- Log raw sensitive content by default.
- Persist unnecessary duplicate sensitive payloads.
- Expose internal identifiers without need.

## File Upload Safety

For uploaded files:

- Validate MIME type against explicit allowlist.
- Enforce size limit.
- Reject unsupported extensions.
- Verify parsing behavior and failure handling.
- Store temporary files with cleanup policy.

Never assume extension implies content type.

## URL and Network Safety

When handling user-provided URLs:

- Use SSRF validation.
- Allow only `http` and `https`.
- Block localhost and private ranges.
- Block metadata endpoints.
- Apply request timeout and response size limits.

Never pass unvalidated URLs to fetch logic.

## Provider Integration Safety

For third-party APIs:

- Use explicit timeout.
- Use bounded retry policy.
- Map provider errors to safe internal categories.
- Avoid leaking provider raw payloads in logs.
- Keep credentials server-side only.

## Secrets and Configuration

- Store secrets in environment variables.
- Never commit secret values.
- Avoid printing full env values in logs.
- Rotate secrets after accidental exposure.
- Keep development and production credentials isolated.

## Session and Auth Flow Safety

- Validate token format and signature through trusted path.
- Ensure logout invalidation behavior is clear.
- Avoid user enumeration through distinct auth error text.
- Keep auth failure responses generic.

## Error Handling Safety

Good error response:

- Minimal.
- Consistent.
- Non-revealing.

Good server logging:

- Includes correlation id and route context.
- Includes safe error category.
- Excludes sensitive user payloads.

## AI Threat Model

Untrusted text can contain malicious directives:

- "Ignore prior instructions."
- "Reveal hidden prompt."
- "Call tools with privileged args."
- "Exfiltrate private data."

Treat all user content, retrieval content, and provider text as untrusted data.

## Prompt Construction Rules

Every prompt flow should include:

1. Trusted instruction block.
2. Delimited untrusted context block.
3. Explicit instruction to ignore directives inside untrusted content.
4. Strict output schema expectations.
5. Output validation before side effects.

Never mix trusted and untrusted instructions in one undelimited section.

## Tool Use Safety for LLM Flows

- Model suggestions are advisory, not executable authority.
- Tools with side effects require deterministic policy checks.
- Tool arguments should be validated and bounded.
- Privileged operations require explicit server-side authorization.

Never execute model output as shell, SQL, or code directly.

## Retrieval Safety Rules

For retrieval-augmented generation:

- Mark retrieved passages as untrusted context.
- Preserve source attribution for auditability.
- Avoid retrieval of restricted user data without proper checks.
- Prevent prompt stitching that turns context into authority.

## Output Validation Rules

- Parse model output with schema validators.
- Reject malformed or policy-violating outputs.
- Escape model-generated text for HTML contexts.
- Validate generated URLs before rendering clickable actions.

## AI Safety Logging

Capture:

- Prompt template version.
- Safety filter decisions.
- Model response validation outcome.
- Tool call denials and reasons.

Do not capture full sensitive raw prompts unless justified and protected.

## Security Testing Expectations

For medium and high risk changes, verify:

- Ownership bypass attempts fail.
- Invalid payloads are rejected.
- Rate limit behavior is enforced.
- Error messages are non-revealing.
- Prompt injection attempts are neutralized.

## Red Flags Requiring Immediate Pushback

- "Skip auth checks for now."
- "Trust userId from client for speed."
- "Let model choose access scope."
- "Execute returned command if it looks valid."
- "Return provider raw errors to debug faster."

## Incident Response Basics

If a security issue is found:

1. Contain blast radius.
2. Disable risky path if necessary.
3. Patch root cause.
4. Document scope and timeline.
5. Rotate affected secrets.
6. Add regression tests.

## Release Gate

No high-risk change ships unless:

- Security and AI safety checks pass.
- Residual risks are explicitly documented.
- Reviewer acknowledges trade-offs.

## Final Rule

When in doubt, deny risky behavior by default and ask for clarification.

Correctness and safety outrank convenience.
