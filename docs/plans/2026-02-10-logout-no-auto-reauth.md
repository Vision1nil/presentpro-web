# Logout No-Auto-Reauth Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Ensure that after a user explicitly signs out, clicking any public “Sign in” button does not immediately route them back into an authenticated session.

**Architecture:** Make logout a two-phase process: server-side session/cookie invalidation plus client-side Supabase local-session cleanup. Add a short-lived logout marker that suppresses `/login` auto-redirect logic once after manual sign-out, and clear that marker after successful login. Also disable eager prefetching for public `/login` CTAs to avoid stale cached redirects.

**Tech Stack:** Next.js App Router (Server Actions + Middleware), `@supabase/ssr`, Supabase Auth

---

### Task 1: Add shared logout-state utilities

**Files:**
- Create: `frontend/src/lib/auth/logoutState.ts`

**Step 1: Create constants and helpers**

Create `frontend/src/lib/auth/logoutState.ts`:

```ts
export const LOGOUT_MARKER_COOKIE = "pp_logged_out";
export const LOGOUT_MARKER_MAX_AGE_SECONDS = 120;

export function isSupabaseAuthCookie(name: string): boolean {
  return /^sb-.*-auth-token(?:\.\d+)?$/.test(name);
}
```

**Step 2: Run typecheck/lint for the new file**

Run: `cd frontend && npm run lint`
Expected: lint passes or only unrelated existing warnings.

**Step 3: Commit**

```bash
git add frontend/src/lib/auth/logoutState.ts
git commit -m "feat(auth): add logout marker and supabase cookie helpers"
```

---

### Task 2: Harden server-side sign out

**Files:**
- Modify: `frontend/src/app/app/actions.ts`

**Step 1: Make sign-out explicit and defensive**

Update `signOut()` to:
- Call `await supabase.auth.signOut({ scope: "global" })`.
- Clear all auth cookies that match `isSupabaseAuthCookie()` via `cookies()`.
- Set logout marker cookie (`pp_logged_out=1`) with `maxAge=120`, `path=/`, `sameSite=lax`, `httpOnly=true`.
- Redirect to `/logout` (not directly to `/login`).

**Step 2: Keep analytics non-blocking**

Retain PostHog capture behavior and ensure failures do not block sign-out redirect.

**Step 3: Verify lint/build**

Run:
- `cd frontend && npm run lint`
- `cd frontend && npm run build`

Expected: both commands succeed.

**Step 4: Commit**

```bash
git add frontend/src/app/app/actions.ts
git commit -m "fix(auth): harden server signout and clear auth cookies"
```

---

### Task 3: Add client-side logout bridge page

**Files:**
- Create: `frontend/src/app/logout/page.tsx`

**Step 1: Implement `/logout` page as a client component**

Create a minimal page that on mount:
- Gets browser Supabase client via `getSupabaseBrowserClient()`.
- Calls `supabase.auth.signOut({ scope: "local" })` (best effort).
- Redirects with `window.location.replace("/login?logged_out=1")`.

Keep UI minimal (“Signing you out…” fallback) in case JS execution is delayed.

**Step 2: Verify route behavior manually**

Run: `cd frontend && npm run dev`
Then open `http://localhost:3000/logout` and confirm it lands on `/login?logged_out=1`.

**Step 3: Commit**

```bash
git add frontend/src/app/logout/page.tsx
git commit -m "feat(auth): add logout bridge to clear browser auth session"
```

---

### Task 4: Update login redirect guard to honor explicit logout

**Files:**
- Modify: `frontend/middleware.ts`
- Modify: `frontend/src/app/login/page.tsx`
- Modify: `frontend/src/app/login/actions.ts`

**Step 1: Stop middleware from bouncing logged-out users away from `/login`**

In `frontend/middleware.ts`:
- Read logout marker cookie (`pp_logged_out`) and/or `logged_out=1` query param.
- If request is for auth routes (`/login`, `/signup`) and marker is present, skip `user && isAuth => /app` redirect.

**Step 2: Keep login page from auto-redirecting once after sign-out**

In `frontend/src/app/login/page.tsx`:
- If logout marker/query is present, do not run immediate `redirect("/app")` even if `getUser()` returns a user.
- Show a small success/info banner like “You’ve been signed out.”

**Step 3: Clear marker on successful login**

In `frontend/src/app/login/actions.ts`:
- After successful `signInWithPassword`, delete `pp_logged_out` cookie before `redirect(nextPath)`.

**Step 4: Verify**

Run:
- `cd frontend && npm run lint`
- `cd frontend && npm run build`

Expected: both pass.

**Step 5: Commit**

```bash
git add frontend/middleware.ts frontend/src/app/login/page.tsx frontend/src/app/login/actions.ts
git commit -m "fix(auth): prevent immediate reauth after explicit logout"
```

---

### Task 5: Disable prefetch on public sign-in CTAs

**Files:**
- Modify: `frontend/src/components/landing/LandingHero.tsx`
- Modify: `frontend/src/components/landing/LandingSignupCta.tsx`
- Modify: `frontend/src/components/site/Footer.tsx`
- Modify: `frontend/src/app/start-signup/page.tsx`
- Modify: `frontend/src/app/checkout/success/page.tsx`

**Step 1: Set `prefetch={false}` on all public `/login` links**

For every public `Link`/`ButtonLink` with `href="/login"`, set `prefetch={false}`.

**Step 2: Verify lint**

Run: `cd frontend && npm run lint`
Expected: no new issues.

**Step 3: Commit**

```bash
git add frontend/src/components/landing/LandingHero.tsx frontend/src/components/landing/LandingSignupCta.tsx frontend/src/components/site/Footer.tsx frontend/src/app/start-signup/page.tsx frontend/src/app/checkout/success/page.tsx
git commit -m "fix(auth): disable prefetch on public sign-in links"
```

---

### Task 6: Run acceptance test matrix

**Files:**
- No code changes required

**Step 1: Start app**

Run: `./scripts/dev`

**Step 2: Verify explicit logout flow**

Scenario A (primary bug):
1. Sign in.
2. Go to `/app/profile` and click Sign Out.
3. Confirm redirect chain ends at `/login?logged_out=1` (or `/login`) with signed-out banner.
4. Go to `/` and click **Sign in**.
5. Expected: stays on `/login`; user is not auto-routed to `/app`.

Scenario B (hard refresh):
1. On `/login`, hard refresh.
2. Click **Sign in** links from footer/hero.
3. Expected: stays unauthenticated until credentials submitted.

Scenario C (multi-tab):
1. Sign in in Tab A and Tab B.
2. Sign out in Tab A.
3. In Tab B, navigate to `/` and click **Sign in**.
4. Expected: user lands on `/login` (no silent re-auth).

Scenario D (re-login):
1. From logged-out state, sign in with valid credentials.
2. Expected: redirect to `/app` and normal app access.
3. Sign out again; repeat Scenario A once more.

**Step 3: Final verification**

Run:
- `cd frontend && npm run lint`
- `cd frontend && npm run build`

Expected: pass.

**Step 4: Commit verification note**

```bash
git commit --allow-empty -m "chore(auth): validate logout no-auto-reauth acceptance matrix"
```

---

## Rollback Plan

If regressions appear:
1. Revert Task 5 first (prefetch changes), re-test.
2. Revert Task 4 marker guard next, re-test.
3. Keep Task 2 (cookie/session hardening) unless it introduces auth breakage.

## Success Criteria

- Manual logout always produces a genuinely signed-out browser state.
- Visiting `/login` from any public “Sign in” CTA after logout does not auto-enter `/app`.
- Valid credentials still sign in successfully and clear logout marker state.
