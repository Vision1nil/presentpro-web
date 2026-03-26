# CLAUDE.md

Guidance for Claude Code when working with this repository.

## Project Overview

PresentPro Web is a presentation practice application with AI coaching, transcription, billing, and structured drill flows.

| Layer | Stack |
|-------|-------|
| Frontend | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Framer Motion |
| Backend | Express + TypeScript (ES Modules) |
| Auth/DB | Supabase (email/password auth, Postgres with RLS) |
| AI/LLM | Google Gemini API (primary) + OpenAI API (non-audio backup) |
| Transcription | AssemblyAI (primary), Gemini fallback |
| Billing | Stripe subscriptions + entitlement/usage enforcement |

## Commands

```bash
./scripts/setup              # First-time setup (creates .env, installs deps)
./scripts/dev                # Run frontend (:3000) + backend (:4000)

cd frontend && npm run dev   # Frontend only
cd backend && npm run dev    # Backend only
cd backend && npm test       # Run backend tests
cd frontend && npm run lint  # ESLint
```

## Project Structure

```
frontend/src/
├── app/                    # Next.js App Router
│   ├── (auth)/             # Login/signup (Server Actions)
│   └── app/                # Protected routes (dashboard, practice, history)
├── components/ui/          # Reusable primitives
├── lib/supabase/           # Supabase client config
└── lib/services/api.ts     # Backend API functions

backend/src/
├── routes/                 # Express routers (one file per feature)
├── middleware/             # auth, rateLimit, errorHandler
└── supabase.ts             # Admin client (bypasses RLS!)
```

## Database Tables

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `profiles` | User data | `id` (FK to auth.users), `email`, `role` |
| `practice_sessions` | Session tracking | `user_id`, `mode`, `duration_seconds`, `subject` |
| `llm_coach_notes` | AI feedback | `user_id`, `session_id`, `content` |

All tables have RLS enabled. Users can only access their own data.

---

## Adding a Backend Endpoint

**1. Create router** (`backend/src/routes/myFeature.ts`):

```typescript
import { Router } from 'express';
import { z } from 'zod';
import { authMiddleware, AuthenticatedRequest } from '../middleware/auth.js';
import { coachLimiter } from '../middleware/rateLimit.js';  // For AI endpoints

export const myFeatureRouter = Router();

const MySchema = z.object({
  sessionId: z.string().uuid(),
  text: z.string().max(50000),        // Always limit string length
  count: z.number().min(0).optional(), // Non-negative numbers
});

myFeatureRouter.post('/', authMiddleware, coachLimiter, async (req, res, next) => {
  try {
    const parsed = MySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });  // Generic message
      return;
    }

    // CRITICAL: Get userId from token, NEVER from request body/params
    const userId = (req as AuthenticatedRequest).user.id;

    // Always filter queries by userId
    const { data } = await supabase
      .from('my_table')
      .select('*')
      .eq('user_id', userId);

    res.json({ data });
  } catch (error) {
    console.error('[MyFeature] Error:', error);  // Log server-side only
    next(error);  // Returns generic message to client
  }
});
```

**2. Mount router** in `backend/src/routes/index.ts`:
```typescript
v1Router.use('/my-feature', myFeatureRouter);
```

**3. Add frontend function** in `frontend/src/lib/services/api.ts`:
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

---

## Security Rules

> **The backend uses a Supabase admin client that bypasses RLS. Every route MUST implement authorization manually.**

### Authorization Checklist

| Rule | Implementation |
|------|----------------|
| Get user ID from token | `const userId = (req as AuthenticatedRequest).user.id` |
| Filter all queries | `.eq('user_id', userId)` |
| Verify resource ownership | Query with both `id` and `user_id`, return 403 if not found |
| Never trust request params | Don't use `req.params.userId` or `req.body.userId` for auth |

### Input Validation (Zod)

| Field Type | Validation |
|------------|------------|
| UUIDs | `.uuid()` |
| Large text | `.max(50000)` |
| Numbers | `.min(0)` for counts/durations |
| Dates | `.regex(/^\d{4}-\d{2}-\d{2}/)` for ISO format |

### Rate Limiting

| Endpoint Type | Limiter |
|---------------|---------|
| AI/LLM calls | `coachLimiter` |
| File processing | `pdfLimiter` |
| Auth (frontend) | 7/min login, 5/min signup |

### Error Messages

| Context | Message |
|---------|---------|
| Validation error | "Invalid request" |
| Auth failure | "Invalid email or password" |
| Signup failure | "Unable to create account. Please try again." |
| Server error | "Internal server error" |

Never expose stack traces, schema details, or database errors to clients.

### External URLs (SSRF Prevention)

When fetching user-provided URLs, use `validateUrlForSSRF()` from `backend/src/security/ssrf.ts`:
- Blocks internal IPs (10.x, 172.x, 192.168.x, 127.x)
- Blocks cloud metadata (169.254.169.254)
- Only allows HTTP/HTTPS

### File Uploads

Validate MIME types against allowlist before processing:
```typescript
const ALLOWED = ['audio/webm', 'audio/wav', 'audio/mpeg', 'application/pdf'];
if (!ALLOWED.includes(req.file.mimetype)) return res.status(400).json({ error: 'Invalid file type' });
```

---

## Adding a Database Table

```sql
-- 1. Create table with user_id
CREATE TABLE public.my_table (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content text,
  created_at timestamptz DEFAULT now()
);

-- 2. Enable RLS
ALTER TABLE public.my_table ENABLE ROW LEVEL SECURITY;

-- 3. Create policies (use SELECT wrapper for performance)
CREATE POLICY "my_table_select_own" ON public.my_table
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "my_table_insert_own" ON public.my_table
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "my_table_update_own" ON public.my_table
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()))
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "my_table_delete_own" ON public.my_table
  FOR DELETE TO authenticated
  USING (user_id = (SELECT auth.uid()));
```

---

## Migrations

Run in Supabase SQL Editor in order:

| # | File | Purpose |
|---|------|---------|
| 1 | `20260114075958_profiles_add_fields_and_trigger.sql` | Profiles table + trigger |
| 2 | `20260117162300_practice_sessions_stats.sql` | Practice sessions baseline |
| 3 | `20260117175500_practice_sessions_add_speech_stats.sql` | Speech stats columns |
| 4 | `20260129120000_practice_sessions_add_deca_cluster.sql` | DECA cluster field |
| 5 | `20260130120000_llm_coach_notes.sql` | Coach notes table + RLS |
| 6 | `20260130200000_profiles_update_policy.sql` | Restrict profile update grants |
| 7 | `20260131120000_practice_sessions_update_policy_and_insights.sql` | Session update policy + insights function |
| 8 | `20260131140000_practice_sessions_add_title.sql` | Session title column |
| 9 | `20260131230000_practice_sessions_add_interview_cluster.sql` | Interview cluster field |
| 10 | `20260201120000_coach_chat_expansion.sql` | Coach conversation storage |
| 11 | `20260201130000_coach_notes_cleanup_cron.sql` | Coach notes cleanup schedule |
| 12 | `20260201200000_profiles_insert_policy.sql` | Block direct profile inserts |
| 13 | `20260201210000_performance_optimizations.sql` | RLS + function optimizations |
| 14 | `20260201220000_additional_indexes.sql` | Additional query indexes |
| 15 | `20260202120000_add_transcript_to_sessions.sql` | Add transcript to sessions |
| 16 | `20260203000000_improvements_table.sql` | Improvements analysis tables + policies |
| 17 | `20260203100000_improvements_add_version.sql` | Improvements versioning |
| 18 | `20260203120000_add_expandable_sentences.sql` | Expandable sentence fields |
| 19 | `20260203150000_coach_notes_scenario_pis.sql` | Scenario performance indicator fields |
| 20 | `20260203160000_practice_sessions_add_question_timings.sql` | Question timing telemetry |
| 21 | `20260203_create_videos_bucket.sql` | Storage object policies for practice videos |
| 22 | `20260203_profiles_add_video_storage.sql` | Video storage preference on profiles |
| 23 | `20260208110000_billing_tables_and_functions.sql` | Billing tables, RLS, and functions |
| 24 | `20260209100000_hardening_cleanup_policies_and_grants.sql` | Grant, policy, and cron metadata cleanup |

Located in `backend/supabase/migrations/`.

---

## Environment Variables

**Frontend** (`frontend/.env.local`):
```
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

**Backend** (`backend/.env`):
```
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...
GEMINI_API_KEY=AIza...
PORT=4000
```

---

## Styling

- **CSS Modules** for page-scoped styles (`*.module.css`)
- **Tailwind** for utilities
- **CSS variables** in `globals.css` (colors, radius, shadows)
- **Primary accent:** `#74c044` (green)
- **Fonts:** Fraunces (headings), Instrument Sans (body)
