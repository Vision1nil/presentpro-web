-- Allow users to update their own profile (restricted columns only)

create policy "profiles_update_own"
on public.profiles
for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

-- Only allow updating specific safe columns (not role, email, etc.)
revoke update on public.profiles from authenticated;
grant update (first_name, last_name, date_of_birth) on public.profiles to authenticated;
