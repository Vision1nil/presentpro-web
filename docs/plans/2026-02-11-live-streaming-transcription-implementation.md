# Live Streaming Transcription Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add silent during-session AssemblyAI streaming transcription (frontend direct + backend short-lived token), with 60s server delta checkpoints, 24h checkpoint retention, and automatic fallback to existing `/v1/transcribe`.

**Architecture:** Keep current post-session transcription intact as fallback. Add new backend primitives first (token mint, checkpoint ingest, cleanup), then integrate frontend streaming/checkpoint clients, then wire session/transcript flows to prefer streamed data when coverage is >=85%. Use append-only checkpoint rows and purge 24h after finalization.

**Tech Stack:** Next.js 15 (App Router), TypeScript, Express, Jest + Supertest, Supabase Postgres + RLS, AssemblyAI Streaming API.

---

### Task 1: Add Streaming Token Backend Contract (TDD)

**Files:**
- Modify: `backend/src/routes/__tests__/transcribe.test.ts`
- Modify: `backend/src/routes/transcribe.ts`
- Create: `backend/src/services/assemblyaiStreaming.ts`
- Modify: `backend/src/env.ts`
- Modify: `backend/src/middleware/rateLimit.ts`
- Modify: `backend/src/middleware/index.ts`

**Step 1: Write failing tests for `POST /v1/transcribe/stream-token`**

```ts
it('mints temporary token for owned session', async () => {
  const res = await request(app)
    .post('/v1/transcribe/stream-token')
    .send({
      sessionId: '550e8400-e29b-41d4-a716-446655440000',
      requestedMaxDurationSeconds: 1200,
    });
  expect(res.status).toBe(200);
  expect(res.body.token).toBeTruthy();
  expect(res.body.maxSessionDurationSeconds).toBe(1200);
});
```

**Step 2: Run test to verify it fails**

Run: `cd /Users/harshit/coding/presentpro-web/backend && NODE_OPTIONS='--experimental-vm-modules' npx jest src/routes/__tests__/transcribe.test.ts -t "stream-token"`  
Expected: FAIL (`404` route missing or unimplemented behavior).

**Step 3: Implement minimal token endpoint + service**

```ts
// transcribe.ts
transcribeRouter.post('/stream-token', authMiddleware, streamTokenLimiter, async (req, res, next) => {
  // validate body, verify session ownership, mint token via service
});
```

```ts
// assemblyaiStreaming.ts
export async function createTemporaryStreamingToken(apiKey: string, input: {
  expiresInSeconds: number;
  maxSessionDurationSeconds: number;
}): Promise<{ token: string; expiresAt: string }> { /* fetch v3 token API */ }
```

**Step 4: Run test to verify it passes**

Run: `cd /Users/harshit/coding/presentpro-web/backend && NODE_OPTIONS='--experimental-vm-modules' npx jest src/routes/__tests__/transcribe.test.ts -t "stream-token"`  
Expected: PASS.

**Step 5: Commit**

```bash
git add backend/src/routes/__tests__/transcribe.test.ts backend/src/routes/transcribe.ts backend/src/services/assemblyaiStreaming.ts backend/src/env.ts backend/src/middleware/rateLimit.ts backend/src/middleware/index.ts
git commit -m "feat: add assemblyai streaming token endpoint"
```

### Task 2: Add Transcript Checkpoint Ingest Endpoint (TDD)

**Files:**
- Modify: `backend/src/routes/__tests__/sessions.test.ts`
- Modify: `backend/src/routes/sessions.ts`

**Step 1: Write failing tests for `POST /v1/sessions/:sessionId/transcript-checkpoint`**

```ts
it('accepts monotonic checkpoint deltas for owned session', async () => {
  const res = await request(app)
    .post(`/v1/sessions/${sessionId}/transcript-checkpoint`)
    .send({
      sequence: 1,
      baseOffset: 0,
      deltaText: 'Hello there',
      deltaTokens: [{ text: 'Hello', timeOffsetSeconds: 0 }],
      isFinalFlush: false,
    });
  expect(res.status).toBe(200);
  expect(res.body.acceptedSequence).toBe(1);
});
```

**Step 2: Run test to verify it fails**

Run: `cd /Users/harshit/coding/presentpro-web/backend && NODE_OPTIONS='--experimental-vm-modules' npx jest src/routes/__tests__/sessions.test.ts -t "transcript-checkpoint"`  
Expected: FAIL (`404` route missing).

**Step 3: Implement minimal route with strict Zod validation**

```ts
const TranscriptCheckpointSchema = z.object({
  sequence: z.number().int().min(1),
  baseOffset: z.number().int().min(0),
  deltaText: z.string().max(20000),
  deltaTokens: z.array(TranscriptTokenSchema).max(5000).optional(),
  isFinalFlush: z.boolean().default(false),
});
```

```ts
sessionsRouter.post('/:sessionId/transcript-checkpoint', authMiddleware, transcriptCheckpointLimiter, async (req, res, next) => {
  // verify ownership, insert append-only row, return acceptedSequence
});
```

**Step 4: Run test to verify it passes**

Run: `cd /Users/harshit/coding/presentpro-web/backend && NODE_OPTIONS='--experimental-vm-modules' npx jest src/routes/__tests__/sessions.test.ts -t "transcript-checkpoint"`  
Expected: PASS.

**Step 5: Commit**

```bash
git add backend/src/routes/__tests__/sessions.test.ts backend/src/routes/sessions.ts
git commit -m "feat: add transcript checkpoint ingest endpoint"
```

### Task 3: Add Checkpoint Finalization/Read Contracts (TDD)

**Files:**
- Modify: `backend/src/routes/__tests__/sessions.test.ts`
- Modify: `backend/src/routes/sessions.ts`

**Step 1: Write failing tests for finalization + read**

```ts
it('finalizes checkpoint transcript and sets purge_after', async () => {
  const res = await request(app)
    .post(`/v1/sessions/${sessionId}/transcript-finalize`)
    .send({ finalSequence: 12, expectedDurationSeconds: 600 });
  expect(res.status).toBe(200);
  expect(res.body.coveragePercent).toBeGreaterThanOrEqual(0);
});
```

```ts
it('returns latest assembled checkpoint transcript', async () => {
  const res = await request(app).get(`/v1/sessions/${sessionId}/transcript-checkpoint/latest`);
  expect(res.status).toBe(200);
  expect(typeof res.body.fullText).toBe('string');
});
```

**Step 2: Run tests to verify they fail**

Run: `cd /Users/harshit/coding/presentpro-web/backend && NODE_OPTIONS='--experimental-vm-modules' npx jest src/routes/__tests__/sessions.test.ts -t "transcript-finalize|checkpoint transcript"`  
Expected: FAIL (routes missing).

**Step 3: Implement minimal finalize/read routes**

```ts
sessionsRouter.get('/:sessionId/transcript-checkpoint/latest', authMiddleware, async (...) => {
  // load ordered rows, assemble text/tokens, return snapshot
});

sessionsRouter.post('/:sessionId/transcript-finalize', authMiddleware, async (...) => {
  // assemble canonical transcript, set practice_sessions.transcript,
  // set purge_after = now() + interval '24 hours', return coveragePercent + shouldFallback
});
```

**Step 4: Run targeted tests to pass**

Run: `cd /Users/harshit/coding/presentpro-web/backend && NODE_OPTIONS='--experimental-vm-modules' npx jest src/routes/__tests__/sessions.test.ts -t "transcript-finalize|checkpoint transcript"`  
Expected: PASS.

**Step 5: Commit**

```bash
git add backend/src/routes/__tests__/sessions.test.ts backend/src/routes/sessions.ts
git commit -m "feat: add transcript finalize and latest checkpoint routes"
```

### Task 4: Add Supabase Migration for Checkpoint Table + Retention

**Files:**
- Create: `backend/supabase/migrations/20260211XXXXXX_session_transcript_checkpoints.sql`

**Step 1: Write migration SQL (table + constraints + indexes + RLS + grants)**

```sql
create table if not exists public.session_transcript_checkpoints (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.practice_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  sequence integer not null check (sequence > 0),
  base_offset integer not null check (base_offset >= 0),
  delta_text text not null default '',
  delta_tokens jsonb,
  is_final_flush boolean not null default false,
  purge_after timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, session_id, sequence)
);
```

**Step 2: Add explicit RLS policies**

```sql
alter table public.session_transcript_checkpoints enable row level security;
create policy "users_read_own_session_transcript_checkpoints" on public.session_transcript_checkpoints
for select to authenticated using (auth.uid() = user_id);
create policy "users_write_own_session_transcript_checkpoints" on public.session_transcript_checkpoints
for insert to authenticated with check (auth.uid() = user_id);
```

**Step 3: Add retention helper index**

```sql
create index if not exists session_transcript_checkpoints_purge_idx
on public.session_transcript_checkpoints (purge_after);
```

**Step 4: Verify migration syntax locally**

Run: `cd /Users/harshit/coding/presentpro-web && rg -n "session_transcript_checkpoints" backend/supabase/migrations/20260211*.sql`  
Expected: SQL file present with expected table/policy statements.

**Step 5: Commit**

```bash
git add backend/supabase/migrations/20260211*_session_transcript_checkpoints.sql
git commit -m "db: add append-only transcript checkpoint table with retention"
```

### Task 5: Add 24h Purge Cleanup Job + Scheduler Hookup (TDD)

**Files:**
- Create: `backend/src/jobs/cleanupTranscriptCheckpoints.ts`
- Modify: `backend/src/index.ts`
- Modify: `backend/src/__tests__/index.lifecycle.test.ts`

**Step 1: Add failing lifecycle test that both cleanup jobs are invoked**

```ts
it('runs transcript checkpoint cleanup in scheduler cycle', () => {
  // assert combined cleanup function invokes both video + transcript jobs
});
```

**Step 2: Run lifecycle tests to confirm failure**

Run: `cd /Users/harshit/coding/presentpro-web/backend && NODE_OPTIONS='--experimental-vm-modules' npx jest src/__tests__/index.lifecycle.test.ts -t "transcript checkpoint cleanup"`  
Expected: FAIL.

**Step 3: Implement cleanup job + scheduler composition**

```ts
export async function cleanupTranscriptCheckpoints(): Promise<void> {
  // delete from session_transcript_checkpoints where purge_after <= now()
}
```

```ts
const runCleanup = async () => {
  await cleanupExpiredVideos();
  await cleanupTranscriptCheckpoints();
};
```

**Step 4: Re-run lifecycle tests**

Run: `cd /Users/harshit/coding/presentpro-web/backend && NODE_OPTIONS='--experimental-vm-modules' npx jest src/__tests__/index.lifecycle.test.ts`  
Expected: PASS.

**Step 5: Commit**

```bash
git add backend/src/jobs/cleanupTranscriptCheckpoints.ts backend/src/index.ts backend/src/__tests__/index.lifecycle.test.ts
git commit -m "feat: add transcript checkpoint retention cleanup job"
```

### Task 6: Add Frontend API Contracts for Streaming + Checkpoints

**Files:**
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `frontend/src/lib/types/practice.ts`

**Step 1: Add request/response types + client methods**

```ts
export async function createStreamingToken(payload: {
  sessionId: string;
  requestedMaxDurationSeconds: number;
}): Promise<{ token: string; expiresAt: string; maxSessionDurationSeconds: number }> { /* ... */ }

export async function postTranscriptCheckpoint(sessionId: string, payload: {
  sequence: number;
  baseOffset: number;
  deltaText: string;
  deltaTokens?: TranscriptToken[];
  isFinalFlush: boolean;
}): Promise<{ acceptedSequence: number }> { /* ... */ }
```

**Step 2: Add finalize/latest API methods**

```ts
export async function getLatestTranscriptCheckpoint(sessionId: string): Promise<TranscriptResult> { /* ... */ }
export async function finalizeTranscriptCheckpoints(sessionId: string, payload: {
  finalSequence: number;
  expectedDurationSeconds: number;
}): Promise<{ shouldFallback: boolean; coveragePercent: number }> { /* ... */ }
```

**Step 3: Update `CompletedSessionContext` for streamed metadata**

```ts
streaming?: {
  attempted: boolean;
  finalSequence: number;
  coveragePercent: number;
  shouldFallback: boolean;
};
```

**Step 4: Verify frontend static checks**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npm run lint`  
Expected: PASS.

**Step 5: Commit**

```bash
git add frontend/src/lib/services/api.ts frontend/src/lib/types/practice.ts
git commit -m "feat: add frontend api contracts for streaming transcript flow"
```

### Task 7: Add Local Transcript Checkpoint Storage Module

**Files:**
- Create: `frontend/src/lib/storage/transcriptCheckpointStorage.ts`
- Modify: `frontend/src/lib/storage/draftStorage.ts`

**Step 1: Create IndexedDB store helper**

```ts
export async function saveTranscriptCheckpointLocal(input: {
  sessionId: string;
  sequence: number;
  fullText: string;
  tokens: TranscriptToken[];
  lastServerAckSequence: number;
}): Promise<void> { /* ... */ }
```

**Step 2: Add read/delete helpers**

```ts
export async function getTranscriptCheckpointLocal(sessionId: string): Promise<... | null> { /* ... */ }
export async function deleteTranscriptCheckpointLocal(sessionId: string): Promise<void> { /* ... */ }
```

**Step 3: Extend completed-session persistence with streaming summary**

```ts
saveCompletedSession({ ..., streaming: { attempted: true, finalSequence, coveragePercent, shouldFallback } })
```

**Step 4: Verify frontend static checks**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npx tsc --noEmit && npm run lint`  
Expected: PASS.

**Step 5: Commit**

```bash
git add frontend/src/lib/storage/transcriptCheckpointStorage.ts frontend/src/lib/storage/draftStorage.ts
git commit -m "feat: add local transcript checkpoint persistence"
```

### Task 8: Implement Browser Live Streaming Client (Silent)

**Files:**
- Create: `frontend/src/lib/services/LiveTranscriptService.ts`
- Modify: `frontend/src/lib/services/SpeechService.ts`

**Step 1: Add streaming client class with reconnect hooks**

```ts
export class LiveTranscriptService {
  start(input: { token: string; stream: MediaStream; onFinalText: (...) => void; onError: (...) => void }): Promise<void> { /* ws connect */ }
  stop(): Promise<void> { /* graceful close */ }
}
```

**Step 2: Add event parser for final segments only**

```ts
if (message.type === 'Turn' && message.end_of_turn) {
  onFinalText({ text: message.transcript, words: message.words ?? [] });
}
```

**Step 3: Add helper on `SpeechServiceImpl` to expose active stream safely**

```ts
getAudioStream(): MediaStream | null {
  return this._audioStream;
}
```

**Step 4: Verify frontend static checks**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npx tsc --noEmit && npm run lint`  
Expected: PASS.

**Step 5: Commit**

```bash
git add frontend/src/lib/services/LiveTranscriptService.ts frontend/src/lib/services/SpeechService.ts
git commit -m "feat: add silent live transcript streaming client"
```

### Task 9: Integrate Session Flow with Stream + 60s Server Delta Checkpoints

**Files:**
- Create: `frontend/src/app/app/custom-practice/session/hooks/useLiveTranscription.ts`
- Modify: `frontend/src/app/app/custom-practice/session/page.tsx`
- Modify: `frontend/src/app/app/custom-practice/session/hooks/useSessionFinalization.ts`

**Step 1: Add hook skeleton and state machine**

```ts
type LiveTranscriptionState = {
  sequence: number;
  fullText: string;
  tokens: TranscriptToken[];
  lastServerAckSequence: number;
  shouldFallback: boolean;
};
```

**Step 2: Start stream on session start and checkpoint locally every 5-10s**

```ts
useEffect(() => {
  const timer = window.setInterval(() => saveTranscriptCheckpointLocal(...), 5000);
  return () => window.clearInterval(timer);
}, []);
```

**Step 3: Post deltas every 60s + flush on visibilitychange/unload/end**

```ts
setInterval(() => postTranscriptCheckpoint(sessionId, buildDeltaPayload()), 60_000);
window.addEventListener('visibilitychange', flushIfHidden);
window.addEventListener('beforeunload', flushSyncBestEffort);
```

**Step 4: Finalize stream at end-session and attach summary to completed context**

```ts
const finalize = await finalizeTranscriptCheckpoints(sessionId, { finalSequence, expectedDurationSeconds });
saveCompletedSession({ ..., streaming: { attempted: true, finalSequence, coveragePercent: finalize.coveragePercent, shouldFallback: finalize.shouldFallback } });
```

**Step 5: Verify frontend checks and commit**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npx tsc --noEmit && npm run lint`  
Expected: PASS.

```bash
git add frontend/src/app/app/custom-practice/session/hooks/useLiveTranscription.ts frontend/src/app/app/custom-practice/session/page.tsx frontend/src/app/app/custom-practice/session/hooks/useSessionFinalization.ts
git commit -m "feat: integrate live transcript streaming into session flow"
```

### Task 10: Integrate Transcript Page Source Priority + Fallback Logic

**Files:**
- Modify: `frontend/src/app/app/custom-practice/transcript/page.tsx`
- Modify: `frontend/src/lib/services/api.ts`

**Step 1: Prefer streamed transcript when coverage >=85 and fallback is false**

```ts
if (session.streaming?.attempted && !session.streaming.shouldFallback && session.streaming.coveragePercent >= 85) {
  const streamed = await getLatestTranscriptCheckpoint(session.sessionId);
  // analyze + render
}
```

**Step 2: Keep existing `/v1/transcribe` path as fallback**

```ts
if (!streamedUsable) {
  const audioBlob = await getSessionAudio(sessionId);
  const transcript = await transcribeAudio(audioBlob);
}
```

**Step 3: Clean up local checkpoint storage after successful completion**

```ts
await deleteTranscriptCheckpointLocal(sessionId);
await deleteSessionAudio(sessionId);
```

**Step 4: Verify frontend checks**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npx tsc --noEmit && npm run lint`  
Expected: PASS.

**Step 5: Commit**

```bash
git add frontend/src/app/app/custom-practice/transcript/page.tsx frontend/src/lib/services/api.ts
git commit -m "feat: prioritize streamed transcript with automatic fallback"
```

### Task 11: Verification Pass + Docs Update

**Files:**
- Modify: `README.md`
- Modify: `REDEPLOY.md`
- Modify: `docs/plans/2026-02-11-assemblyai-live-streaming-transcription-design.md`

**Step 1: Add env var docs**

```md
ASSEMBLY_AI_STREAM_TOKEN_TTL_SECONDS=60
ASSEMBLY_AI_STREAM_MAX_SESSION_SECONDS=1500
```

**Step 2: Add operational notes**

```md
- New routes: /v1/transcribe/stream-token, /v1/sessions/:id/transcript-checkpoint
- 24h checkpoint purge job runs in backend scheduler
```

**Step 3: Run backend test suite**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test`  
Expected: PASS.

**Step 4: Run frontend checks**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npx tsc --noEmit && npm run lint && npm run build`  
Expected: PASS.

**Step 5: Commit**

```bash
git add README.md REDEPLOY.md docs/plans/2026-02-11-assemblyai-live-streaming-transcription-design.md
git commit -m "docs: document live streaming transcription operations"
```

## Implementation Notes

- Follow @superpowers:test-driven-development for backend route/service work.
- Follow @superpowers:verification-before-completion before any “done” claim.
- Keep commits small and frequent; avoid bundling unrelated refactors.
- Do not remove existing `/v1/transcribe`; fallback is mandatory.
- YAGNI: do not add live caption UI in this implementation.
