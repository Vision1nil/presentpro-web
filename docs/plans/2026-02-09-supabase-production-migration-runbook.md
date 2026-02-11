# Supabase Production Migration Runbook

**Goal:** Safely initialize a fresh production Supabase project for PresentPro Web with the current schema, RLS policies, storage policies, and billing tables.

## Scope

This runbook is for a **new production Supabase project**. It assumes migrations are run manually in Supabase SQL Editor.

## Preflight Checklist

1. Create the production Supabase project.
2. In Supabase Dashboard, verify Auth settings:
- Site URL: `https://presentpro.coach`
- Additional redirect URLs include `https://www.presentpro.coach/**`
3. Enable extension `pg_cron` in Dashboard if your project has extension restrictions.
4. Create storage bucket `practice-videos` in Dashboard:
- Private bucket
- File size limit: `500MB`
- Allowed MIME types: `video/webm`, `video/mp4`
5. Confirm you have a rollback plan (project backup/snapshot).

## Migration Order (Run Exactly In This Sequence)

1. `backend/supabase/migrations/20260114075958_profiles_add_fields_and_trigger.sql` /
2. `backend/supabase/migrations/20260117162300_practice_sessions_stats.sql`/
3. `backend/supabase/migrations/20260117175500_practice_sessions_add_speech_stats.sql` / 
4. `backend/supabase/migrations/20260129120000_practice_sessions_add_deca_cluster.sql` /
5. `backend/supabase/migrations/20260130120000_llm_coach_notes.sql` /
6. `backend/supabase/migrations/20260130200000_profiles_update_policy.sql`
7. `backend/supabase/migrations/20260131120000_practice_sessions_update_policy_and_insights.sql`
8. `backend/supabase/migrations/20260131140000_practice_sessions_add_title.sql`
9. `backend/supabase/migrations/20260131230000_practice_sessions_add_interview_cluster.sql`
10. `backend/supabase/migrations/20260201120000_coach_chat_expansion.sql`
11. `backend/supabase/migrations/20260201130000_coach_notes_cleanup_cron.sql` /
12. `backend/supabase/migrations/20260201200000_profiles_insert_policy.sql`
13. `backend/supabase/migrations/20260201210000_performance_optimizations.sql` /
14. `backend/supabase/migrations/20260201220000_additional_indexes.sql` /
15. `backend/supabase/migrations/20260202120000_add_transcript_to_sessions.sql`
16. `backend/supabase/migrations/20260203000000_improvements_table.sql` /
17. `backend/supabase/migrations/20260203100000_improvements_add_version.sql`
18. `backend/supabase/migrations/20260203120000_add_expandable_sentences.sql`
19. `backend/supabase/migrations/20260203150000_coach_notes_scenario_pis.sql`
20. `backend/supabase/migrations/20260203160000_practice_sessions_add_question_timings.sql`
21. `backend/supabase/migrations/20260203_create_videos_bucket.sql` /
22. `backend/supabase/migrations/20260203_profiles_add_video_storage.sql`
23. `backend/supabase/migrations/20260208110000_billing_tables_and_functions.sql`
24. `backend/supabase/migrations/20260209100000_hardening_cleanup_policies_and_grants.sql`

## Notes On Non-Standard Filenames

Two migration files use `YYYYMMDD_` instead of `YYYYMMDDHHMMSS_`:
- `20260203_create_videos_bucket.sql`
- `20260203_profiles_add_video_storage.sql`

When running manually, this runbook order is authoritative.

## Post-Migration Verification SQL

Run these checks in SQL Editor after all migrations complete.

```sql
-- Profiles column exists
select column_name
from information_schema.columns
where table_schema = 'public'
  and table_name = 'profiles'
  and column_name = 'save_practice_videos';

-- Billing tables exist
select tablename
from pg_tables
where schemaname = 'public'
  and tablename in (
    'billing_entitlements',
    'billing_usage_monthly',
    'billing_lifetime_claims',
    'billing_webhook_events',
    'billing_signup_intents'
  )
order by tablename;

-- RLS policies use wrapped auth.uid() for billing read policies
select schemaname, tablename, policyname, qual
from pg_policies
where schemaname = 'public'
  and tablename in ('billing_entitlements', 'billing_usage_monthly')
order by tablename, policyname;
```

Expected policy `qual` should include `user_id = ( SELECT auth.uid() )`.

## Production Env Extraction

After schema is verified, copy these from Supabase project settings into deployment platforms:

- `SUPABASE_URL`
- `SUPABASE_SECRET_KEY` (backend only)
- `NEXT_PUBLIC_SUPABASE_URL` (frontend)
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (frontend)

