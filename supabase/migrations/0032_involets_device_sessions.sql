/* A device gets its own sign-in, not a copy of the desk's.
 *
 * WHAT WAS WRONG. Connect handed the Mac app and the toolbar extension the
 * desk's own session — the same access token and, fatally, the same REFRESH
 * token. Supabase rotates refresh tokens: the moment any holder spends one
 * it is revoked and a new one issued to that holder alone. Two or three
 * copies of one token is therefore a race nobody can win. The desk refreshes
 * at its fifty-fifth minute, the Mac wakes at its fifty-ninth with a token
 * that died four minutes ago, is told "Already Used", and reads that the way
 * it must — as a sign-in that has ended. Hence a Mac that asks to be
 * connected again once or twice a day, on no schedule anybody could see.
 *
 * Signing out made it worse: supabase-js signs out GLOBALLY unless told
 * otherwise, so leaving the desk in a browser ended the Mac's sign-in too.
 *
 * WHAT THIS IS. /api/session?action=issue mints a genuinely separate session
 * for the same account and hands THAT to the device: its own row in
 * auth.sessions, its own refresh token, its own rotation. Nothing the desk
 * does to its token can touch it. It also makes "Where you are signed in"
 * true for the first time — the Mac was previously indistinguishable from
 * the desk because it WAS the desk.
 *
 * The one thing a new session lacks is history, and 0029 asks a session with
 * no history for a code. Being asked to open the authenticator every time
 * the Mac app is connected would be the kind of 2FA nobody wants, and it
 * would be asking about nothing: the person is at a desk that has already
 * passed the gate and has just pressed Connect on it. So the trust is
 * handed across with the session, from the issuing session's own record —
 * which is a fact the browser cannot supply, which is why the rule is here
 * and not in the API.
 */
create or replace function public.session_adopt(
  p_user uuid, p_new uuid, p_from uuid, p_label text, p_kind text
)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare
  v_from public.session_meta%rowtype;
  v_aal  text;
begin
  /* Both sessions must be this account's own. p_user is the caller's id as
     Auth vouched for it, never a number from the request body. */
  if not exists (select 1 from auth.sessions s where s.id = p_new and s.user_id = p_user) then
    return false;
  end if;
  select s.aal::text into v_aal from auth.sessions s where s.id = p_from and s.user_id = p_user;
  if not found then return false; end if;

  select * into v_from from public.session_meta m where m.session_id = p_from;

  /* Only a session that is itself trusted can vouch for another. An account
     with no authenticator has nothing to vouch for. */
  if not (coalesce(v_from.verified, false)
          or not public.has_mfa(p_user)
          or v_aal = 'aal2') then
    return false;
  end if;

  /* The place comes from the desk's record rather than from this request:
     the device is being connected in the room the desk is in, and the next
     sign-in from somewhere else should still look new. */
  insert into public.session_meta as m
    (session_id, user_id, label, kind, city, country, country_code, verified, last_seen)
  values
    (p_new, p_user, left(p_label, 80), left(p_kind, 20),
     v_from.city, v_from.country, v_from.country_code, true, now())
  on conflict (session_id) do update set
    label     = coalesce(excluded.label, m.label),
    kind      = coalesce(excluded.kind, m.kind),
    verified  = true,
    last_seen = now();

  return true;
end $$;
revoke all on function public.session_adopt(uuid, uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.session_adopt(uuid, uuid, uuid, text, text) to service_role;

comment on function public.session_adopt(uuid, uuid, uuid, text, text) is
  'Records a session minted for a device by /api/session?action=issue, carrying the issuing session''s trust and place across. Service key only.';
