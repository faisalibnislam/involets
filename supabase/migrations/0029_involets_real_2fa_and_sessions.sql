/* Two-factor that the server enforces, and the sign-ins that are real.
 *
 * WHAT WAS THERE. The authenticator secret and the recovery codes lived in
 * public.two_factor, in plain text, readable and deletable by the session
 * they were meant to guard; codes were checked by the page, never by the
 * server; and sign-in never asked for one. "Where you are signed in" in
 * Settings was three rows typed into the screen.
 *
 * WHAT THIS IS.
 *
 *   The factor is Supabase Auth's own TOTP (auth.mfa_factors). The secret
 *   never leaves Auth, a code is checked by Auth, and a session that has
 *   passed one carries aal2 in its token.
 *
 *   A sign-in is asked for a code only when it looks unusual — a device
 *   this account has not verified in the last 30 days, or a country it has
 *   not been seen in for 90 — and only for an account that has 2FA on.
 *   The decision is made here, from facts the browser cannot supply: the
 *   session row Auth wrote, and a country the API reads from Vercel's edge
 *   and passes through a function only the server may call.
 *
 *   Every table of account data carries one RESTRICTIVE policy,
 *   session_ok(): the session must still exist (so signing a device out
 *   ends it on its next request, not an hour later when its token expires),
 *   and, on a 2FA account, must be aal2 or already judged trustworthy.
 *   Restrictive policies AND with the existing ones, so nothing that was
 *   allowed becomes more allowed.
 *
 *   The sign-in list reads auth.sessions itself, with the device, place
 *   and last-seen time the API records beside each one.
 *
 * The browser-only records in two_factor are removed: they protected
 * nothing, and the plain-text secret was a liability. profiles.twofa_reset_at
 * marks the accounts that had one, so Settings can ask them to scan again.
 */

/* ------------------------------------------------------------ helpers */

/* The session the caller's token belongs to. Every token Auth issues names
   one; a token that does not is not a signed-in person. */
create or replace function public.jwt_session()
returns uuid
language sql stable
set search_path = ''
as $$
  select nullif(auth.jwt() ->> 'session_id', '')::uuid
$$;

/* Whether an account has a verified authenticator. */
create or replace function public.has_mfa(p_user uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from auth.mfa_factors f
     where f.user_id = p_user and f.status = 'verified'
  )
$$;
revoke all on function public.has_mfa(uuid) from public, anon, authenticated;

/* ------------------------------------------------------------ tables */

/* Beside each auth.sessions row: which device it is, where it was, and
   whether it has been judged trustworthy. Written only by session_register
   (the API, with the edge's country); read only through my_sessions. */
create table if not exists public.session_meta (
  session_id  uuid primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  device_id   text,
  label       text,
  kind        text,
  city        text,
  country     text,
  country_code text,
  verified    boolean not null default false,
  created_at  timestamptz not null default now(),
  last_seen   timestamptz not null default now()
);
create index if not exists session_meta_user on public.session_meta (user_id, last_seen desc);
alter table public.session_meta enable row level security;
/* No policies: nothing reads or writes this except the definer functions. */

/* A device that has passed a code, trusted for 30 days. The id is a random
   value the device keeps for itself; it names the device, it does not prove
   anything on its own — the country check and the session row do that. */
create table if not exists public.device_trust (
  user_id       uuid not null references auth.users (id) on delete cascade,
  device_id     text not null,
  trusted_until timestamptz not null,
  created_at    timestamptz not null default now(),
  primary key (user_id, device_id)
);
alter table public.device_trust enable row level security;

/* Recovery codes, hashed. The plain codes are shown once, when they are
   made, and never stored. */
create table if not exists public.recovery_codes (
  user_id    uuid not null references auth.users (id) on delete cascade,
  code_hash  text not null,
  used_at    timestamptz,
  created_at timestamptz not null default now(),
  primary key (user_id, code_hash)
);
alter table public.recovery_codes enable row level security;

alter table public.profiles
  add column if not exists twofa_reset_at timestamptz;
comment on column public.profiles.twofa_reset_at is
  'Set when browser-only 2FA was removed in favour of server-side 2FA (0029); cleared when an authenticator is set up again. Settings asks to scan again while it is set.';

/* ------------------------------------------------------------ the rule */

/* Is the caller's session live and trusted?
   True for the anon role and service calls (no user): the table's own
   policies decide those. */
create or replace function public.session_ok()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select case
    when auth.uid() is null then true
    else
      exists (select 1 from auth.sessions s
               where s.id = public.jwt_session() and s.user_id = auth.uid())
      and (
        not public.has_mfa(auth.uid())
        or coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
        or exists (select 1 from public.session_meta m
                    where m.session_id = public.jwt_session() and m.verified)
      )
  end
$$;
grant execute on function public.session_ok() to authenticated, anon;

do $$
declare t text;
begin
  foreach t in array array[
    'announcements', 'audit_log', 'business_settings', 'clients', 'desktop_state',
    'entries', 'feature_flags', 'inbound_mail', 'invoices', 'mail_log', 'projects',
    'store_meta', 'support_messages', 'support_notes', 'support_tickets', 'trash',
    'two_factor'
  ] loop
    execute format('drop policy if exists "session is live and trusted" on public.%I', t);
    execute format(
      'create policy "session is live and trusted" on public.%I as restrictive for all to authenticated using ((select public.session_ok())) with check ((select public.session_ok()))',
      t);
  end loop;
end $$;

/* The profile stays READABLE by an unverified session — the sign-in screen
   needs the name and whether 2FA is on to ask for the code — but it cannot
   be changed until the session is trusted. */
drop policy if exists "session is live and trusted" on public.profiles;
create policy "session is live and trusted" on public.profiles
  as restrictive for update to authenticated
  using ((select public.session_ok())) with check ((select public.session_ok()));

/* ------------------------------------------------------------ sign-ins */

/* Called by /api/session with the service key, after the API has checked
   the caller's token and read the country from the edge. Records the
   session and decides whether it needs a code. */
create or replace function public.session_register(
  p_user uuid, p_session uuid, p_device text, p_label text, p_kind text,
  p_city text, p_country text, p_country_code text
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_aal text;
  v_mfa boolean;
  v_device_ok boolean;
  v_country_ok boolean;
  v_was boolean;
  v_verified boolean;
begin
  select s.aal::text into v_aal
    from auth.sessions s where s.id = p_session and s.user_id = p_user;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'no such session');
  end if;

  v_mfa := public.has_mfa(p_user);

  select m.verified into v_was from public.session_meta m where m.session_id = p_session;

  v_device_ok := p_device is not null and exists (
    select 1 from public.device_trust d
     where d.user_id = p_user and d.device_id = p_device and d.trusted_until > now());

  /* No country from the edge is no evidence either way, so it does not count
     against the sign-in. A country is known when a verified session of this
     account was seen there in the last 90 days. */
  v_country_ok := p_country_code is null or p_country_code = '' or exists (
    select 1 from public.session_meta m
     where m.user_id = p_user and m.session_id <> p_session and m.verified
       and m.country_code = p_country_code and m.last_seen > now() - interval '90 days');

  v_verified := coalesce(v_was, false)
             or not v_mfa
             or v_aal = 'aal2'
             or (v_device_ok and v_country_ok);

  insert into public.session_meta as m
    (session_id, user_id, device_id, label, kind, city, country, country_code, verified, last_seen)
  values
    (p_session, p_user, left(p_device, 80), left(p_label, 80), left(p_kind, 20),
     left(p_city, 80), left(p_country, 80), left(p_country_code, 2), v_verified, now())
  on conflict (session_id) do update set
    device_id    = coalesce(excluded.device_id, m.device_id),
    label        = coalesce(excluded.label, m.label),
    kind         = coalesce(excluded.kind, m.kind),
    city         = coalesce(excluded.city, m.city),
    country      = coalesce(excluded.country, m.country),
    country_code = coalesce(excluded.country_code, m.country_code),
    verified     = m.verified or excluded.verified,
    last_seen    = now();

  /* A code was just passed on this device: trust it for 30 days. */
  if v_mfa and v_aal = 'aal2' and p_device is not null then
    insert into public.device_trust (user_id, device_id, trusted_until)
    values (p_user, left(p_device, 80), now() + interval '30 days')
    on conflict (user_id, device_id) do update set trusted_until = excluded.trusted_until;
  end if;

  return jsonb_build_object(
    'ok', true,
    'verified', v_verified,
    'needs2fa', not v_verified,
    'reason', case
      when v_verified then null
      when not v_device_ok then 'new device'
      else 'new country' end);
end $$;
revoke all on function public.session_register(uuid, uuid, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.session_register(uuid, uuid, text, text, text, text, text, text) to service_role;

/* Where you are signed in: every live session of the caller's account, with
   what the API recorded about it. */
create or replace function public.my_sessions()
returns table (
  id uuid, current boolean, label text, kind text, user_agent text,
  city text, country text, created_at timestamptz, last_active timestamptz, verified boolean
)
language sql stable security definer
set search_path = ''
as $$
  select s.id,
         s.id = public.jwt_session(),
         m.label, m.kind, s.user_agent,
         m.city, m.country,
         s.created_at,
         greatest(s.created_at, s.updated_at, s.refreshed_at::timestamptz, m.last_seen),
         coalesce(m.verified, false)
    from auth.sessions s
    left join public.session_meta m on m.session_id = s.id
   where s.user_id = auth.uid()
     and (s.not_after is null or s.not_after > now())
   order by (s.id = public.jwt_session()) desc,
            greatest(s.created_at, s.updated_at, s.refreshed_at::timestamptz, m.last_seen) desc
$$;
revoke all on function public.my_sessions() from public, anon;
grant execute on function public.my_sessions() to authenticated;

/* Sign one other device out. Deleting the session takes its refresh tokens
   with it, and session_ok() refuses its access token on the next request. */
create or replace function public.end_session(p_session uuid)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.session_ok() then raise exception 'session not trusted'; end if;
  if p_session = public.jwt_session() then raise exception 'use sign out for this device'; end if;
  delete from auth.sessions where id = p_session and user_id = auth.uid();
  return found;
end $$;
revoke all on function public.end_session(uuid) from public, anon;
grant execute on function public.end_session(uuid) to authenticated;

/* ------------------------------------------------------------ recovery codes */

create or replace function public.code_hash(p_code text)
returns text
language sql immutable
set search_path = ''
as $$
  select encode(extensions.digest(upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), 'sha256'), 'hex')
$$;

/* Replace the recovery codes. Only a session that has just passed a code
   (aal2) may, so an unlocked desk cannot mint itself a way in. */
create or replace function public.set_recovery_codes(p_codes text[])
returns integer
language plpgsql security definer
set search_path = ''
as $$
begin
  if coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    raise exception 'enter a code from your authenticator first' using errcode = '42501';
  end if;
  delete from public.recovery_codes where user_id = auth.uid();
  insert into public.recovery_codes (user_id, code_hash)
  select auth.uid(), public.code_hash(c) from unnest(p_codes) as c
  where length(regexp_replace(coalesce(c, ''), '[^A-Za-z0-9]', '', 'g')) >= 8
  on conflict do nothing;
  return (select count(*) from public.recovery_codes where user_id = auth.uid() and used_at is null);
end $$;
revoke all on function public.set_recovery_codes(text[]) from public, anon;
grant execute on function public.set_recovery_codes(text[]) to authenticated;

create or replace function public.recovery_codes_left()
returns integer
language sql stable security definer
set search_path = ''
as $$
  select count(*)::integer from public.recovery_codes where user_id = auth.uid() and used_at is null
$$;
revoke all on function public.recovery_codes_left() from public, anon;
grant execute on function public.recovery_codes_left() to authenticated;

/* Spend one code. Server only: the API then removes the lost authenticator
   with the admin API, which is what "let you in once, then set it up again"
   means. */
create or replace function public.spend_recovery_code(p_user uuid, p_code text)
returns boolean
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.recovery_codes
     set used_at = now()
   where user_id = p_user and code_hash = public.code_hash(p_code) and used_at is null;
  if not found then return false; end if;
  update public.profiles set twofa_reset_at = now() where id = p_user;
  return true;
end $$;
revoke all on function public.spend_recovery_code(uuid, text) from public, anon, authenticated;
grant execute on function public.spend_recovery_code(uuid, text) to service_role;

/* After an authenticator is added or removed: bring the profile's flags —
   which the console and admin_set_role read — in line with Auth's record,
   and drop the recovery codes of an account that no longer has 2FA. */
create or replace function public.refresh_twofa()
returns boolean
language plpgsql security definer
set search_path = ''
as $$
declare v_on boolean := public.has_mfa(auth.uid());
begin
  if auth.uid() is null then return false; end if;
  update public.profiles
     set twofa_on = v_on,
         twofa_since = case when v_on then coalesce(twofa_since, now()) else null end,
         twofa_reset_at = case when v_on then null else twofa_reset_at end
   where id = auth.uid();
  if not v_on then delete from public.recovery_codes where user_id = auth.uid(); end if;
  return v_on;
end $$;
revoke all on function public.refresh_twofa() from public, anon;
grant execute on function public.refresh_twofa() to authenticated;

/* ------------------------------------------------------------ the old record */

update public.profiles p
   set twofa_reset_at = now()
 where exists (select 1 from public.two_factor t where t.user_id = p.id);
delete from public.two_factor;
