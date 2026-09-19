/* A console account does not exist without a second factor.
 *
 * The console is a key to everybody's work — every account's projects, time
 * and invoices — so being handed one is the point at which two-factor stops
 * being optional. The check lives in admin_set_role rather than on the screen
 * for the usual reason: the screen is not what anybody has to get past.
 *
 * Coming back DOWN to an ordinary account is always allowed. Being unable to
 * remove somebody's console until they first turn something on would be its
 * own problem, and the wrong way round.
 */
create or replace function public.admin_set_role(p_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_root boolean;
  v_twofa boolean;
  v_email text;
begin
  if not public.is_owner() then
    raise exception 'owners only';
  end if;

  if p_role not in ('user', 'support', 'admin', 'owner') then
    raise exception 'unknown role: %', p_role;
  end if;

  select root_owner, twofa_on, email
    into v_root, v_twofa, v_email
    from public.profiles where id = p_id;

  if v_root is null then
    raise exception 'no such account';
  end if;

  if v_root then
    raise exception 'the permanent owner cannot be changed';
  end if;

  if p_role in ('support', 'admin', 'owner') and not coalesce(v_twofa, false) then
    raise exception 'Two-factor is not on for %. They need to turn it on in Settings before they can be given the console.', v_email;
  end if;

  update public.profiles set role = p_role where id = p_id;
end;
$$;

revoke all on function public.admin_set_role(uuid, text) from public;
grant execute on function public.admin_set_role(uuid, text) to authenticated;
