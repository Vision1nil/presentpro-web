# PresentPro Web — Phase 2 Execution PRD (2B/2C/2D)

Last updated: 2026-01-31

This PRD covers the missing Phase 2 items identified in `docs/phase_2.md`:

- **2B:** framing hint event emission
- **2C:** persistence to `public.practice_sessions`
- **2D:** coach notes end-to-end (opt-in, payload review, server-side generation, and persistence to `llm_coach_notes`)

---

## Goals

1. Persist real sessions to Supabase (`practice_sessions`) so the dashboard reflects actual usage.
2. Ensure deterministic session event recording includes framing hints (for later analytics).
3. Implement a privacy-first, post-session-only AI coach notes pipeline that:
   - is explicitly opt-in,
   - includes payload review before sending,
   - keeps provider keys server-side,
   - stores only user-approved notes.

## Non-goals

- No real-time (in-session) LLM calls.
- No raw audio/video upload during session; uploads are post-session only.
- No per-frame pose storage.
- No gesture ML classification beyond rule-based posture evaluation.

---

## User Stories

### 2C — Persistence

1. As a signed-in user, when I end a self-practice session, a `practice_sessions` row is created with my mode, duration, subject, and optional deca cluster.
2. As a signed-in user, after transcription completes, my session row is updated with speech stats (`word_count`, `filler_word_count`, `filler_events`, `weak_language_count`, `weak_language_events`, `avg_wpm`, `wpm_series`).
3. As a user, if I’m not signed in (or Supabase isn’t configured), I can still complete the flow locally, but I see a clear “not saved to dashboard” state.

### 2B — Framing Hint Events

1. As a user, when I receive framing hints (“move closer/back/center”), the app emits `framing_hint` events (debounced) so later analytics can count/track them.
2. As a developer, framing hint events do not spam (same hint repeated every frame).

### 2D — AI Coach Notes

1. As a user, after transcription, I can click “Generate Coach Notes” and see a payload review (transcript excerpt + duration + speech stats + posture summary if available) before sending.
2. As a user, I can generate notes without saving them.
3. As a user, I can explicitly click “Save coach notes” to store the generated notes to `llm_coach_notes`.
4. As a user, I can delete the saved coach notes record.

---

## Data & Privacy Contract

- Persist **events + aggregates** only. Do **not** store raw audio/video or per-frame pose samples.
- Coach notes:
  - Keys remain server-side.
  - Only persist notes after explicit user action (“Save”).
  - Persisted table: `llm_coach_notes` (`session_id`, `user_id`, `notes`, timestamps; optional `conversation_id`).

---

## API Requirements

### Backend

- `POST /v1/coach-notes/generate`
  - Inputs: `sessionId`, optional `subject`, `durationSeconds`, `transcript`, optional speech/posture summaries
  - Outputs: `{ notes, conversationId? }`
  - Side effects: none (no persistence)

- `POST /v1/coach-notes/save`
  - Inputs: `sessionId`, `userId`, `notes`, optional `conversationId`
  - Outputs: `{ id }`
  - Side effects: inserts into `llm_coach_notes` (admin key / server-side Supabase client)

- `DELETE /v1/coach-notes/:id`
  - AuthZ: must belong to `userId` (enforced by server or DB RLS)

### Frontend

- Self practice session end:
  - Create `practice_sessions` row (if authed)
  - Use returned UUID as `sessionId` for transcript routing + local IndexedDB audio key

- Transcript page:
  - After transcription + analysis, update the `practice_sessions` row with speech stats (if authed)
  - Coach notes card:
    - “Generate Coach Notes” -> payload review modal -> call backend generate
    - “Save” persists via backend save endpoint

---

## Acceptance Criteria

### 2C

- Ending a session while signed in creates a `practice_sessions` row (verified in Supabase).
- Transcript analysis updates speech stats columns on that row.
- If not signed in, flow still works locally and clearly communicates “not saved”.

### 2B

- `framing_hint` events are recorded with timestamps and aggregated counts increment.
- Same hint does not emit continuously (debounced).

### 2D

- Coach notes generation is opt-in and shows payload review prior to sending.
- Model is configurable via env; defaults to a sane Gemini Flash model.
- Notes are not stored unless user clicks “Save”.
- `llm_coach_notes` migration exists and table is writable/readable under correct auth policy.

---

## Implementation Notes (suggested file touchpoints)

- 2B: `frontend/src/app/app/self-practice/session/page.tsx`, `frontend/src/lib/services/SessionRecorder.ts`, `frontend/src/lib/types/practice.ts`
- 2C: `frontend/src/app/app/self-practice/session/page.tsx`, `frontend/src/app/app/self-practice/transcript/page.tsx`, `frontend/src/lib/storage/draftStorage.ts`, `frontend/src/lib/storage/audioStorage.ts`, Supabase client utility used elsewhere under `frontend/src/`
- 2D: `backend/src/index.ts`, `backend/src/supabase.ts`, new migration under `backend/supabase/migrations/`, plus `frontend/src/app/app/self-practice/transcript/page.tsx` and `frontend/src/lib/services/api.ts`

