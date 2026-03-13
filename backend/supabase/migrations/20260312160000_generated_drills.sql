create table if not exists public.generated_drills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type text not null check (type in ('interview', 'deca')),
  title text not null,
  cluster text not null,
  event_code text,
  event_name text,
  scenario_mode text,
  question_count integer,
  payload jsonb not null,
  last_opened_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint generated_drills_payload_object check (jsonb_typeof(payload) = 'object'),
  constraint generated_drills_question_count_nonnegative check (question_count is null or question_count >= 0)
);

create index if not exists generated_drills_user_created_idx
on public.generated_drills (user_id, created_at desc);

create index if not exists generated_drills_user_type_created_idx
on public.generated_drills (user_id, type, created_at desc);

drop trigger if exists generated_drills_set_updated_at on public.generated_drills;
create trigger generated_drills_set_updated_at
before update on public.generated_drills
for each row execute function public.set_updated_at();

alter table public.generated_drills enable row level security;

drop policy if exists "generated_drills_select_own" on public.generated_drills;
create policy "generated_drills_select_own"
on public.generated_drills
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "generated_drills_insert_own" on public.generated_drills;
create policy "generated_drills_insert_own"
on public.generated_drills
for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists "generated_drills_update_own" on public.generated_drills;
create policy "generated_drills_update_own"
on public.generated_drills
for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists "generated_drills_delete_own" on public.generated_drills;
create policy "generated_drills_delete_own"
on public.generated_drills
for delete
to authenticated
using (user_id = auth.uid());
