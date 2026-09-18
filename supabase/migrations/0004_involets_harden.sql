/* Applied as involets_harden. See README — "Who reads what".

   The console may see THAT two-factor is on, never the secret. The first cut
   of that was a SECURITY DEFINER view over two_factor with the audience
   filtered in a WHERE; it was correct but it reads as a hole, so the fact
   staff actually need is denormalised onto profiles instead and the secret
   table goes back to owner-only with no exceptions. */

drop view if exists public.two_factor_status;

alter table public.profiles
  add column twofa_on    boolean not null default false,
  add column twofa_since timestamptz;

create function public.sync_twofa_flag()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'DELETE' then
    update public.profiles set twofa_on = false, twofa_since = null where id = old.user_id;
    return old;
  end if;
  update public.profiles set twofa_on = true, twofa_since = new.enabled_at where id = new.user_id;
  return new;
end;
$$;

create trigger two_factor_flag
  after insert or update or delete on public.two_factor
  for each row execute function public.sync_twofa_flag();

/* A trigger function is not an endpoint. */
revoke execute on function public.handle_new_user() from anon, authenticated, public;
revoke execute on function public.sync_twofa_flag() from anon, authenticated, public;
revoke execute on function public.is_staff()        from anon, public;

alter function public.touch_updated_at() set search_path = public;
alter function public.next_ticket_id()   set search_path = public;
