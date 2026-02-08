create table if not exists public.billing_entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_customer_id text unique,
  stripe_subscription_id text unique,
  plan_code text not null default 'none',
  access_level text not null default 'none',
  billing_status text not null default 'inactive',
  interval text not null default 'none',
  cancel_at_period_end boolean not null default false,
  current_period_start timestamptz,
  current_period_end timestamptz,
  lifetime_granted_at timestamptz,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.billing_usage_monthly (
  user_id uuid not null references auth.users(id) on delete cascade,
  period_start date not null,
  minutes_used integer not null default 0,
  sessions_used integer not null default 0,
  chat_messages_used integer not null default 0,
  transcript_tokens_used integer not null default 0,
  storage_bytes_used bigint not null default 0,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  primary key (user_id, period_start)
);

create table if not exists public.billing_lifetime_claims (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_checkout_session_id text unique not null,
  granted_at timestamptz not null default now()
);

create table if not exists public.billing_webhook_events (
  stripe_event_id text primary key,
  event_type text not null,
  processed_at timestamptz not null default now()
);

alter table public.billing_entitlements enable row level security;
alter table public.billing_usage_monthly enable row level security;
alter table public.billing_lifetime_claims enable row level security;
alter table public.billing_webhook_events enable row level security;

drop policy if exists "billing_entitlements_select_own" on public.billing_entitlements;
create policy "billing_entitlements_select_own"
on public.billing_entitlements for select to authenticated
using (user_id = auth.uid());

drop policy if exists "billing_usage_monthly_select_own" on public.billing_usage_monthly;
create policy "billing_usage_monthly_select_own"
on public.billing_usage_monthly for select to authenticated
using (user_id = auth.uid());

-- Deny direct access to lifetime_claims (backend-only via admin client)
DROP POLICY IF EXISTS "billing_lifetime_claims_no_direct_access" ON public.billing_lifetime_claims;
CREATE POLICY "billing_lifetime_claims_no_direct_access"
ON public.billing_lifetime_claims FOR ALL TO authenticated
USING (false);

-- Intentionally no authenticated policies for:
-- - billing_webhook_events
-- Backend admin client writes/reads this table.
