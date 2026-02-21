alter table public.profiles
  add column if not exists organization text;

create table if not exists public.usage_cost_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  organization text,
  source text not null,
  model text,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  audio_input_tokens integer not null default 0,
  estimated_cost_usd numeric(12,6) not null,
  meta jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists usage_cost_events_occurred_at_idx
  on public.usage_cost_events (occurred_at);
create index if not exists usage_cost_events_org_occurred_at_idx
  on public.usage_cost_events (organization, occurred_at);
create index if not exists usage_cost_events_user_occurred_at_idx
  on public.usage_cost_events (user_id, occurred_at);

alter table public.usage_cost_events enable row level security;

drop policy if exists "usage_cost_events_no_direct_access" on public.usage_cost_events;
create policy "usage_cost_events_no_direct_access"
on public.usage_cost_events for all to authenticated
using (false);

revoke all on public.usage_cost_events from authenticated;
