# PresentPro Web

Presentation practice application with AI coaching, transcription, billing, and structured drill flows.

## Tech Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Framer Motion |
| **Backend** | Express + TypeScript (ES Modules) |
| **Auth/Database** | Supabase (email/password auth, Postgres with RLS) |
| **AI/LLM** | Google Gemini API (primary) + OpenAI API (non-audio backup) |
| **Transcription** | AssemblyAI (primary), Gemini fallback |
| **Billing** | Stripe subscriptions + entitlement/usage enforcement |

## Repo Layout

```
frontend/                       # Next.js application
├── src/app/                    # App Router routes
│   ├── app/                    # Authenticated app routes
│   │   ├── (dashboard)/        # Dashboard home
│   │   ├── custom-practice/    # Setup + live session + transcript
│   │   ├── drills/             # DECA, interview, AI scenarios
│   │   ├── history/            # Session history
│   │   ├── improvements/       # Improvement plans + chat
│   │   ├── billing/            # Billing page
│   │   └── profile/            # Profile + subscription management
│   ├── login/ signup/ pricing/ # Public auth/pricing routes
│   └── checkout/               # Stripe success flow
├── src/components/             # React components (ui, coach, dashboard, landing)
├── src/lib/                    # Utilities, services, auth, billing, storage, supabase
└── public/                     # Static assets

backend/                        # Express API server
├── src/
│   ├── routes/                 # Feature routers (sessions, coach, billing, etc.)
│   ├── middleware/             # auth, rate limiting, billing access, error handler
│   ├── services/               # Business logic (transcription, billing, chat tools)
│   ├── jobs/                   # Background jobs (video cleanup)
│   ├── prompts/                # LLM prompts (DECA, interview, presentation)
│   ├── security/               # SSRF protection, file validation
│   ├── types/                  # TypeScript definitions
│   └── __tests__/              # Jest tests
└── supabase/migrations/        # Database migrations

docs/                           # Documentation and plans
scripts/                        # Development helpers (setup/dev/test/start)
```

## Prerequisites

- Node.js 20+
- Supabase project with email/password auth enabled
- Google Gemini API key (primary AI features)
- OpenAI API key (non-audio AI backup)
- AssemblyAI API key (for transcription)
- Stripe account (optional, for billing)

## Quickstart

**1. Install dependencies and create env files:**

```bash
./scripts/setup
```

**2. Configure environment variables:**

`frontend/.env.local`:
```env
NEXT_PUBLIC_SUPABASE_PROJECT_REF=your-project-ref
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
# Legacy support:
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-legacy-anon-jwt

# Optional:
NEXT_PUBLIC_API_URL=http://localhost:4000
NEXT_PUBLIC_POSTHOG_KEY=your_posthog_project_api_key
NEXT_PUBLIC_POSTHOG_HOST=https://us.i.posthog.com
```

`backend/.env`:
```env
# Admin bootstrap (dev only)
ADMIN_EMAIL=you@example.com
ADMIN_PASSWORD=change-me

# Supabase
SUPABASE_PROJECT_REF=your-project-ref
SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_SECRET_KEY=sb_secret_...            # Preferred elevated key
SUPABASE_SERVICE_ROLE_KEY=your-legacy-service-role-jwt

# AI
GEMINI_API_KEY=enter_here
GEMINI_COACH_MODEL=gemini-3.5-flash
GEMINI_TRANSCRIBE_MODEL=gemini-3.1-flash-lite
OPENAI_API_KEY=enter_here

# Transcription
ASSEMBLY_AI_API_KEY=api_key_here
ASSEMBLY_AI_POLL_INTERVAL_MS=2500
ASSEMBLY_AI_POLL_TIMEOUT_MS=120000
ASSEMBLY_AI_STREAM_TOKEN_TTL_SECONDS=60
ASSEMBLY_AI_STREAM_MAX_SESSION_SECONDS=1500
TRANSCRIPTION_GEMINI_FALLBACK_ENABLED=true

# Billing (optional; required as a set when STRIPE_SECRET_KEY is set)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_BASE_MONTHLY=price_...
STRIPE_PRICE_BASE_ANNUAL=price_...
STRIPE_PRICE_PREMIUM_MONTHLY=price_...
STRIPE_PRICE_PREMIUM_ANNUAL=price_...
STRIPE_PRICE_LIFETIME=price_...
STRIPE_LIFETIME_MAX_PURCHASES=100
APP_BASE_URL=http://localhost:3000
BILLING_SIGNUP_ENCRYPTION_KEY=

# Server
PORT=4000
```

**3. Apply database migrations:**

Run the SQL files in `backend/supabase/migrations/` in filename order in the Supabase Dashboard SQL Editor.

For a fresh production Supabase project, use the authoritative step-by-step runbook:
[docs/runbooks/production-auth-and-infra-setup.md](docs/runbooks/production-auth-and-infra-setup.md)

That runbook also includes the post-migration verification checklist and any setup-specific notes.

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
- Landing (`/`)
- Pricing (`/pricing`)
- Login (`/login`), Signup (`/signup`)
- Signup flow (`/start-signup`, `/complete-account`)
- Terms (`/terms`)

**App (authenticated):**
- Dashboard (`/app`) — practice stats and insights
- Custom Practice (`/app/custom-practice`) — setup, live session, transcript review
- Drills (`/app/drills`) — structured practice scenarios
  - DECA roleplay events (`/app/drills/deca/[eventCode]`)
  - Job interview practice (`/app/drills/job-interview/[category]`)
  - AI-generated scenarios (`/app/drills/ai-scenarios`)
- Improvements (`/app/improvements`) — personalized improvement plans + chat
- History (`/app/history`) — session history
- Session Detail (`/app/session/[sessionId]`) — individual session view
- Billing (`/app/billing`) — subscription management
- Profile (`/app/profile`) — account preferences

**Backend API:**
- AI coaching and feedback generation (Gemini primary, OpenAI non-audio backup)
- Speech transcription (AssemblyAI primary, Gemini fallback)
- PDF parsing for practice materials
- Session management and analytics
- Stripe billing (subscriptions, usage tracking, entitlements)

## Commands

```bash
# Setup and development
./scripts/setup              # First-time setup (creates .env files, installs deps)
./scripts/dev                # Run frontend + backend concurrently

# Frontend only
cd frontend && npm run dev   # Dev server
cd frontend && npm run lint  # Linting
cd frontend && npm run build # Production build

# Backend only
cd backend && npm run dev    # Dev server
cd backend && npm test       # Run Jest tests
cd backend && npm run test:watch  # Watch mode
cd backend && npm run build  # Production build
cd backend && npm run start  # Start production server
```

## Deployment

| Component | Recommended Platform |
|-----------|---------------------|
| Frontend | Vercel |
| Backend | Render or Fly.io |
| Database | Supabase (hosted) |

Frontend and backend deploy independently via environment variables.

## Billing Setup (Optional)

To enable Stripe billing:

1. Add to `backend/.env`:
```
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
STRIPE_PRICE_BASE_MONTHLY=price_...
STRIPE_PRICE_BASE_ANNUAL=price_...
STRIPE_PRICE_PREMIUM_MONTHLY=price_...
STRIPE_PRICE_PREMIUM_ANNUAL=price_...
STRIPE_PRICE_LIFETIME=price_...
STRIPE_LIFETIME_MAX_PURCHASES=100
APP_BASE_URL=http://localhost:3000
BILLING_SIGNUP_ENCRYPTION_KEY=
```

2. Configure webhook endpoint in Stripe Dashboard:
   - URL: `https://<backend-domain>/v1/billing/webhook`
   - Events: `checkout.session.completed`, `customer.subscription.updated`, 
             `customer.subscription.deleted`, `invoice.paid`

3. See `docs/stripe-billing-verification.md` for detailed setup checklist.

## Privacy & Security

- **Real-time coaching** stays entirely client-side
- **Video recordings** are stored temporarily (24h) then cleaned up
- **RLS enabled** on all database tables for data isolation
- **Rate limiting** in place for AI endpoints (150/hour), transcription (10/minute)

---

For developer documentation and contribution guidelines, see [AGENTS.md](./AGENTS.md).
