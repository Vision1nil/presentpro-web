# Production Video Storage + Replay Debug Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Identify the exact root cause for production practice videos not saving and not replaying, then implement the smallest safe fix.

**Architecture:** Treat the flow as a pipeline: browser recorder -> frontend upload call -> backend upload endpoint -> Supabase Storage object -> backend signed URL endpoint -> frontend player. Add evidence at each boundary, isolate the first failing boundary, then patch only that boundary.

**Tech Stack:** Next.js 14 (frontend), Express + TypeScript (backend), Supabase Storage, PostHog, Jest + Supertest.

---

### Task 1: Reproduce and capture boundary evidence in production

**Files:**
- Modify: `/Users/harshit/coding/presentpro-web/frontend/src/app/app/custom-practice/session/hooks/useSessionFinalization.ts`
- Modify: `/Users/harshit/coding/presentpro-web/frontend/src/app/app/custom-practice/session/sessionPersistence.ts`

**Step 1: Add temporary frontend debug logs around video finalization and upload trigger**

Add logs for:
- `persistedSessionId`
- `videoBlob?.size`
- `videoBlob?.type`
- `actualDurationSeconds`
- upload start/end status

**Step 2: Deploy frontend only and run one production session per browser**

Run on:
- Chrome desktop
- Safari desktop
- iOS Safari (if possible)

**Step 3: Capture browser evidence**

Collect:
- Console logs from Step 1
- Network request for `POST /v1/sessions/:sessionId/video` (status + response body)

**Step 4: Record observed branch**

Expected branches:
- No upload request fired
- Upload fired but 4xx
- Upload fired but 5xx
- Upload 201 but replay missing

---

### Task 2: Add backend upload + signed URL diagnostics

**Files:**
- Modify: `/Users/harshit/coding/presentpro-web/backend/src/routes/sessions.ts`
- Modify: `/Users/harshit/coding/presentpro-web/backend/src/routes/coachHistory.ts`

**Step 1: Add temporary structured logs in upload route**

Log fields:
- `route`: `sessions.videoUpload`
- `userId`, `sessionId`
- `fileMimetype`, `fileSize`
- computed `filePath`
- `uploadError` details when present

**Step 2: Add temporary structured logs in signed URL route**

Log fields:
- `route`: `coachHistory.getConversation`
- `userId`, `sessionId`
- computed `filePath`
- whether `signedUrl` was created
- any storage errors

**Step 3: Deploy backend and run same reproduction session**

Capture backend logs for the exact session ID.

**Step 4: Determine failing boundary**

- If upload route never logs: frontend trigger/recording issue
- If upload route logs error: backend/storage/config issue
- If upload logs success but signed URL fails: path/format mismatch or missing object

---

### Task 3: Validate production environment + Supabase storage configuration

**Files:**
- Inspect only: deployment environment settings (provider dashboard)
- Inspect only: Supabase bucket `practice-videos`

**Step 1: Verify required backend env vars in production**

Required:
- `SUPABASE_URL`
- one of `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY`
- `FRONTEND_ORIGINS` includes exact frontend domain

**Step 2: Verify frontend API target in production**

Required:
- `NEXT_PUBLIC_API_URL` points to production backend

**Step 3: Validate Supabase storage bucket**

Check:
- Bucket name exactly `practice-videos`
- Object exists at expected path `<userId>/<sessionId>.<ext or webm>`
- File size is non-zero
- Bucket/object limits are not rejecting upload size/type

**Step 4: Capture one known failing session ID and path**

Record expected path and actual object key found in bucket.

---

### Task 4: Write failing backend tests for discovered root cause

**Files:**
- Modify: `/Users/harshit/coding/presentpro-web/backend/src/routes/__tests__/sessions.test.ts`
- Modify: `/Users/harshit/coding/presentpro-web/backend/src/routes/__tests__/coachHistory.test.ts` (create if missing)

**Step 1: Add a failing test for the actual MIME/path mismatch found**

Examples:
- accepts `video/webm;codecs=vp9`
- accepts `video/mp4`
- signed URL generation uses stored/actual object key

**Step 2: Run only targeted tests to confirm failure**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/routes/__tests__/sessions.test.ts`

Expected: FAIL on new test(s), existing tests remain stable.

---

### Task 5: Implement minimal fix at failing boundary

**Files (choose only what root cause requires):**
- `/Users/harshit/coding/presentpro-web/frontend/src/lib/services/VideoRecorderService.ts`
- `/Users/harshit/coding/presentpro-web/frontend/src/app/app/custom-practice/session/sessionPersistence.ts`
- `/Users/harshit/coding/presentpro-web/backend/src/routes/sessions.ts`
- `/Users/harshit/coding/presentpro-web/backend/src/routes/coachHistory.ts`
- optional migration if storing path metadata is required

**Step 1: Implement smallest possible patch**

Examples:
- MIME normalization before backend validation
- path extension consistency (`.webm` vs `.mp4`)
- store actual storage path in DB and use it for signed URLs
- recorder fallback for browsers without WebM support

**Step 2: Keep temporary diagnostics until verification passes**

Do not remove debug logs until end-to-end is confirmed.

---

### Task 6: Verify end-to-end in production-like conditions

**Files:**
- No new files required

**Step 1: Run backend tests**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/routes/__tests__/sessions.test.ts`

Expected: PASS including new regression tests.

**Step 2: Manual E2E verification in production**

Verify for one fresh session:
- upload endpoint returns 201
- object appears in `practice-videos`
- session details response contains `videoUrl`
- frontend player can play video

**Step 3: Cross-browser smoke**

At least one WebKit browser + one Chromium browser.

---

### Task 7: Cleanup diagnostics and finalize

**Files:**
- Modify files touched in Tasks 1-2

**Step 1: Remove temporary debug logs**

Keep only permanent, low-noise error logging.

**Step 2: Re-run tests after cleanup**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/routes/__tests__/sessions.test.ts`

Expected: PASS.

**Step 3: Final manual replay check**

Confirm videos from new sessions are replayable from `/app/session/[sessionId]` in production.
