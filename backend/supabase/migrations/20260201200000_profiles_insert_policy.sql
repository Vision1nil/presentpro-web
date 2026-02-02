-- Explicit INSERT policy for profiles table
--
-- SECURITY RATIONALE:
-- The profiles table should only receive INSERTs via the handle_new_user() trigger,
-- which runs with SECURITY DEFINER privileges when a new user signs up via auth.users.
--
-- This migration explicitly denies direct INSERT access to authenticated users,
-- ensuring that:
-- 1. Users cannot create arbitrary profile records
-- 2. Users cannot create profiles for other user IDs
-- 3. Profile creation is tightly coupled to the auth signup flow
--
-- The trigger (handle_new_user) uses SECURITY DEFINER which means it executes
-- with the privileges of the function owner (typically postgres/superuser),
-- bypassing RLS policies entirely. This is the intended and secure behavior.

-- Revoke INSERT permission at the table level for authenticated users
-- This is defense-in-depth alongside RLS
REVOKE INSERT ON public.profiles FROM authenticated;

-- Create an explicit RLS policy that denies all direct inserts
-- This policy uses a condition that is always false (false), meaning
-- no authenticated user can ever INSERT directly into the profiles table
DROP POLICY IF EXISTS "profiles_insert_denied" ON public.profiles;
CREATE POLICY "profiles_insert_denied"
ON public.profiles
FOR INSERT
TO authenticated
WITH CHECK (false);

-- Add a comment to the table documenting this security design
COMMENT ON TABLE public.profiles IS
'User profiles table. INSERTs are ONLY allowed via the handle_new_user() trigger (SECURITY DEFINER) - direct user inserts are blocked by RLS policy and revoked permissions.';
