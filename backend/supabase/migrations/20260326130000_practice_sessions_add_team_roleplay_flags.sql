alter table if exists public.practice_sessions
  add column if not exists is_team_roleplay boolean not null default false,
  add column if not exists expected_speaker_count integer;

alter table if exists public.practice_sessions
  drop constraint if exists practice_sessions_expected_speaker_count_check,
  add constraint practice_sessions_expected_speaker_count_check
    check (expected_speaker_count is null or expected_speaker_count in (2));
