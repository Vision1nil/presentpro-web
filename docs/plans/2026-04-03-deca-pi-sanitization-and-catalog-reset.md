# DECA PI Sanitization And Catalog Reset Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Ensure generated DECA roleplays never emit copyrighted DECA-derived PI wording unless the PI was explicitly entered by the user, and add an admin-only delete-all action for generated DECA catalog scenarios without changing the user-facing generation flow.

**Architecture:** Keep both the admin DECA catalog generator and the user DECA scenario generator on the existing shared backend runtime in `backend/src/services/aiScenarioGeneration.ts`. Add a source-aware PI sanitization pass that preserves user-requested PI strings exactly while blocking exact or near-exact DECA-derived PI wording from internal examples and model output, then add a separate admin-only destructive endpoint that clears `generated_deca_catalog` rows while preserving batch history tables.

**Tech Stack:** TypeScript, Express, Zod, Supabase admin client, Jest, Next.js App Router, React 19, `tsx --test`

---

### Task 1: Lock The DECA PI Sanitization Contract With Failing Tests

**Files:**
- Modify: `backend/src/services/__tests__/aiScenarioGenerationRuntime.test.ts`
- Modify: `backend/src/services/__tests__/aiScenarioGeneration.test.ts`
- Test: `backend/src/services/__tests__/aiScenarioGenerationRuntime.test.ts`
- Test: `backend/src/services/__tests__/aiScenarioGeneration.test.ts`

**Step 1: Write the failing runtime test for “user PI stays exact”**

Add a test that generates a DECA scenario with:
- `requestedPerformanceIndicators: ['Assess company learning needs.']`
- internal/hinted/model PI values that also contain `'Assess company learning needs.'`

Expected assertion:

```ts
expect(scenario.performanceIndicators[0]).toBe('Assess company learning needs.');
expect(scenario.performanceIndicators.filter((value) => value === 'Assess company learning needs.')).toHaveLength(1);
```

**Step 2: Write the failing runtime test for “derived PI copy is blocked”**

Add a test that generates a DECA scenario with no user-requested PIs and model output that repeats protected DECA-style PI wording from the selected example.

Expected assertion:

```ts
expect(scenario.performanceIndicators).not.toContain('Assess company learning needs.');
expect(scenario.performanceIndicators).toHaveLength(5);
expect(scenario.performanceIndicators.every(Boolean)).toBe(true);
```

**Step 3: Write the failing prompt test for the new contract wording**

Extend the DECA prompt test to assert the prompt explicitly tells the model:
- user-requested PIs may remain exact
- example-derived or official PI wording must not be copied verbatim

Expected assertion:

```ts
expect(prompt.userPrompt).toContain('Never reproduce official or example-derived performance indicator wording verbatim unless it appears in the requested PI block.');
```

**Step 4: Run the focused backend tests to verify they fail for the right reason**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- --runTestsByPath src/services/__tests__/aiScenarioGenerationRuntime.test.ts src/services/__tests__/aiScenarioGeneration.test.ts --runInBand
```

Expected: `FAIL` because the current shared runtime still allows DECA-derived PI text to flow through unchanged.

**Step 5: Commit the red test state**

```bash
git add backend/src/services/__tests__/aiScenarioGenerationRuntime.test.ts backend/src/services/__tests__/aiScenarioGeneration.test.ts
git commit -m "test: lock deca pi sanitization contract"
```

### Task 2: Implement Source-Aware PI Sanitization In The Shared Runtime

**Files:**
- Modify: `backend/src/services/aiScenarioGeneration.ts`
- Modify: `backend/src/prompts/aiScenarios/deca.ts`
- Test: `backend/src/services/__tests__/aiScenarioGenerationRuntime.test.ts`
- Test: `backend/src/services/__tests__/aiScenarioGeneration.test.ts`

**Step 1: Add a pure helper that separates requested vs derived PI handling**

In `backend/src/services/aiScenarioGeneration.ts`, add a small pure helper with a shape like:

```ts
function sanitizeDerivedDecaPerformanceIndicators(params: {
  requested: string[];
  model: string[];
  hinted: string[];
}): string[] {
  return [];
}
```

Requirements:
- `requested` stays verbatim
- only `model` and `hinted` are treated as protected candidates
- exactly 5 final PIs still come back after backfill

**Step 2: Implement protected-wording avoidance using normalized comparison**

Use a normalization helper for comparisons only:

```ts
function normalizeComparablePi(value: string): string {
  return value.toLowerCase().replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
}
```

Implementation rules:
- build a protected pool from `hinted` plus any non-user DECA-derived candidates
- reject exact normalized matches from derived candidates
- reject near-duplicates when token overlap is clearly the same phrase
- keep non-colliding derived candidates in priority order
- backfill remaining slots from existing non-colliding fallbacks

Important: do not mutate or rewrite `requested` strings.

**Step 3: Wire the helper into final DECA PI composition**

Replace the current flatten-and-merge behavior so the final DECA path effectively does:

```ts
const performanceIndicators = ensureDecaPerformanceIndicators(
  sanitizeDerivedDecaPerformanceIndicators({
    requested: request.requestedPerformanceIndicators ?? [],
    model: normalizedPerformanceIndicators,
    hinted: hintedPerformanceIndicators,
  })
);
```

Keep the current frontend and API request shape unchanged.

**Step 4: Tighten the DECA prompt without changing request or response shape**

In `backend/src/prompts/aiScenarios/deca.ts`, add one requirement line near the PI instructions:

```ts
'- Never reproduce official or example-derived performance indicator wording verbatim unless it appears in the requested PI block.',
```

Do not change any user-visible wizard fields or payload contract.

**Step 5: Run the focused backend tests to verify they pass**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- --runTestsByPath src/services/__tests__/aiScenarioGenerationRuntime.test.ts src/services/__tests__/aiScenarioGeneration.test.ts --runInBand
```

Expected: `PASS`

**Step 6: Commit the shared-runtime PI fix**

```bash
git add backend/src/services/aiScenarioGeneration.ts backend/src/prompts/aiScenarios/deca.ts backend/src/services/__tests__/aiScenarioGenerationRuntime.test.ts backend/src/services/__tests__/aiScenarioGeneration.test.ts
git commit -m "fix: sanitize derived deca performance indicators"
```

### Task 3: Lock The Admin Delete-All Contract With Failing Tests

**Files:**
- Modify: `backend/src/routes/__tests__/adminDecaCatalog.test.ts`
- Modify: `backend/src/services/__tests__/decaCatalogGeneration.test.ts`
- Test: `backend/src/routes/__tests__/adminDecaCatalog.test.ts`
- Test: `backend/src/services/__tests__/decaCatalogGeneration.test.ts`

**Step 1: Write the failing service test for deleting all generated catalog scenarios**

Add a store-level service test that expects a new delete helper to remove only `generated_deca_catalog` rows and return a count.

Example assertion:

```ts
await expect(deleteAllDecaCatalogScenarios({ store })).resolves.toEqual({ deletedCount: 14 });
expect(store.deleteAllCatalogScenarios).toHaveBeenCalledTimes(1);
```

**Step 2: Write the failing admin route test**

Add a route test for:

```http
DELETE /v1/admin/deca-catalog/scenarios
```

Expected assertions:

```ts
expect(res.status).toBe(200);
expect(res.body).toEqual({ deletedCount: 14 });
```

Also add a non-admin `403` test for the same endpoint.

**Step 3: Run the focused backend tests to verify they fail**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- --runTestsByPath src/routes/__tests__/adminDecaCatalog.test.ts src/services/__tests__/decaCatalogGeneration.test.ts --runInBand
```

Expected: `FAIL` because the delete service and route do not exist yet.

**Step 4: Commit the red admin-delete tests**

```bash
git add backend/src/routes/__tests__/adminDecaCatalog.test.ts backend/src/services/__tests__/decaCatalogGeneration.test.ts
git commit -m "test: add admin deca catalog delete contract"
```

### Task 4: Implement The Admin Delete-All Backend Endpoint

**Files:**
- Modify: `backend/src/services/decaCatalogGeneration.ts`
- Modify: `backend/src/routes/admin.ts`
- Test: `backend/src/routes/__tests__/adminDecaCatalog.test.ts`
- Test: `backend/src/services/__tests__/decaCatalogGeneration.test.ts`

**Step 1: Extend the store contract with a delete-all method**

Add a store method in `backend/src/services/decaCatalogGeneration.ts`:

```ts
deleteAllCatalogScenarios?(): Promise<{ deletedCount: number }>;
```

Default store implementation should:
- delete from `generated_deca_catalog`
- return the number of deleted rows
- not touch `generated_deca_catalog_batches`
- not touch `generated_deca_catalog_batch_events`

**Step 2: Add a small exported service function**

Create an exported helper with a minimal shape like:

```ts
export async function deleteAllDecaCatalogScenarios(
  dependencies: DecaCatalogGenerationDependencies = {}
): Promise<{ deletedCount: number }> {
  // platform-admin route will call this
}
```

It should fail closed if the default store is unavailable.

**Step 3: Add the admin route**

In `backend/src/routes/admin.ts`, add:

```ts
adminRouter.delete('/deca-catalog/scenarios', authMiddleware, requirePlatformAdmin, defaultLimiter, async (_req, res, next) => {
  // call deleteAllDecaCatalogScenarios()
});
```

Response contract:

```ts
res.json({ deletedCount });
```

**Step 4: Run the focused backend tests to verify they pass**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- --runTestsByPath src/routes/__tests__/adminDecaCatalog.test.ts src/services/__tests__/decaCatalogGeneration.test.ts --runInBand
```

Expected: `PASS`

**Step 5: Commit the admin backend deletion work**

```bash
git add backend/src/services/decaCatalogGeneration.ts backend/src/routes/admin.ts backend/src/routes/__tests__/adminDecaCatalog.test.ts backend/src/services/__tests__/decaCatalogGeneration.test.ts
git commit -m "feat: add admin deca catalog delete-all endpoint"
```

### Task 5: Add The Admin Dashboard Delete-All Control Without Changing User DECA Flow

**Files:**
- Modify: `frontend/src/lib/types/adminDecaCatalog.ts`
- Modify: `frontend/src/lib/services/api.ts`
- Modify: `frontend/src/app/app/admin/AdminClient.tsx`
- Modify: `frontend/src/app/app/admin/admin.module.css`
- Create: `frontend/src/lib/__tests__/adminDecaCatalogDeleteSource.test.ts`
- Test: `frontend/src/lib/__tests__/adminDecaCatalogDeleteSource.test.ts`

**Step 1: Add the frontend response type and API client**

In `frontend/src/lib/types/adminDecaCatalog.ts`, add:

```ts
export interface AdminDecaCatalogDeleteAllResponse {
  deletedCount: number;
}
```

In `frontend/src/lib/services/api.ts`, add:

```ts
export async function deleteAllAdminDecaCatalogScenarios(): Promise<AdminDecaCatalogDeleteAllResponse> {
  // DELETE /v1/admin/deca-catalog/scenarios
}
```

**Step 2: Write a source-level frontend test before the UI change**

Create `frontend/src/lib/__tests__/adminDecaCatalogDeleteSource.test.ts` that reads the source files and asserts:
- the new API client exists
- `AdminClient.tsx` references it
- the button label includes `Delete All`

Example assertion:

```ts
assert.match(apiSource, /export async function deleteAllAdminDecaCatalogScenarios/);
assert.match(adminClientSource, /Delete All/);
```

**Step 3: Run the frontend source test to verify it fails**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npx tsx --test src/lib/__tests__/adminDecaCatalogDeleteSource.test.ts
```

Expected: `FAIL` because the delete API client and UI wiring do not exist yet.

**Step 4: Implement the admin-only delete control**

In `frontend/src/app/app/admin/AdminClient.tsx`:
- add local pending/error/status state for deletion
- add a confirmation gate using `window.confirm`
- call `deleteAllAdminDecaCatalogScenarios()`
- refresh `getAdminDecaCatalogSummary()` after success
- leave the user DECA wizard and user DECA API request shape untouched

Suggested UI copy:

```tsx
<button type="button">Delete All Roleplays</button>
```

Success state example:

```ts
setCatalogSummaryStatus(`Deleted ${response.deletedCount} generated DECA roleplays.`);
```

**Step 5: Run the frontend source test to verify it passes**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npx tsx --test src/lib/__tests__/adminDecaCatalogDeleteSource.test.ts
```

Expected: `PASS`

**Step 6: Commit the admin UI wiring**

```bash
git add frontend/src/lib/types/adminDecaCatalog.ts frontend/src/lib/services/api.ts frontend/src/app/app/admin/AdminClient.tsx frontend/src/app/app/admin/admin.module.css frontend/src/lib/__tests__/adminDecaCatalogDeleteSource.test.ts
git commit -m "feat: add admin deca catalog delete-all control"
```

### Task 6: Full Verification And Completion Review

**Files:**
- Review: `docs/engineering/ENGINEERING_PUSHBACK_AND_REVIEW_STANDARD.md`
- Test: `backend/src/services/__tests__/aiScenarioGenerationRuntime.test.ts`
- Test: `backend/src/services/__tests__/aiScenarioGeneration.test.ts`
- Test: `backend/src/routes/__tests__/adminDecaCatalog.test.ts`
- Test: `backend/src/services/__tests__/decaCatalogGeneration.test.ts`
- Test: `frontend/src/lib/__tests__/adminDecaCatalogDeleteSource.test.ts`

**Step 1: Run the full focused backend verification set**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm test -- --runTestsByPath src/services/__tests__/aiScenarioGenerationRuntime.test.ts src/services/__tests__/aiScenarioGeneration.test.ts src/routes/__tests__/adminDecaCatalog.test.ts src/services/__tests__/decaCatalogGeneration.test.ts --runInBand
```

Expected: `PASS`

**Step 2: Run the frontend source verification**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/frontend && npx tsx --test src/lib/__tests__/adminDecaCatalogDeleteSource.test.ts
```

Expected: `PASS`

**Step 3: Run lightweight type/build safety checks**

Run:

```bash
cd /Users/harshit/coding/presentpro-web/backend && npm run build
cd /Users/harshit/coding/presentpro-web/frontend && npm run lint
```

Expected:
- backend TypeScript build passes
- frontend lint passes

**Step 4: Do the manual verification pass**

Check these exact behaviors:
1. In the user DECA generator, the request flow and fields look unchanged.
2. A user-entered PI string is returned exactly as entered.
3. A generated DECA scenario without user-entered PIs does not show copied official/example PI wording.
4. The admin DECA Catalog tab can delete both published and unpublished generated catalog scenarios.
5. Batch history and batch progress endpoints still load after deletion.

**Step 5: Review against the engineering completion checklist**

Open and complete:

```text
docs/engineering/ENGINEERING_PUSHBACK_AND_REVIEW_STANDARD.md
```

Record:
- commands run
- test scope
- manual checks completed
- residual risk: prompt guidance reduces copy risk, backend sanitization enforces the no-copy contract for derived PIs, but output quality should still be spot-checked across a few events after rollout

**Step 6: Commit the final verified state**

```bash
git add backend/src/services/aiScenarioGeneration.ts backend/src/prompts/aiScenarios/deca.ts backend/src/services/__tests__/aiScenarioGenerationRuntime.test.ts backend/src/services/__tests__/aiScenarioGeneration.test.ts backend/src/services/decaCatalogGeneration.ts backend/src/routes/admin.ts backend/src/routes/__tests__/adminDecaCatalog.test.ts backend/src/services/__tests__/decaCatalogGeneration.test.ts frontend/src/lib/types/adminDecaCatalog.ts frontend/src/lib/services/api.ts frontend/src/app/app/admin/AdminClient.tsx frontend/src/app/app/admin/admin.module.css frontend/src/lib/__tests__/adminDecaCatalogDeleteSource.test.ts
git commit -m "fix: sanitize deca pi output and add catalog reset"
```
