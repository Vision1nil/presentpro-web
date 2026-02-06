-- Add question_timings column for interview drill real-time mode
-- Tracks time spent on each question during real-time interview practice

alter table if exists public.practice_sessions
  add column if not exists question_timings jsonb not null default '[]'::jsonb;

-- Ensure question_timings is always an array
alter table if exists public.practice_sessions
  drop constraint if exists practice_sessions_question_timings_array,
  add constraint practice_sessions_question_timings_array check (jsonb_typeof(question_timings) = 'array');

-- Add index for querying sessions with question timings
create index if not exists practice_sessions_question_timings_idx
  on public.practice_sessions using gin (question_timings)
  where jsonb_array_length(question_timings) > 0;

comment on column public.practice_sessions.question_timings is
  'Array of {questionNumber, questionText, questionType, startTime, endTime, durationSeconds} objects tracking time spent on each interview question';
