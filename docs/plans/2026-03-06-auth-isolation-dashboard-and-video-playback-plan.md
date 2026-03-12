# Auth Isolation, Dashboard Staleness, and Video Playback Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix three production-facing issues together: users should stay signed in until explicit sign-out, account switches must never show another user’s data, and uploaded large videos must reliably play in the in-browser session player.

**Architecture:** Treat this as three related but distinct boundaries: auth/session refresh, browser-local/private-route state isolation, and signed-URL video playback recovery. Fix server-side auth and cache headers first, then clear all browser-retained user artifacts on logout/user changes, then add explicit video state and signed-URL retry/polling so the session page can recover instead of failing once and staying broken.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, `@supabase/ssr`, Express, Supabase Storage, Jest/Supertest, manual browser verification.

---

### Task 1: Add backend regression tests for private caching and video playback state

**Files:**
- Modify: `backend/src/routes/__tests__/coachHistory.test.ts`
- Modify: `backend/src/routes/__tests__/profile.test.ts`
- Modify: `backend/src/routes/__tests__/insights.test.ts`

**Step 1: Write a failing coach-history test for private no-store headers**

Add an assertion like:

```ts
expect(res.headers["cache-control"]).toContain("private");
expect(res.headers["cache-control"]).toContain("no-store");
```

on `GET /v1/coach-history/:sessionId`.

**Step 2: Write a failing coach-history test for explicit video status contract**

Add one test where `practice_sessions` includes:

```ts
practice_sessions: {
  title: "Practice Session",
  mode: "jobInterviewPrep",
  duration_seconds: 300,
  video_upload_status: "pending",
  video_upload_error: null,
  video_uploaded_at: null,
}
```

Expected response:

```ts
expect(res.body.videoUploadStatus).toBe("pending");
expect(res.body.videoUploadError).toBeNull();
expect(res.body.videoUploadedAt).toBeNull();
expect(res.body.videoUrl).toBeNull();
expect(mockCreateSignedUrl).not.toHaveBeenCalled();
```

**Step 3: Write a failing coach-history test for `complete` video state**

Add one test where `video_upload_status` is `"complete"` and `createSignedUrl` succeeds.

Expected response:

```ts
expect(res.body.videoUploadStatus).toBe("complete");
expect(res.body.videoUrl).toBe("https://example.com/video");
expect(mockCreateSignedUrl).toHaveBeenCalledTimes(1);
```

**Step 4: Write failing profile and insights tests for `Cache-Control`**

For `GET /v1/profile` and `GET /v1/insights`, assert:

```ts
expect(res.headers["cache-control"]).toBe("private, no-store, max-age=0, must-revalidate");
```

**Step 5: Run the targeted backend tests to verify RED**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- --runInBand src/routes/__tests__/coachHistory.test.ts src/routes/__tests__/profile.test.ts src/routes/__tests__/insights.test.ts
```

Expected: FAIL on missing headers and missing `videoUploadStatus` / `videoUploadedAt` fields.

**Step 6: Commit the failing tests**

```bash
git add backend/src/routes/__tests__/coachHistory.test.ts backend/src/routes/__tests__/profile.test.ts backend/src/routes/__tests__/insights.test.ts
git commit -m "test: add privacy and video state regression coverage"
```

### Task 2: Implement backend no-store middleware and explicit video state contract

**Files:**
- Create: `backend/src/middleware/privateNoStore.ts`
- Modify: `backend/src/routes/index.ts`
- Modify: `backend/src/routes/coachHistory.ts`

**Step 1: Add a shared middleware for private authenticated responses**

Create `backend/src/middleware/privateNoStore.ts`:

```ts
import type { Request, Response, NextFunction } from "express";

export function privateNoStore(_req: Request, res: Response, next: NextFunction) {
  res.set("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  res.set("Pragma", "no-cache");
  res.set("Expires", "0");
  next();
}
```

**Step 2: Mount the middleware once for authenticated `/v1/*` routes**

Update `backend/src/routes/index.ts` so authenticated user-scoped routers are mounted like:

```ts
v1Router.use("/sessions", authMiddleware, requireActivePaidAccess, privateNoStore, sessionsRouter);
v1Router.use("/insights", authMiddleware, requireActivePaidAccess, privateNoStore, insightsRouter);
v1Router.use("/profile", authMiddleware, privateNoStore, profileRouter);
v1Router.use("/coach-history", authMiddleware, requireActivePaidAccess, privateNoStore, coachHistoryRouter);
```

Do not mount it on `/health`, public waitlist routes, or Stripe webhook/public billing endpoints.

**Step 3: Expand the coach-history session select list**

In `backend/src/routes/coachHistory.ts`, change:

```ts
practice_sessions (
  title,
  subject,
  mode,
  deca_cluster,
  interview_cluster,
  duration_seconds
)
```

to:

```ts
practice_sessions (
  title,
  subject,
  mode,
  deca_cluster,
  interview_cluster,
  duration_seconds,
  video_upload_status,
  video_upload_error,
  video_uploaded_at
)
```

**Step 4: Gate signed URL creation on `video_upload_status === "complete"`**

Update the route logic to:

```ts
const videoUploadStatus = session?.video_upload_status ?? "none";
const videoUploadError = session?.video_upload_error ?? null;
const videoUploadedAt = session?.video_uploaded_at ?? null;

let videoUrl: string | null = null;
if (videoUploadStatus === "complete") {
  const { data: signedUrlData } = await supabase.storage
    .from("practice-videos")
    .createSignedUrl(filePath, 14400);

  if (signedUrlData?.signedUrl) {
    videoUrl = signedUrlData.signedUrl;
  }
}
```

Return these fields in the JSON response.

**Step 5: Run the targeted backend tests to verify GREEN**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- --runInBand src/routes/__tests__/coachHistory.test.ts src/routes/__tests__/profile.test.ts src/routes/__tests__/insights.test.ts
```

Expected: PASS.

**Step 6: Run backend build verification**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm run build
```

Expected: exit code `0`.

**Step 7: Commit the backend privacy/video contract**

```bash
git add backend/src/middleware/privateNoStore.ts backend/src/routes/index.ts backend/src/routes/coachHistory.ts
git commit -m "fix: add private no-store headers and explicit video state"
```

### Task 3: Harden frontend auth refresh for idle sessions and redirect boundaries

**Files:**
- Modify: `frontend/middleware.ts`
- Modify: `frontend/src/lib/services/serverApi.ts`

**Step 1: Capture the current manual failing repro before editing**

Run:

```bash
cd /Users/harshit/coding/presentpro-web && ./scripts/dev
```

Manual repro:
1. Sign in.
2. Leave the browser idle until access token refresh is needed, or manually remove only the access-token cookie while keeping the refresh-token cookie.
3. Hit `/app` and `/login`.
4. Record whether the user is incorrectly bounced to `/login`.

Expected before fix: intermittent forced re-auth or inconsistent redirect behavior.

**Step 2: Update middleware cookie sync to preserve refreshed cookies on every branch**

In `frontend/middleware.ts`, replace the current single `response` handling with the Supabase SSR pattern:

```ts
let response = NextResponse.next({ request: { headers: requestHeaders } });

const supabase = createServerClient(url, key, {
  cookies: {
    getAll() {
      return request.cookies.getAll();
    },
    setAll(cookiesToSet) {
      cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
      response = NextResponse.next({ request: { headers: requestHeaders } });
      cookiesToSet.forEach(({ name, value, options }) => {
        response.cookies.set(name, value, options);
      });
    },
  },
});
```

Create a helper for redirects so existing `response.cookies` are copied onto redirect responses.

**Step 3: Implement a redirect helper that preserves auth cookies**

Add a local helper in `frontend/middleware.ts`:

```ts
function redirectWithCookies(target: URL, base: NextResponse) {
  const redirect = NextResponse.redirect(target);
  for (const cookie of base.cookies.getAll()) {
    redirect.cookies.set(cookie);
  }
  return redirect;
}
```

Use it for all existing auth/paywall/admin redirects.

**Step 4: Harden server-side auth header recovery**

In `frontend/src/lib/services/serverApi.ts`, update `getServerAuthHeaders()` so it retries refresh on auth failure, not only when the token is missing.

Use a structure like:

```ts
let session = (await supabase.auth.getSession()).data.session;
if (!session?.access_token) {
  session = (await supabase.auth.refreshSession()).data.session;
}
if (!session?.access_token) {
  const refreshed = await supabase.auth.refreshSession();
  session = refreshed.data.session;
}
```

Keep the final return empty if no access token exists.

**Step 5: Run frontend verification**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npm run lint
cd /Users/harshit/coding/presentpro-web/frontend && npm run build
```

Expected: both pass.

**Step 6: Re-run the manual idle-session repro**

Expected after fix: refreshable sessions land in `/app` without re-entering credentials; explicit sign-out still lands in logged-out state.

**Step 7: Commit the auth refresh hardening**

```bash
git add frontend/middleware.ts frontend/src/lib/services/serverApi.ts
git commit -m "fix(auth): preserve refreshed cookies across middleware redirects"
```

### Task 4: Clear all user-scoped browser state on logout and account change

**Files:**
- Create: `frontend/src/lib/auth/clearClientUserState.ts`
- Create: `frontend/src/components/auth/AuthBoundarySync.tsx`
- Modify: `frontend/src/app/layout.tsx`
- Modify: `frontend/src/app/logout/page.tsx`
- Modify: `frontend/src/lib/storage/draftStorage.ts`
- Modify: `frontend/src/lib/storage/drillStorage.ts`

**Step 1: Add a single cleanup entrypoint for browser-retained user data**

Create `frontend/src/lib/auth/clearClientUserState.ts`:

```ts
import { clearAllPracticeStorage } from "@/lib/storage/draftStorage";
import { clearAllAudio } from "@/lib/storage/audioStorage";
import { clearDrillPrep } from "@/lib/storage/drillStorage";

export async function clearClientUserState() {
  clearDrillPrep();
  await clearAllPracticeStorage();
  await clearAllAudio();
}
```

**Step 2: Make `clearAllPracticeStorage()` complete**

In `frontend/src/lib/storage/draftStorage.ts`, update:

```ts
export async function clearAllPracticeStorage(): Promise<void> {
  clearDraft();
  clearCompletedSession();
  await clearAllTranscriptCheckpointsLocal();
}
```

to also clear any other known local practice keys added by this repo over time. Keep it browser-safe and idempotent.

**Step 3: Add an auth-boundary watcher for user changes**

Create `frontend/src/components/auth/AuthBoundarySync.tsx` as a client component:

```tsx
"use client";

import { useEffect, useRef } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { clearClientUserState } from "@/lib/auth/clearClientUserState";

export function AuthBoundarySync() {
  const lastUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    let mounted = true;
    supabase.auth.getUser().then(({ data }) => {
      if (mounted) lastUserIdRef.current = data.user?.id ?? null;
    });

    const { data: subscription } = supabase.auth.onAuthStateChange(async (_event, session) => {
      const nextUserId = session?.user?.id ?? null;
      if (lastUserIdRef.current && lastUserIdRef.current !== nextUserId) {
        await clearClientUserState();
      }
      if (!nextUserId) {
        await clearClientUserState();
      }
      lastUserIdRef.current = nextUserId;
    });

    return () => {
      mounted = false;
      subscription.subscription.unsubscribe();
    };
  }, []);

  return null;
}
```

**Step 4: Mount the auth-boundary watcher once at the root**

In `frontend/src/app/layout.tsx`, render `<AuthBoundarySync />` inside `<body>` after providers so it runs on all pages.

**Step 5: Make `/logout` clear local user state before final redirect**

Update `frontend/src/app/logout/page.tsx`:

```ts
try {
  await clearClientUserState();
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    await supabase.auth.signOut({ scope: "local" });
  }
} finally {
  window.location.replace("/login?logged_out=1");
}
```

**Step 6: Run frontend verification**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npm run lint
cd /Users/harshit/coding/presentpro-web/frontend && npm run build
```

Expected: both pass.

**Step 7: Commit the browser-state cleanup**

```bash
git add frontend/src/lib/auth/clearClientUserState.ts frontend/src/components/auth/AuthBoundarySync.tsx frontend/src/app/layout.tsx frontend/src/app/logout/page.tsx frontend/src/lib/storage/draftStorage.ts frontend/src/lib/storage/drillStorage.ts
git commit -m "fix(auth): clear user-scoped browser state on logout and account switch"
```

### Task 5: Disable stale private-page prefetch across authenticated routes

**Files:**
- Modify: `frontend/src/components/InstantPage.tsx`
- Modify: `frontend/src/app/app/layout.tsx`

**Step 1: Stop `instant.page` from preloading authenticated `/app` pages**

Update `frontend/src/components/InstantPage.tsx` to read the pathname and no-op when the current route starts with `/app`.

Use:

```tsx
import { usePathname } from "next/navigation";

const pathname = usePathname();
if (pathname?.startsWith("/app")) {
  return null;
}
```

before injecting the external script.

**Step 2: Disable Next prefetch on authenticated navigation links**

In `frontend/src/app/app/layout.tsx`, change all app-shell links to:

```tsx
<Link href="/app" prefetch={false} ... />
<Link href="/app/history" prefetch={false} ... />
```

Apply the same to mobile-nav copies.

**Step 3: Run frontend verification**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npm run lint
cd /Users/harshit/coding/presentpro-web/frontend && npm run build
```

Expected: both pass.

**Step 4: Commit the prefetch hardening**

```bash
git add frontend/src/components/InstantPage.tsx frontend/src/app/app/layout.tsx
git commit -m "fix(auth): disable private route prefetch across account boundaries"
```

### Task 6: Add signed-video polling and retry on the session detail page

**Files:**
- Modify: `frontend/src/lib/types/coach.ts`
- Modify: `frontend/src/app/app/session/[sessionId]/page.tsx`
- Modify: `frontend/src/components/video/VideoPlayer.tsx`

**Step 1: Extend the frontend conversation type**

Update `frontend/src/lib/types/coach.ts`:

```ts
export interface FullConversation {
  // existing fields...
  videoUrl?: string | null;
  videoUploadStatus?: "none" | "pending" | "complete" | "failed";
  videoUploadError?: string | null;
  videoUploadedAt?: string | null;
}
```

**Step 2: Refactor session detail loading into a reusable fetch function**

In `frontend/src/app/app/session/[sessionId]/page.tsx`, extract:

```ts
async function loadConversation(sessionId: string) {
  const data = await getCoachConversation(sessionId);
  setConversation(data);
  setVideoUrl(data.videoUrl ?? null);
  setVideoStatus(data.videoUploadStatus ?? "none");
  setVideoError(data.videoUploadError ?? null);
}
```

Call it on initial load.

**Step 3: Poll while upload is pending**

Add an effect like:

```ts
useEffect(() => {
  if (videoStatus !== "pending") return;

  const interval = window.setInterval(() => {
    void loadConversation(sessionId);
  }, 5000);

  return () => window.clearInterval(interval);
}, [sessionId, videoStatus]);
```

Stop polling when status becomes `complete` or `failed`.

**Step 4: Make the video player retry once with a fresh signed URL**

Update `frontend/src/components/video/VideoPlayer.tsx` so it accepts:

```ts
interface VideoPlayerProps {
  src: string;
  poster?: string;
  onRecover?: () => Promise<void>;
}
```

and on first `onError`:

```ts
if (!hasRetried && onRecover) {
  setHasRetried(true);
  void onRecover();
  return;
}
setError("Video unavailable. The link may have expired or the video was deleted.");
```

**Step 5: Surface upload-state UI on the session page**

In the session detail page:
- show “Video still processing…” when `videoUploadStatus === "pending"`
- show the backend-provided error when `videoUploadStatus === "failed"`
- only render `<VideoPlayer>` when `videoUploadStatus === "complete"` and `videoUrl` exists

**Step 6: Run frontend verification**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npm run lint
cd /Users/harshit/coding/presentpro-web/frontend && npm run build
```

Expected: both pass.

**Step 7: Commit the video playback recovery flow**

```bash
git add frontend/src/lib/types/coach.ts frontend/src/app/app/session/[sessionId]/page.tsx frontend/src/components/video/VideoPlayer.tsx
git commit -m "fix(video): poll upload state and retry signed playback URLs"
```

### Task 7: Run the end-to-end verification matrix

**Files:**
- No code changes required

**Step 1: Start the full app**

Run:

```bash
cd /Users/harshit/coding/presentpro-web && ./scripts/dev
```

**Step 2: Verify auth persistence**

Manual scenario:
1. Sign in.
2. Leave the tab idle long enough for access-token refresh to be required.
3. Visit `/login` and `/app`.
4. Expected: user is routed into `/app` without re-entering the password unless they explicitly signed out.

**Step 3: Verify account isolation**

Manual scenario:
1. Sign in as User A and visit `/app`.
2. Sign out.
3. Sign in as User B in the same browser profile and visit `/app`.
4. Sign out.
5. Sign back in as User A.
6. Expected: dashboard, profile, history, transcript, and session detail never show the other user’s data.

**Step 4: Verify large-video playback**

Manual scenario:
1. Use one known large video session that previously failed in-browser playback.
2. Open `/app/session/[sessionId]`.
3. Inspect the media request in DevTools.
4. Expected:
   - `videoUploadStatus` becomes `complete`
   - player retries once if the first signed URL fails
   - video starts in-browser without manual download

**Step 5: Run final automated verification**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- --runInBand src/routes/__tests__/coachHistory.test.ts src/routes/__tests__/profile.test.ts src/routes/__tests__/insights.test.ts
cd /Users/harshit/coding/presentpro-web/backend && npm run build
cd /Users/harshit/coding/presentpro-web/frontend && npm run lint
cd /Users/harshit/coding/presentpro-web/frontend && npm run build
```

Expected: all commands pass.

**Step 6: Commit the verification checkpoint**

```bash
git commit --allow-empty -m "chore: verify auth isolation and signed video playback fixes"
```

---

## Notes

- Follow `@superpowers:test-driven-development` where the repo already has a test harness, especially backend route changes.
- Follow `@superpowers:verification-before-completion` before claiming any fix is complete.
- Do not reuse the older `2026-02-10-logout-no-auto-reauth.md` plan; it is too narrow for the dashboard/privacy/video scope.
- Keep rollback simple:
  - revert Task 6 first if video UX regresses
  - revert Task 5 next if prefetch removal causes unacceptable nav slowdown
  - keep Task 2 and Task 4 unless they introduce a hard auth regression, because those are the privacy-critical fixes
