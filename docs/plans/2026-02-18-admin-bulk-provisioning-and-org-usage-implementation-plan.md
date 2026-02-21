# Admin Bulk Provisioning + Org Usage Dashboard Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a platform-admin-only `/app/admin` workflow that bulk-creates Supabase Auth users from CSV (`first_name,last_name,email,password,date_of_birth`), assigns `profiles.organization`, provisions active `base_monthly` entitlement, and reports org usage/costs by date range.

**Architecture:** Keep the single-org model on `profiles.organization` and reuse `profiles.role = 'platform_admin'` for authorization. Add a backend admin router with strict middleware plus an append-only `usage_cost_events` ledger for AssemblyAI/Gemini estimates. Build a frontend admin page with import + usage tabs, using UTC date-range aggregation and the custom storage charge formula.

**Tech Stack:** Express + TypeScript + Jest (backend), Next.js App Router + React + CSS Modules (frontend), Supabase Auth/Postgres/Storage.

---

### Task 1: Add Schema for Organization and Cost Ledger

**Files:**
- Create: `backend/supabase/migrations/20260218130000_admin_org_and_usage_cost_events.sql`
- Modify: `docs/plans/2026-02-18-admin-bulk-provisioning-and-org-usage-design.md` (if migration names differ)

**Step 1: Write migration SQL (failing condition = table/column absent in target DB)**

```sql
alter table public.profiles
  add column if not exists organization text;

create table if not exists public.usage_cost_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  organization text,
  source text not null,
  model text,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  audio_input_tokens integer not null default 0,
  estimated_cost_usd numeric(12,6) not null,
  meta jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists usage_cost_events_occurred_at_idx
  on public.usage_cost_events (occurred_at);
create index if not exists usage_cost_events_org_occurred_at_idx
  on public.usage_cost_events (organization, occurred_at);
create index if not exists usage_cost_events_user_occurred_at_idx
  on public.usage_cost_events (user_id, occurred_at);

alter table public.usage_cost_events enable row level security;

drop policy if exists "usage_cost_events_no_direct_access" on public.usage_cost_events;
create policy "usage_cost_events_no_direct_access"
on public.usage_cost_events for all to authenticated
using (false);

revoke all on public.usage_cost_events from authenticated;
```

**Step 2: Validate SQL file quality**

Run: `cd /Users/harshit/coding/presentpro-web && rg -n "usage_cost_events|organization" backend/supabase/migrations/20260218130000_admin_org_and_usage_cost_events.sql`
Expected: matches for both `profiles.organization` and `usage_cost_events` definitions.

**Step 3: Commit**

```bash
git add backend/supabase/migrations/20260218130000_admin_org_and_usage_cost_events.sql
git commit -m "feat(db): add profiles organization and usage cost events ledger"
```

### Task 2: Add Platform Admin Middleware (TDD)

**Files:**
- Create: `backend/src/middleware/platformAdmin.ts`
- Create: `backend/src/middleware/__tests__/platformAdmin.test.ts`
- Modify: `backend/src/middleware/index.ts`
- Modify: `backend/src/types/api.ts`

**Step 1: Write the failing middleware test**

```ts
it('returns 403 when role is not platform_admin', async () => {
  // mock profile role=user, expect 403
});

it('calls next when role is platform_admin', async () => {
  // mock profile role=platform_admin, expect next called
});
```

**Step 2: Run test to verify it fails**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/middleware/__tests__/platformAdmin.test.ts --runInBand`
Expected: FAIL because `platformAdmin.ts` does not exist yet.

**Step 3: Write minimal implementation**

```ts
export async function requirePlatformAdmin(req: Request, res: Response, next: NextFunction) {
  const userId = (req as AuthenticatedRequest).user?.id;
  const supabase = createSupabaseAdminClient();
  if (!userId || !supabase) return res.status(500).json({ error: 'Internal server error' });

  const { data } = await supabase.from('profiles').select('role').eq('id', userId).maybeSingle();
  if (data?.role !== 'platform_admin') {
    return res.status(403).json({ error: 'Forbidden' });
  }
  next();
}
```

**Step 4: Run test to verify it passes**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/middleware/__tests__/platformAdmin.test.ts --runInBand`
Expected: PASS.

**Step 5: Commit**

```bash
git add backend/src/middleware/platformAdmin.ts backend/src/middleware/__tests__/platformAdmin.test.ts backend/src/middleware/index.ts backend/src/types/api.ts
git commit -m "feat(auth): add platform admin authorization middleware"
```

### Task 3: Add Gemini Cost Estimation Service (TDD)

**Files:**
- Create: `backend/src/services/geminiCost.ts`
- Create: `backend/src/services/__tests__/geminiCost.test.ts`

**Step 1: Write failing unit tests for per-model rates**

```ts
it('calculates gemini-3-flash-preview cost from input/output tokens', () => {
  const usd = estimateGeminiCostUsd({ model: 'gemini-3-flash-preview', inputTokens: 1_000_000, outputTokens: 1_000_000 });
  expect(usd).toBe(3.5);
});

it('uses audio input pricing for gemini-2.5-flash-lite when audio tokens provided', () => {
  const usd = estimateGeminiCostUsd({ model: 'gemini-2.5-flash-lite', inputTokens: 0, audioInputTokens: 1_000_000, outputTokens: 0 });
  expect(usd).toBe(0.3);
});
```

**Step 2: Run test to verify it fails**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/services/__tests__/geminiCost.test.ts --runInBand`
Expected: FAIL because service file is missing.

**Step 3: Write minimal implementation with hardcoded rates**

```ts
const RATES_PER_MILLION = {
  'gemini-2.0-flash': { input: 0.10, output: 0.40 },
  'gemini-2.5-flash-lite': { input: 0.10, audioInput: 0.30, output: 0.40 },
  'gemini-3-flash-preview': { input: 0.50, output: 3.00 },
} as const;
```

**Step 4: Run test to verify it passes**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/services/__tests__/geminiCost.test.ts --runInBand`
Expected: PASS.

**Step 5: Commit**

```bash
git add backend/src/services/geminiCost.ts backend/src/services/__tests__/geminiCost.test.ts
git commit -m "feat(cost): add hardcoded gemini token pricing estimator"
```

### Task 4: Add Usage Cost Event Writer Service (TDD)

**Files:**
- Create: `backend/src/services/usageCostEvents.ts`
- Create: `backend/src/services/__tests__/usageCostEvents.test.ts`

**Step 1: Write failing tests for insert payload and org lookup**

```ts
it('writes usage cost event with current organization', async () => {
  await recordUsageCostEvent({ userId: '...', source: 'gemini_coach', estimatedCostUsd: 0.123456 });
  expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({ organization: 'Eastlake DECA' }));
});
```

**Step 2: Run test to verify it fails**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/services/__tests__/usageCostEvents.test.ts --runInBand`
Expected: FAIL (service missing).

**Step 3: Implement writer**

```ts
export async function recordUsageCostEvent(input: RecordUsageCostEventInput): Promise<void> {
  const supabase = getSupabaseAdminClient();
  if (!supabase) throw new Error('Database unavailable');
  const { data: profile } = await supabase.from('profiles').select('organization').eq('id', input.userId).maybeSingle();
  await supabase.from('usage_cost_events').insert({ ...mappedFields, organization: profile?.organization ?? null });
}
```

**Step 4: Run test to verify it passes**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/services/__tests__/usageCostEvents.test.ts --runInBand`
Expected: PASS.

**Step 5: Commit**

```bash
git add backend/src/services/usageCostEvents.ts backend/src/services/__tests__/usageCostEvents.test.ts
git commit -m "feat(cost): add usage cost event persistence service"
```

### Task 5: Implement Admin Router - Import Users (TDD)

**Files:**
- Create: `backend/src/routes/admin.ts`
- Create: `backend/src/routes/__tests__/admin.test.ts`
- Modify: `backend/src/routes/index.ts`

**Step 1: Write failing tests for `/v1/admin/import-users`**

```ts
it('returns 403 for non-admin', async () => {
  // mock requirePlatformAdmin fail path
});

it('creates auth user + profile + base entitlement for valid row', async () => {
  // assert auth.admin.createUser called with email_confirm true and DOB metadata
  // assert billing_entitlements upsert base_monthly active month
});

it('fails duplicate email row and continues other rows', async () => {
  // one row duplicate, one row success; expect mixed results
});
```

**Step 2: Run test to verify it fails**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/routes/__tests__/admin.test.ts --runInBand`
Expected: FAIL because route does not exist.

**Step 3: Implement minimal route**

```ts
adminRouter.post('/import-users', authMiddleware, requirePlatformAdmin, async (req, res, next) => {
  // zod validate organization + rows(first_name,last_name,email,password,date_of_birth)
  // for each row: duplicate check -> createUser -> upsert profile -> upsert billing_entitlements
  // continue on per-row failure
  // return summary + row results
});
```

**Step 4: Run test to verify it passes**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/routes/__tests__/admin.test.ts --runInBand`
Expected: PASS.

**Step 5: Commit**

```bash
git add backend/src/routes/admin.ts backend/src/routes/__tests__/admin.test.ts backend/src/routes/index.ts
git commit -m "feat(admin): add bulk import users endpoint with base entitlement provisioning"
```

### Task 6: Implement Admin Router - Usage Summary (TDD)

**Files:**
- Modify: `backend/src/routes/admin.ts`
- Modify: `backend/src/routes/__tests__/admin.test.ts`

**Step 1: Write failing tests for `/v1/admin/usage-summary`**

```ts
it('aggregates totals by date range and organization', async () => {
  // mock practice_sessions and usage_cost_events data, assert totals
});

it('applies custom storage formula using all session minutes', async () => {
  // total minutes 1000 => storage_charge_usd 0.8
});
```

**Step 2: Run test to verify it fails**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/routes/__tests__/admin.test.ts --runInBand`
Expected: FAIL for missing endpoint.

**Step 3: Implement summary endpoint**

```ts
adminRouter.get('/usage-summary', authMiddleware, requirePlatformAdmin, async (req, res, next) => {
  // parse from/to + optional organization
  // fetch practice_sessions in range
  // fetch usage_cost_events in range
  // compute totals + per-user map
  // storage_charge_usd = (total_session_minutes / 500) * 0.40
  // return response
});
```

**Step 4: Run tests to verify pass**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/routes/__tests__/admin.test.ts --runInBand`
Expected: PASS.

**Step 5: Commit**

```bash
git add backend/src/routes/admin.ts backend/src/routes/__tests__/admin.test.ts
git commit -m "feat(admin): add date-range usage summary with estimated cost aggregation"
```

### Task 7: Persist AssemblyAI Cost Events from Existing Flows (TDD)

**Files:**
- Modify: `backend/src/routes/transcribe.ts`
- Modify: `backend/src/routes/sessions.ts`
- Modify: `backend/src/routes/__tests__/transcribe.test.ts`
- Modify: `backend/src/routes/__tests__/sessions.test.ts`

**Step 1: Write failing tests for event writes**

```ts
it('records assemblyai prerecorded cost event after successful transcription', async () => {
  expect(mockRecordUsageCostEvent).toHaveBeenCalledWith(expect.objectContaining({ source: 'assemblyai_prerecorded' }));
});
```

**Step 2: Run targeted tests (fail first)**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/routes/__tests__/transcribe.test.ts src/routes/__tests__/sessions.test.ts --runInBand`
Expected: FAIL because recorder is not invoked.

**Step 3: Implement minimal route calls**

```ts
await recordUsageCostEvent({
  userId,
  source: 'assemblyai_prerecorded',
  estimatedCostUsd,
  model: 'assemblyai',
  meta: { transcriptId, coveredSeconds }
});
```

and in transcript finalize:

```ts
await recordUsageCostEvent({
  userId,
  source: 'assemblyai_streaming',
  estimatedCostUsd,
  model: 'assemblyai',
  meta: { sessionId, coveragePercent }
});
```

**Step 4: Run tests to verify pass**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/routes/__tests__/transcribe.test.ts src/routes/__tests__/sessions.test.ts --runInBand`
Expected: PASS.

**Step 5: Commit**

```bash
git add backend/src/routes/transcribe.ts backend/src/routes/sessions.ts backend/src/routes/__tests__/transcribe.test.ts backend/src/routes/__tests__/sessions.test.ts
git commit -m "feat(cost): persist assemblyai estimated cost events"
```

### Task 8: Persist Gemini Cost Events from Coach Flows (TDD)

**Files:**
- Modify: `backend/src/routes/coach.ts`
- Modify: `backend/src/routes/coachChat.ts`
- Modify: `backend/src/routes/transcribe.ts` (Gemini fallback path)
- Modify: `backend/src/routes/__tests__/coach.test.ts`
- Modify: `backend/src/routes/__tests__/coachChat.test.ts`
- Modify: `backend/src/routes/__tests__/transcribe.test.ts`

**Step 1: Write failing tests asserting Gemini event writes from `usageMetadata`**

```ts
it('records gemini cost event using token metadata in coach chat response', async () => {
  expect(mockRecordUsageCostEvent).toHaveBeenCalledWith(expect.objectContaining({ source: 'gemini_coach_chat' }));
});
```

**Step 2: Run targeted tests (fail first)**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/routes/__tests__/coach.test.ts src/routes/__tests__/coachChat.test.ts src/routes/__tests__/transcribe.test.ts --runInBand`
Expected: FAIL.

**Step 3: Implement minimal token extraction + cost write**

```ts
const usage = (result.usageMetadata || {}) as Record<string, unknown>;
const inputTokens = Number(usage.promptTokenCount || 0);
const outputTokens = Number(usage.candidatesTokenCount || usage.responseTokenCount || 0);
const estimatedCostUsd = estimateGeminiCostUsd({ model, inputTokens, outputTokens, audioInputTokens });
await recordUsageCostEvent({ userId, source: 'gemini_coach', model, inputTokens, outputTokens, audioInputTokens, estimatedCostUsd });
```

**Step 4: Run tests to verify pass**

Run: `cd /Users/harshit/coding/presentpro-web/backend && npm test -- src/routes/__tests__/coach.test.ts src/routes/__tests__/coachChat.test.ts src/routes/__tests__/transcribe.test.ts --runInBand`
Expected: PASS.

**Step 5: Commit**

```bash
git add backend/src/routes/coach.ts backend/src/routes/coachChat.ts backend/src/routes/transcribe.ts backend/src/routes/__tests__/coach.test.ts backend/src/routes/__tests__/coachChat.test.ts backend/src/routes/__tests__/transcribe.test.ts
git commit -m "feat(cost): track gemini token-based estimated costs across coach flows"
```

### Task 9: Add Frontend Admin Types + API Clients

**Files:**
- Create: `frontend/src/lib/types/admin.ts`
- Modify: `frontend/src/lib/services/api.ts`

**Step 1: Add types and failing compile usage in API client**

```ts
export interface AdminImportUsersRequestRow {
  first_name: string;
  last_name: string;
  email: string;
  password: string;
  date_of_birth: string;
}
```

**Step 2: Run lint/type check to catch missing exports**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npm run lint`
Expected: FAIL if API signatures/reference mismatch.

**Step 3: Implement API helpers**

```ts
export async function adminImportUsers(payload: AdminImportUsersRequest): Promise<AdminImportUsersResponse> { ... }
export async function getAdminUsageSummary(params: AdminUsageSummaryQuery): Promise<AdminUsageSummaryResponse> { ... }
```

**Step 4: Re-run lint/type check**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npm run lint`
Expected: PASS for new client code.

**Step 5: Commit**

```bash
git add frontend/src/lib/types/admin.ts frontend/src/lib/services/api.ts
git commit -m "feat(frontend): add admin API client and types"
```

### Task 10: Add `/app/admin` Page UI (Import + Usage Tabs)

**Files:**
- Create: `frontend/src/app/app/admin/page.tsx`
- Create: `frontend/src/app/app/admin/admin.module.css`

**Step 1: Create minimal failing UI skeleton using new API clients**

```tsx
export default function AdminPage() {
  return <div>Admin</div>;
}
```

**Step 2: Run lint to verify initial scaffold**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npm run lint`
Expected: PASS for scaffold.

**Step 3: Implement full UI behavior**

- CSV uploader with required headers: `first_name,last_name,email,password,date_of_birth`
- Organization text input
- Import submit + row result table
- Usage tab with from/to picker (UTC), totals cards, per-user table

**Step 4: Re-run lint**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npm run lint`
Expected: PASS.

**Step 5: Commit**

```bash
git add frontend/src/app/app/admin/page.tsx frontend/src/app/app/admin/admin.module.css
git commit -m "feat(frontend): add platform admin dashboard for import and usage reporting"
```

### Task 11: Enforce Frontend Route Guard for `/app/admin`

**Files:**
- Modify: `frontend/middleware.ts`

**Step 1: Add failing behavior check (manual)**

Manual expected failures before code:
- non-admin visiting `/app/admin` is currently not blocked by role check.

**Step 2: Implement role-based gate**

```ts
if (pathname.startsWith('/app/admin') && user) {
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle();
  if (profile?.role !== 'platform_admin') {
    return NextResponse.redirect(new URL('/app', request.url));
  }
}
```

**Step 3: Verify middleware behavior manually**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npm run dev`
Expected:
- platform admin can access `/app/admin`
- non-admin redirected away
- no auth/paywall regressions on existing `/app/*`

**Step 4: Run lint**

Run: `cd /Users/harshit/coding/presentpro-web/frontend && npm run lint`
Expected: PASS.

**Step 5: Commit**

```bash
git add frontend/middleware.ts
git commit -m "feat(frontend): restrict /app/admin to platform_admin role"
```

### Task 12: Final Verification + Docs Alignment

**Files:**
- Modify: `README.md` (admin route and capability summary)
- Modify: `docs/plans/2026-02-18-admin-bulk-provisioning-and-org-usage-design.md` (only if implementation diverged)

**Step 1: Run backend targeted suites + build**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend
npm test -- src/middleware/__tests__/platformAdmin.test.ts src/routes/__tests__/admin.test.ts src/routes/__tests__/transcribe.test.ts src/routes/__tests__/coach.test.ts src/routes/__tests__/coachChat.test.ts src/routes/__tests__/sessions.test.ts --runInBand
npm run build
```

Expected: PASS tests, successful TypeScript build.

**Step 2: Run frontend lint + build**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend
npm run lint
npm run build
```

Expected: PASS lint, successful Next build.

**Step 3: Manual QA checklist**

- Create one platform admin user role manually in Supabase (`profiles.role = 'platform_admin'`).
- Verify CSV import creates immediate-login accounts (no re-signup).
- Verify imported users have active `base_monthly` and base monthly limits.
- Verify duplicate email row fails while other rows succeed.
- Verify usage summary totals for custom date range.

**Step 4: Commit docs updates**

```bash
git add README.md docs/plans/2026-02-18-admin-bulk-provisioning-and-org-usage-design.md
git commit -m "docs: document admin provisioning and usage reporting flow"
```

**Step 5: Open code review request**

Use `@superpowers/requesting-code-review` before merge.

## Implementation Notes

- Apply `@superpowers/test-driven-development` for every backend endpoint/service change.
- Apply `@superpowers/verification-before-completion` before claiming done.
- Keep changes DRY/YAGNI: no multi-org membership tables in this scope.
- Do not store plaintext passwords in DB/logs.
