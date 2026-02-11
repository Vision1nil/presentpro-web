# AssemblyAI Live Streaming (Silent) Transcription Design

## Summary

Implement a new streaming transcription path for custom-practice sessions with this behavior:

- Frontend streams audio directly to AssemblyAI (no backend audio relay).
- Backend issues short-lived temporary streaming tokens per authenticated user/session.
- Transcript runs silently in background (no live caption UI in session screen).
- Local transcript checkpoints persist frequently (IndexedDB).
- Server transcript checkpoints persist every 60 seconds as deltas.
- Existing `/v1/transcribe` post-session path remains as automatic fallback.

This reduces post-session wait time while keeping strong failure recovery and a safer rollout path.

## Goals

- Remove most end-of-session transcription latency.
- Preserve transcript progress across refresh/network interruptions.
- Keep backend scalable (avoid becoming real-time audio proxy).
- Maintain existing security posture (no master API key in browser).
- Keep current flow as fallback for reliability.

## Non-Goals

- No live on-screen captions during session.
- No immediate expansion to all drills/pages in this phase.
- No replacement of existing `/v1/transcribe` endpoint.

## Chosen Architecture

### 1) Frontend -> AssemblyAI direct streaming

- Add a new browser streaming client service in frontend (WebSocket to AssemblyAI).
- Reuse current microphone capture from `SpeechServiceImpl` as the source stream.
- Consume partial/final transcript events, but only persist final text/tokens for analytics durability.

Why: lowest backend bandwidth/CPU, best horizontal scalability.

### 2) Backend-issued short-lived temporary tokens

- Add route: `POST /v1/transcribe/stream-token`
- Protected by `authMiddleware` + `requireActivePaidAccess`.
- Validate session context and `max_session_duration_seconds`.
- Mint temporary token server-side using AssemblyAI secret key.
- Token TTL: short (default 60s); new token only on reconnect/new stream.

Why: secure direct streaming without exposing master key.

### 3) Hybrid checkpointing

- Local checkpoint (IndexedDB): every 5-10s (or on finalized segment events).
- Server checkpoint: every 60s, delta payload only.
- Forced flush on end session, page hide/unload, and reconnect.

Why: good UX resilience + scalable backend writes.

### 4) Fallback strategy

- If streaming fails or quality is insufficient, retain current post-session behavior:
  - Use saved audio blob
  - Call existing `/v1/transcribe`
  - Continue transcript page flow unchanged for fallback path

Why: protects reliability while shipping incrementally.

## API Design

### New endpoint: stream token mint

- `POST /v1/transcribe/stream-token`
- Request:
  - `sessionId` (uuid)
  - `requestedMaxDurationSeconds` (number)
- Server behavior:
  - Auth user from token
  - Verify session ownership (`id` + `user_id`)
  - Clamp max duration to: `min(requested, session.targetDurationSeconds, 1500)`
  - Request AssemblyAI temporary token
  - Return temp token + metadata

### New endpoint: transcript checkpoint ingest

- `POST /v1/sessions/:sessionId/transcript-checkpoint`
- Request:
  - `sequence` (monotonic integer)
  - `baseOffset` (int, chars or token index)
  - `deltaText` (string, bounded)
  - `deltaTokens` (optional bounded token array with timestamps)
  - `isFinalFlush` (boolean)
- Server behavior:
  - Auth + ownership check
  - Enforce monotonic sequence/idempotency
  - Persist delta row (append-only)
  - Return ack with latest accepted sequence

### Existing endpoint retained

- Keep `POST /v1/transcribe` unchanged for fallback.

## Data Model

### Database additions

Add a new table (suggested): `session_transcript_checkpoints`

- `id` (uuid pk)
- `session_id` (uuid fk -> `practice_sessions.id`)
- `user_id` (uuid fk -> `auth.users.id`)
- `sequence` (int, unique per session/user)
- `base_offset` (int)
- `delta_text` (text)
- `delta_tokens` (jsonb, nullable)
- `created_at` (timestamptz)

Indexes:

- `(user_id, session_id, sequence)` unique
- `(session_id, created_at)` for rebuild/inspection

RLS policy pattern:

- read/write only for owner when accessed through authenticated role.
- backend admin path still enforces ownership checks in app code.

Checkpoint lifecycle:

- During session, ingest checkpoints as append-only rows.
- On transcript finalization, assemble and persist canonical transcript to `practice_sessions`.
- Mark checkpoint rows with a purge timestamp.
- Retain checkpoint rows for 24 hours, then delete via cleanup job.
- Keep finalize + purge flow idempotent so retries are safe.

### Frontend local storage

Add new IndexedDB store for live transcript state:

- key: `sessionId`
- fields: `lastSequence`, `finalText`, `tokens`, `updatedAt`, `lastServerAckSequence`

## Frontend Integration Plan

### Session page flow

On session start:

1. Create/obtain server session proof as today.
2. Start speech recording as today (for fallback audio).
3. Start live streaming client in silent mode.
4. Initialize local checkpoint timers.

During session:

- Merge incoming finalized transcript segments into in-memory aggregate.
- Persist local checkpoints frequently.
- Send 60s server delta checkpoints with retry/backoff.

On session end:

- Stop stream and flush final checkpoint.
- If stream completeness threshold met (>=85% expected duration coverage), pass transcript context forward.
- Else mark fallback-required and keep audio for `/v1/transcribe`.

### Transcript page flow

Priority order for transcript source:

1. Completed live-stream aggregate (preferred)
2. Reconstructed checkpoints (if session refreshed/recovered)
3. Existing `/v1/transcribe` from saved audio blob (fallback)

## Error Handling & Recovery

- WebSocket close/retry:
  - exponential backoff + jitter
  - special handling for concurrency/rate close codes
- Token mint failures:
  - bounded retries
  - fallback flag if token path unavailable
- Checkpoint post failures:
  - queue unsent deltas locally
  - replay on reconnect
- Unload/hide handling:
  - best-effort final checkpoint send
  - guaranteed local persist before teardown

## Security Controls

- Never expose AssemblyAI master key in frontend.
- Token endpoint requires auth + paid access + session ownership validation.
- Very short temp token TTL (default 60s).
- Token mint rate limit per user/IP.
- Input validation (Zod) with strict payload bounds.
- Keep existing backend auth invariant: derive user from JWT only.

## Launch Strategy

### Phase 1: Backend primitives

- Add token endpoint + validation + tests.
- Add checkpoint endpoint + persistence model + tests.
- Add rate limiters for token mint/checkpoint routes.

### Phase 2: Frontend silent stream path

- Add streaming client service + reconnect logic.
- Add local checkpoint storage utility.
- Integrate with custom-practice session hooks.

### Phase 3: Transcript source selection + fallback

- Update transcript page to consume streamed aggregate first.
- Keep existing transcribe call as automatic fallback.
- Add telemetry for stream success/fallback rates.

### Phase 4: Immediate production launch

- Ship to all eligible users at once (no feature-flag gating).
- Keep existing `/v1/transcribe` fallback always available.
- Monitor stream errors, fallback rate, and token mint failures from day 1.

## Testing Plan

### Backend

- Unit tests for token endpoint auth/ownership/bounds/rate-limit behavior.
- Unit tests for checkpoint endpoint sequence monotonicity + idempotency.
- Integration tests for fallback compatibility with existing `/v1/transcribe`.

### Frontend

- Service tests for stream event merge + reconnect behavior.
- Storage tests for local checkpoint persistence/reload.
- Session flow tests: end-session with stream success vs fallback.

### Manual/E2E

- Simulate refresh mid-session and verify transcript recovery.
- Simulate offline periods and reconnect replay.
- Simulate stream token expiration/reconnect path.
- Simulate AssemblyAI rejection and verify automatic fallback.

## Success Metrics

- P50/P95 time from session end to transcript available.
- Streaming success rate vs fallback rate.
- Checkpoint delivery success and replay success.
- Transcription-related error rate per 1k sessions.
- Backend CPU/network change vs baseline.

## Open Items (to lock before implementation)

- None.
