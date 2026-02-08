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
