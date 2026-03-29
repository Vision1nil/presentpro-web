alter table if exists public.session_transcript_checkpoints
  add column if not exists delta_utterances jsonb not null default '[]'::jsonb;

alter table if exists public.session_transcript_checkpoints
  drop constraint if exists session_transcript_checkpoints_delta_utterances_array,
  add constraint session_transcript_checkpoints_delta_utterances_array
    check (jsonb_typeof(delta_utterances) = 'array');
