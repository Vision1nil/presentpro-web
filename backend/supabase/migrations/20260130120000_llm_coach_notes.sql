-- LLM Coach Notes table for saving AI-generated feedback

create table if not exists public.llm_coach_notes (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.practice_sessions(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  notes text not null,
  created_at timestamptz not null default now()
);

create index if not exists llm_coach_notes_session_idx
on public.llm_coach_notes (session_id);

create index if not exists llm_coach_notes_user_created_idx
on public.llm_coach_notes (user_id, created_at desc);

alter table public.llm_coach_notes enable row level security;

drop policy if exists "llm_coach_notes_select_own" on public.llm_coach_notes;
create policy "llm_coach_notes_select_own"
on public.llm_coach_notes
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "llm_coach_notes_insert_own" on public.llm_coach_notes;
create policy "llm_coach_notes_insert_own"
on public.llm_coach_notes
for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists "llm_coach_notes_delete_own" on public.llm_coach_notes;
create policy "llm_coach_notes_delete_own"
on public.llm_coach_notes
for delete
to authenticated
using (user_id = auth.uid());
