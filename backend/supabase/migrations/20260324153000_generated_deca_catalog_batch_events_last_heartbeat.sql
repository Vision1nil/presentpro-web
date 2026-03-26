alter table public.generated_deca_catalog_batch_events
  add column if not exists last_heartbeat_at timestamptz null;
