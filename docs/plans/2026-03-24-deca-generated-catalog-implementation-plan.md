# Shared DECA Generated Catalog Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the public hardcoded DECA roleplay library with a shared database-backed generated catalog, plus an admin-only bulk generator that uses the existing internal DECA PDFs/URLs and current prompt pipeline.

**Architecture:** Keep the current DECA seed library and PDF-driven generation logic as private input data only. Add a shared published-catalog model in Postgres, an admin-only bulk batch runner in the backend, and switch public DECA browse/launch flows to read only published generated scenarios. Publish successful scenarios only after each selected event code finishes its run, while appending new results to any existing published catalog entries for that event.

**Tech Stack:** Next.js 15 App Router, React 19, TypeScript, Express, Supabase/Postgres, Jest, existing Gemini/OpenAI provider adapters, existing DECA PDF extraction and prompt pipeline.

---

## Implementation Notes

- Do **not** write source code into the repo from the admin UI. Store shared catalog scenarios in Postgres.
- Do **not** weaken the existing DECA generation prompt flow. Reuse `resolveDecaExampleSignals()`, `buildDecaScenarioPrompt()`, provider fallback, and output validation.
- Do **not** reuse the current user-scoped `generated_drills` table for the shared public catalog. It has the wrong ownership model.
- Do **not** leave the current static DECA roleplays exposed in public browse or public DECA scenario-generation UI once the shared catalog is live.
- Keep the current seed PDFs/URLs internal. Public users should never need to see or select them.
- Batch execution should be backend-owned. The frontend should start a batch and poll persisted progress; it should not loop over event codes or generation calls itself.

## Proposed Data Model

Use three new tables so batch state, per-event progress, and published scenarios stay explicit:

```sql
create table public.generated_deca_catalog_batches (
  id uuid primary key default gen_random_uuid(),
  created_by_user_id uuid not null,
  model_key text not null,
  requested_count_per_event integer not null check (requested_count_per_event > 0 and requested_count_per_event <= 50),
  selected_event_codes text[] not null,
  status text not null check (status in ('queued', 'running', 'completed', 'completed_partial', 'failed')),
  total_requested integer not null default 0,
  total_succeeded integer not null default 0,
  total_failed integer not null default 0,
  started_at timestamptz null,
  finished_at timestamptz null,
  last_heartbeat_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.generated_deca_catalog_batch_events (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.generated_deca_catalog_batches(id) on delete cascade,
  event_code text not null,
  event_name text not null,
  cluster text not null,
  requested_count integer not null,
  succeeded_count integer not null default 0,
  failed_count integer not null default 0,
  status text not null check (status in ('queued', 'running', 'published', 'published_partial', 'failed')),
  started_at timestamptz null,
  finished_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (batch_id, event_code)
);

create table public.generated_deca_catalog (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.generated_deca_catalog_batches(id) on delete cascade,
  batch_event_id uuid not null references public.generated_deca_catalog_batch_events(id) on delete cascade,
  event_code text not null,
  event_name text not null,
  cluster text not null,
  source_topic text null,
  source_seed_title text null,
  source_seed_pdf_url text null,
  title text not null,
  payload jsonb not null,
  model_key text not null,
  is_published boolean not null default false,
  published_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index generated_deca_catalog_public_lookup_idx
  on public.generated_deca_catalog (event_code, is_published, created_at desc);
```

This supports append-only publishing, per-event hidden-until-finished behavior, and admin progress recovery after refresh.

### Task 1: Add Shared Catalog Schema

**Files:**
- Create: `backend/supabase/migrations/20260324xxxxxx_generated_deca_catalog.sql`
- Test: `backend/src/routes/__tests__/admin.test.ts`
- Test: `backend/src/routes/__tests__/generatedDecaCatalog.test.ts`

**Step 1: Write the failing route tests first**

Add test cases covering:
- admin can start a DECA catalog batch
- non-admin gets `403`
- public catalog endpoint returns only published scenarios
- unpublished in-progress event scenarios stay hidden
- published partial event batches return successful scenarios

**Step 2: Run the new focused test file and confirm it fails**

Run:
```bash
cd /Users/harshit/coding/presentpro-web/backend
npm test -- backend/src/routes/__tests__/generatedDecaCatalog.test.ts
```

Expected: FAIL because the routes/tables do not exist.

**Step 3: Write the migration**

Create the three tables above plus:
- `updated_at` triggers if the project already uses them, otherwise explicit updates in app code
- RLS enabled with no direct authenticated access
- service-role-only writes
- minimal read policy only if you intentionally expose direct Supabase reads later; otherwise deny all and keep API-driven reads

**Step 4: Re-run the schema-adjacent tests**

Run:
```bash
cd /Users/harshit/coding/presentpro-web/backend
npm test -- backend/src/routes/__tests__/generatedDecaCatalog.test.ts backend/src/routes/__tests__/admin.test.ts
```

Expected: still FAIL, but now only because the route/service code is missing.

**Step 5: Commit**

```bash
git add backend/supabase/migrations/20260324xxxxxx_generated_deca_catalog.sql backend/src/routes/__tests__/generatedDecaCatalog.test.ts backend/src/routes/__tests__/admin.test.ts
git commit -m "feat: add shared deca catalog schema"
```

### Task 2: Create a Backend-Only DECA Seed Registry

**Files:**
- Create: `backend/src/config/decaRoleplaySeeds.ts`
- Modify: `frontend/src/lib/data/deca-roleplays.ts`
- Modify: `frontend/src/app/app/drills/ai-scenarios/AIScenarioWizard.tsx`
- Test: `backend/src/services/__tests__/decaRoleplaySeeds.test.ts`

**Step 1: Write the failing seed-shape test**

Assert:
- every supported DECA event code has at least one seed
- every seed contains `eventCode`, `cluster`, `title`, `topic`, `description`, `pdfUrl`
- ASM resolves to Automotive Services Marketing event metadata, not a guessed label

**Step 2: Run the seed test and confirm it fails**

Run:
```bash
cd /Users/harshit/coding/presentpro-web/backend
npm test -- backend/src/services/__tests__/decaRoleplaySeeds.test.ts
```

Expected: FAIL because the backend seed registry does not exist.

**Step 3: Move the seed data into backend-owned config**

Create a backend canonical seed registry that mirrors the current internal DECA seed set. Keep it private to backend generation code.

Recommended exported helpers:

```ts
export interface DecaRoleplaySeed {
  id: string;
  eventCode: DecaEvent;
  cluster: DecaDrillCluster;
  title: string;
  topic: string;
  description: string;
  pdfUrl: string;
}

export function listDecaSeedsByEvent(eventCode: DecaEvent): DecaRoleplaySeed[] { ... }
export function listSupportedDecaSeedEvents(): Array<{ eventCode: DecaEvent; eventName: string; cluster: DecaDrillCluster; seedCount: number }> { ... }
```

**Step 4: Stop public DECA scenario generation UI from exposing the seed library**

Update the DECA branch in `AIScenarioWizard.tsx` so non-admin users no longer browse/select internal DECA seed examples. The backend batch generator will choose seeds internally.

**Step 5: Re-run the seed test**

Run:
```bash
cd /Users/harshit/coding/presentpro-web/backend
npm test -- backend/src/services/__tests__/decaRoleplaySeeds.test.ts
```

Expected: PASS.

**Step 6: Commit**

```bash
git add backend/src/config/decaRoleplaySeeds.ts backend/src/services/__tests__/decaRoleplaySeeds.test.ts frontend/src/lib/data/deca-roleplays.ts frontend/src/app/app/drills/ai-scenarios/AIScenarioWizard.tsx
git commit -m "refactor: move deca seed catalog behind backend-only access"
```

### Task 3: Add Batch Runner and Model Selection

**Files:**
- Create: `backend/src/services/decaCatalogGeneration.ts`
- Modify: `backend/src/services/aiScenarioGeneration.ts`
- Modify: `backend/src/prompts/aiScenarios/deca.ts`
- Create: `backend/src/services/__tests__/decaCatalogGeneration.test.ts`

**Step 1: Write the failing batch-runner test**

Cover:
- selected event codes produce `N` attempts per event
- one chosen model applies to the whole batch
- event results remain unpublished until the event finishes
- event completion publishes successful scenarios together
- partial completion publishes successes only

**Step 2: Run the service test and confirm it fails**

Run:
```bash
cd /Users/harshit/coding/presentpro-web/backend
npm test -- backend/src/services/__tests__/decaCatalogGeneration.test.ts
```

Expected: FAIL because the batch runner does not exist.

**Step 3: Add a model whitelist**

Define a validated model key list instead of free-form strings:

```ts
export const ADMIN_DECA_GENERATION_MODELS = [
  { key: 'gemini-3-flash-preview', label: 'Gemini 3 Flash' },
  { key: 'gemini-3.1-pro', label: 'Gemini 3.1 Pro' },
  { key: 'gpt-5.4-mini', label: 'GPT-5.4 Mini' },
] as const;
```

The exact keys must match the provider/client support you already expose in `generateText()`.

**Step 4: Extend DECA generation to accept an optional model override**

Keep the existing signal extraction and prompt composition intact. Only add an internal override parameter so admin batch generation can choose the model for the run.

Recommended internal signature:

```ts
generateAIScenario({
  userId,
  request,
  modelOverride,
})
```

Do not change public request shape unless necessary.

**Step 5: Implement topic-aware seed selection**

Use the seed registry to preserve per-event topic spread. Start simple:
- group seeds by `topic` for each event
- generate across topics in round-robin order
- when `N` exceeds distinct topic count, cycle with shuffled seed ordering

This keeps ASM/PMK/PBM variety tied to the existing internal data instead of vague prompt randomness.

**Step 6: Implement a backend-owned event runner**

For each selected event code:
- create a `batch_event` row with `queued`
- mark it `running`
- generate `requested_count` scenarios using internal seeds for that event
- write each success with `is_published = false`
- increment success/failure counters after each attempt
- when the event finishes, flip all successful rows for that event to `is_published = true`
- mark event `published` or `published_partial`

Use bounded concurrency only if you can keep provider usage and DB writes deterministic. Default recommendation: process events sequentially and scenarios within an event with low concurrency like `2`.

**Step 7: Re-run the batch-runner test**

Run:
```bash
cd /Users/harshit/coding/presentpro-web/backend
npm test -- backend/src/services/__tests__/decaCatalogGeneration.test.ts
```

Expected: PASS.

**Step 8: Commit**

```bash
git add backend/src/services/decaCatalogGeneration.ts backend/src/services/aiScenarioGeneration.ts backend/src/prompts/aiScenarios/deca.ts backend/src/services/__tests__/decaCatalogGeneration.test.ts
git commit -m "feat: add admin deca catalog batch generation service"
```

### Task 4: Add Admin Batch API Endpoints

**Files:**
- Modify: `backend/src/routes/admin.ts`
- Modify: `backend/src/routes/index.ts`
- Create: `backend/src/routes/__tests__/adminDecaCatalog.test.ts`

**Step 1: Write the failing admin route tests**

Cover these routes:
- `POST /v1/admin/deca-catalog/batches`
- `GET /v1/admin/deca-catalog/summary`
- `GET /v1/admin/deca-catalog/batches/:batchId`

Assertions:
- `platform_admin` only
- request validation rejects invalid event codes/count/model
- start route returns batch id immediately
- progress route returns per-event and aggregate counts
- summary route returns published counts by event

**Step 2: Run the route test and confirm it fails**

Run:
```bash
cd /Users/harshit/coding/presentpro-web/backend
npm test -- backend/src/routes/__tests__/adminDecaCatalog.test.ts
```

Expected: FAIL because the routes do not exist.

**Step 3: Implement request/response contracts**

Recommended request schema:

```ts
const StartDecaCatalogBatchSchema = z.object({
  eventCodes: z.array(z.enum([...])).min(1).max(20),
  countPerEvent: z.number().int().min(1).max(50),
  modelKey: z.enum([...]),
});
```

Recommended response summary shape:

```ts
{
  supportedEvents: [{ eventCode, eventName, cluster, seedCount, publishedCount }],
  totals: { published, supportedEvents, emptyEvents }
}
```

**Step 4: Implement in-process background start**

The `POST` route should:
- create the batch + batch_event rows
- enqueue in-process async work without holding the HTTP request open
- return `{ batchId, status: 'queued' }`

Persist progress in DB so page refresh does not lose state.

**Step 5: Re-run the admin route test**

Run:
```bash
cd /Users/harshit/coding/presentpro-web/backend
npm test -- backend/src/routes/__tests__/adminDecaCatalog.test.ts backend/src/routes/__tests__/admin.test.ts
```

Expected: PASS.

**Step 6: Commit**

```bash
git add backend/src/routes/admin.ts backend/src/routes/index.ts backend/src/routes/__tests__/adminDecaCatalog.test.ts backend/src/routes/__tests__/admin.test.ts
git commit -m "feat: add admin deca catalog batch endpoints"
```

### Task 5: Add Public Read API for the Shared Catalog

**Files:**
- Create: `backend/src/routes/publicDecaCatalog.ts`
- Modify: `backend/src/routes/index.ts`
- Create: `backend/src/services/decaCatalogRead.ts`
- Create: `backend/src/routes/__tests__/publicDecaCatalog.test.ts`

**Step 1: Write the failing public read tests**

Cover:
- list published scenarios by event code
- search by title/topic
- only published records are returned
- empty event returns zero results cleanly

**Step 2: Run the test and confirm it fails**

Run:
```bash
cd /Users/harshit/coding/presentpro-web/backend
npm test -- backend/src/routes/__tests__/publicDecaCatalog.test.ts
```

Expected: FAIL because the read route/service does not exist.

**Step 3: Implement read service**

Recommended response shape:

```ts
{
  eventCode: 'ASM',
  eventName: 'Automotive Services Marketing',
  cluster: 'marketing',
  total: 10,
  scenarios: [
    {
      id,
      title,
      topic,
      createdAt,
      batchId,
    }
  ]
}
```

Store a public-facing topic field in the catalog row or derive it from `source_topic`.

**Step 4: Re-run the public read tests**

Run:
```bash
cd /Users/harshit/coding/presentpro-web/backend
npm test -- backend/src/routes/__tests__/publicDecaCatalog.test.ts
```

Expected: PASS.

**Step 5: Commit**

```bash
git add backend/src/routes/publicDecaCatalog.ts backend/src/services/decaCatalogRead.ts backend/src/routes/index.ts backend/src/routes/__tests__/publicDecaCatalog.test.ts
git commit -m "feat: add public generated deca catalog read api"
```

### Task 6: Build the Admin Generation Console

**Files:**
- Modify: `frontend/src/app/app/admin/AdminClient.tsx`
- Modify: `frontend/src/app/app/admin/admin.module.css`
- Modify: `frontend/src/lib/services/api.ts`
- Create: `frontend/src/lib/types/adminDecaCatalog.ts`

**Step 1: Add the failing frontend-facing API contract tests if present**

If there is no frontend test harness here, skip to typed contract implementation and verify with lint/manual checks.

**Step 2: Add API clients**

Add typed functions:
- `getAdminDecaCatalogSummary()`
- `startAdminDecaCatalogBatch()`
- `getAdminDecaCatalogBatch(batchId)`

**Step 3: Add a new Admin tab**

Extend the current admin dashboard with a new tab, for example `catalog`.

The page should show:
- supported events with current published counts
- selected event code chips/checkboxes
- one `countPerEvent` input
- one model dropdown
- one primary button that starts generation for all selected event codes in one click
- current/last batch progress

**Step 4: Implement polling**

After batch start:
- poll every 2 to 5 seconds
- refresh summary + batch status
- stop polling when batch finishes

Show per-event rows with:
- `queued`
- `running`
- `published`
- `published_partial`
- `failed`

**Step 5: Add live count behavior**

As polling responses arrive, update:
- total published scenarios
- per-event published count
- current run succeeded/failed/requested totals

**Step 6: Verify manually**

Run:
```bash
cd /Users/harshit/coding/presentpro-web/frontend
npm run lint
```

Manual check:
- `/app/admin` redirects non-admins away
- admin can select multiple event codes
- one click starts one batch for all selected events
- counts visibly change while polling

**Step 7: Commit**

```bash
git add frontend/src/app/app/admin/AdminClient.tsx frontend/src/app/app/admin/admin.module.css frontend/src/lib/services/api.ts frontend/src/lib/types/adminDecaCatalog.ts
git commit -m "feat: add admin deca catalog generation console"
```

### Task 7: Switch Public DECA Browse to the Shared Catalog

**Files:**
- Modify: `frontend/src/app/app/drills/deca/[eventCode]/page.tsx`
- Modify: `frontend/src/app/app/drills/deca/roleplayList.module.css`
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `frontend/src/lib/types/drills.ts`

**Step 1: Write or update failing UI/data contract tests if available**

If no frontend tests exist for this route, use manual verification after implementing.

**Step 2: Replace static roleplay reads**

Remove use of:
- `getRoleplaysByEvent()`
- `searchRoleplays()`

Replace with API-driven fetch of published shared catalog scenarios for the event code.

**Step 3: Update the empty state**

When an event has zero published scenarios and no search query, show:

```ts
"No scenarios are available."
```

When search filters results down to zero, show a search-specific empty state.

**Step 4: Keep the event/cluster browse shell**

`/app/drills/deca/page.tsx` can continue using static event metadata for cluster/event selection. Only the scenario list for an event needs to switch to the shared catalog.

**Step 5: Verify manually**

Manual check:
- event pages load published generated scenarios only
- event with none shows “No scenarios are available.”
- static copyrighted seed roleplays are no longer visible to users on this page

**Step 6: Commit**

```bash
git add frontend/src/app/app/drills/deca/[eventCode]/page.tsx frontend/src/app/app/drills/deca/roleplayList.module.css frontend/src/lib/services/api.ts frontend/src/lib/types/drills.ts
git commit -m "feat: read public deca drills from generated catalog"
```

### Task 8: Update Launch/Prepare Flow for Shared Catalog Scenarios

**Files:**
- Modify: `frontend/src/app/app/drills/prepare/page.tsx`
- Modify: `frontend/src/app/app/drills/ai-scenarios/generatedScenarioDraft.ts`
- Create: `frontend/src/lib/types/publicDecaCatalog.ts`
- Modify: `frontend/src/lib/services/api.ts`

**Step 1: Write the failing integration test or manual checklist**

This route currently expects static DECA roleplay IDs and extracts PDFs. Public generated catalog scenarios already have structured payloads and should reuse generated-draft launch behavior instead.

**Step 2: Add a public catalog scenario detail fetch if needed**

If the event list page only returns summaries, add a detail call to retrieve the full generated payload.

**Step 3: Reuse the generated draft flow**

For public generated DECA scenarios:
- fetch the catalog payload
- create a draft with `createGeneratedScenarioDraft()`
- route to `/app/drills/prepare?draftId=...`

This avoids going back through PDF extraction for public generated scenarios.

**Step 4: Keep old static-prepare behavior only where still required**

If demo flow or legacy direct links still need the old static DECA seed file, keep that path temporarily. Do not use it from the public DECA browse pages.

**Step 5: Verify manually**

Manual check:
- clicking a public generated DECA scenario opens the modal
- starting it creates a draft and lands in prepare/session correctly
- no public flow needs the old seed PDF URLs anymore

**Step 6: Commit**

```bash
git add frontend/src/app/app/drills/prepare/page.tsx frontend/src/app/app/drills/ai-scenarios/generatedScenarioDraft.ts frontend/src/lib/types/publicDecaCatalog.ts frontend/src/lib/services/api.ts
git commit -m "feat: launch shared deca catalog scenarios through generated draft flow"
```

### Task 9: Verification, Cleanup, and Documentation

**Files:**
- Modify: `docs/plans/2026-03-24-deca-generated-catalog-implementation-plan.md`
- Modify: `AGENTS.md` only if this plan becomes a standing operational reference

**Step 1: Run backend verification**

Run:
```bash
cd /Users/harshit/coding/presentpro-web/backend
npm test -- backend/src/routes/__tests__/admin.test.ts backend/src/routes/__tests__/adminDecaCatalog.test.ts backend/src/routes/__tests__/publicDecaCatalog.test.ts backend/src/services/__tests__/decaRoleplaySeeds.test.ts backend/src/services/__tests__/decaCatalogGeneration.test.ts backend/src/routes/__tests__/aiScenarios.test.ts
```

Expected: PASS.

**Step 2: Run frontend verification**

Run:
```bash
cd /Users/harshit/coding/presentpro-web/frontend
npm run lint
npm run build
```

Expected: PASS.

**Step 3: Manual verification**

Check all of these:
- non-admin cannot access admin generation controls
- admin can start one batch for multiple selected events with one click
- counts update during generation
- event results remain hidden until that event finishes
- partial event success publishes successful scenarios only
- public event pages show generated catalog data only
- empty event page says `No scenarios are available.`
- user-facing DECA scenario generation no longer exposes internal seed roleplays

**Step 4: Document residual risks**

Capture these in PR notes or follow-up doc:
- in-process batch runner will not survive backend restarts unless explicit recovery is added
- provider rate limits may require lowering concurrency
- seed-topic quality may vary by event because some events have uneven topic labels in the current seed set

**Step 5: Final commit**

```bash
git add .
git commit -m "feat: replace public deca drills with shared generated catalog"
```

## Recommended Execution Order

1. Task 1: schema
2. Task 2: backend-only seed registry
3. Task 3: batch runner + model selection
4. Task 4: admin endpoints
5. Task 5: public read API
6. Task 6: admin console
7. Task 7: public browse migration
8. Task 8: launch flow integration
9. Task 9: verification

## Open Decisions Already Resolved

- Storage: shared DB catalog, not repo-writing
- Visibility: hidden until each event run finishes
- Partial failures: publish successful scenarios for that event
- Batch scope: one click starts all selected event codes
- Count semantics: append, do not replace existing published scenarios
- Variety source: existing internal DECA seed topics and PDFs
- Model choice: one selected model for the entire batch
- Empty state: show `No scenarios are available.`

## Residual Design Risks

- A DB-backed public catalog is the correct shape, but the current backend uses in-process request handlers. If the server restarts mid-batch, work recovery needs explicit handling or a “mark stale and retry manually” rule.
- The existing seed library is currently frontend-owned. Until the backend seed registry is introduced, internal generation remains coupled to frontend data. Task 2 removes that coupling.
- Public DECA browse replacement is not enough on its own; any other public UI that surfaces seed roleplays must also be removed or hidden in the same rollout.

Plan complete and saved to `docs/plans/2026-03-24-deca-generated-catalog-implementation-plan.md`. Two execution options:

**1. Subagent-Driven (this session)** - I dispatch fresh subagent per task, review between tasks, fast iteration

**2. Parallel Session (separate)** - Open new session with executing-plans, batch execution with checkpoints

Which approach?
