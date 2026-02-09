# PresentPro Web

Privacy-first presentation practice app. Real-time coaching stays on-device; cloud/LLM features are opt-in and post-session only.

## Tech Stack

| Layer | Stack |
|-------|-------|
| Frontend | Next.js 14 (App Router), TypeScript, Tailwind CSS, Framer Motion |
| Backend | Express + TypeScript |
| Auth/DB | Supabase (email/password auth, Postgres with RLS) |
| AI | Google Gemini API (coach notes, transcription) |

## Repo Layout

```
frontend/       Next.js app (App Router)
backend/        Express API server
docs/           Architecture notes
scripts/        Setup and dev helpers
```

## Prerequisites

- Node.js 20+
- Supabase project with email/password auth enabled
- Google Gemini API key (for AI features)

## Quickstart

**1. Install dependencies and create env files:**

```bash
./scripts/setup
```

**2. Configure environment variables:**

`frontend/.env.local`:
```
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

`backend/.env`:
```
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...
GEMINI_API_KEY=AIza...
PORT=4000
```

**3. Apply database migrations:**

Run in Supabase Dashboard → SQL Editor (in order):

1. `20260114075958_profiles_add_fields_and_trigger.sql`
2. `20260117162300_practice_sessions_stats.sql`
3. `20260117175500_practice_sessions_add_speech_stats.sql`
4. `20260129120000_practice_sessions_add_deca_cluster.sql`
5. `20260130120000_llm_coach_notes.sql`
6. `20260130200000_profiles_update_policy.sql`
7. `20260131120000_practice_sessions_update_policy_and_insights.sql`
8. `20260131140000_practice_sessions_add_title.sql`
9. `20260131230000_practice_sessions_add_interview_cluster.sql`
10. `20260201120000_coach_chat_expansion.sql`
11. `20260201130000_coach_notes_cleanup_cron.sql`
12. `20260201200000_profiles_insert_policy.sql`
13. `20260201210000_performance_optimizations.sql`
14. `20260201220000_additional_indexes.sql`

Migrations located in `backend/supabase/migrations/`.

**Tip:** In Supabase Dashboard → Authentication → URL Configuration:
- Site URL: `http://localhost:3000`
- Redirect URLs: `http://localhost:3000/login`

**4. Run development servers:**

```bash
./scripts/dev
```

- Frontend: http://localhost:3000
- Backend: http://localhost:4000/health

## Features

**Public Pages:**
- Landing (`/`), Login (`/login`), Signup (`/signup`)
- Privacy Policy (`/privacy`), Terms (`/terms`)

**App (authenticated):**
- Dashboard (`/app`) — practice stats and insights
- Self Practice (`/app/self-practice`) — free-form practice with real-time coaching
- Drills (`/app/drills`) — structured practice scenarios
  - DECA roleplay events
  - Job interview practice
  - AI-generated scenarios
- History (`/app/history`) — past sessions and transcripts
- Profile (`/app/profile`) — account settings

**Backend API:**
- AI coaching and feedback generation
- Speech transcription
- PDF parsing for practice materials
- Session management and analytics
- Stripe billing (subscriptions, usage tracking)

## Commands

```bash
./scripts/setup              # First-time setup
./scripts/dev                # Run frontend + backend

cd frontend && npm run dev   # Frontend only
cd backend && npm run dev    # Backend only
cd backend && npm test       # Run tests
cd frontend && npm run lint  # Lint frontend
```

## Deployment

| Component | Recommended |
|-----------|-------------|
| Frontend | Vercel |
| Backend | Render or Fly.io |
| Database | Supabase (hosted) |

Frontend and backend deploy independently via environment variables.

## Billing Setup (Optional)

To enable Stripe billing:

1. Add to `backend/.env`:
```
STRIPE_ENABLED=true
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_BASE_MONTHLY=price_...
STRIPE_PRICE_BASE_ANNUAL=price_...
STRIPE_PRICE_PREMIUM_MONTHLY=price_...
STRIPE_PRICE_PREMIUM_ANNUAL=price_...
STRIPE_PRICE_LIFETIME=price_...
```

2. Configure webhook endpoint in Stripe Dashboard:
   - URL: `https://<backend-domain>/v1/billing/webhook`
   - Events: `checkout.session.completed`, `customer.subscription.updated`, 
             `customer.subscription.deleted`, `invoice.paid`

3. See `docs/stripe-billing-verification.md` for detailed setup checklist.
