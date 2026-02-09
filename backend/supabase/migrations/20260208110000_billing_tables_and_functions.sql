-- =============================================================================
-- Billing: All tables, RLS policies, and functions
-- Consolidates entitlements, usage, lifetime claims, signup intents, webhooks
-- =============================================================================

-- 1. Entitlements (one row per user)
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

-- 2. Monthly usage tracking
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

-- 3. Lifetime purchase claims (one per user, atomic capacity gating)
create table if not exists public.billing_lifetime_claims (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stripe_checkout_session_id text unique not null,
  granted_at timestamptz not null default now()
);

-- 4. Webhook event log (idempotency)
create table if not exists public.billing_webhook_events (
  stripe_event_id text primary key,
  event_type text not null,
  processed_at timestamptz not null default now()
);

-- 5. Signup intents (pre-checkout user data, provisioned by webhook)
create table if not exists public.billing_signup_intents (
  stripe_checkout_session_id text primary key,
  email text,
  plan_code text not null,
  status text not null default 'pending_checkout',
  stripe_customer_id text,
  stripe_subscription_id text,
  first_name text,
  last_name text,
  date_of_birth text,
  password_ciphertext text,
  password_iv text,
  signup_token_hash text,
  signup_token_expires_at timestamptz,
  paid_at timestamptz,
  consumed_at timestamptz,
  created_user_id uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists billing_signup_intents_email_status_idx
  on public.billing_signup_intents (email, status);

create index if not exists billing_signup_intents_signup_token_hash_idx
  on public.billing_signup_intents (signup_token_hash);

-- =============================================================================
-- RLS Policies
-- =============================================================================

alter table public.billing_entitlements enable row level security;
alter table public.billing_usage_monthly enable row level security;
alter table public.billing_lifetime_claims enable row level security;
alter table public.billing_webhook_events enable row level security;
alter table public.billing_signup_intents enable row level security;

-- Users can read their own entitlement
drop policy if exists "billing_entitlements_select_own" on public.billing_entitlements;
create policy "billing_entitlements_select_own"
on public.billing_entitlements for select to authenticated
using (user_id = auth.uid());

-- Users can read their own usage
drop policy if exists "billing_usage_monthly_select_own" on public.billing_usage_monthly;
create policy "billing_usage_monthly_select_own"
on public.billing_usage_monthly for select to authenticated
using (user_id = auth.uid());

-- Backend-only tables: deny all authenticated direct access
drop policy if exists "billing_lifetime_claims_no_direct_access" on public.billing_lifetime_claims;
create policy "billing_lifetime_claims_no_direct_access"
on public.billing_lifetime_claims for all to authenticated
using (false);

drop policy if exists "billing_signup_intents_no_direct_access" on public.billing_signup_intents;
create policy "billing_signup_intents_no_direct_access"
on public.billing_signup_intents for all to authenticated
using (false);

-- billing_webhook_events: no authenticated policies (backend admin client only)

-- =============================================================================
-- Functions
-- =============================================================================

-- Atomic lifetime claim: locks table, checks capacity, inserts claim
create or replace function public.claim_lifetime_entitlement(
  p_user_id uuid,
  p_stripe_checkout_session_id text,
  p_max_claims integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  current_claims integer;
begin
  if p_max_claims is null or p_max_claims <= 0 then
    raise exception 'p_max_claims must be positive';
  end if;

  lock table public.billing_lifetime_claims in exclusive mode;

  if exists (
    select 1
    from public.billing_lifetime_claims
    where user_id = p_user_id
  ) then
    return true;
  end if;

  select count(*) into current_claims from public.billing_lifetime_claims;
  if current_claims >= p_max_claims then
    return false;
  end if;

  insert into public.billing_lifetime_claims (user_id, stripe_checkout_session_id)
  values (p_user_id, p_stripe_checkout_session_id);

  return true;
exception
  when unique_violation then
    return true;
end;
$$;

revoke all on function public.claim_lifetime_entitlement(uuid, text, integer) from public;
grant execute on function public.claim_lifetime_entitlement(uuid, text, integer) to service_role;
