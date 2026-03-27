# Team Roleplay Diarization Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add DECA team roleplay support that preserves both single-speaker and dual-speaker session flows, enables `Speaker 1` / `Speaker 2` review transcripts for team roleplays, and keeps the code modular and low-complexity.

**Architecture:** Start by making TDM events and team-roleplay activation first-class metadata, then persist a normalized session-level `isTeamRoleplay` contract. Extend transcript contracts to support speaker-segmented content without breaking merged transcript compatibility, preserve provisional speaker-aware checkpoints for long sessions, and let final diarized transcription become the canonical review/coaching transcript.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Express, Zod, Supabase Postgres/RLS, Jest, `node:test`, AssemblyAI.

---

## Preconditions

- Read [2026-03-26-team-roleplay-diarization-design.md](/Users/harshit/coding/presentpro-web/docs/plans/2026-03-26-team-roleplay-diarization-design.md) before implementation.
- Use a dedicated worktree before starting execution.
- Keep changes DRY and YAGNI. Do not introduce a new shared abstraction unless at least two real call sites need it.
- Prefer adding narrow helpers over expanding already-large files like [sessions.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/sessions.ts) and [page.tsx](/Users/harshit/coding/presentpro-web/frontend/src/app/app/custom-practice/transcript/page.tsx).

## TDM Cluster Mapping

Use this mapping consistently in backend metadata, frontend drills metadata, and any helper added later:

- `BLTDM` -> `businessManagementAdmin`
- `BTDM` -> `marketing`
- `ETDM` -> `entrepreneurship`
- `FTDM` -> `finance`
- `HTDM` -> `hospitalityTourism`
- `MTDM` -> `marketing`
- `STDM` -> `marketing`
- `TTDM` -> `hospitalityTourism`

Seed links live in [tdm_links.md](/Users/harshit/coding/presentpro-web/docs/DECA_LLM/tdm_links.md).

### Task 1: Add Backend TDM Event Metadata And Seeds

**Files:**
- Modify: `backend/src/config/decaRoleplaySeeds.ts`
- Modify: `backend/src/services/__tests__/decaRoleplaySeeds.test.ts`
- Reference: `docs/DECA_LLM/tdm_links.md`

**Step 1: Write the failing test**

Add assertions to [decaRoleplaySeeds.test.ts](/Users/harshit/coding/presentpro-web/backend/src/services/__tests__/decaRoleplaySeeds.test.ts) for the new event count and for one representative TDM event:

```ts
it('includes team decision making events in supported DECA metadata', () => {
  const supportedEvents = listSupportedDecaSeedEvents() as SupportedDecaSeedEvent[];

  expect(supportedEvents).toHaveLength(28);
  expect(supportedEvents.map((event) => event.eventCode)).toEqual(
    expect.arrayContaining(['BLTDM', 'BTDM', 'ETDM', 'FTDM', 'HTDM', 'MTDM', 'STDM', 'TTDM'])
  );
});

it('keeps BLTDM mapped to businessManagementAdmin with at least one seed', () => {
  const bltdmEvent = (listSupportedDecaSeedEvents() as SupportedDecaSeedEvent[]).find(
    (event) => event.eventCode === 'BLTDM'
  );

  expect(bltdmEvent).toEqual(
    expect.objectContaining({
      eventCode: 'BLTDM',
      eventName: 'Business Law and Ethics Team Decision Making',
      cluster: 'businessManagementAdmin',
      seedCount: expect.any(Number),
    })
  );
  expect(listDecaSeedsByEvent('BLTDM').length).toBeGreaterThan(0);
});
```

**Step 2: Run test to verify it fails**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- --runInBand src/services/__tests__/decaRoleplaySeeds.test.ts
```

Expected: FAIL because the supported event count is still `20` and the TDM event codes do not exist yet.

**Step 3: Write minimal implementation**

In [decaRoleplaySeeds.ts](/Users/harshit/coding/presentpro-web/backend/src/config/decaRoleplaySeeds.ts):

- Add the eight TDM events to `DECA_EVENT_METADATA`.
- Add seed rows for all TDM links from [tdm_links.md](/Users/harshit/coding/presentpro-web/docs/DECA_LLM/tdm_links.md).
- Keep the existing exported shapes unchanged.
- Do not mix transcript flags into this backend seed file yet.

Example shape:

```ts
"BLTDM": {
  eventCode: "BLTDM",
  eventName: "Business Law and Ethics Team Decision Making",
  cluster: "businessManagementAdmin",
},
```

**Step 4: Run test to verify it passes**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- --runInBand src/services/__tests__/decaRoleplaySeeds.test.ts
```

Expected: PASS with `28` supported events and non-empty TDM seed lists.

**Step 5: Commit**

```bash
git add backend/src/config/decaRoleplaySeeds.ts backend/src/services/__tests__/decaRoleplaySeeds.test.ts docs/DECA_LLM/tdm_links.md
git commit -m "feat: add deca team roleplay seed metadata"
```

### Task 2: Add Frontend TDM Drill Metadata And Team-Roleplay Flags

**Files:**
- Modify: `frontend/src/lib/types/drills.ts`
- Create: `frontend/src/lib/__tests__/decaTeamRoleplayMetadata.test.ts`

**Step 1: Write the failing test**

Create [decaTeamRoleplayMetadata.test.ts](/Users/harshit/coding/presentpro-web/frontend/src/lib/__tests__/decaTeamRoleplayMetadata.test.ts):

```ts
import test from "node:test";
import assert from "node:assert/strict";
import { getDecaEvent, type DecaEvent } from "../types/drills";

test("TDM events are available in frontend DECA metadata", () => {
  const codes: DecaEvent[] = ['BLTDM', 'BTDM', 'ETDM', 'FTDM', 'HTDM', 'MTDM', 'STDM', 'TTDM'];

  for (const code of codes) {
    const event = getDecaEvent(code);
    assert.ok(event);
    assert.equal(event?.isTeamRoleplay, true);
    assert.equal(event?.expectedSpeakerCount, 2);
  }
});

test("legacy solo DECA event remains non-team-roleplay", () => {
  const event = getDecaEvent('HRM');
  assert.ok(event);
  assert.equal(event?.isTeamRoleplay, false);
  assert.equal(event?.expectedSpeakerCount, undefined);
});
```

**Step 2: Run test to verify it fails**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npx tsx --test src/lib/__tests__/decaTeamRoleplayMetadata.test.ts
```

Expected: FAIL because TDM event codes and team-roleplay fields do not exist in the frontend drill types yet.

**Step 3: Write minimal implementation**

In [drills.ts](/Users/harshit/coding/presentpro-web/frontend/src/lib/types/drills.ts):

- Extend `DecaEvent` with the eight TDM codes.
- Extend `DecaEventInfo` with:

```ts
isTeamRoleplay?: boolean;
expectedSpeakerCount?: 2;
```

- Add the eight TDM events to the correct cluster lists.
- Mark only TDM events with `isTeamRoleplay: true` and `expectedSpeakerCount: 2`.
- Keep existing helper signatures like `getDecaEvent()` unchanged.

**Step 4: Run test to verify it passes**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npx tsx --test src/lib/__tests__/decaTeamRoleplayMetadata.test.ts
```

Expected: PASS and existing solo events remain unaffected.

**Step 5: Commit**

```bash
git add frontend/src/lib/types/drills.ts frontend/src/lib/__tests__/decaTeamRoleplayMetadata.test.ts
git commit -m "feat: add frontend metadata for deca team roleplays"
```

### Task 3: Add DECA Custom-Practice Toggle And Draft Persistence

**Files:**
- Modify: `frontend/src/app/app/custom-practice/setup/page.tsx`
- Modify: `frontend/src/lib/storage/draftStorage.ts`
- Modify: `frontend/src/lib/types/practice.ts`
- Create: `frontend/src/lib/__tests__/decaCustomPracticeTeamRoleplaySource.test.ts`

**Step 1: Write the failing test**

Create [decaCustomPracticeTeamRoleplaySource.test.ts](/Users/harshit/coding/presentpro-web/frontend/src/lib/__tests__/decaCustomPracticeTeamRoleplaySource.test.ts):

```ts
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const setupSource = readFileSync(resolve(process.cwd(), "src/app/app/custom-practice/setup/page.tsx"), "utf8");
const draftStorageSource = readFileSync(resolve(process.cwd(), "src/lib/storage/draftStorage.ts"), "utf8");
const practiceTypesSource = readFileSync(resolve(process.cwd(), "src/lib/types/practice.ts"), "utf8");

test("deca setup includes a team roleplay toggle", () => {
  assert.match(setupSource, /Is this a team roleplay\?/);
});

test("draft storage persists team roleplay session intent", () => {
  assert.match(draftStorageSource, /isTeamRoleplay/);
  assert.match(practiceTypesSource, /isTeamRoleplay\?: boolean/);
});
```

**Step 2: Run test to verify it fails**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npx tsx --test src/lib/__tests__/decaCustomPracticeTeamRoleplaySource.test.ts
```

Expected: FAIL because the toggle text and `isTeamRoleplay` fields are not present yet.

**Step 3: Write minimal implementation**

In [practice.ts](/Users/harshit/coding/presentpro-web/frontend/src/lib/types/practice.ts):

- Add `isTeamRoleplay?: boolean` and `expectedSpeakerCount?: 2` to the relevant session/draft handoff types:
  - `SelfPracticeDraft`
  - `CompletedSessionContext`
  - `SelfPracticeConfig` if session runtime needs it

In [draftStorage.ts](/Users/harshit/coding/presentpro-web/frontend/src/lib/storage/draftStorage.ts):

- Persist `isTeamRoleplay` on `saveDraft`.
- Persist `isTeamRoleplay` and `expectedSpeakerCount` on `saveCompletedSession`.

In [setup/page.tsx](/Users/harshit/coding/presentpro-web/frontend/src/app/app/custom-practice/setup/page.tsx):

- Add local form state for `isTeamRoleplay`.
- Only render the toggle when `mode === "deca"`.
- Keep the default `false`.
- Ensure the value is saved into the draft.

Keep the toggle implementation local to setup flow code. Do not wire transcript behavior here.

**Step 4: Run test to verify it passes**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npx tsx --test src/lib/__tests__/decaCustomPracticeTeamRoleplaySource.test.ts
```

Expected: PASS and no other flow text should change unexpectedly.

**Step 5: Commit**

```bash
git add frontend/src/app/app/custom-practice/setup/page.tsx frontend/src/lib/storage/draftStorage.ts frontend/src/lib/types/practice.ts frontend/src/lib/__tests__/decaCustomPracticeTeamRoleplaySource.test.ts
git commit -m "feat: add custom practice team roleplay toggle"
```

### Task 4: Persist Team-Roleplay Flags On Session Records

**Files:**
- Create: `backend/supabase/migrations/20260326130000_practice_sessions_add_team_roleplay_flags.sql`
- Modify: `backend/src/routes/sessions.ts`
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `frontend/src/app/app/custom-practice/session/sessionPersistence.ts`
- Modify: `backend/src/routes/__tests__/sessions.test.ts`

**Step 1: Write the failing test**

Add one new session-create route test to [sessions.test.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/__tests__/sessions.test.ts):

```ts
it('persists team roleplay flags on session creation', async () => {
  const res = await request(app)
    .post('/v1/sessions')
    .send({
      mode: 'deca',
      sessionStartProof: 'valid-proof',
      durationSeconds: 600,
      decaCluster: 'marketing',
      isTeamRoleplay: true,
      expectedSpeakerCount: 2,
    });

  expect(res.status).toBe(200);
  expect(mockInsert).toHaveBeenCalledWith(
    expect.objectContaining({
      is_team_roleplay: true,
      expected_speaker_count: 2,
    })
  );
});
```

**Step 2: Run test to verify it fails**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- --runInBand src/routes/__tests__/sessions.test.ts
```

Expected: FAIL because the route schema and insert payload do not accept those fields yet.

**Step 3: Write minimal implementation**

Create [20260326130000_practice_sessions_add_team_roleplay_flags.sql](/Users/harshit/coding/presentpro-web/backend/supabase/migrations/20260326130000_practice_sessions_add_team_roleplay_flags.sql):

```sql
alter table if exists public.practice_sessions
  add column if not exists is_team_roleplay boolean not null default false,
  add column if not exists expected_speaker_count integer;

alter table if exists public.practice_sessions
  drop constraint if exists practice_sessions_expected_speaker_count_check,
  add constraint practice_sessions_expected_speaker_count_check
    check (expected_speaker_count is null or expected_speaker_count in (2));
```

Then:

- In [api.ts](/Users/harshit/coding/presentpro-web/frontend/src/lib/services/api.ts), extend `createPracticeSession()` and `startPracticeSession()` payloads.
- In [sessionPersistence.ts](/Users/harshit/coding/presentpro-web/frontend/src/app/app/custom-practice/session/sessionPersistence.ts), pass the normalized flags through.
- In [sessions.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/sessions.ts), extend `StartSessionSchema` and `FinalizeSessionSchema`, validate `expectedSpeakerCount`, and write `is_team_roleplay` / `expected_speaker_count`.

Do not add transcript or diarization logic in this task.

**Step 4: Run test to verify it passes**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- --runInBand src/routes/__tests__/sessions.test.ts
cd /Users/harshit/coding/presentpro-web/backend && npm run build
```

Expected: PASS and the backend still builds cleanly with the new schema fields.

**Step 5: Commit**

```bash
git add backend/supabase/migrations/20260326130000_practice_sessions_add_team_roleplay_flags.sql backend/src/routes/sessions.ts frontend/src/lib/services/api.ts frontend/src/app/app/custom-practice/session/sessionPersistence.ts backend/src/routes/__tests__/sessions.test.ts
git commit -m "feat: persist team roleplay session flags"
```

### Task 5: Extend Transcript Contracts For Speaker-Labeled Content

**Files:**
- Modify: `frontend/src/lib/types/practice.ts`
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `backend/src/services/assemblyai.ts`
- Modify: `backend/src/routes/transcribe.ts`
- Create: `frontend/src/lib/__tests__/teamRoleplayTranscriptContractSource.test.ts`

**Step 1: Write the failing test**

Create [teamRoleplayTranscriptContractSource.test.ts](/Users/harshit/coding/presentpro-web/frontend/src/lib/__tests__/teamRoleplayTranscriptContractSource.test.ts):

```ts
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const practiceTypesSource = readFileSync(resolve(process.cwd(), "src/lib/types/practice.ts"), "utf8");
const apiSource = readFileSync(resolve(process.cwd(), "src/lib/services/api.ts"), "utf8");

test("transcript contract supports speaker-labeled utterances", () => {
  assert.match(practiceTypesSource, /export interface TranscriptUtterance/);
  assert.match(practiceTypesSource, /speakerId: 'speaker_1' \\| 'speaker_2'/);
  assert.match(practiceTypesSource, /utterances\\?: TranscriptUtterance\\[\\]/);
  assert.match(apiSource, /expectedSpeakerCount\\?: 2/);
});
```

**Step 2: Run test to verify it fails**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npx tsx --test src/lib/__tests__/teamRoleplayTranscriptContractSource.test.ts
```

Expected: FAIL because no transcript utterance shape exists yet.

**Step 3: Write minimal implementation**

In [practice.ts](/Users/harshit/coding/presentpro-web/frontend/src/lib/types/practice.ts):

```ts
export interface TranscriptUtterance {
  speakerId: 'speaker_1' | 'speaker_2';
  text: string;
  startTimeSeconds: number;
  endTimeSeconds: number;
  tokens?: TranscriptToken[];
}

export interface TranscriptResult {
  fullText: string;
  tokens: TranscriptToken[];
  utterances?: TranscriptUtterance[];
}
```

In [assemblyai.ts](/Users/harshit/coding/presentpro-web/backend/src/services/assemblyai.ts):

- Add normalized support for provider utterances without changing existing merged transcript behavior.
- Keep raw provider response details behind the service boundary.

In [transcribe.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/transcribe.ts):

- Extend response schema to allow `utterances`.
- Do not enable diarization yet in this task. Only prepare the shared contract.

**Step 4: Run test to verify it passes**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npx tsx --test src/lib/__tests__/teamRoleplayTranscriptContractSource.test.ts
cd /Users/harshit/coding/presentpro-web/backend && npm run build
```

Expected: PASS and the backend typecheck remains clean.

**Step 5: Commit**

```bash
git add frontend/src/lib/types/practice.ts frontend/src/lib/services/api.ts backend/src/services/assemblyai.ts backend/src/routes/transcribe.ts frontend/src/lib/__tests__/teamRoleplayTranscriptContractSource.test.ts
git commit -m "refactor: add speaker-aware transcript contract"
```

### Task 6: Preserve Speaker-Aware Checkpoint Data For Team Roleplays

**Files:**
- Create: `backend/supabase/migrations/20260326133000_session_transcript_checkpoints_add_utterances.sql`
- Modify: `frontend/src/app/app/custom-practice/session/hooks/useLiveTranscription.ts`
- Modify: `frontend/src/lib/storage/transcriptCheckpointStorage.ts`
- Modify: `backend/src/routes/sessions.ts`
- Modify: `backend/src/routes/__tests__/sessions.test.ts`

**Step 1: Write the failing test**

Add one checkpoint acceptance test and one latest-assembly test in [sessions.test.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/__tests__/sessions.test.ts):

```ts
it('accepts optional deltaUtterances for team roleplay checkpoints', async () => {
  const res = await request(app)
    .post(`/v1/sessions/${sessionId}/transcript-checkpoint`)
    .send({
      sequence: 1,
      baseOffset: 0,
      deltaText: 'Hello there',
      deltaUtterances: [
        {
          speakerId: 'speaker_1',
          text: 'Hello there',
          startTimeSeconds: 0,
          endTimeSeconds: 1.1,
        },
      ],
      isFinalFlush: false,
    });

  expect(res.status).toBe(200);
});

it('returns assembled utterances from checkpoint history when available', async () => {
  expect(res.body.utterances).toEqual([
    expect.objectContaining({ speakerId: 'speaker_1', text: 'Hello' }),
  ]);
});
```

**Step 2: Run test to verify it fails**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- --runInBand src/routes/__tests__/sessions.test.ts
```

Expected: FAIL because `deltaUtterances` is not part of the Zod schema or assembly response.

**Step 3: Write minimal implementation**

Create [20260326133000_session_transcript_checkpoints_add_utterances.sql](/Users/harshit/coding/presentpro-web/backend/supabase/migrations/20260326133000_session_transcript_checkpoints_add_utterances.sql):

```sql
alter table if exists public.session_transcript_checkpoints
  add column if not exists delta_utterances jsonb not null default '[]'::jsonb;

alter table if exists public.session_transcript_checkpoints
  drop constraint if exists session_transcript_checkpoints_delta_utterances_array,
  add constraint session_transcript_checkpoints_delta_utterances_array
    check (jsonb_typeof(delta_utterances) = 'array');
```

Then:

- In [useLiveTranscription.ts](/Users/harshit/coding/presentpro-web/frontend/src/app/app/custom-practice/session/hooks/useLiveTranscription.ts), add speaker-aware segments to checkpoint payloads only for team-roleplay sessions.
- In [transcriptCheckpointStorage.ts](/Users/harshit/coding/presentpro-web/frontend/src/lib/storage/transcriptCheckpointStorage.ts), persist utterance arrays in IndexedDB.
- In [sessions.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/sessions.ts), add `DeltaUtteranceSchema`, accept/store `deltaUtterances`, and return assembled `utterances` from latest/finalize endpoints.

Keep merged `deltaText` and `deltaTokens` intact for fallback compatibility.

**Step 4: Run test to verify it passes**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- --runInBand src/routes/__tests__/sessions.test.ts
cd /Users/harshit/coding/presentpro-web/backend && npm run build
```

Expected: PASS and checkpoint behavior stays backward compatible for single-speaker sessions.

**Step 5: Commit**

```bash
git add backend/supabase/migrations/20260326133000_session_transcript_checkpoints_add_utterances.sql frontend/src/app/app/custom-practice/session/hooks/useLiveTranscription.ts frontend/src/lib/storage/transcriptCheckpointStorage.ts backend/src/routes/sessions.ts backend/src/routes/__tests__/sessions.test.ts
git commit -m "feat: preserve speaker-aware transcript checkpoints"
```

### Task 7: Enable Canonical Diarized Finalization For Team Roleplays

**Files:**
- Modify: `backend/src/services/assemblyai.ts`
- Modify: `backend/src/services/__tests__/assemblyai.test.ts`
- Modify: `backend/src/routes/transcribe.ts`
- Modify: `backend/src/routes/__tests__/transcribe.test.ts`

**Step 1: Write the failing test**

In [assemblyai.test.ts](/Users/harshit/coding/presentpro-web/backend/src/services/__tests__/assemblyai.test.ts), add:

```ts
it('adds speaker_labels when submitting a team roleplay transcript job', async () => {
  await submitTranscriptJob('assembly-key', 'https://cdn.assemblyai.test/upload.wav', {
    enableSpeakerDiarization: true,
    expectedSpeakerCount: 2,
  });

  const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
  const body = JSON.parse(String(options.body));

  expect(body).toEqual(expect.objectContaining({
    speech_models: ['universal-2'],
    speaker_labels: true,
    speakers_expected: 2,
  }));
});
```

In [transcribe.test.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/__tests__/transcribe.test.ts), add:

```ts
it('returns utterances for team roleplay transcription when diarization is enabled', async () => {
  const res = await request(app)
    .post('/v1/transcribe')
    .field('sessionId', '550e8400-e29b-41d4-a716-446655440000')
    .attach('audio', validWebmBuffer, { filename: 'test.webm', contentType: 'audio/webm' });

  expect(res.status).toBe(200);
  expect(res.body.utterances).toEqual([
    expect.objectContaining({ speakerId: 'speaker_1' }),
    expect.objectContaining({ speakerId: 'speaker_2' }),
  ]);
});
```

**Step 2: Run test to verify it fails**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- --runInBand src/services/__tests__/assemblyai.test.ts src/routes/__tests__/transcribe.test.ts
```

Expected: FAIL because `submitTranscriptJob()` does not accept diarization options and route responses do not emit utterances.

**Step 3: Write minimal implementation**

In [assemblyai.ts](/Users/harshit/coding/presentpro-web/backend/src/services/assemblyai.ts):

- Extend `submitTranscriptJob()` to accept an options object:

```ts
submitTranscriptJob(apiKey, audioUrl, {
  enableSpeakerDiarization?: boolean,
  expectedSpeakerCount?: 2,
})
```

- When enabled, send `speaker_labels: true` and `speakers_expected: 2`.
- Normalize provider utterances into `speaker_1` / `speaker_2`.

In [transcribe.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/transcribe.ts):

- Load the session row when `sessionId` is provided.
- If the session is marked `is_team_roleplay`, enable diarization for prerecorded transcription.
- Return `utterances` in the response.
- If provider output is weak or missing, return merged transcript without utterances and set a warning field if the response contract supports it.

Keep single-speaker sessions on the old path.

**Step 4: Run test to verify it passes**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- --runInBand src/services/__tests__/assemblyai.test.ts src/routes/__tests__/transcribe.test.ts
cd /Users/harshit/coding/presentpro-web/backend && npm run build
```

Expected: PASS and the existing non-team transcription tests still pass.

**Step 5: Commit**

```bash
git add backend/src/services/assemblyai.ts backend/src/services/__tests__/assemblyai.test.ts backend/src/routes/transcribe.ts backend/src/routes/__tests__/transcribe.test.ts
git commit -m "feat: enable diarized transcription for team roleplays"
```

### Task 8: Render Speaker Labels On Review And Pass Labeled Transcript To Coaching

**Files:**
- Modify: `frontend/src/app/app/custom-practice/transcript/page.tsx`
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `backend/src/routes/coach.ts`
- Modify: `backend/src/routes/__tests__/coach.test.ts`
- Create: `frontend/src/lib/__tests__/teamRoleplayTranscriptReviewSource.test.ts`

**Step 1: Write the failing test**

Create [teamRoleplayTranscriptReviewSource.test.ts](/Users/harshit/coding/presentpro-web/frontend/src/lib/__tests__/teamRoleplayTranscriptReviewSource.test.ts):

```ts
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const transcriptPageSource = readFileSync(resolve(process.cwd(), "src/app/app/custom-practice/transcript/page.tsx"), "utf8");

test("transcript review renders speaker labels when utterances exist", () => {
  assert.match(transcriptPageSource, /Speaker 1/);
  assert.match(transcriptPageSource, /Speaker 2/);
  assert.match(transcriptPageSource, /utterances/);
});
```

Add one backend coach route test in [coach.test.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/__tests__/coach.test.ts):

```ts
it('passes speaker-labeled transcript context to coach generation when available', async () => {
  expect(mockGenerateCoachResponse).toHaveBeenCalledWith(
    expect.objectContaining({
      transcript: expect.stringContaining('Speaker 1:'),
    })
  );
});
```

**Step 2: Run test to verify it fails**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npx tsx --test src/lib/__tests__/teamRoleplayTranscriptReviewSource.test.ts
cd /Users/harshit/coding/presentpro-web/backend && npm test -- --runInBand src/routes/__tests__/coach.test.ts
```

Expected: FAIL because the UI only renders `fullText` and coach generation only receives merged transcript.

**Step 3: Write minimal implementation**

In [transcript/page.tsx](/Users/harshit/coding/presentpro-web/frontend/src/app/app/custom-practice/transcript/page.tsx):

- Prefer rendering `utterances` when present.
- Format them as:

```tsx
<p><strong>Speaker 1</strong> {utterance.text}</p>
```

- Keep merged transcript fallback when `utterances` is absent.
- Add soft warning UI when `isTeamRoleplay` is true but speaker separation is unavailable.

In [api.ts](/Users/harshit/coding/presentpro-web/frontend/src/lib/services/api.ts):

- Extend `getCoachNotes()` request typing if needed for labeled transcript payload.

In [coach.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/coach.ts):

- Accept canonical speaker-labeled transcript context.
- Build coach transcript input from labeled utterances when present, for example:

```ts
Speaker 1: ...
Speaker 2: ...
```

- Fall back to merged transcript for non-team or failed-diarization cases.

**Step 4: Run test to verify it passes**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npx tsx --test src/lib/__tests__/teamRoleplayTranscriptReviewSource.test.ts
cd /Users/harshit/coding/presentpro-web/backend && npm test -- --runInBand src/routes/__tests__/coach.test.ts
cd /Users/harshit/coding/presentpro-web/frontend && npm run lint
```

Expected: PASS and the transcript page still lints cleanly.

**Step 5: Commit**

```bash
git add frontend/src/app/app/custom-practice/transcript/page.tsx frontend/src/lib/services/api.ts backend/src/routes/coach.ts backend/src/routes/__tests__/coach.test.ts frontend/src/lib/__tests__/teamRoleplayTranscriptReviewSource.test.ts
git commit -m "feat: show speaker-labeled review transcripts"
```

### Task 9: Final Regression Verification And Documentation Sync

**Files:**
- Modify if needed: `AGENTS.md`
- Modify if needed: `docs/engineering/README.md`
- Verify: `docs/plans/2026-03-26-team-roleplay-diarization-design.md`
- Verify: `docs/plans/2026-03-26-team-roleplay-diarization-implementation.md`

**Step 1: Run targeted backend tests**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- --runInBand src/services/__tests__/decaRoleplaySeeds.test.ts src/services/__tests__/assemblyai.test.ts src/routes/__tests__/sessions.test.ts src/routes/__tests__/transcribe.test.ts src/routes/__tests__/coach.test.ts
```

Expected: PASS for all targeted backend coverage areas.

**Step 2: Run targeted frontend tests**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npx tsx --test src/lib/__tests__/decaTeamRoleplayMetadata.test.ts src/lib/__tests__/decaCustomPracticeTeamRoleplaySource.test.ts src/lib/__tests__/teamRoleplayTranscriptContractSource.test.ts src/lib/__tests__/teamRoleplayTranscriptReviewSource.test.ts
```

Expected: PASS for metadata, setup, transcript contract, and review UI tests.

**Step 3: Run build/lint verification**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm run build
cd /Users/harshit/coding/presentpro-web/frontend && npm run lint
cd /Users/harshit/coding/presentpro-web/frontend && npm run build
```

Expected: all commands succeed.

**Step 4: Update docs only if the implementation added new critical guidance**

If the final implementation introduces:

- a permanent metadata-source rule
- a canonical transcript storage rule
- a new migration/runbook requirement

then add a focused doc reference to [AGENTS.md](/Users/harshit/coding/presentpro-web/AGENTS.md). If not, do not add noise.

**Step 5: Commit**

```bash
git add AGENTS.md docs/plans/2026-03-26-team-roleplay-diarization-design.md docs/plans/2026-03-26-team-roleplay-diarization-implementation.md
git commit -m "docs: finalize team roleplay diarization implementation plan"
```

## Verification Checklist Before Marking Complete

- Single-speaker DECA sessions still create, transcribe, review, and coach correctly.
- Team-roleplay drill events are visible in admin generation and frontend drill selection.
- DECA custom practice can explicitly mark a session as a team roleplay.
- Session rows persist `is_team_roleplay` and `expected_speaker_count`.
- Checkpoint transcript assembly can preserve speaker-aware segments without breaking merged transcript fallback.
- Final team-roleplay review shows `Speaker 1` / `Speaker 2` when diarization succeeds.
- Failed diarization falls back cleanly with warning instead of blocking session review.
- Coaching receives labeled transcript input when available.

## Notes For The Implementer

- Prefer small helper functions over expanding [sessions.ts](/Users/harshit/coding/presentpro-web/backend/src/routes/sessions.ts) and [transcript/page.tsx](/Users/harshit/coding/presentpro-web/frontend/src/app/app/custom-practice/transcript/page.tsx) inline.
- Do not try to solve per-speaker analytics, live UI labels, or user-renaming of speakers in this implementation.
- Do not let raw AssemblyAI utterance payloads escape directly into page components. Normalize once in backend service code.
- Keep merged transcript compatibility until all old sessions and fallback cases are safely handled.
