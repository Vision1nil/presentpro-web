-- =============================================================================
-- Usage limits support + explicit billing write-deny hardening
-- =============================================================================

-- 1) Feature-scoped usage counters for daily/weekly plan limits.
create table if not exists public.billing_feature_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  feature_key text not null,
  period_type text not null check (period_type in ('day', 'week')),
  period_start date not null,
  usage_count integer not null default 0,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, feature_key, period_type, period_start)
);

create index if not exists billing_feature_usage_lookup_idx
  on public.billing_feature_usage (user_id, feature_key, period_type, period_start);

alter table public.billing_feature_usage enable row level security;

-- Backend-managed table: no direct authenticated access.
drop policy if exists "billing_feature_usage_no_direct_access" on public.billing_feature_usage;
create policy "billing_feature_usage_no_direct_access"
on public.billing_feature_usage for all to authenticated
using (false)
with check (false);

-- 2) Explicit write-deny policies for billing tables that users may read.
-- This removes reliance on absence of permissive write policies.
drop policy if exists "billing_entitlements_write_deny_authenticated" on public.billing_entitlements;
create policy "billing_entitlements_write_deny_authenticated"
on public.billing_entitlements for all to authenticated
using (false)
with check (false);

drop policy if exists "billing_usage_monthly_write_deny_authenticated" on public.billing_usage_monthly;
create policy "billing_usage_monthly_write_deny_authenticated"
on public.billing_usage_monthly for all to authenticated
using (false)
with check (false);

-- 3) Explicitly revoke direct writes from authenticated role.
revoke insert, update, delete on public.billing_entitlements from authenticated;
revoke insert, update, delete on public.billing_usage_monthly from authenticated;
revoke insert, update, delete on public.billing_feature_usage from authenticated;

-- Keep explicit read grants for end-user status pages (with RLS select policies).
grant select on public.billing_entitlements to authenticated;
grant select on public.billing_usage_monthly to authenticated;
