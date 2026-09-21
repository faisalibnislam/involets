/* Two tightenings after 0029, from the security advisor.
 *
 * my_sessions() answered any signed-in session — including one that has the
 * password but has not given its code yet. The list of devices and the
 * places they were used is exactly what somebody holding a stolen password
 * should not be shown, so it now answers only a session session_ok() trusts.
 *
 * session_ok() needs no grant to anon: every policy that calls it is TO
 * authenticated, and for a signed-out caller it only ever returned true.
 */
revoke execute on function public.session_ok() from anon;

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
     and public.session_ok()
     and (s.not_after is null or s.not_after > now())
   order by (s.id = public.jwt_session()) desc,
            greatest(s.created_at, s.updated_at, s.refreshed_at::timestamptz, m.last_seen) desc
$$;
revoke all on function public.my_sessions() from public, anon;
grant execute on function public.my_sessions() to authenticated;
