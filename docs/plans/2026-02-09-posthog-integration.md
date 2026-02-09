# PostHog Integration Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add PostHog analytics with session recording, user identification, and deep custom event tracking for coach notes, camera sessions, and login flows.

**Architecture:** PostHog JS SDK initialized in a client-side provider component wrapping the root layout. User identification happens via a Supabase auth state listener. Custom events are fired from existing components and the API service layer. No backend changes needed.

**Tech Stack:** posthog-js, Next.js App Router, React context

---

### Task 1: Install posthog-js

**Files:**
- Modify: `frontend/package.json`

**Step 1: Install the package**

Run: `cd frontend && npm install posthog-js`

**Step 2: Verify installation**

Run: `cd frontend && node -e "require('posthog-js'); console.log('OK')"`
Expected: `OK`

**Step 3: Commit**

```bash
git add frontend/package.json frontend/package-lock.json
git commit -m "chore: install posthog-js"
```

---

### Task 2: Create PostHog provider component

**Files:**
- Create: `frontend/src/components/PostHogProvider.tsx`

**Step 1: Create the provider**

Create `frontend/src/components/PostHogProvider.tsx` with this exact content:

```tsx
"use client";

import posthog from "posthog-js";
import { PostHogProvider as PHProvider, usePostHog } from "posthog-js/react";
import { useEffect, useRef } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";

// Initialize PostHog once at module level (runs only in browser)
if (typeof window !== "undefined" && POSTHOG_KEY) {
  posthog.init(POSTHOG_KEY, {
    api_host: POSTHOG_HOST,
    capture_pageview: true,
    capture_pageleave: true,
    autocapture: true,

    // Session recording - enabled by default
    disable_session_recording: false,
    session_recording: {
      maskAllInputs: false,
      maskInputOptions: { password: true },
    },
  });
}

/**
 * Listens to Supabase auth state and identifies/resets the PostHog user.
 */
function PostHogAuthSync() {
  const ph = usePostHog();
  const identifiedRef = useRef<string | null>(null);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase || !ph) return;

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (session?.user) {
          const uid = session.user.id;
          // Only identify if not already identified as this user
          if (identifiedRef.current !== uid) {
            ph.identify(uid, {
              email: session.user.email,
            });
            identifiedRef.current = uid;
          }
        } else {
          // User signed out
          if (identifiedRef.current) {
            ph.reset();
            identifiedRef.current = null;
          }
        }
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, [ph]);

  return null;
}

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  if (!POSTHOG_KEY) {
    // No key configured - render children without PostHog
    return <>{children}</>;
  }

  return (
    <PHProvider client={posthog}>
      <PostHogAuthSync />
      {children}
    </PHProvider>
  );
}
```

**Step 2: Verify the file compiles**

Run: `cd frontend && npx tsc --noEmit src/components/PostHogProvider.tsx 2>&1 || echo "Check errors above"`

**Step 3: Commit**

```bash
git add frontend/src/components/PostHogProvider.tsx
git commit -m "feat: add PostHog provider with session recording and auth sync"
```

---

### Task 3: Wire PostHog provider into root layout

**Files:**
- Modify: `frontend/src/app/layout.tsx`

**Step 1: Add the import and wrap**

In `frontend/src/app/layout.tsx`, add the import at the top with the other imports:

```tsx
import { PostHogProvider } from "@/components/PostHogProvider";
```

Then wrap the `<body>` contents so the provider is the outermost client wrapper:

Change lines 39-43 from:

```tsx
      <body>
          <ThemeProvider>{children}</ThemeProvider>
          <InstantPage />
        </body>
```

To:

```tsx
      <body>
          <PostHogProvider>
            <ThemeProvider>{children}</ThemeProvider>
            <InstantPage />
          </PostHogProvider>
        </body>
```

**Step 2: Verify build**

Run: `cd frontend && npm run build 2>&1 | tail -5`
Expected: Build succeeds (no PostHog key needed at build time -- the provider gracefully skips init when the key is missing).

**Step 3: Commit**

```bash
git add frontend/src/app/layout.tsx
git commit -m "feat: wire PostHog provider into root layout"
```

---

### Task 4: Add environment variables

**Files:**
- Modify: `frontend/.env.local` (not committed)

**Step 1: Add the two env vars**

Append to `frontend/.env.local`:

```
NEXT_PUBLIC_POSTHOG_KEY=<your-posthog-project-api-key>
NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
```

Replace `<your-posthog-project-api-key>` with the actual key from PostHog project settings.

**Step 2: Verify locally**

Run: `cd frontend && npm run dev`

Open `http://localhost:3000` in a browser. Open DevTools Network tab. Filter for `posthog`. You should see requests going to `us.i.posthog.com`. Also check PostHog dashboard -> Live Events to see the pageview come through.

**Step 3: No commit** (env file is gitignored)

---

### Task 5: Add custom events to the API service layer

This is the highest-leverage instrumentation point. Every API call flows through `api.ts`, so adding events here covers all pages that use those APIs.

**Files:**
- Modify: `frontend/src/lib/services/api.ts`

**Step 1: Add the posthog import**

At the top of `frontend/src/lib/services/api.ts`, add after the existing imports (after line 28):

```ts
import posthog from "posthog-js";
```

**Step 2: Add event capture to `transcribeAudio`**

In the `transcribeAudio` function, after the successful `response.json()` line, add before the return:

```ts
  posthog.capture("transcription_completed", {
    word_count: result.wordCount,
  });
  return result;
```

**Step 3: Add event capture to `getCoachNotes`**

In the `getCoachNotes` function (the one that POSTs to `/v1/coach-notes`), after the successful response parse, add before the return:

```ts
  posthog.capture("coach_notes_requested", { session_id: sessionId });
```

**Step 4: Add event capture to `createPracticeSession`**

In `createPracticeSession`, after the successful response, add before the return:

```ts
  posthog.capture("practice_session_created", {
    mode,
    duration_seconds: durationSeconds,
    subject_type: subject?.type,
  });
```

**Step 5: Add event capture to `sendCoachMessage`**

In `sendCoachMessage`, after the successful response parse, add before the return:

```ts
  posthog.capture("coach_message_sent", {
    session_id: sessionId,
    message_length: message.length,
    message_count: result.messageCount,
    limit_reached: result.limitReached,
  });
```

**Step 6: Add event capture to `sendImprovementChatMessage`**

In `sendImprovementChatMessage`, after the successful response parse, add before the return:

```ts
  posthog.capture("improvement_chat_message_sent", {
    mode,
    chat_type: chatType,
  });
```

**Step 7: Add event capture to `createCheckoutSession`**

In `createCheckoutSession`, after the successful response, add before the return:

```ts
  posthog.capture("checkout_started", { plan_code: planCode });
```

**Step 8: Add event capture to `startSignupCheckout`**

In `startSignupCheckout`, after the successful response, add before the return:

```ts
  posthog.capture("signup_checkout_started", { plan_code: params.planCode });
```

**Step 9: Verify build**

Run: `cd frontend && npm run build 2>&1 | tail -5`
Expected: Build succeeds.

**Step 10: Commit**

```bash
git add frontend/src/lib/services/api.ts
git commit -m "feat: add PostHog custom events to API service layer"
```

---

### Task 6: Add deep tracking to the practice session page

**Files:**
- Modify: `frontend/src/app/app/custom-practice/session/page.tsx`

**Step 1: Add the posthog import**

At the top of the file, add after the existing imports:

```ts
import posthog from "posthog-js";
```

**Step 2: Track session phase transitions**

In the `SessionPage` component, add a new `useEffect` that watches `phase` changes. Place it after the existing `useSessionFlow` call (after line 316):

```ts
  // PostHog: track session phase transitions
  useEffect(() => {
    if (phase.type === "idle") return;
    posthog.capture("session_phase_changed", {
      phase: phase.type,
      mode: draft?.mode,
      is_realtime: isRealTimeMode,
    });
  }, [phase.type, draft?.mode, isRealTimeMode]);
```

**Step 3: Track session start in handleSessionStart**

Inside the existing `handleSessionStart` callback (around line 271), add at the top of the function body:

```ts
    posthog.capture("session_recording_started", {
      mode: draft?.mode,
      target_duration: draft?.targetDurationSeconds,
      is_realtime: isRealTimeMode,
      question_count: interviewQuestions.length,
      subject: draft?.subject,
    });
```

**Step 4: Verify build**

Run: `cd frontend && npm run build 2>&1 | tail -5`
Expected: Build succeeds.

**Step 5: Commit**

```bash
git add frontend/src/app/app/custom-practice/session/page.tsx
git commit -m "feat: add PostHog tracking to practice session lifecycle"
```

---

### Task 7: Add deep tracking to the coach chat interface

**Files:**
- Modify: `frontend/src/components/coach/ChatInterface.tsx`

**Step 1: Add the posthog import**

At the top of `ChatInterface.tsx`, add after the existing imports:

```ts
import posthog from "posthog-js";
```

**Step 2: Track suggested question clicks**

In `handleSelectQuestion` (line 316), add before the existing `handleSubmit` call:

```ts
    posthog.capture("coach_suggested_question_clicked", {
      session_id: sessionId,
      question_text: question,
    });
```

**Step 3: Track context ready state**

In the useEffect that polls `getCoachChatStatus` (line 70), inside the `if (!cancelled && status.ready)` block (after line 83), add:

```ts
            posthog.capture("coach_transcript_context_ready", {
              session_id: sessionId,
            });
```

**Step 4: Track chat errors**

In the `submitMessage` catch block (line 150), add before the existing `setMessages` call:

```ts
      posthog.capture("coach_message_error", {
        session_id: sessionId,
        error: err instanceof Error ? err.message : "unknown",
      });
```

**Step 5: Track limit reached**

In `submitMessage`, after the `setLimitReached(response.limitReached)` line (line 140), add:

```ts
      if (response.limitReached) {
        posthog.capture("coach_message_limit_reached", {
          session_id: sessionId,
          message_count: response.messageCount,
        });
      }
```

**Step 6: Verify build**

Run: `cd frontend && npm run build 2>&1 | tail -5`
Expected: Build succeeds.

**Step 7: Commit**

```bash
git add frontend/src/components/coach/ChatInterface.tsx
git commit -m "feat: add PostHog tracking to coach chat interface"
```

---

### Task 8: Add tracking to login page

Login uses Server Actions so we can't call `posthog.capture()` server-side. Instead, we'll add a small client component on the login page that fires events based on URL error/success params (which the Server Action sets via redirects).

**Files:**
- Create: `frontend/src/app/login/LoginTracker.tsx`
- Modify: `frontend/src/app/login/page.tsx`

**Step 1: Create the tracker component**

Create `frontend/src/app/login/LoginTracker.tsx`:

```tsx
"use client";

import { useEffect, useRef } from "react";
import posthog from "posthog-js";

interface LoginTrackerProps {
  error: string;
  success: string;
}

export function LoginTracker({ error, success }: LoginTrackerProps) {
  const tracked = useRef(false);

  useEffect(() => {
    if (tracked.current) return;
    tracked.current = true;

    if (error) {
      posthog.capture("login_failed", {
        error_type: error.includes("Too many") ? "rate_limited" : "auth_error",
      });
    } else if (success) {
      posthog.capture("login_magic_link_success");
    } else {
      posthog.capture("login_page_viewed");
    }
  }, [error, success]);

  return null;
}
```

**Step 2: Add the tracker to the login page**

In `frontend/src/app/login/page.tsx`, add the import at the top:

```tsx
import { LoginTracker } from "./LoginTracker";
```

Then inside the JSX, right after the opening `<div className="pp-grid-bg">` (line 34), add:

```tsx
      <LoginTracker error={error} success={success} />
```

**Step 3: Verify build**

Run: `cd frontend && npm run build 2>&1 | tail -5`
Expected: Build succeeds.

**Step 4: Commit**

```bash
git add frontend/src/app/login/LoginTracker.tsx frontend/src/app/login/page.tsx
git commit -m "feat: add PostHog tracking to login page"
```

---

### Task 9: Smoke test the full integration

**Step 1: Start the dev server**

Run: `cd frontend && npm run dev`

**Step 2: Open the app and verify session recording**

1. Open `http://localhost:3000` in Chrome
2. Open DevTools -> Network -> filter `posthog`
3. Confirm you see requests to `us.i.posthog.com` (pageview, autocapture, `$snapshot` for session recording)
4. Navigate to login, sign in, browse to dashboard, custom-practice, drills pages
5. Check PostHog dashboard -> Session Recordings to see your session appear

**Step 3: Verify user identification**

1. After logging in, go to PostHog -> Persons
2. Confirm your user appears with the Supabase user ID and email

**Step 4: Verify custom events**

1. Start a practice session, send a coach message
2. Check PostHog -> Live Events for `practice_session_created`, `session_recording_started`, `coach_message_sent` events

**Step 5: Verify sign-out resets**

1. Sign out from the app
2. Check PostHog Network requests for a `reset` call
3. Confirm a new anonymous `distinct_id` is generated after reset

---

## Summary of All Files Changed

| Action | File |
|--------|------|
| Install | `posthog-js` via npm |
| Create | `frontend/src/components/PostHogProvider.tsx` |
| Modify | `frontend/src/app/layout.tsx` (add provider wrapper) |
| Add | `frontend/.env.local` (2 env vars, not committed) |
| Modify | `frontend/src/lib/services/api.ts` (8 event captures) |
| Modify | `frontend/src/app/app/custom-practice/session/page.tsx` (2 event captures) |
| Modify | `frontend/src/components/coach/ChatInterface.tsx` (4 event captures) |
| Create | `frontend/src/app/login/LoginTracker.tsx` |
| Modify | `frontend/src/app/login/page.tsx` (add tracker) |
