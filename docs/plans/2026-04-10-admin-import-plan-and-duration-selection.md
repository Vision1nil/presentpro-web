# Admin Import: Plan and Duration Selection

Date: 2026-04-10
Status: Design

## 1. Objective

Extend the existing admin bulk user import feature to allow platform admins to:
- Select which plan to assign to imported users (base, premium, lifetime)
- Specify how long the plan should be active (duration in months or no expiration for lifetime)

## 2. Current State

The admin import feature (`POST /v1/admin/import-users`) currently:
- Hardcodes `plan_code = 'base_monthly'` for all imported users
- Sets `billing_status = 'active'` and `interval = 'month'`
- Does not set `current_period_start` or `current_period_end` (no expiration)
- Frontend has no plan or duration selection UI

The `billing_entitlements` table already has:
- `current_period_start` and `current_period_end` columns (for expiration)
- `plan_code` column
- All necessary infrastructure for plan provisioning

## 3. Confirmed Product Decisions

- Plan options: `base_monthly`, `premium_monthly`
- Duration input: number of months (required)
- Default behavior: if not specified, use current behavior (base_monthly, no expiration)
- Validation: duration must be positive integer, max 120 months (10 years)
- Admin-only: requires `platform_admin` role (existing enforcement)

## 4. Implementation Changes

### 4.1 Backend (`backend/src/routes/admin.ts`)

**Schema Changes:**

Update `ImportUsersRequestSchema` to include optional plan and duration:

```typescript
const ImportUsersRequestSchema = z.object({
  organization: z.string().min(1),
  rows: z.array(ImportUserRowSchema).min(1),
  plan: z.enum(['base_monthly', 'premium_monthly']).optional(),
  durationMonths: z.number().int().min(1).max(120).optional(),
});
```

**Handler Changes:**

Update `importUsersHandler` (lines 247-253) to:

1. Extract `plan` and `durationMonths` from request (default to `base_monthly` if not specified)
2. Map plan to access_level:
   - `base_monthly` → `access_level = 'base'`
   - `premium_monthly` → `access_level = 'premium'`
3. Calculate period dates:
   - `current_period_start = now()`
   - If `durationMonths` provided: `current_period_end = now() + durationMonths months`
   - Otherwise: `current_period_end = null` (no expiration, maintain current behavior)
4. Set `interval = 'month'` for all plans

**Date Calculation Helper:**

```typescript
function calculatePeriodEnd(months: number): string {
  const date = new Date();
  date.setMonth(date.getMonth() + months);
  return date.toISOString();
}
```

### 4.2 Frontend (`frontend/src/app/app/admin/AdminClient.tsx`)

**UI Changes:**

Add to the Import Users form (after organization field, before mode tabs):

```tsx
<div className={styles.field}>
  <label htmlFor="importPlan">Plan</label>
  <select
    id="importPlan"
    name="plan"
    defaultValue="base_monthly"
  >
    <option value="base_monthly">Base (Monthly)</option>
    <option value="premium_monthly">Premium (Monthly)</option>
  </select>
</div>

<div className={styles.field}>
  <label htmlFor="importDuration">Duration (months, leave empty for no expiration)</label>
  <input
    type="number"
    id="importDuration"
    name="durationMonths"
    min="1"
    max="120"
    placeholder="e.g., 6"
  />
</div>
```

**State Changes:**

Add state variables:
```typescript
const [importPlan, setImportPlan] = useState('base_monthly');
const [importDurationMonths, setImportDurationMonths] = useState('');
```

**API Call Changes:**

Update `handleImport` to pass plan and duration:
```typescript
const response = await importUsers({
  organization,
  rows,
  plan: importPlan,
  durationMonths: importDurationMonths ? Number(importDurationMonths) : undefined,
});
```

### 4.3 Type Updates (`frontend/src/lib/services/api.ts`)

Update `importUsers` function signature to accept optional plan and duration:

```typescript
export async function importUsers(data: {
  organization: string;
  rows: ImportUserRow[];
  plan?: 'base_monthly' | 'premium_monthly';
  durationMonths?: number;
}): Promise<ImportUsersResponse>
```

## 5. Validation Rules

- **Plan**: Must be one of `base_monthly`, `premium_monthly`
- **Duration**: If provided, must be integer between 1 and 120
- **Backend validation**: Zod schema enforces these rules
- **Frontend validation**: HTML5 constraints + JavaScript validation before API call

## 6. Testing Plan

**Backend Tests (`backend/src/routes/__tests__/admin.test.ts`):**

1. Test default behavior (no plan/duration specified) → uses `base_monthly`, no expiration
2. Test `base_monthly` with 6 month duration → sets correct `current_period_end`
3. Test `premium_monthly` with 12 month duration → sets correct `current_period_end` and `access_level`
4. Test invalid duration (0, 121) → 400 error
5. Test invalid plan → 400 error

**Frontend Manual Testing:**

1. Import with default settings (base, no duration)
2. Import with base + 6 months
3. Import with premium + 12 months
4. Verify imported users have correct entitlements in database

## 7. Rollout Plan

1. Update backend schema and handler
2. Update frontend UI and API call
3. Run backend tests
4. Manual testing in dev environment
5. Deploy to production
6. Test with small import batch

## 8. Non-Goals

- Per-user plan/duration (all users in batch get same plan/duration)
- Stripe integration for admin-provisioned plans (manual entitlement only)
- Plan expiration notifications
- Automatic plan renewal
- Custom contract limits
