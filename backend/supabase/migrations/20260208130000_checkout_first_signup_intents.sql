create table if not exists public.billing_signup_intents (
  stripe_checkout_session_id text primary key,
  email text,
  plan_code text not null,
  status text not null default 'pending',
  stripe_customer_id text,
  stripe_subscription_id text,
  paid_at timestamptz,
  consumed_at timestamptz,
  created_user_id uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists billing_signup_intents_email_status_idx
  on public.billing_signup_intents (email, status);

create table if not exists public.billing_lifetime_checkout_claims (
  stripe_checkout_session_id text primary key,
  email text,
  granted_at timestamptz not null default now()
);

alter table public.billing_signup_intents enable row level security;
alter table public.billing_lifetime_checkout_claims enable row level security;

drop policy if exists "billing_signup_intents_no_direct_access" on public.billing_signup_intents;
create policy "billing_signup_intents_no_direct_access"
on public.billing_signup_intents for all to authenticated
using (false);

drop policy if exists "billing_lifetime_checkout_claims_no_direct_access" on public.billing_lifetime_checkout_claims;
create policy "billing_lifetime_checkout_claims_no_direct_access"
on public.billing_lifetime_checkout_claims for all to authenticated
using (false);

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
  direct_claims integer;
  checkout_claims integer;
begin
  if p_max_claims is null or p_max_claims <= 0 then
    raise exception 'p_max_claims must be positive';
  end if;

  lock table public.billing_lifetime_claims in exclusive mode;
  lock table public.billing_lifetime_checkout_claims in exclusive mode;

  if exists (
    select 1
    from public.billing_lifetime_claims
    where user_id = p_user_id
  ) then
    return true;
  end if;

  select count(*) into direct_claims from public.billing_lifetime_claims;
  select count(*) into checkout_claims from public.billing_lifetime_checkout_claims;

  if (direct_claims + checkout_claims) >= p_max_claims then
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

create or replace function public.claim_lifetime_checkout_intent(
  p_stripe_checkout_session_id text,
  p_email text,
  p_max_claims integer
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  direct_claims integer;
  checkout_claims integer;
begin
  if p_max_claims is null or p_max_claims <= 0 then
    raise exception 'p_max_claims must be positive';
  end if;

  lock table public.billing_lifetime_claims in exclusive mode;
  lock table public.billing_lifetime_checkout_claims in exclusive mode;

  if exists (
    select 1
    from public.billing_lifetime_checkout_claims
    where stripe_checkout_session_id = p_stripe_checkout_session_id
  ) then
    return true;
  end if;

  select count(*) into direct_claims from public.billing_lifetime_claims;
  select count(*) into checkout_claims from public.billing_lifetime_checkout_claims;

  if (direct_claims + checkout_claims) >= p_max_claims then
    return false;
  end if;

  insert into public.billing_lifetime_checkout_claims (stripe_checkout_session_id, email)
  values (p_stripe_checkout_session_id, p_email);

  return true;
exception
  when unique_violation then
    return true;
end;
$$;

revoke all on function public.claim_lifetime_entitlement(uuid, text, integer) from public;
revoke all on function public.claim_lifetime_checkout_intent(text, text, integer) from public;
grant execute on function public.claim_lifetime_entitlement(uuid, text, integer) to service_role;
grant execute on function public.claim_lifetime_checkout_intent(text, text, integer) to service_role;
