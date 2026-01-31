# Self Practice — Web Flow (Planned)

This maps the intended **Self Practice** experience end-to-end (Phase 2 skeleton overlay + transcript placeholder), using the existing Supabase schema (`public.practice_sessions`) from the iOS app.

## High-level flow

1) `/app` (Dashboard) → tap **Self Practice**
2) `/app/self-practice` (entry) → **Start**
3) `/app/self-practice/setup` (wizard)
4) `/app/self-practice/session` (camera + skeleton overlay)
5) `/app/self-practice/transcript` (post-session transcript)
6) back to `/app` (insights update)

## Route gating (required)

Users must not be able to deep-link into later steps without completing earlier steps:

- `/app/self-practice/session` requires a valid `SelfPracticeDraft` created by `/app/self-practice/setup`.
  - If missing/invalid/expired → redirect to `/app/self-practice/setup`.
- `/app/self-practice/transcript` requires a completed session context (at minimum: `sessionId` or a “completed session” token).
  - If missing/invalid → redirect to `/app/self-practice/setup` (or `/app/self-practice`).

This ensures the flow is linear:
`setup → session → transcript`.

## Step details

### 1) Setup wizard (`/app/self-practice/setup`)

Collect:

1. **Type of presentation** (`mode`)
   - Example options: `general`, `deca` (extend later)
2. **DECA cluster** (`deca_cluster`) — only if `mode === "deca"`
   - Store as plain text for now (matches Supabase column type: `text`)
3. **What the conversation is about** (`subject`)
   - Short text prompt to help the user focus (stored to `practice_sessions.subject`)
4. **Session length target** (`target_duration_seconds`)
   - UI-only field for now (not stored in Supabase yet; see “Data persistence”)

UX:
- “Next” is disabled until required fields are filled.
- A final “Review” step summarizes all answers with an “Edit” affordance.
- Primary CTA: **Start session** → navigates to `/app/self-practice/session`.

### 2) Session page (`/app/self-practice/session`)

Purpose:
- Shows the live camera preview and draws a pose “skeleton overlay” (MediaPipe Pose Landmarker) on a canvas.

Timing requirements:
- On page load, show a **5-second initialization** state.
  - During these 5 seconds: load MediaPipe WASM + model assets so the user doesn’t wait once the camera starts.
  - After 5 seconds: request camera permission and start the camera stream.

Session lifecycle:
- Start:
  - pre-roll countdown (5 → 0)
  - begin camera stream
  - start overlay loop (RAF) and start session timer
- During:
  - show “time remaining” based on `target_duration_seconds`
  - user can **End session** early
- End:
  - stop overlay loop
  - stop camera tracks
  - navigate to `/app/self-practice/transcript`

### 3) Transcript page (`/app/self-practice/transcript`)

Purpose:
- Shows the transcript for the session (and later: speech metrics).

Phase 2 scaffolding behavior:
- Always navigates here after session end (no “opt-in” screen in this flow).
- If transcription is not implemented yet, show a placeholder plus session metadata.

Later (Phase 2C):
- Prefer an on-device-first approach where possible.
- If server transcription is added later, it must keep server keys off the client and keep payloads minimal.

## Data persistence (Supabase)

Existing table (from iOS migrations): `public.practice_sessions`
- `mode` (text, required)
- `duration_seconds` (int, required)
- `subject` (text, optional)
- `deca_cluster` (text, optional)
- `created_at` (timestamptz)

Write timing:
- Insert **one row at session end**:
  - `mode`
  - `duration_seconds` = actual elapsed seconds
  - `subject`
  - `deca_cluster` (if provided)

Note on target duration:
- The iOS schema does not currently include a `target_duration_seconds` column.
- For now, treat the target duration as UI-only (used for the timer), and store only actual duration in `duration_seconds`.
- If we decide we need target duration persisted, add a new column in a future migration in both iOS + web.

## Routing + state handoff

Suggested (implementation-friendly) state model:
- `SelfPracticeDraft` (client state):
  - `mode: string`
  - `deca_cluster?: string`
  - `subject?: string`
  - `target_duration_seconds: number`
- Pass it from setup → session via:
  - URL search params for a lightweight prototype, or
  - localStorage + a `draftId`, or
  - a small server-side draft table (later, if needed)

Recommended for Phase 2A: localStorage + `draftId` (keeps URLs clean and avoids DB changes).

Gating mechanism (Phase 2A):
- Setup writes `{ draftId, draft }` to localStorage with a short TTL (e.g., 2 hours).
- Session route reads `draftId` (or the latest draft) and refuses to start without it.
- Transcript route requires `sessionId` written at session end (and stored in localStorage) before rendering.
