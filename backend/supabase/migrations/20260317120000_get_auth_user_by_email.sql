-- =============================================================================
-- Billing: O(1) lookup of auth user by email (replaces paginated listUsers)
-- Used by handleStartSignupCheckoutCompleted to detect existing users.
-- =============================================================================

create or replace function public.get_auth_user_by_email(p_email text)
returns table (
  id uuid,
  email text,
  email_confirmed_at timestamptz,
  confirmed_at timestamptz
)
language sql
security definer
set search_path = public
as $$
  select u.id, u.email::text, u.email_confirmed_at, u.confirmed_at
  from auth.users u
  where u.email = lower(trim(p_email))
  limit 1;
$$;

-- Callable by service role (backend admin client)
grant execute on function public.get_auth_user_by_email(text) to service_role;
