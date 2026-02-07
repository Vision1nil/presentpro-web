# PresentPro Web - Agent Guide

This file contains essential information for AI coding agents working on the PresentPro Web project.

## Project Overview

PresentPro Web is a **privacy-first presentation practice application**. Real-time coaching stays on-device; cloud/LLM features are opt-in and post-session only.

| Layer | Technology |
|-------|------------|
| **Frontend** | Next.js 14+ (App Router), TypeScript, Tailwind CSS v4, Framer Motion |
| **Backend** | Express + TypeScript (ES Modules) |
| **Auth/Database** | Supabase (email/password auth, Postgres with RLS) |
| **AI/LLM** | Google Gemini API (coach notes, transcription) |
| **Transcription** | AssemblyAI (primary), Gemini fallback |

## Repository Structure

```
├── frontend/           # Next.js application
│   ├── src/app/        # App Router pages
│   │   ├── (auth)/     # Login/signup (Server Actions)
│   │   └── app/        # Protected routes (dashboard, practice, history)
│   ├── src/components/ # React components
│   │   ├── ui/         # Reusable UI primitives
│   │   ├── coach/      # Coach-related components
│   │   ├── dashboard/  # Dashboard components
│   │   └── landing/    # Landing page components
│   ├── src/lib/        # Utilities and services
│   │   ├── services/   # API client functions
│   │   ├── supabase/   # Supabase client configuration
│   │   ├── types/      # TypeScript type definitions
│   │   └── storage/    # Local storage utilities
│   └── public/         # Static assets
├── backend/            # Express API server
│   ├── src/
│   │   ├── routes/     # Express routers (one per feature)
│   │   ├── middleware/ # auth, rateLimit, errorHandler
│   │   ├── services/   # Business logic (transcription, chat tools)
│   │   ├── prompts/    # LLM prompts (DECA, Interview, Coach)
│   │   ├── security/   # SSRF protection, file validation
│   │   ├── types/      # TypeScript definitions
│   │   └── __tests__/  # Jest test files
│   └── supabase/migrations/  # Database migrations
├── docs/               # Documentation and plans
│   ├── plans/          # Implementation plans (dated)
│   └── *_LLM/          # LLM prompt libraries (DECA, FBLA, HOSA)
└── scripts/            # Development helpers
```

## Quick Start Commands

```bash
# First-time setup (creates .env files, installs deps)
./scripts/setup

# Run both frontend (localhost:3000) and backend (localhost:4000)
./scripts/dev

# Frontend only
cd frontend && npm run dev

# Backend only
cd backend && npm run dev

# Run backend tests
./scripts/test
# or: cd backend && npm test

# Lint frontend
cd frontend && npm run lint

# Build for production
cd frontend && npm run build
cd backend && npm run build && npm run start
```

## Environment Variables

### Frontend (`frontend/.env.local`)
```env
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
# Legacy support:
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

### Backend (`backend/.env`)
```env
# Supabase (required)
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_SECRET_KEY=sb_secret_...           # Preferred (server-only)
SUPABASE_SERVICE_ROLE_KEY=eyJ...            # Legacy elevated key

# AI Services
GEMINI_API_KEY=AIza...
GEMINI_COACH_MODEL=gemini-3-flash-preview
GEMINI_TRANSCRIBE_MODEL=gemini-2.5-flash-lite

# Transcription
ASSEMBLY_AI_API_KEY=api_key_here
ASSEMBLY_AI_POLL_INTERVAL_MS=2500
ASSEMBLY_AI_POLL_TIMEOUT_MS=120000
TRANSCRIPTION_GEMINI_FALLBACK_ENABLED=true

# Server
PORT=4000
```

## Database Schema

### Core Tables

| Table | Purpose | Key Columns |
|-------|---------|-------------|
| `profiles` | User data | `id` (FK to auth.users), `email`, `role`, `first_name`, `last_name`, `save_practice_videos` |
| `practice_sessions` | Session tracking | `user_id`, `mode`, `duration_seconds`, `transcript`, `word_count`, `filler_word_count` |
| `llm_coach_notes` | AI feedback | `user_id`, `session_id`, `content`, `created_at` |
| `coach_conversations` | Chat history | `user_id`, `session_id`, `messages` (JSONB) |
| `improvement_analysis` | Aggregated insights | `user_id`, `mode`, `top_issues`, `generated_at` |

### Key Design Principles

- **All tables have RLS enabled** - Users can only access their own data
- **Use SELECT wrapper for performance** in RLS policies
- **user_id references** `auth.users(id) ON DELETE CASCADE`

### Running Migrations

Migrations are in `backend/supabase/migrations/`. Run them in Supabase Dashboard → SQL Editor in filename order.

## Code Style Guidelines

### TypeScript

- **Target**: ES2022
- **Module system**: ES Modules (`"type": "module"`)
- **Strict mode**: Enabled
- **Import extensions**: Use `.js` for relative imports (even for `.ts` files)

### Frontend Styling

| Approach | Use Case |
|----------|----------|
| **CSS Modules** | Page-scoped styles (`*.module.css`) |
| **Tailwind** | Utility classes |
| **CSS variables** | Theme values in `globals.css` |

**Design Tokens:**
- Primary accent: `#74c044` (green)
- Fonts: Fraunces (headings), Instrument Sans (body)
- Dark mode: `class` strategy with `next-themes`

### Naming Conventions

- **Files**: camelCase for utilities, PascalCase for components
- **API routes**: kebab-case (`/coach-notes`, `/generate-session-label`)
- **Database**: snake_case columns
- **Types**: PascalCase interfaces in dedicated `types/` directories

## Adding a Backend Endpoint

### 1. Create Router (`backend/src/routes/myFeature.ts`)

```typescript
import { Router } from 'express';
import { z } from 'zod';
import { authMiddleware, AuthenticatedRequest } from '../middleware/auth.js';
import { coachLimiter } from '../middleware/rateLimit.js';

export const myFeatureRouter = Router();

const MySchema = z.object({
  sessionId: z.string().uuid(),
  text: z.string().max(50000),
  count: z.number().min(0).optional(),
});

myFeatureRouter.post('/', authMiddleware, coachLimiter, async (req, res, next) => {
  try {
    const parsed = MySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid request' });
      return;
    }

    // CRITICAL: Get userId from token, NEVER from request body
    const userId = (req as AuthenticatedRequest).user.id;

    // Always filter queries by userId
    const { data } = await supabase
      .from('my_table')
      .select('*')
      .eq('user_id', userId);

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

> The backend uses a **Supabase admin client that BYPASSES RLS**. Every route MUST implement authorization manually.

| Rule | Implementation |
|------|----------------|
| Get user ID from token | `const userId = (req as AuthenticatedRequest).user.id` |
| Filter all queries | `.eq('user_id', userId)` |
| Verify resource ownership | Query with both `id` AND `user_id`, return 403 if not found |
| Never trust request params | Don't use `req.params.userId` or `req.body.userId` for auth |

### Input Validation (Zod)

| Field Type | Validation |
|------------|------------|
| UUIDs | `.uuid()` |
| Large text | `.max(50000)` |
| Numbers | `.min(0)` for counts/durations |
| Dates | `.regex(/^\d{4}-\d{2}-\d{2}/)` for ISO format |

### Rate Limiting

| Endpoint Type | Limiter | Limits |
|---------------|---------|--------|
| AI/LLM calls | `coachLimiter` | 20/hour |
| File processing | `pdfLimiter` | 10/minute |
| Transcription | `transcriptionLimiter` | 10/minute |
| Default | `defaultLimiter` | 100/minute |

### SSRF Protection

When fetching user-provided URLs, use `validateUrlForSSRF()` from `backend/src/security/ssrf.ts`:
- Blocks internal IPs (10.x, 172.x, 192.168.x, 127.x)
- Blocks cloud metadata (169.254.169.254)
- Only allows HTTP/HTTPS

### Error Messages

| Context | Message |
|---------|---------|
| Validation error | `"Invalid request"` |
| Auth failure | `"Invalid email or password"` |
| Server error | `"Internal server error"` |

**Never expose** stack traces, schema details, or database errors to clients.

## Testing Strategy

### Backend Tests (Jest)

```bash
cd backend && npm test           # Run once
cd backend && npm run test:watch # Watch mode
```

- **Location**: `src/**/__tests__/**/*.test.ts`
- **Framework**: Jest with ts-jest
- **Pattern**: Co-located with source (`route.ts` + `__tests__/route.test.ts`)

### Test Examples

```typescript
import { describe, it, expect, jest } from '@jest/globals';

describe('Feature', () => {
  it('should validate input', async () => {
    const response = await request(app)
      .post('/v1/feature')
      .set('Authorization', 'Bearer invalid')
      .send({});
    expect(response.status).toBe(401);
  });
});
```

### Frontend Testing

Currently minimal; rely on TypeScript strict mode and ESLint.

## Key Features & Pages

### Public Pages
- `/` - Landing page
- `/login`, `/signup` - Authentication
- `/privacy`, `/terms` - Legal pages

### App (Authenticated)
- `/app` - Dashboard with stats and insights
- `/app/self-practice` - Free-form practice with real-time coaching
- `/app/drills` - Structured practice scenarios
  - DECA roleplay events (`/app/drills/deca/[eventCode]`)
  - Job interview practice (`/app/drills/job-interview/[category]`)
  - AI-generated scenarios (`/app/drills/ai-scenarios`)
- `/app/improvements` - Personalized improvement plans
- `/app/history` - Past sessions and transcripts
- `/app/profile` - Account settings

## Deployment

| Component | Recommended Platform |
|-----------|---------------------|
| Frontend | Vercel |
| Backend | Render or Fly.io |
| Database | Supabase (hosted) |

Both frontend and backend deploy independently via environment variables.

## Common Patterns

### Authentication Flow

1. **Frontend**: Uses Supabase SSR client for session management
2. **Middleware** (`frontend/middleware.ts`): Protects `/app/*` routes, redirects to `/login`
3. **Backend**: Validates JWT via `authMiddleware`, extracts `user.id`
4. **API Calls**: Frontend sends `Authorization: Bearer <token>` header

### Session Recording Flow

1. User starts practice session → Creates record in `practice_sessions`
2. Real-time speech analysis on-device (filler words, WPM)
3. Video/audio recorded locally
4. On completion: Upload to backend → Transcribe via AssemblyAI → Generate AI feedback
5. Results stored in database

### Error Handling

**Backend**: Use `errorHandler` middleware (last in chain)
```typescript
import { errorHandler } from '../middleware/errorHandler.js';
app.use(errorHandler);  // Must be last
```

**Frontend**: Use error boundaries and toast notifications

## Important Notes

1. **ES Modules**: Both frontend and backend use `"type": "module"`. Always use `.js` extensions in imports.

2. **Privacy-First Design**: Real-time processing stays client-side. Only transcript and final analysis go to the server.

3. **Video Storage**: Videos are stored temporarily (24h) then cleaned up by scheduled job (`cleanupExpiredVideos`).

4. **MediaPipe Removal**: The project previously used MediaPipe for posture analysis but this has been removed in favor of simpler client-side approaches.

5. **Migration Order**: Always run migrations in filename order. New migrations should be timestamped: `YYYYMMDDhhmmss_description.sql`
