# Phase 1 — Scaffolding, Auth, Landing, Dashboard

## Scope (what exists in this repo today)

- Next.js (App Router) + TypeScript frontend (`frontend/`)
- Minimal Node.js API server (`backend/`)
- Supabase Auth (email/password) + Postgres tables:
  - `public.profiles` keyed by `auth.users.id`
  - `public.practice_sessions` keyed by `user_id`, with duration tracking
- RLS policies to ensure users can only access their own data
- Dashboard computes totals from `practice_sessions` (and will use `get_practice_insights()` if you add an RPC later)

## Non-goals (explicitly deferred to Phase 2)

- MediaPipe / vision detection
- Real-time transcript
- LLM coaching / post-session analysis

## Next (Phase 2)

See `docs/phase_2.md` for the MediaPipe Pose Landmarker skeleton-overlay milestone and the transcript/LLM architecture plan.

## Local setup

1) Create a Supabase project (hosted) and enable email/password auth.

2) Copy env files + install deps:

```bash
./scripts/setup
```

3) Fill env vars:

- `frontend/.env.local`:
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (preferred) or `NEXT_PUBLIC_SUPABASE_ANON_KEY`

- `backend/.env` (optional for Phase 1; required once backend needs elevated calls):
  - `SUPABASE_URL`
  - `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY`

4) Apply migrations:

- Run the SQL files in `backend/supabase/migrations/` in order in the Supabase SQL editor.
- Order:
  - `backend/supabase/migrations/20260114075958_profiles_add_fields_and_trigger.sql`
  - `backend/supabase/migrations/20260117162300_practice_sessions_stats.sql`
  - `backend/supabase/migrations/20260117175500_practice_sessions_add_speech_stats.sql`
  - `backend/supabase/migrations/20260129120000_practice_sessions_add_deca_cluster.sql`
  - `backend/supabase/migrations/20260131120000_practice_sessions_update_policy_and_insights.sql`

5) Run dev:

```bash
./scripts/dev
```

## Behavior checklist

- `/` renders the public landing page with privacy-first messaging.
- `/login` and `/signup` work with Supabase Auth.
- `/app/*` is protected (redirects to `/login` if signed out).
- `/app` shows “Insights” totals from `practice_sessions`:
  - total sessions
  - total practice time
