# PresentPro Web (Phase 1)

React-based web app for PresentPro with a privacy-first posture.

## Repo layout

- `frontend/` — Next.js (App Router) + TypeScript
- `backend/` — minimal Node.js API (TypeScript)
- `docs/` — phase plans + architecture notes
- `scripts/` — setup/dev/start helpers

## Prereqs

- Node.js 20+
- A Supabase project (hosted) with email/password auth enabled

## Quickstart

1) Install deps + create env files:

```bash
./scripts/setup
```

2) Fill in env vars:

- `frontend/.env.local` (public keys only)
- `backend/.env` (server-only secrets allowed)

3) Apply database migrations (see `backend/supabase/migrations/`):

- Open Supabase Dashboard → SQL Editor → run the SQL files in order, or use the Supabase CLI if you prefer.
  - Run these in order:
    - `backend/supabase/migrations/20260114075958_profiles_add_fields_and_trigger.sql`
    - `backend/supabase/migrations/20260117162300_practice_sessions_stats.sql`
    - `backend/supabase/migrations/20260117175500_practice_sessions_add_speech_stats.sql`
    - `backend/supabase/migrations/20260129120000_practice_sessions_add_deca_cluster.sql`
    - `backend/supabase/migrations/20260131120000_practice_sessions_update_policy_and_insights.sql`

Tip: in Supabase Dashboard → Authentication → URL Configuration, set:
- Site URL: `http://localhost:3000`
- (Optional) Redirect URLs: `http://localhost:3000/login`

4) Run dev:

```bash
./scripts/dev

# Kill processes on port 3000 (if needed)
lsof -ti:3000 | xargs kill -9
```

- Frontend: `http://localhost:3000`
- Backend: `http://localhost:4000/health`

## What’s included (Phase 1)

- Public pages: `/`, `/login`, `/signup`, `/privacy`, `/terms`
- Auth (Supabase): sign up, sign in, sign out
- Protected app area: `/app`
- Dashboard insights reading `practice_sessions` totals (RLS-protected)
- Placeholder pages for the 4 main dashboard buttons

## Deployment recommendation (easy to swap later)

- Frontend: Vercel (Next.js) with env vars set in the dashboard
- Backend: Render or Fly.io (Node) with env vars set at deploy time
- Supabase: hosted project (DB + Auth)

Frontend and backend are deployable independently; both rely only on environment variables.
