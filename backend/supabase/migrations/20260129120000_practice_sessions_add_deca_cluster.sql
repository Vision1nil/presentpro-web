-- Practice sessions: add DECA cluster metadata (Phase 1) - copied from iOS project

alter table if exists public.practice_sessions
  add column if not exists deca_cluster text;

