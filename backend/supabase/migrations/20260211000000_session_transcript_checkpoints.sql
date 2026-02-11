-- =============================================================================
-- Session Transcript Checkpoints
-- Append-only delta storage for live streaming transcription
-- =============================================================================

-- Table: session_transcript_checkpoints
-- Stores incremental transcript deltas during live streaming sessions.
-- Lifecycle:
--   1. During session: Ingest checkpoints as append-only rows (every ~60s)
--   2. On finalization: Assemble canonical transcript and persist to practice_sessions
--   3. Cleanup: Rows marked with purge_after timestamp, deleted after 24h retention
--   4. Recovery: Reconstruct transcript from checkpoints if session interrupted
--
-- Design rationale:
--   - Deltas reduce write payload vs full transcript on every checkpoint
--   - sequence + base_offset enable ordered reconstruction and idempotency
--   - purge_after allows idempotent cleanup (retries don't re-delete)
--   - User-scoped unique constraint enforces monotonic sequence per session

create table if not exists public.session_transcript_checkpoints (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.practice_sessions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  sequence integer not null check (sequence > 0),
  base_offset integer not null check (base_offset >= 0),
  delta_text text not null default '',
  delta_tokens jsonb,
  is_final_flush boolean not null default false,
  purge_after timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, session_id, sequence)
);

-- =============================================================================
-- Indexes
-- =============================================================================

-- Primary lookup for ordered reconstruction and idempotency checks
-- (unique constraint above creates this index automatically)

-- Index for transcript rebuild and inspection queries
-- Used when reconstructing full transcript from checkpoints for a session
create index if not exists idx_session_transcript_checkpoints_session_created
  on public.session_transcript_checkpoints (session_id, created_at);

-- Index for cleanup job to find expired checkpoint rows efficiently
-- Cleanup query: DELETE FROM session_transcript_checkpoints WHERE purge_after < now()
create index if not exists idx_session_transcript_checkpoints_purge_after
  on public.session_transcript_checkpoints (purge_after)
  where purge_after is not null;

-- =============================================================================
-- Row Level Security
-- =============================================================================

alter table public.session_transcript_checkpoints enable row level security;

-- Users can read only their own checkpoints
-- Used by frontend for recovery/reconstruction of transcript after refresh
drop policy if exists "users_read_own_session_transcript_checkpoints" on public.session_transcript_checkpoints;
create policy "users_read_own_session_transcript_checkpoints"
  on public.session_transcript_checkpoints for select to authenticated
  using (user_id = auth.uid());

-- Users can write only their own checkpoints
-- Used by frontend to persist delta checkpoints during live streaming
drop policy if exists "users_write_own_session_transcript_checkpoints" on public.session_transcript_checkpoints;
create policy "users_write_own_session_transcript_checkpoints"
  on public.session_transcript_checkpoints for insert to authenticated
  with check (user_id = auth.uid());

-- =============================================================================
-- Comments
-- =============================================================================

comment on table public.session_transcript_checkpoints is
  'Append-only delta storage for live streaming transcription. Lifecycle: ingest deltas during session → assemble to practice_sessions.transcript on finalize → delete after retention period (24h).';

comment on column public.session_transcript_checkpoints.sequence is
  'Monotonic integer per session/user for ordered reconstruction. Enforced unique per (user_id, session_id).';

comment on column public.session_transcript_checkpoints.base_offset is
  'Character or token index offset for this delta, enabling delta application at correct position.';

comment on column public.session_transcript_checkpoints.delta_text is
  'Incremental transcript text added since last checkpoint. Empty string allowed for heartbeat/flush markers.';

comment on column public.session_transcript_checkpoints.delta_tokens is
  'Optional structured token data with timestamps (AssemblyAI format), stored as JSONB for flexibility.';

comment on column public.session_transcript_checkpoints.is_final_flush is
  'True for the last checkpoint sent at session end. Signals assembly completion eligibility.';

comment on column public.session_transcript_checkpoints.purge_after is
  'Timestamp when row becomes eligible for deletion (typically created_at + 24 hours). Set during transcript finalization.';
