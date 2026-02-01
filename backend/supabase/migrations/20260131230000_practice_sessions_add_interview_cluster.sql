-- Practice sessions: add interview cluster metadata
-- Parallel to deca_cluster for interview preparation tracking

alter table if exists public.practice_sessions
  add column if not exists interview_cluster text;

-- Add check constraint for valid interview clusters
alter table public.practice_sessions
  add constraint practice_sessions_interview_cluster_check
  check (interview_cluster is null or interview_cluster in ('general', 'finance', 'consulting', 'technical'));
