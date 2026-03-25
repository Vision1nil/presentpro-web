create table if not exists public.generated_deca_catalog_batches (
  id uuid primary key default gen_random_uuid(),
  created_by_user_id uuid not null references auth.users(id) on delete cascade,
  model_key text not null,
  requested_count_per_event integer not null check (requested_count_per_event > 0 and requested_count_per_event <= 50),
  selected_event_codes text[] not null,
  status text not null check (status in ('queued', 'running', 'completed', 'completed_partial', 'failed')),
  total_requested integer not null default 0,
  total_succeeded integer not null default 0,
  total_failed integer not null default 0,
  started_at timestamptz null,
  finished_at timestamptz null,
  last_heartbeat_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint generated_deca_catalog_batches_selected_event_codes_nonempty check (array_length(selected_event_codes, 1) > 0)
);

create table if not exists public.generated_deca_catalog_batch_events (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.generated_deca_catalog_batches(id) on delete cascade,
  event_code text not null,
  event_name text not null,
  cluster text not null,
  requested_count integer not null,
  succeeded_count integer not null default 0,
  failed_count integer not null default 0,
  status text not null check (status in ('queued', 'running', 'published', 'published_partial', 'failed')),
  started_at timestamptz null,
  finished_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (batch_id, event_code)
);

create table if not exists public.generated_deca_catalog (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.generated_deca_catalog_batches(id) on delete cascade,
  batch_event_id uuid not null references public.generated_deca_catalog_batch_events(id) on delete cascade,
  event_code text not null,
  event_name text not null,
  cluster text not null,
  source_topic text null,
  source_seed_title text null,
  source_seed_pdf_url text null,
  title text not null,
  payload jsonb not null,
  model_key text not null,
  is_published boolean not null default false,
  published_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint generated_deca_catalog_payload_object check (jsonb_typeof(payload) = 'object')
);

create index if not exists generated_deca_catalog_batches_created_by_created_idx
  on public.generated_deca_catalog_batches (created_by_user_id, created_at desc);

create index if not exists generated_deca_catalog_batch_events_batch_created_idx
  on public.generated_deca_catalog_batch_events (batch_id, created_at desc);

create index if not exists generated_deca_catalog_batch_lookup_idx
  on public.generated_deca_catalog (batch_id, created_at desc);

create index if not exists generated_deca_catalog_batch_event_lookup_idx
  on public.generated_deca_catalog (batch_event_id, created_at desc);

create index if not exists generated_deca_catalog_public_lookup_idx
  on public.generated_deca_catalog (event_code, is_published, created_at desc);

drop trigger if exists generated_deca_catalog_batches_set_updated_at on public.generated_deca_catalog_batches;
create trigger generated_deca_catalog_batches_set_updated_at
before update on public.generated_deca_catalog_batches
for each row execute function public.set_updated_at();

drop trigger if exists generated_deca_catalog_batch_events_set_updated_at on public.generated_deca_catalog_batch_events;
create trigger generated_deca_catalog_batch_events_set_updated_at
before update on public.generated_deca_catalog_batch_events
for each row execute function public.set_updated_at();

drop trigger if exists generated_deca_catalog_set_updated_at on public.generated_deca_catalog;
create trigger generated_deca_catalog_set_updated_at
before update on public.generated_deca_catalog
for each row execute function public.set_updated_at();

alter table public.generated_deca_catalog_batches enable row level security;
alter table public.generated_deca_catalog_batch_events enable row level security;
alter table public.generated_deca_catalog enable row level security;

drop policy if exists "generated_deca_catalog_batches_no_direct_access" on public.generated_deca_catalog_batches;
create policy "generated_deca_catalog_batches_no_direct_access"
on public.generated_deca_catalog_batches for all to authenticated
using (false);

drop policy if exists "generated_deca_catalog_batches_no_direct_access_anon" on public.generated_deca_catalog_batches;
create policy "generated_deca_catalog_batches_no_direct_access_anon"
on public.generated_deca_catalog_batches for all to anon
using (false);

drop policy if exists "generated_deca_catalog_batch_events_no_direct_access" on public.generated_deca_catalog_batch_events;
create policy "generated_deca_catalog_batch_events_no_direct_access"
on public.generated_deca_catalog_batch_events for all to authenticated
using (false);

drop policy if exists "generated_deca_catalog_batch_events_no_direct_access_anon" on public.generated_deca_catalog_batch_events;
create policy "generated_deca_catalog_batch_events_no_direct_access_anon"
on public.generated_deca_catalog_batch_events for all to anon
using (false);

drop policy if exists "generated_deca_catalog_no_direct_access" on public.generated_deca_catalog;
create policy "generated_deca_catalog_no_direct_access"
on public.generated_deca_catalog for all to authenticated
using (false);

drop policy if exists "generated_deca_catalog_no_direct_access_anon" on public.generated_deca_catalog;
create policy "generated_deca_catalog_no_direct_access_anon"
on public.generated_deca_catalog for all to anon
using (false);

revoke all on public.generated_deca_catalog_batches from authenticated, anon;
revoke all on public.generated_deca_catalog_batch_events from authenticated, anon;
revoke all on public.generated_deca_catalog from authenticated, anon;
