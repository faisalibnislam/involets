/* Two things the database linter found, both mine.
 *
 * ONE: entries_fill_entry_date had no search_path.
 *
 * Every other function in this project pins it, and the trigger added in 0020
 * did not. It is SECURITY INVOKER, so it runs as whoever fired it rather than
 * as the owner, which makes this the mild version of the problem — but the
 * rule is worth keeping unbroken rather than argued about per function.
 *
 * TWO: five functions were reachable without signing in.
 *
 * admin_set_role, admin_set_sections, admin_find_account, admin_staff_list
 * and is_owner could all be called by `anon` over /rest/v1/rpc/. 0017 granted
 * EXECUTE to `authenticated` and revoked it from PUBLIC, which is not the
 * same thing: Supabase's default privileges hand `anon` its own grant, and
 * revoking PUBLIC does not take that away.
 *
 * None of them were exploitable — each opens with `if not is_owner() then
 * raise`, and a signed-out caller has no auth.uid(), so every one refuses.
 * But "it refuses once you get there" is a second line of defence being asked
 * to be the first, and there is no reason for that surface to exist. The
 * caller is always a signed-in staff member; the grant should say so.
 *
 * ingest_inbound_mail KEEPS its anon grant. A webhook has no session, which
 * is the whole reason it carries a secret instead — see 0021.
 */

create or replace function public.entries_fill_entry_date()
returns trigger
language plpgsql
set search_path to 'public'
as $$
begin
  if new.entry_date is null and new.day ~ '^\d{4}-\d{2}-\d{2}$' then
    new.entry_date := new.day::date;
  end if;
  return new;
end;
$$;

/* The one policy that let anon get as far as evaluating is_staff(). Every
   other policy in 0002 and 0010 is already scoped `to authenticated`; this
   one was written without it, so a signed-out request would have had to call
   the function to be told no. Scoped first, so revoking below cannot turn a
   silent empty result into a permission error. */
drop policy if exists inbound_mail_staff_read on public.inbound_mail;
create policy inbound_mail_staff_read on public.inbound_mail
  for select to authenticated using (public.is_staff());

revoke execute on function public.admin_set_role(uuid, text)        from anon;
revoke execute on function public.admin_set_sections(uuid, text[])  from anon;
revoke execute on function public.admin_find_account(text)          from anon;
revoke execute on function public.admin_staff_list()                from anon;
revoke execute on function public.admin_user_list()                 from anon;
revoke execute on function public.is_owner()                        from anon;
revoke execute on function public.is_staff()                        from anon;

/* Mail is written by the desk, as the person whose desk it is. */
revoke execute on function public.record_mail(text, text, text, text, jsonb, jsonb, text) from anon;
revoke execute on function public.mark_mail(uuid, text, text, text)                       from anon;
revoke execute on function public.mark_mail_read(uuid)                                    from anon;
