# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

PresentPro Web is a privacy-first web application for practicing presentations. Currently in Phase 1 (auth, landing, dashboard) with Phase 2 planned for MediaPipe pose detection and optional LLM coaching.

**Privacy contract:** Real-time coaching stays on-device. Any cloud/LLM features are opt-in and post-session only.

## Tech Stack

- **Frontend:** Next.js 14 (App Router) + TypeScript + Tailwind CSS + Framer Motion
- **Backend:** Express + TypeScript (minimal in Phase 1)
- **Auth/DB:** Supabase (email/password auth, Postgres with RLS)
- **Fonts:** Fraunces (serif headings), Instrument Sans (body)

## Commands

```bash
# Setup (first time)
./scripts/setup                    # Creates .env files, installs deps

# Development
./scripts/dev                      # Runs frontend (3000) + backend (4000)

# Individual services
cd frontend && npm run dev         # Frontend only
cd backend && npm run dev          # Backend only

# Lint
cd frontend && npm run lint        # ESLint

# Build
cd frontend && npm run build       # Production build
cd backend && npm run build        # Compiles to dist/
```

## Architecture

### Frontend Structure (`frontend/src/`)
- `app/` — Next.js App Router pages (async Server Components by default)
- `app/(auth)/` — Login/signup routes with Server Actions
- `app/app/` — Protected area (dashboard, self-practice, drills, history, settings)
- `components/ui/` — Reusable UI primitives (button, card, input, badge)
- `components/landing/` — Landing page sections
- `lib/supabase/` — Supabase client config (server.ts for SSR, config.ts for validation)

### Auth Flow
- `middleware.ts` handles route protection for `/app/*`
- Server Actions in `actions.ts` files handle login/signup/signout
- Cookie-based sessions via `@supabase/ssr`

### Database Tables
- `profiles` — User profile data (keyed by auth.users.id)
- `practice_sessions` — Practice tracking (mode, duration, subject, deca_cluster)
- RLS policies ensure users access only their own data

### Styling Pattern
- CSS Modules for page-scoped styles (e.g., `dashboard.module.css`)
- Tailwind utilities for additional styling
- CSS variables in `globals.css` define the design system (colors, radius, shadows)
- Primary accent: `#74c044` (green)

## Key Patterns

### Adding a Protected Page
1. Create `frontend/src/app/app/new-page/page.tsx`
2. Use async Server Component with `createSupabaseServerClient()`
3. Check auth and redirect if needed
4. Add CSS module for page-specific styles

### Server Actions
Place in `actions.ts` files with `"use server"` directive. Used for auth and form handling.

### Dashboard Insights
`/app/app/page.tsx` reads from `practice_sessions` via Supabase RPC or direct queries with RLS protection.

### Backend API Calls
All backend API calls that require authentication must include auth headers. Use `getAuthHeaders()` from `lib/services/api.ts`:

```typescript
const authHeaders = await getAuthHeaders();

const response = await fetch(`${API_BASE_URL}/v1/endpoint`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    ...authHeaders,
  },
  body: JSON.stringify(data),
});
```

This passes the Supabase access token as a Bearer token for backend authentication.

## Database Migrations

Located in `backend/supabase/migrations/`. Run in Supabase SQL Editor in chronological order:
1. `20260114075958_profiles_add_fields_and_trigger.sql`
2. `20260117162300_practice_sessions_stats.sql`
3. `20260117175500_practice_sessions_add_speech_stats.sql`
4. `20260129120000_practice_sessions_add_deca_cluster.sql`

## Environment Variables

**Frontend** (`frontend/.env.local`):
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` or `NEXT_PUBLIC_SUPABASE_ANON_KEY`

**Backend** (`backend/.env`):
- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY` or `SUPABASE_SERVICE_ROLE_KEY`
- `PORT` (default: 4000)

## Phase 2 Context

When implementing Phase 2 features, refer to `docs/phase_2.md` and `docs/self_practice_flow.md`. Key points:
- MediaPipe Pose Landmarker for skeleton overlay (client-side)
- Services pattern: CameraService, VisionService, SpeechService, SessionRecorder
- Route gating: users must complete setup before accessing session/transcript
- localStorage for state handoff between pages
