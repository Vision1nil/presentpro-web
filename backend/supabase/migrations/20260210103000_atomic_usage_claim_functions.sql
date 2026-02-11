-- =============================================================================
-- Atomic usage reservation functions for billing and feature limits
-- =============================================================================

create or replace function public.try_reserve_monthly_usage(
  p_user_id uuid,
  p_minutes_delta integer,
  p_sessions_delta integer,
  p_minutes_limit integer,
  p_sessions_limit integer,
  p_period_start date default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_period_start date;
begin
  if p_user_id is null then
    raise exception 'p_user_id is required';
  end if;
  if p_minutes_delta is null or p_minutes_delta < 0 then
    raise exception 'p_minutes_delta must be >= 0';
  end if;
  if p_sessions_delta is null or p_sessions_delta < 0 then
    raise exception 'p_sessions_delta must be >= 0';
  end if;
  if p_minutes_limit is null or p_minutes_limit < 0 then
    raise exception 'p_minutes_limit must be >= 0';
  end if;
  if p_sessions_limit is null or p_sessions_limit < 0 then
    raise exception 'p_sessions_limit must be >= 0';
  end if;

  v_period_start := coalesce(p_period_start, date_trunc('month', timezone('utc', now()))::date);

  insert into public.billing_usage_monthly (user_id, period_start)
  values (p_user_id, v_period_start)
  on conflict (user_id, period_start) do nothing;

  update public.billing_usage_monthly
  set
    minutes_used = minutes_used + p_minutes_delta,
    sessions_used = sessions_used + p_sessions_delta,
    updated_at = now()
  where user_id = p_user_id
    and period_start = v_period_start
    and minutes_used + p_minutes_delta <= p_minutes_limit
    and sessions_used + p_sessions_delta <= p_sessions_limit;

  return found;
end;
$$;

create or replace function public.release_monthly_usage_reservation(
  p_user_id uuid,
  p_minutes_delta integer,
  p_sessions_delta integer,
  p_period_start date default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_period_start date;
begin
  if p_user_id is null then
    raise exception 'p_user_id is required';
  end if;
  if p_minutes_delta is null or p_minutes_delta < 0 then
    raise exception 'p_minutes_delta must be >= 0';
  end if;
  if p_sessions_delta is null or p_sessions_delta < 0 then
    raise exception 'p_sessions_delta must be >= 0';
  end if;

  v_period_start := coalesce(p_period_start, date_trunc('month', timezone('utc', now()))::date);

  update public.billing_usage_monthly
  set
    minutes_used = greatest(0, minutes_used - p_minutes_delta),
    sessions_used = greatest(0, sessions_used - p_sessions_delta),
    updated_at = now()
  where user_id = p_user_id
    and period_start = v_period_start;
end;
$$;

create or replace function public.try_consume_feature_usage(
  p_user_id uuid,
  p_feature_key text,
  p_period_type text,
  p_limit integer,
  p_amount integer default 1,
  p_period_start date default null
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today_utc date;
  v_period_start date;
begin
  if p_user_id is null then
    raise exception 'p_user_id is required';
  end if;
  if p_feature_key is null or length(trim(p_feature_key)) = 0 then
    raise exception 'p_feature_key is required';
  end if;
  if p_period_type not in ('day', 'week') then
    raise exception 'p_period_type must be day or week';
  end if;
  if p_limit is null then
    raise exception 'p_limit is required';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'p_amount must be > 0';
  end if;
  if p_limit < p_amount then
    return false;
  end if;

  if p_period_start is not null then
    v_period_start := p_period_start;
  else
    v_today_utc := timezone('utc', now())::date;
    if p_period_type = 'day' then
      v_period_start := v_today_utc;
    else
      v_period_start := v_today_utc - (extract(isodow from v_today_utc)::integer - 1);
    end if;
  end if;

  insert into public.billing_feature_usage (user_id, feature_key, period_type, period_start, usage_count)
  values (p_user_id, p_feature_key, p_period_type, v_period_start, 0)
  on conflict (user_id, feature_key, period_type, period_start) do nothing;

  update public.billing_feature_usage
  set
    usage_count = usage_count + p_amount,
    updated_at = now()
  where user_id = p_user_id
    and feature_key = p_feature_key
    and period_type = p_period_type
    and period_start = v_period_start
    and usage_count + p_amount <= p_limit;

  return found;
end;
$$;

create or replace function public.release_feature_usage(
  p_user_id uuid,
  p_feature_key text,
  p_period_type text,
  p_amount integer default 1,
  p_period_start date default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today_utc date;
  v_period_start date;
begin
  if p_user_id is null then
    raise exception 'p_user_id is required';
  end if;
  if p_feature_key is null or length(trim(p_feature_key)) = 0 then
    raise exception 'p_feature_key is required';
  end if;
  if p_period_type not in ('day', 'week') then
    raise exception 'p_period_type must be day or week';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'p_amount must be > 0';
  end if;

  if p_period_start is not null then
    v_period_start := p_period_start;
  else
    v_today_utc := timezone('utc', now())::date;
    if p_period_type = 'day' then
      v_period_start := v_today_utc;
    else
      v_period_start := v_today_utc - (extract(isodow from v_today_utc)::integer - 1);
    end if;
  end if;

  update public.billing_feature_usage
  set
    usage_count = greatest(0, usage_count - p_amount),
    updated_at = now()
  where user_id = p_user_id
    and feature_key = p_feature_key
    and period_type = p_period_type
    and period_start = v_period_start;
end;
$$;

drop function if exists public.try_reserve_monthly_usage(uuid, integer, integer, integer, integer);
drop function if exists public.release_monthly_usage_reservation(uuid, integer, integer);
drop function if exists public.try_consume_feature_usage(uuid, text, text, integer, integer);
drop function if exists public.release_feature_usage(uuid, text, text, integer);

revoke all on function public.try_reserve_monthly_usage(uuid, integer, integer, integer, integer, date) from public;
revoke all on function public.release_monthly_usage_reservation(uuid, integer, integer, date) from public;
revoke all on function public.try_consume_feature_usage(uuid, text, text, integer, integer, date) from public;
revoke all on function public.release_feature_usage(uuid, text, text, integer, date) from public;

grant execute on function public.try_reserve_monthly_usage(uuid, integer, integer, integer, integer, date) to service_role;
grant execute on function public.release_monthly_usage_reservation(uuid, integer, integer, date) to service_role;
grant execute on function public.try_consume_feature_usage(uuid, text, text, integer, integer, date) to service_role;
grant execute on function public.release_feature_usage(uuid, text, text, integer, date) to service_role;
