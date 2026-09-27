/* Everything Involets keeps on Supabase, as one JSON document.
 *
 * Read-only. Run it against the production project (the Supabase SQL editor,
 * or `psql "$DATABASE_URL" -At -f scripts/supabase-export.sql > export.json`)
 * and hand the file to scripts/move-from-supabase.mjs.
 *
 * THE FILE HOLDS SECRETS: every password hash, every authenticator secret,
 * every recovery-code hash. Keep it out of the repository (it is .gitignored
 * as supabase-export*.json), move it only between machines you trust, and
 * delete it once the move is done.
 *
 * auth.users and auth.mfa_factors are Supabase Auth's own tables — only a
 * connection with the service role or the postgres user can read them.
 */
select json_build_object(
  'exportedAt', now(),

  'users', (select coalesce(json_agg(json_build_object(
      'id', u.id,
      'email', u.email,
      'passwordHash', u.encrypted_password,
      'emailConfirmedAt', u.email_confirmed_at,
      'createdAt', u.created_at,
      'metaName', u.raw_user_meta_data ->> 'name'
    )), '[]') from auth.users u),

  /* The authenticator itself, so the app on each phone goes on working. */
  'factors', (select coalesce(json_agg(json_build_object(
      'userId', f.user_id,
      'secret', f.secret,
      'createdAt', f.created_at,
      'updatedAt', f.updated_at
    )), '[]') from auth.mfa_factors f
    where f.status = 'verified' and f.factor_type = 'totp'),

  'profiles',          (select coalesce(json_agg(t), '[]') from public.profiles t),
  'business_settings', (select coalesce(json_agg(t), '[]') from public.business_settings t),
  'clients',           (select coalesce(json_agg(t), '[]') from public.clients t),
  'projects',          (select coalesce(json_agg(t), '[]') from public.projects t),
  'entries',           (select coalesce(json_agg(t), '[]') from public.entries t),
  'invoices',          (select coalesce(json_agg(t), '[]') from public.invoices t),
  'trash',             (select coalesce(json_agg(t), '[]') from public.trash t),
  'desktop_state',     (select coalesce(json_agg(t), '[]') from public.desktop_state t),
  'store_meta',        (select coalesce(json_agg(t), '[]') from public.store_meta t),
  'recovery_codes',    (select coalesce(json_agg(t), '[]') from public.recovery_codes t),
  'device_trust',      (select coalesce(json_agg(t), '[]') from public.device_trust t),

  /* Where each account's trusted sign-ins have been, so the "new country"
     rule does not treat everybody as new the day after the move. */
  'countries', (select coalesce(json_agg(json_build_object(
      'userId', m.user_id, 'countryCode', m.country_code, 'lastSeen', m.last_seen
    )), '[]') from (
      select user_id, country_code, max(last_seen) as last_seen
        from public.session_meta
       where verified and country_code is not null and country_code <> ''
       group by user_id, country_code
    ) m),

  'support_tickets',  (select coalesce(json_agg(t), '[]') from public.support_tickets t),
  'support_messages', (select coalesce(json_agg(t), '[]') from public.support_messages t),
  'support_notes',    (select coalesce(json_agg(t), '[]') from public.support_notes t),
  'mail_log',         (select coalesce(json_agg(t), '[]') from public.mail_log t),
  'inbound_mail',     (select coalesce(json_agg(t), '[]') from public.inbound_mail t),
  'announcements',    (select coalesce(json_agg(t), '[]') from public.announcements t),
  'feature_flags',    (select coalesce(json_agg(t), '[]') from public.feature_flags t),
  'audit_log',        (select coalesce(json_agg(t), '[]') from public.audit_log t),

  'ticketSeq', (select last_value from public.ticket_seq)
);
