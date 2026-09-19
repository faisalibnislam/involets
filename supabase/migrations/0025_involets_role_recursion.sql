/* Nobody could update profiles.role. Not even to the value it already had.
 *
 * The rule is right: you may edit your own profile, and you may not change
 * your own role. It was written as a RESTRICTIVE policy whose check reads
 * profiles to learn what your role currently is —
 *
 *     with check (role = (select p.role from profiles p where p.id = auth.uid()))
 *
 * — and that read is itself subject to the policies on profiles, which is the
 * definition of recursion. Postgres refuses rather than looping: every UPDATE
 * touching that column raises 42P17, whatever it was trying to set.
 *
 * It has never bitten, because nothing in the product updates the column
 * directly. Roles are changed through admin_set_role, which is SECURITY
 * DEFINER and so runs with no policy at all. That is why a rule that refuses
 * everybody has sat here looking like it works.
 *
 * The fix is to ask the question somewhere the question is allowed to be
 * asked. my_role() reads the caller's own role as the definer, so the read is
 * not policed, so there is no cycle — and it can tell you nothing about
 * anybody else, because it only ever looks up auth.uid().
 *
 * Fails closed. A caller with no profile row gets NULL, `role = NULL` is NULL
 * rather than true, and the update is refused.
 */

create or replace function public.my_role()
returns text
language sql
stable
security definer
set search_path to 'public'
as $$
  select p.role from public.profiles p where p.id = (select auth.uid());
$$;

revoke all on function public.my_role() from public, anon;
grant execute on function public.my_role() to authenticated;

/* Same rule, asked without recursing. Still RESTRICTIVE, still UPDATE only —
   ALTER leaves all of that alone. */
alter policy "no self-promotion" on public.profiles
  with check (role = (select public.my_role()));
