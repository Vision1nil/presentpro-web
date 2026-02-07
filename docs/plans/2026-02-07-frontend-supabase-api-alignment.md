# Frontend Supabase-to-Backend API Alignment Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Remove direct Supabase table/storage access from frontend feature code and route all data operations through authenticated backend API endpoints.

**Architecture:** Build/extend backend BFF endpoints for sessions, profile, coach-note deletion, and insights fields that frontend currently queries directly. Then migrate frontend client pages and server actions/pages to typed API clients (`api.ts` for browser, `serverApi.ts` for server components). Keep Supabase usage in frontend only for auth/session token retrieval and middleware.

**Tech Stack:** Next.js 14 (App Router), TypeScript, Express, Zod, Supabase Admin SDK (backend only), Jest + Supertest, ESLint.

---

## Execution Rules (Use These Skills)

- `@superpowers:using-git-worktrees` (start in isolated worktree)
- `@superpowers:test-driven-development` (tests/checks before implementation)
- `@superpowers:verification-before-completion` (do not claim done without command output)
- `@superpowers:requesting-code-review` (after all checks pass)

## Scope Boundary

- In scope: data/storage operations currently done directly in frontend feature files.
- Out of scope (allowed direct Supabase auth/session usage):
  - `frontend/src/lib/supabase/*`
  - `frontend/middleware.ts`
  - `frontend/src/app/login/*`
  - `frontend/src/app/signup/*`
  - `frontend/src/app/app/layout.tsx`
  - `frontend/src/app/app/actions.ts`

### Task 1: Add Sessions API Contracts (Backend Tests First)

**Files:**
- Modify: `backend/src/routes/__tests__/sessions.test.ts:1-213`
- Modify: `backend/src/routes/sessions.ts:1-155`

**Step 1: Write the failing tests**

Add test cases for these routes:

```ts
it('GET /v1/sessions/:sessionId returns one owned session', async () => {
  mockFrom.mockReturnValue({ select: mockSelect });
  mockSelect.mockReturnValue({ eq: mockEq });
  mockEq.mockReturnValue({ eq: mockEq });
  mockEq.mockReturnValue({ single: mockSingle });
  mockSingle.mockResolvedValue({
    data: { id: 'session-1', user_id: 'test-user-id', question_timings: [] },
    error: null,
  });

  const res = await request(app).get('/v1/sessions/session-1');
  expect(res.status).toBe(200);
  expect(res.body.session.id).toBe('session-1');
});

it('PATCH /v1/sessions/:sessionId/speech-stats updates speech metrics', async () => {
  mockFrom.mockReturnValue({ update: mockUpdate });
  mockUpdate.mockReturnValue({ eq: mockEq });
  mockEq.mockReturnValue({ eq: mockEq });
  mockEq.mockResolvedValue({ error: null });

  const res = await request(app)
    .patch('/v1/sessions/session-1/speech-stats')
    .send({
      wordCount: 120,
      fillerWordCount: 4,
      weakLanguageCount: 3,
      averageWPM: 112,
      fillerEvents: [],
      weakLanguageEvents: [],
      wpmSeries: [],
    });

  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- src/routes/__tests__/sessions.test.ts --runInBand`
Expected: FAIL with 404 or missing handler assertions for new routes.

**Step 3: Write minimal implementation**

Implement in `backend/src/routes/sessions.ts`:

```ts
const SessionIdSchema = z.object({ sessionId: z.string().uuid() });

const SpeechStatsPatchSchema = z.object({
  wordCount: z.number().min(0),
  fillerWordCount: z.number().min(0),
  weakLanguageCount: z.number().min(0),
  averageWPM: z.number().min(0),
  fillerEvents: z.array(z.object({ text: z.string(), timeOffsetSeconds: z.number(), type: z.enum(['filler', 'weakLanguage']) })).optional(),
  weakLanguageEvents: z.array(z.object({ text: z.string(), timeOffsetSeconds: z.number(), type: z.enum(['filler', 'weakLanguage']) })).optional(),
  wpmSeries: z.array(z.object({ startSeconds: z.number(), endSeconds: z.number(), wpm: z.number(), wordCount: z.number() })).optional(),
});

sessionsRouter.get('/:sessionId', authMiddleware, async (req, res, next) => {
  // validate params, enforce req.user.id ownership, return { session }
});

sessionsRouter.patch('/:sessionId/speech-stats', authMiddleware, async (req, res, next) => {
  // validate params/body, update practice_sessions columns, return { success: true }
});
```

Also extend `CreateSessionSchema` + insert payload to include optional `interviewCluster` and `title`:

```ts
interviewCluster: z.string().optional(),
title: z.string().max(200).optional(),
```

**Step 4: Run test to verify it passes**

Run: `npm test -- src/routes/__tests__/sessions.test.ts --runInBand`
Expected: PASS for existing + new session route tests.

**Step 5: Commit**

```bash
git add backend/src/routes/sessions.ts backend/src/routes/__tests__/sessions.test.ts
git commit -m "feat(api): add session detail and speech-stats patch endpoints"
```

### Task 2: Add Profile API Route (Tests First)

**Files:**
- Create: `backend/src/routes/profile.ts`
- Create: `backend/src/routes/__tests__/profile.test.ts`
- Modify: `backend/src/routes/index.ts:1-34`

**Step 1: Write the failing test**

Create `backend/src/routes/__tests__/profile.test.ts`:

```ts
it('GET /v1/profile returns authenticated user profile', async () => {
  const res = await request(app).get('/v1/profile').set('Authorization', 'Bearer t');
  expect(res.status).toBe(200);
  expect(res.body.profile.id).toBe(TEST_USER_ID);
});

it('PATCH /v1/profile updates editable fields', async () => {
  const res = await request(app)
    .patch('/v1/profile')
    .set('Authorization', 'Bearer t')
    .send({ first_name: 'Harshit', last_name: 'K', save_practice_videos: false });

  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- src/routes/__tests__/profile.test.ts --runInBand`
Expected: FAIL because route/module does not exist yet.

**Step 3: Write minimal implementation**

Create `backend/src/routes/profile.ts`:

```ts
export const profileRouter = Router();

profileRouter.get('/', authMiddleware, async (req, res, next) => {
  // fetch profile row by req.user.id and return { profile }
});

profileRouter.patch('/', authMiddleware, async (req, res, next) => {
  // validate body with zod, update profile by req.user.id, return { success: true }
});
```

Mount in `backend/src/routes/index.ts`:

```ts
import { profileRouter } from './profile.js';
v1Router.use('/profile', profileRouter);
```

**Step 4: Run test to verify it passes**

Run: `npm test -- src/routes/__tests__/profile.test.ts --runInBand`
Expected: PASS.

**Step 5: Commit**

```bash
git add backend/src/routes/profile.ts backend/src/routes/index.ts backend/src/routes/__tests__/profile.test.ts
git commit -m "feat(api): add profile get/update endpoints"
```

### Task 3: Add Coach Note Deletion Endpoint (Tests First)

**Files:**
- Create: `backend/src/routes/__tests__/coachHistoryDeleteNote.test.ts`
- Modify: `backend/src/routes/coachHistory.ts:1-301`

**Step 1: Write the failing test**

Create `backend/src/routes/__tests__/coachHistoryDeleteNote.test.ts`:

```ts
it('DELETE /v1/coach-history/note/:noteId deletes owned coach note only', async () => {
  const res = await request(app)
    .delete('/v1/coach-history/note/note-123')
    .set('Authorization', 'Bearer t');

  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
});
```

**Step 2: Run test to verify it fails**

Run: `npm test -- src/routes/__tests__/coachHistoryDeleteNote.test.ts --runInBand`
Expected: FAIL with 404 route missing.

**Step 3: Write minimal implementation**

Add to `backend/src/routes/coachHistory.ts`:

```ts
coachHistoryRouter.delete('/note/:noteId', authMiddleware, defaultLimiter, async (req, res, next) => {
  // validate noteId, delete from llm_coach_notes where id + user_id
  // return { success: true }
});
```

Important: place this route before `/:sessionId` route declarations to avoid path shadowing.

**Step 4: Run test to verify it passes**

Run: `npm test -- src/routes/__tests__/coachHistoryDeleteNote.test.ts --runInBand`
Expected: PASS.

**Step 5: Commit**

```bash
git add backend/src/routes/coachHistory.ts backend/src/routes/__tests__/coachHistoryDeleteNote.test.ts
git commit -m "feat(api): support deleting coach notes by note id"
```

### Task 4: Extend Insights Contract for Dashboard Needs

**Files:**
- Modify: `backend/src/routes/__tests__/insights.test.ts:1-169`
- Modify: `backend/src/routes/insights.ts:1-66`

**Step 1: Write the failing test**

Update `insights.test.ts` expectations:

```ts
expect(res.body.totalWords).toBe(900);
expect(res.body.totalFillerWords).toBe(18);
```

Add fixture rows with `word_count` and `filler_word_count`.

**Step 2: Run test to verify it fails**

Run: `npm test -- src/routes/__tests__/insights.test.ts --runInBand`
Expected: FAIL because response does not include new fields.

**Step 3: Write minimal implementation**

Update select + aggregation in `backend/src/routes/insights.ts`:

```ts
const { data, error } = await supabase
  .from('practice_sessions')
  .select('duration_seconds, created_at, word_count, filler_word_count')
  .eq('user_id', userId);

const totalWords = (data ?? []).reduce((sum, row) => sum + (row.word_count ?? 0), 0);
const totalFillerWords = (data ?? []).reduce((sum, row) => sum + (row.filler_word_count ?? 0), 0);

res.json({ totalSessions, totalSeconds, lastPracticedAt, totalWords, totalFillerWords });
```

**Step 4: Run test to verify it passes**

Run: `npm test -- src/routes/__tests__/insights.test.ts --runInBand`
Expected: PASS.

**Step 5: Commit**

```bash
git add backend/src/routes/insights.ts backend/src/routes/__tests__/insights.test.ts
git commit -m "feat(api): include word metrics in insights response"
```

### Task 5: Expand Frontend Browser API Client

**Files:**
- Modify: `frontend/src/lib/services/api.ts:1-420`

**Step 1: Write the failing usage check**

Prepare call sites to use new API methods (next tasks) and run a compile gate.

Run: `npm run lint`
Expected: FAIL with missing export errors like `createPracticeSession` not found.

**Step 2: Implement minimal client methods**

Add methods in `frontend/src/lib/services/api.ts`:

```ts
export async function createPracticeSession(payload: {
  mode: 'jobInterviewPrep' | 'deca';
  durationSeconds: number;
  subject?: string;
  decaCluster?: string;
  interviewCluster?: string;
  title?: string;
  questionTimings?: QuestionTiming[];
}): Promise<{ id: string; createdAt: string }> { /* fetch POST /v1/sessions */ }

export async function getPracticeSession(sessionId: string): Promise<{ session: {
  id: string;
  transcript: string | null;
  word_count: number | null;
  filler_word_count: number | null;
  weak_language_count: number | null;
  avg_wpm: number | null;
  filler_events: unknown[] | null;
  weak_language_events: unknown[] | null;
  wpm_series: unknown[] | null;
  question_timings: QuestionTiming[] | null;
}}> { /* fetch GET /v1/sessions/:sessionId */ }

export async function patchPracticeSessionSpeechStats(sessionId: string, payload: {
  wordCount: number;
  fillerWordCount: number;
  weakLanguageCount: number;
  averageWPM: number;
  fillerEvents: unknown[];
  weakLanguageEvents: unknown[];
  wpmSeries: unknown[];
}): Promise<void> { /* fetch PATCH /v1/sessions/:id/speech-stats */ }

export async function uploadPracticeVideo(sessionId: string, file: Blob): Promise<void> {
  const formData = new FormData();
  formData.append('video', file, 'recording.webm');
  /* fetch POST /v1/sessions/:id/video */
}

export async function getProfile(): Promise<{ profile: {
  id: string;
  email: string | null;
  first_name: string | null;
  last_name: string | null;
  date_of_birth: string | null;
  save_practice_videos: boolean;
  full_name?: string | null;
  created_at: string;
  updated_at: string;
}}> { /* fetch GET /v1/profile */ }

export async function updateProfileViaApi(payload: {
  first_name: string | null;
  last_name: string | null;
  date_of_birth: string | null;
  save_practice_videos: boolean;
}): Promise<void> { /* fetch PATCH /v1/profile */ }

export async function deleteCoachNoteById(noteId: string): Promise<void> {
  /* fetch DELETE /v1/coach-history/note/:noteId */
}
```

**Step 3: Run lint to verify method exports are valid**

Run: `npm run lint`
Expected: either PASS or only call-site failures to be fixed in Tasks 6-7.

**Step 4: Commit**

```bash
git add frontend/src/lib/services/api.ts
git commit -m "feat(frontend): add API client methods for sessions profile and notes"
```

### Task 6: Migrate Self-Practice Session Page Off Direct Supabase

**Files:**
- Modify: `frontend/src/app/app/self-practice/session/page.tsx:1-852`
- Modify: `frontend/src/lib/services/api.ts:1-420` (if small API shape tweaks needed)

**Step 1: Write failing architecture check**

Run:
`grep -nE "getSupabaseBrowserClient|\.from\(|\.storage\.from\(" frontend/src/app/app/self-practice/session/page.tsx`

Expected: FAIL (matches at current direct Supabase usage lines).

**Step 2: Implement minimal migration**

Replace direct Supabase helpers with API calls:

```ts
import { createPracticeSession, uploadPracticeVideo, getProfile } from "@/lib/services/api";

// replace tryCreatePracticeSessionRow -> createPracticeSession wrapper
// replace uploadVideoInBackground storage upload -> uploadPracticeVideo(sessionId, fixedBlob)
// replace loadVideoPreference profile query -> getProfile()
```

Remove this import entirely:

```ts
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
```

**Step 3: Run architecture check to verify it passes**

Run:
`grep -nE "getSupabaseBrowserClient|\.from\(|\.storage\.from\(" frontend/src/app/app/self-practice/session/page.tsx`

Expected: no output.

**Step 4: Run lint for this page**

Run: `npm run lint -- --file src/app/app/self-practice/session/page.tsx`
Expected: PASS.

**Step 5: Commit**

```bash
git add frontend/src/app/app/self-practice/session/page.tsx frontend/src/lib/services/api.ts
git commit -m "refactor(frontend): migrate self-practice session page to backend APIs"
```

### Task 7: Migrate Transcript Page Off Direct Supabase

**Files:**
- Modify: `frontend/src/app/app/self-practice/transcript/page.tsx:1-965`
- Modify: `frontend/src/lib/services/api.ts:1-420` (if response typing tweaks needed)

**Step 1: Write failing architecture check**

Run:
`grep -nE "getSupabaseBrowserClient|\.from\(" frontend/src/app/app/self-practice/transcript/page.tsx`

Expected: FAIL with multiple direct query matches.

**Step 2: Implement minimal migration**

Replace direct query helpers with API equivalents:

```ts
import {
  patchPracticeSessionSpeechStats,
  getPracticeSession,
  getCoachConversation,
  deleteCoachNoteById,
} from "@/lib/services/api";

async function tryUpdatePracticeSessionSpeechStats(...) {
  await patchPracticeSessionSpeechStats(sessionId, { ... });
}

async function tryLoadSavedSessionData(sessionId: string) {
  const { session } = await getPracticeSession(sessionId);
  // map to SavedSessionData
}

async function tryLoadQuestionTimings(sessionId: string) {
  const { session } = await getPracticeSession(sessionId);
  return session.question_timings ?? null;
}

async function tryLoadLatestCoachNote(sessionId: string) {
  const convo = await getCoachConversation(sessionId);
  return { id: convo.sessionId, notes: convo.notes, createdAt: convo.date };
}

async function tryDeleteCoachNote(noteId: string) {
  await deleteCoachNoteById(noteId);
}
```

Remove import:

```ts
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
```

Also remove/retire manual note insertion path (`trySaveCoachNote`) since backend `POST /v1/coach-notes` already persists notes.

**Step 3: Run architecture check to verify it passes**

Run:
`grep -nE "getSupabaseBrowserClient|\.from\(" frontend/src/app/app/self-practice/transcript/page.tsx`

Expected: no output.

**Step 4: Run lint for this page**

Run: `npm run lint -- --file src/app/app/self-practice/transcript/page.tsx`
Expected: PASS.

**Step 5: Commit**

```bash
git add frontend/src/app/app/self-practice/transcript/page.tsx frontend/src/lib/services/api.ts
git commit -m "refactor(frontend): migrate transcript page to backend APIs"
```

### Task 8: Migrate Server Components/Actions to Backend API Helper

**Files:**
- Create: `frontend/src/lib/services/serverApi.ts`
- Modify: `frontend/src/app/app/page.tsx:1-260`
- Modify: `frontend/src/app/app/profile/page.tsx:1-45`
- Modify: `frontend/src/app/app/profile/actions.ts:1-58`

**Step 1: Write failing architecture check**

Run:
`grep -nE "\.from\(|\.rpc\(" frontend/src/app/app/page.tsx frontend/src/app/app/profile/page.tsx frontend/src/app/app/profile/actions.ts`

Expected: FAIL with direct Supabase query matches.

**Step 2: Implement minimal server API helper + migrations**

Create `frontend/src/lib/services/serverApi.ts`:

```ts
import { createSupabaseServerClient } from "@/lib/supabase/server";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

async function getServerAuthHeaders(): Promise<Record<string, string>> {
  const supabase = createSupabaseServerClient();
  let { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) {
    const refreshed = await supabase.auth.refreshSession();
    session = refreshed.data.session;
  }
  return session?.access_token ? { Authorization: `Bearer ${session.access_token}` } : {};
}

export async function serverGetProfile() { /* GET /v1/profile */ }
export async function serverPatchProfile(payload: {...}) { /* PATCH /v1/profile */ }
export async function serverGetInsights() { /* GET /v1/insights */ }
export async function serverGetRecentSessions(limit = 5) { /* GET /v1/sessions?limit=5 */ }
export async function serverDeleteCoachNote(noteId: string) { /* DELETE /v1/coach-history/note/:id */ }
```

Then refactor:
- `frontend/src/app/app/page.tsx` to remove direct `.rpc/.from` calls and call `serverGetInsights`, `serverGetProfile`, `serverGetRecentSessions`.
- `frontend/src/app/app/profile/page.tsx` to use `serverGetProfile`.
- `frontend/src/app/app/profile/actions.ts` to use `serverPatchProfile` and `serverDeleteCoachNote`.

**Step 3: Run architecture check to verify it passes**

Run:
`grep -nE "\.from\(|\.rpc\(" frontend/src/app/app/page.tsx frontend/src/app/app/profile/page.tsx frontend/src/app/app/profile/actions.ts`

Expected: no output.

**Step 4: Run lint on migrated files**

Run:
`npm run lint -- --file src/app/app/page.tsx --file src/app/app/profile/page.tsx --file src/app/app/profile/actions.ts --file src/lib/services/serverApi.ts`

Expected: PASS.

**Step 5: Commit**

```bash
git add frontend/src/lib/services/serverApi.ts frontend/src/app/app/page.tsx frontend/src/app/app/profile/page.tsx frontend/src/app/app/profile/actions.ts
git commit -m "refactor(frontend): route dashboard and profile data through backend APIs"
```

### Task 9: Full Verification + Regression Guard

**Files:**
- Modify: `README.md` (optional short note under architecture/data-access)

**Step 1: Run backend test suite**

Run: `npm test`
Working dir: `backend`
Expected: PASS all route tests including new ones.

**Step 2: Run frontend lint + build**

Run:
- `npm run lint`
- `npm run build`
Working dir: `frontend`
Expected: PASS.

**Step 3: Run architecture grep gate**

Run:
`grep -RIn -E "\.from\(|\.rpc\(|\.storage\.from\(" frontend/src/app frontend/src/lib/services --exclude-dir=.next`

Expected: no matches in migrated files; remaining matches only in explicit allowlist paths.

**Step 4: Update docs (optional but recommended)**

Add 5-10 lines in `README.md`:

```md
Data access policy:
- Frontend feature code must call backend `/v1/*` endpoints.
- Supabase table/storage operations are backend-only.
- Frontend may use Supabase SDK only for auth/session token handling.
```

**Step 5: Commit**

```bash
git add README.md
git commit -m "docs: codify frontend-to-backend data access policy"
```

---

## Final Verification Command Block

Run in order before PR:

```bash
# backend
cd backend
npm test

# frontend
cd ../frontend
npm run lint
npm run build

# architecture guard
cd ..
grep -RIn -E "\.from\(|\.rpc\(|\.storage\.from\(" frontend/src/app frontend/src/lib/services --exclude-dir=.next
```

Expected: backend tests pass, frontend lint/build pass, grep returns no disallowed direct Supabase data/storage usage.
