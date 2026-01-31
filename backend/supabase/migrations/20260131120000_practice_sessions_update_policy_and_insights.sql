-- Practice sessions: allow updating own rows + provide an insights RPC for the dashboard.

-- The frontend updates speech stats (word_count, avg_wpm, etc.) after transcription.
-- Without an UPDATE policy, those writes fail under RLS for authenticated users.
drop policy if exists "practice_sessions_update_own" on public.practice_sessions;
create policy "practice_sessions_update_own"
on public.practice_sessions
for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

grant update on table public.practice_sessions to authenticated;

-- Dashboard expects this RPC; keep it invoker-safe and scoped to the authed user.
create or replace function public.get_practice_insights()
returns table (
  total_sessions bigint,
  total_seconds bigint,
  last_practiced_at timestamptz,
  total_words bigint,
  total_filler_words bigint
)
language sql
stable
security invoker
as $$
  select
    count(*)::bigint as total_sessions,
    coalesce(sum(duration_seconds), 0)::bigint as total_seconds,
    max(created_at) as last_practiced_at,
    coalesce(sum(word_count), 0)::bigint as total_words,
    coalesce(sum(filler_word_count), 0)::bigint as total_filler_words
  from public.practice_sessions
  where user_id = auth.uid();
$$;

grant execute on function public.get_practice_insights() to authenticated;
