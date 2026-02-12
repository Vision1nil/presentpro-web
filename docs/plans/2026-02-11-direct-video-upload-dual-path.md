# Direct Video Upload Dual-Path Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Eliminate backend memory pressure from large video uploads by moving the primary path to direct Supabase Storage upload, while keeping the existing backend proxy route as a controlled fallback during rollout.

**Architecture:** Add two backend control-plane endpoints (`upload-intent`, `complete`) that authenticate user/session ownership and manage upload state on `practice_sessions`. Frontend uses signed upload credentials to send bytes directly to the `practice-videos` bucket at canonical key `userId/sessionId.webm`. Keep `POST /v1/sessions/:sessionId/video` temporarily for fallback and rollback.

**Tech Stack:** Express + TypeScript, Supabase Storage signed upload URLs, Next.js frontend API client/services, Supabase Postgres migration, Jest route tests.

---

### Task 1: Add Failing Backend Tests for New Control-Plane Endpoints

**Files:**
- Modify: `backend/src/routes/__tests__/sessions.test.ts`

**Step 1: Write failing tests for upload intent**

Add tests for `POST /v1/sessions/:sessionId/video/upload-intent` asserting:
- `200` for owned session
- Response includes `path`, `token`, `signedUrl`
- Session status update is attempted with `video_upload_status: 'pending'`

**Step 2: Write failing tests for upload complete**

Add tests for `POST /v1/sessions/:sessionId/video/complete` asserting:
- `200` when storage object exists and status set to `complete`
- `409` when object missing and status set to `failed`
- `404` for non-owned session

**Step 3: Run tests to verify RED**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/sessions.test.ts -t "upload-intent|video/complete"`

Expected: tests fail with missing routes / assertions not met.

**Step 4: Commit test scaffolding**

```bash
git add backend/src/routes/__tests__/sessions.test.ts
git commit -m "test: add failing tests for direct video upload control plane"
```

### Task 2: Implement Backend Endpoints and Upload-State Persistence

**Files:**
- Create: `backend/supabase/migrations/20260211120000_practice_sessions_video_upload_status.sql`
- Modify: `backend/src/routes/sessions.ts`

**Step 1: Add migration for upload status fields**

Add columns on `practice_sessions`:
- `video_upload_status text not null default 'none' check (video_upload_status in ('none','pending','complete','failed'))`
- `video_uploaded_at timestamptz null`
- `video_upload_error text null`

**Step 2: Implement upload-intent endpoint**

Add `POST /v1/sessions/:sessionId/video/upload-intent`:
- Validate body (`mimeType`, `fileSizeBytes`)
- Verify session ownership
- Set status `pending`, clear prior error
- Generate signed upload URL via `supabase.storage.from('practice-videos').createSignedUploadUrl(filePath, { upsert: true })`
- Return `{ bucket, path, token, signedUrl }`

**Step 3: Implement upload-complete endpoint**

Add `POST /v1/sessions/:sessionId/video/complete`:
- Verify session ownership
- Check object exists (e.g. `list` on exact path prefix, or metadata lookup)
- On success: update status to `complete`, set `video_uploaded_at`, clear `video_upload_error`
- On missing object: set status `failed`, set safe error, return `409`

**Step 4: Run focused route tests (GREEN)**

Run: `cd backend && npm test -- --runInBand src/routes/__tests__/sessions.test.ts -t "upload-intent|video/complete"`

Expected: new tests pass.

**Step 5: Run backend type/build verification**

Run: `cd backend && npm run build`

Expected: exit code `0`.

**Step 6: Commit backend control-plane implementation**

```bash
git add backend/src/routes/sessions.ts backend/supabase/migrations/20260211120000_practice_sessions_video_upload_status.sql
git commit -m "feat: add direct video upload intent and completion endpoints"
```

### Task 3: Add Frontend API Contract for Direct Upload

**Files:**
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `frontend/src/lib/supabase/client.ts` (only if helper extension needed)

**Step 1: Add API methods**

Add:
- `createVideoUploadIntent(sessionId, mimeType, fileSizeBytes)`
- `completeVideoUpload(sessionId)`

Both use authenticated backend calls and typed responses.

**Step 2: Add signed upload helper**

Add helper in API/service layer to execute direct storage upload using returned signed credentials:
- Preferred: `supabase.storage.from('practice-videos').uploadToSignedUrl(path, token, file)`
- Fallback: `fetch(signedUrl, { method: 'PUT', body: file })` if needed

**Step 3: Verify frontend build**

Run: `cd frontend && npm run build`

Expected: exit code `0`.

**Step 4: Commit frontend API changes**

```bash
git add frontend/src/lib/services/api.ts
git commit -m "feat: add frontend api contracts for direct video upload"
```

### Task 4: Wire Session Finalization to Dual-Path Upload Strategy

**Files:**
- Modify: `frontend/src/app/app/custom-practice/session/sessionPersistence.ts`
- Modify: `frontend/.env.local` (developer env sample note only; do not commit secrets)
- Modify: `README.md` (env docs if needed)

**Step 1: Implement primary direct-upload flow**

In `uploadVideoInBackground`:
- Keep existing duration fix and size guard
- Call upload intent
- Upload file directly to signed target
- Call complete endpoint

**Step 2: Keep legacy fallback route**

If direct upload fails:
- Log structured warning
- Fallback to existing `uploadPracticeVideo(sessionId, file)` route
- If fallback succeeds, call complete endpoint (or preserve current behavior temporarily)

**Step 3: Add explicit rollout flag**

Add client flag, e.g. `NEXT_PUBLIC_VIDEO_DIRECT_UPLOAD_ENABLED=true`.
- When false: use old proxy route only.
- When true: use new primary + fallback behavior.

**Step 4: Verify frontend build**

Run: `cd frontend && npm run build`

Expected: exit code `0`.

**Step 5: Commit rollout wiring**

```bash
git add frontend/src/app/app/custom-practice/session/sessionPersistence.ts README.md
git commit -m "feat: wire direct video upload with proxy fallback rollout"
```

### Task 5: End-to-End Verification and Rollout Safety Checks

**Files:**
- Modify: `REDEPLOY.md`
- Modify: `docs/plans/2026-02-11-direct-video-upload-dual-path.md` (checklist updates only)

**Step 1: Backend verification suite**

Run:
- `cd backend && npm test -- --runInBand src/routes/__tests__/sessions.test.ts`
- `cd backend && npm run build`

Expected: all pass.

**Step 2: Frontend verification**

Run: `cd frontend && npm run build`

Expected: pass.

**Step 3: Manual smoke checklist**

Validate on staging/dev:
- Direct upload success path (`pending -> complete`)
- Forced fallback path (simulate signed upload failure; proxy still uploads)
- Session detail playback still works via signed read URL
- No backend memory spikes during large upload

**Step 4: Deploy procedure update**

Document in `REDEPLOY.md`:
- migration order
- rollout flag defaults
- rollback: disable direct upload flag to return to proxy path

**Step 5: Commit verification/docs updates**

```bash
git add REDEPLOY.md docs/plans/2026-02-11-direct-video-upload-dual-path.md
git commit -m "docs: add rollout and verification plan for direct video uploads"
```

### Task 6: Cleanup Phase (Post-Stability)

**Files:**
- Modify: `backend/src/routes/sessions.ts`
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `frontend/src/app/app/custom-practice/session/sessionPersistence.ts`

**Step 1: Define cleanup gate**

Require:
- 7+ days stable metrics
- no elevated upload failure rate
- no rollback events

**Step 2: Remove legacy proxy path**

Delete fallback calls in frontend and eventually remove `POST /v1/sessions/:sessionId/video` route.

**Step 3: Run full verification before removal**

Run backend and frontend builds/tests again.

**Step 4: Commit cleanup**

```bash
git add backend/src/routes/sessions.ts frontend/src/lib/services/api.ts frontend/src/app/app/custom-practice/session/sessionPersistence.ts
git commit -m "chore: remove legacy proxy video upload path after direct upload stabilization"
```

---

## Notes

- Follow `@superpowers:test-driven-development` for endpoint behavior.
- Keep changes DRY/YAGNI: do not introduce a new upload table in this phase.
- Preserve existing object key contract: `${userId}/${sessionId}.webm`.
- Keep bucket private and continue signed read URL generation in coach/session detail flows.
