-- Practice session speech stats (Phase 1) - copied from iOS project

alter table if exists public.practice_sessions
  add column if not exists word_count integer not null default 0,
  add column if not exists filler_word_count integer not null default 0,
  add column if not exists filler_events jsonb not null default '[]'::jsonb,
  add column if not exists weak_language_count integer not null default 0,
  add column if not exists weak_language_events jsonb not null default '[]'::jsonb,
  add column if not exists avg_wpm numeric not null default 0,
  add column if not exists wpm_series jsonb not null default '[]'::jsonb;

alter table if exists public.practice_sessions
  drop constraint if exists practice_sessions_word_count_nonnegative,
  add constraint practice_sessions_word_count_nonnegative check (word_count >= 0);

alter table if exists public.practice_sessions
  drop constraint if exists practice_sessions_filler_word_count_nonnegative,
  add constraint practice_sessions_filler_word_count_nonnegative check (filler_word_count >= 0);

alter table if exists public.practice_sessions
  drop constraint if exists practice_sessions_weak_language_count_nonnegative,
  add constraint practice_sessions_weak_language_count_nonnegative check (weak_language_count >= 0);

alter table if exists public.practice_sessions
  drop constraint if exists practice_sessions_avg_wpm_nonnegative,
  add constraint practice_sessions_avg_wpm_nonnegative check (avg_wpm >= 0);

alter table if exists public.practice_sessions
  drop constraint if exists practice_sessions_filler_events_array,
  add constraint practice_sessions_filler_events_array check (jsonb_typeof(filler_events) = 'array');

alter table if exists public.practice_sessions
  drop constraint if exists practice_sessions_weak_language_events_array,
  add constraint practice_sessions_weak_language_events_array check (jsonb_typeof(weak_language_events) = 'array');

alter table if exists public.practice_sessions
  drop constraint if exists practice_sessions_wpm_series_array,
  add constraint practice_sessions_wpm_series_array check (jsonb_typeof(wpm_series) = 'array');

