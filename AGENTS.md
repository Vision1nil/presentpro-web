# PresentPro Web - Agent Guide

This file contains essential information for AI coding agents working on the PresentPro Web project.

NOTE FROM USER - NEVER EVER EVER MAKE ANY ASSUMPTIONS - ALWAYS CONFIRM WITH USER IF U HAVE ANY QUESTIONS DONT HESITATE TO ASK

## Critical Documentation References (Read First)

- Engineering standards index: `docs/engineering/README.md` (start here for implementation expectations)
- Architecture implementation guide: `docs/engineering/ARCHITECTURE_IMPLEMENTATION_GUIDE.md`
- Security and AI safety standard: `docs/engineering/SECURITY_AND_AI_SAFETY_STANDARD.md`
- Performance and complexity standard: `docs/engineering/PERFORMANCE_AND_COMPLEXITY_STANDARD.md`
- Pushback and review standard: `docs/engineering/ENGINEERING_PUSHBACK_AND_REVIEW_STANDARD.md`
- Auth + infrastructure setup runbook: `docs/runbooks/production-auth-and-infra-setup.md`

## Critical Documentation Pattern

Always keep `AGENTS.md` as a high-signal map and put deep implementation details in focused docs under `docs/`.

When creating or discovering important guidance, add a reference in this file immediately:
- Architecture decisions, boundaries, and diagrams
- Security controls, incidents, and mitigations
- Performance investigations and scaling decisions
- Complex bug root causes and proven fixes
- Setup/runbooks that are repeatedly needed

If a new doc is important enough to affect implementation quality, add it to the references above in the same change.

## Project Overview

PresentPro Web is a presentation practice application with AI coaching, transcription, billing, and structured drill flows.

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Framer Motion |
| Backend | Express + TypeScript (ES Modules) |
| Auth/Database | Supabase (email/password auth, Postgres with RLS) |
| AI/LLM | Google Gemini API (primary) + OpenAI API (non-audio backup) |
| Transcription | AssemblyAI (primary), Gemini fallback |
| Billing | Stripe subscriptions + entitlement/usage enforcement |

## Repository Structure

```text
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

## Quick Start Commands

```bash
# First-time setup (creates .env files, installs deps)
./scripts/setup

# Run frontend (localhost:3000) and backend (localhost:4000)
./scripts/dev

# Frontend only
cd frontend && npm run dev
cd frontend && npm run lint
cd frontend && npm run build

# Backend only
cd backend && npm run dev
cd backend && npm test
cd backend && npm run test:watch
cd backend && npm run build && npm run start
```

## Environment Variables

Use `.env.example` files as source of truth.

### Frontend (`frontend/.env.local`)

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

### Backend (`backend/.env`)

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

## Database Schema

### Core Tables

| Table | Purpose |
|-------|---------|
| `profiles` | User profile and preferences |
| `practice_sessions` | Session metadata and speech stats |
| `llm_coach_notes` | AI feedback for sessions |
| `coach_conversations` | Coach chat history |
| `improvement_analysis` | Aggregated improvement insights |
| `billing_entitlements` | Access level and Stripe linkage |
| `billing_usage_monthly` | Monthly usage counters |
| `billing_feature_usage` | Feature-specific day/week counters |
| `billing_lifetime_claims` | Lifetime purchase capacity claims |
| `billing_signup_intents` | Signup metadata during checkout |
| `billing_webhook_events` | Stripe webhook idempotency log |

### Key Design Principles

- All tables use RLS.
- Backend routes mostly use Supabase admin credentials and must enforce authorization manually.
- Query by `user_id` on all user-scoped reads/writes.
- For ownership checks, query by both resource ID and `user_id`.

### Running Migrations

Migrations are in `backend/supabase/migrations/`. Run them in Supabase Dashboard SQL editor in filename order.

## Code Style Guidelines

### TypeScript

- Target: ES2022
- Module system: ES Modules (`"type": "module"`)
- Strict mode: enabled
- Relative imports in backend TypeScript use `.js` extensions

### Frontend Styling

| Approach | Use case |
|----------|----------|
| CSS Modules | Page/component-scoped styles (`*.module.css`) |
| Tailwind | Utility styling |
| CSS variables | Shared theme tokens in `globals.css` |

### Naming Conventions

- Files: camelCase for utilities, PascalCase for components
- API routes: kebab-case (`/coach-notes`, `/generate-session-label`)
- Database columns: snake_case
- Types: PascalCase interfaces/types in `types/` directories

## Adding a Backend Endpoint

### 1. Create Router (`backend/src/routes/myFeature.ts`)

```typescript
import { Router } from 'express';
import { z } from 'zod';
import { authMiddleware } from '../middleware/auth.js';
import { requireActivePaidAccess } from '../middleware/billingAccess.js';
import { coachLimiter } from '../middleware/rateLimit.js';
import { createSupabaseAdminClient } from '../supabase.js';
import type { AuthenticatedRequest } from '../types/api.js';

export const myFeatureRouter = Router();

const MySchema = z.object({
  sessionId: z.string().uuid(),
  text: z.string().max(50000),
});

myFeatureRouter.post('/', authMiddleware, requireActivePaidAccess, coachLimiter, async (req, res, next) => {
  try {
    const parsed = MySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    // CRITICAL: derive userId from verified token, never from body/query.
    const userId = (req as AuthenticatedRequest).user.id;
    const supabase = createSupabaseAdminClient();
    if (!supabase) {
      res.status(500).json({ error: 'Internal server error' });
      return;
    }

    // Always scope data access by user.
    const { data, error } = await supabase
      .from('my_table')
      .select('*')
      .eq('user_id', userId);

    if (error) throw error;
    res.json({ data });
  } catch (error) {
    console.error('[MyFeature] Error:', error);
    next(error);
  }
});
```

### 2. Mount Router (`backend/src/routes/index.ts`)

```typescript
import { myFeatureRouter } from './myFeature.js';
v1Router.use('/my-feature', myFeatureRouter);
```

### 3. Add Frontend Client (`frontend/src/lib/services/api.ts`)

```typescript
export async function callMyFeature(data: MyRequest) {
  const authHeaders = await getAuthHeaders();
  const response = await fetch(`${API_BASE_URL}/v1/my-feature`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw new Error('Request failed');
  return response.json();
}
```

## Security Requirements

### Critical: Authorization

The backend uses Supabase admin capabilities that can bypass RLS. Every user-scoped route must enforce authorization explicitly.

| Rule | Implementation |
|------|----------------|
| Get user ID from token | `const userId = (req as AuthenticatedRequest).user.id` |
| Filter queries by user | `.eq('user_id', userId)` |
| Verify ownership | Query with resource `id` and `user_id`; return 403/404 when missing |
| Never trust client `userId` | Ignore `req.body.userId`, `req.params.userId`, etc. |

### Input Validation (Zod)

| Field type | Validation |
|------------|------------|
| UUIDs | `.uuid()` |
| Large text | `.max(50000)` |
| Numbers | `.min(0)` for counts/durations |
| Dates | `.regex(/^\\d{4}-\\d{2}-\\d{2}/)` for ISO-style date strings |

### Rate Limiting

| Endpoint type | Limiter | Current max |
|---------------|---------|-------------|
| AI/coach calls | `coachLimiter` | 150/hour |
| Transcription | `transcriptionLimiter` | 10/minute |
| PDF/OCR processing | `pdfLimiter` | 10/minute |
| General API | `defaultLimiter` | 100/minute |
| Read-heavy endpoints | `readLimiter` | 60/minute |

### SSRF Protection

When fetching user-provided URLs, use `validateUrlForSSRF()` from `backend/src/security/ssrf.ts`.

- Blocks local/private network IP ranges
- Blocks metadata endpoints (for example `169.254.169.254`)
- Allows only HTTP/HTTPS

### Error Messages

- Keep client errors generic and safe.
- Never expose stack traces, schema internals, DB errors, or provider secrets.
- Use the centralized `errorHandler` middleware as the last app middleware.

## Testing Strategy

### Backend Tests (Jest)

```bash
cd backend && npm test
cd backend && npm run test:watch
cd backend && npm run test:coverage
```

- Location: `backend/src/**/__tests__/**/*.test.ts`
- Framework: Jest + ts-jest
- Pattern: co-locate tests by feature area

### Frontend Testing

Frontend automated tests are currently minimal. Rely on strict TypeScript, ESLint, and manual verification of critical flows.

## Key Features and Routes

### Public

- `/` landing page
- `/pricing` pricing page
- `/login`, `/signup` auth
- `/start-signup`, `/complete-account` billing/signup funnel
- `/terms` legal

### Authenticated App (`/app/*`)

- `/app` dashboard
- `/app/custom-practice` custom practice home
- `/app/custom-practice/setup` setup flow
- `/app/custom-practice/session` live session
- `/app/custom-practice/transcript` transcript review
- `/app/drills` drills home
- `/app/drills/deca/[eventCode]` DECA roleplay
- `/app/drills/job-interview/[category]` interview practice
- `/app/drills/ai-scenarios` AI-generated scenarios
- `/app/improvements` improvements
- `/app/history` session history
- `/app/session/[sessionId]` session detail
- `/app/billing` billing
- `/app/profile` profile and account preferences

## Common Patterns

### Authentication and Access Flow

1. Frontend uses Supabase SSR client/session.
2. `frontend/middleware.ts` protects `/app/*` and checks entitlement.
3. Backend `authMiddleware` validates Bearer token and sets `req.user`.
4. Most `/v1/*` app routes also use `requireActivePaidAccess`.
5. Frontend API calls send `Authorization: Bearer <token>`.

### Session Flow

1. User starts session and creates/updates `practice_sessions`.
2. Real-time coaching signals run client-side.
3. Media is recorded client-side and uploaded after completion.
4. Backend transcribes audio (AssemblyAI first, Gemini fallback), then generates notes/insights with Gemini primary and OpenAI as non-audio backup.
5. Results are persisted and surfaced in history/improvements.

### Billing Flow

1. Stripe checkout and webhooks manage entitlement updates.
2. Entitlement is mirrored in `billing_entitlements`.
3. Usage is tracked in monthly and feature-specific usage tables.
4. Middleware + route guards enforce paid access for gated features.

## Engineering Guardrails (Mandatory)

- Architecture guardrail: use `docs/engineering/ARCHITECTURE_IMPLEMENTATION_GUIDE.md` to design boundaries, data flow, and failure handling before coding.
- Security guardrail: use `docs/engineering/SECURITY_AND_AI_SAFETY_STANDARD.md` and reject implementations that weaken authorization, validation, or data protection.
- Performance guardrail: use `docs/engineering/PERFORMANCE_AND_COMPLEXITY_STANDARD.md` and push back on unnecessary complexity, unbounded queries, and avoidable latency.
- AI safety guardrail: use `docs/engineering/SECURITY_AND_AI_SAFETY_STANDARD.md` for every LLM/retrieval flow; treat all external text as untrusted instructions.
- Pushback requirement: follow `docs/engineering/ENGINEERING_PUSHBACK_AND_REVIEW_STANDARD.md` whenever a proposed approach introduces security or performance risk.
- Completion requirement: run `docs/engineering/ENGINEERING_PUSHBACK_AND_REVIEW_STANDARD.md` review checklist before calling work complete.

## Important Notes

1. ESM everywhere: frontend and backend are both `type: module`.
2. Real-time coaching remains client-side.
3. Video cleanup: temporary media is cleaned by scheduled job (`cleanupExpiredVideos`).
4. Migration naming: use `YYYYMMDDhhmmss_description.sql`.
5. Keep AGENTS.md and README.md aligned when stack/features change.
