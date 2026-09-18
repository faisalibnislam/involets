/* Applied as involets_console_tables.

   Feature flags, announcements and the audit log were arrays in the module.
   Toggling a flag changed nothing, posting an announcement survived until the
   next reload, and the audit log listed actions nobody took — which is worse
   than no audit trail, because it looks like evidence. */

create table public.feature_flags (
  key text primary key, label text not null, description text not null default '',
  state text not null default 'off' check (state in ('off','partial','on')),
  pct integer not null default 0 check (pct between 0 and 100),
  updated_at timestamptz not null default now(), updated_by text
);

create table public.announcements (
  id uuid primary key default gen_random_uuid(),
  title text not null, body text not null default '',
  audience text not null default 'Everyone',
  posted_at timestamptz not null default now(), posted_by text not null default '',
  live boolean not null default true
);
create index announcements_recent on public.announcements (posted_at desc);

/* Append only: no update policy and no delete policy, anywhere. */
create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  actor text not null, actor_role text not null default 'admin',
  icon text not null default 'scroll-text', what text not null, target text
);
create index audit_recent on public.audit_log (at desc);

alter table public.feature_flags enable row level security;
alter table public.announcements enable row level security;
alter table public.audit_log     enable row level security;

create policy "anyone signed in may read" on public.feature_flags
  for select to authenticated using (true);
create policy "staff may change" on public.feature_flags
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "anyone signed in may read" on public.announcements
  for select to authenticated using (live or public.is_staff());
create policy "staff may post" on public.announcements
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

create policy "staff may read" on public.audit_log
  for select to authenticated using (public.is_staff());
create policy "staff may append" on public.audit_log
  for insert to authenticated with check (public.is_staff());

insert into public.feature_flags (key, label, description, state, pct) values
  ('multi_currency_reports','Multi-currency reports','Reports convert every invoice into one chosen currency.','on',100),
  ('recurring_invoices','Recurring invoices','An invoice that reissues itself on a schedule.','off',0),
  ('client_portal','Client portal','A read-only page a client can open to see what is owed.','off',0),
  ('timer_extension','Browser extension timer','The timer in a Chrome popup, signed in from the desk.','partial',25)
on conflict (key) do nothing;
