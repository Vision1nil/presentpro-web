# Admin Bulk Provisioning + Organization Usage Dashboard Design

Date: 2026-02-18
Status: Validated (design only; no implementation in this doc)

## 1. Objective

Add a platform-admin-only workflow to:
- Bulk create student accounts from CSV.
- Assign all imported users to a free-text organization label (example: `Eastlake DECA`) stored directly on profiles.
- Set imported users to active base tier with monthly limits enforced.
- Provide an admin usage dashboard with date-range aggregation and estimated provider/storage costs.
- Ensure imported students can sign in immediately (no additional signup flow).

## 2. Confirmed Product Decisions

- Organization model: single-org only, stored on `profiles.organization` (text).
- Admin route: new protected frontend route at `/app/admin`.
- Admin identity: reuse `profiles.role`, admin role value is `platform_admin`.
- Admin assignment: manual only via Supabase SQL/dashboard (no self-assignment endpoint).
- Import file type: CSV only.
- Existing email on import: fail that row and continue processing other rows.
- Imported users entitlement: active `base_monthly` until manually changed.
- Import schema includes: `first_name,last_name,email,password,date_of_birth`.
- Password policy: provided by import file, no forced first-login reset.
- Cost panel mode: estimated costs.
- Date filter: date range picker; backend aggregation uses UTC.
- Storage charge formula: include all sessions in range.

## 3. Data Model Changes

### 3.1 `profiles` table

Add:
- `organization text null`

Role values in existing `profiles.role`:
- `user` (default)
- `platform_admin` (manual assignment only)

### 3.2 New `usage_cost_events` table

Append-only ledger for cost estimation events.

Suggested columns:
- `id uuid primary key default gen_random_uuid()`
- `user_id uuid not null references auth.users(id) on delete cascade`
- `organization text null`
- `source text not null` (example: `assemblyai_prerecorded`, `assemblyai_streaming`, `gemini_coach`, `gemini_coach_chat`, `gemini_transcribe_fallback`)
- `model text null`
- `input_tokens integer null default 0`
- `output_tokens integer null default 0`
- `audio_input_tokens integer null default 0`
- `estimated_cost_usd numeric(12,6) not null`
- `meta jsonb not null default '{}'::jsonb`
- `occurred_at timestamptz not null default now()`
- `created_at timestamptz not null default now()`

Indexes:
- `(occurred_at)`
- `(organization, occurred_at)`
- `(user_id, occurred_at)`
- `(source, occurred_at)`

RLS:
- Enabled.
- No authenticated direct access policies (admin backend client only).

## 4. Security Model

### 4.1 Route-level enforcement

All admin APIs must require:
1. `authMiddleware` (JWT validation)
2. `requirePlatformAdmin` middleware (checks `profiles.role === 'platform_admin'` for authenticated user id)

Failure behavior:
- Non-admin callers receive `403` and cannot view or mutate admin data.

### 4.2 Frontend route gating

- `/app/admin` is not just hidden in UI; it must be blocked in middleware for non-admin users.
- Non-admin users attempting direct navigation are redirected out of admin area.

### 4.3 Password handling

- CSV password accepted only for account creation call path.
- Never persist plaintext passwords in app tables.
- Never log password fields.
- Row-level error payloads must redact secrets.

## 5. Admin API Design

### 5.1 `POST /v1/admin/import-users`

Purpose:
- Bulk create users from CSV rows and provision base access.

Request shape:
- `organization: string`
- `rows: Array<{ first_name: string; last_name: string; email: string; password: string; date_of_birth: string }>`

Behavior per row:
1. Validate required fields.
2. Fail row if email already exists.
3. Create auth user via Supabase Auth admin API (`auth.admin.createUser`) with `email_confirm: true` so no second account-creation step is required.
4. Include `first_name`, `last_name`, and `date_of_birth` in user metadata and ensure profile row has names, `date_of_birth`, and `organization`.
5. Upsert `billing_entitlements` to:
   - `plan_code = 'base_monthly'`
   - `access_level = 'base'`
   - `billing_status = 'active'`
   - `interval = 'month'`
6. Continue regardless of other row failures.
7. Return created identifiers needed for tracing (`auth_user_id` / `profile_id` = same UUID, plus entitlement row status) in per-row results.

Response shape:
- Summary counts (`processed`, `created`, `failed`).
- Per-row result list with `status`, `email`, optional `user_id`, and error code/message.

Base plan limits remain the existing `base_monthly` values (no custom contract override in v1):
- `minutes: 500/month`
- `sessions: 75/month`
- `chatMessagesMonthlyTotal: 500/month`
- `chatMessagesPerSession: 10`
- `improvementPlansPerWeek: 1`
- `improvementAnalysisRefreshesPerDay: 1`

### 5.2 `GET /v1/admin/usage-summary`

Query params:
- `from` (ISO date)
- `to` (ISO date)
- optional `organization`

Response includes:
- Range metadata (UTC)
- Organization totals
- Per-user breakdown
- Cost category totals:
  - `assemblyai_estimated_usd`
  - `gemini_estimated_usd`
  - `storage_charge_usd`
  - `total_estimated_usd`
- Usage totals:
  - `total_session_minutes`
  - optional `total_video_bytes` if available

## 6. Cost Estimation Rules

### 6.1 Gemini (USD per 1M tokens, hard-coded constants)

- `gemini-2.0-flash`: input `0.10`, output `0.40`
- `gemini-2.5-flash-lite`: text input `0.10`, audio input `0.30`, output `0.40`
- `gemini-3-flash-preview`: input `0.50`, output `3.00`

Formula per event:
- `estimated = (input_tokens / 1_000_000 * input_rate) + (audio_input_tokens / 1_000_000 * audio_input_rate_if_applicable) + (output_tokens / 1_000_000 * output_rate)`

### 6.2 AssemblyAI

Use existing duration-based estimate patterns and persist results into `usage_cost_events`.

### 6.3 Storage charge (custom business formula)

For selected date range:
- `storage_charge_usd = (total_session_minutes / 500) * 0.40`

Notes:
- This uses all sessions in range (as confirmed), not only successful video uploads.
- Supabase DB cost is excluded from dashboard calculations.

## 7. Event Write Points

Persist `usage_cost_events` at these call sites:
- `transcribe` route for prerecorded AssemblyAI path.
- `sessions transcript-finalize` for streaming AssemblyAI estimate events.
- Gemini model invocations in coach/coach-chat/fallback transcription flows where token usage metadata is available.

If token metadata is unexpectedly missing:
- Write event with zero tokens and `meta.fallback_estimate = true` if a fallback estimate is used.

## 8. Frontend `/app/admin` UX (V1)

Tabs:
1. Import Users
- CSV upload.
- Organization text input.
- Preview + submit.
- Result table with row status and errors.

2. Usage & Costs
- Date range picker.
- Optional organization filter.
- KPI cards (minutes, AssemblyAI est, Gemini est, storage charge, total est).
- Per-user breakdown table.

Access:
- Render only for platform admins.
- Non-admin users redirected by middleware.

## 9. Validation and Error Handling

Import validation:
- Email format, non-empty names, password length constraints.
- Duplicate within CSV detected before processing (optional but recommended).

Error model:
- Use stable error codes (example: `invalid_email`, `duplicate_email`, `create_user_failed`, `entitlement_upsert_failed`).
- Keep client-facing messages generic and safe.

Observability:
- Structured logs for import job summary and usage-summary query timings.
- Never include password values in logs.

## 10. Testing Plan

Backend tests:
- `requirePlatformAdmin` authorization pass/fail.
- Import endpoint:
  - non-admin denied
  - mixed success/failure row continuation
  - duplicate email row failure
  - entitlement upsert correctness
- Usage summary endpoint:
  - date-range filtering
  - org filter behavior
  - storage formula correctness
  - aggregation totals consistency

Frontend checks:
- `/app/admin` route guard behavior.
- Import result rendering with partial failures.
- Date-range query and totals rendering.

## 11. Rollout Plan

1. Ship migration for `profiles.organization` + new `usage_cost_events`.
2. Ship admin middleware + backend admin routes.
3. Ship `/app/admin` frontend route and UI.
4. Manually set your profile role to `platform_admin` in Supabase.
5. Run pilot import with a small CSV before full chapter import.

## 12. Non-Goals (V1)

- Multi-organization membership model.
- Automated first-login password reset.
- Supabase DB billing attribution.
- XLSX ingestion.
