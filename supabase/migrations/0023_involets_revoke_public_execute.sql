/* The same trap, one line after describing it.
 *
 * 0022 said, at some length, that revoking PUBLIC and granting `authenticated`
 * are not the same thing — and then revoked is_owner from `anon`, which is
 * also not the same thing. A function created without an explicit grant has
 * EXECUTE for PUBLIC by default, and taking it away from one role that
 * belongs to PUBLIC changes nothing. is_staff and the admin_ functions were
 * revoked from PUBLIC when they were written, which is why the same statement
 * worked on them and not on this one.
 *
 * Neither of these is called by anybody's client. is_owner is only ever read
 * inside other SECURITY DEFINER functions, which run as their owner and do
 * not need the caller to hold anything. entries_fill_entry_date is a trigger:
 * reachable over RPC only to fail, since there is no row to act on.
 *
 * And there are TWO ways a role ends up with EXECUTE here, which is why the
 * trigger needs both statements. PUBLIC gets it by default from Postgres;
 * anon and authenticated get their own grants from Supabase's default
 * privileges on the public schema. Removing either alone leaves the other.
 *
 * Revoking from a trigger function after the fact is safe: Postgres checks
 * EXECUTE when the trigger is CREATED, not each time it fires.
 */
revoke execute on function public.is_owner() from public;
revoke execute on function public.entries_fill_entry_date() from public, anon, authenticated;
