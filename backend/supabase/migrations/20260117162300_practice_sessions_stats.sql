-- Practice sessions stats (Phase 1) - copied from iOS project

create extension if not exists "pgcrypto";

create table if not exists public.practice_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  mode text not null,
  duration_seconds integer not null check (duration_seconds >= 0),
  subject text,
  created_at timestamptz not null default now()
);

create index if not exists practice_sessions_user_created_idx
on public.practice_sessions (user_id, created_at desc);

alter table public.practice_sessions enable row level security;

drop policy if exists "practice_sessions_select_own" on public.practice_sessions;
create policy "practice_sessions_select_own"
on public.practice_sessions
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "practice_sessions_insert_own" on public.practice_sessions;
create policy "practice_sessions_insert_own"
on public.practice_sessions
for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists "practice_sessions_delete_own" on public.practice_sessions;
create policy "practice_sessions_delete_own"
on public.practice_sessions
for delete
to authenticated
using (user_id = auth.uid());

