/* Involets — the working store, in Postgres.

   The prototype kept everything in one localStorage snapshot
   (involet.data.v4). This is that snapshot normalised, with one rule carried
   over from app/involets-store.jsx: nothing is stored that can be counted.
   A project's tracked minutes and a client's unbilled value stay derived —
   they live in views here, never in columns, so they cannot drift.

   Record ids stay TEXT ('wr', 'e1', 'INV-0142', 'T-1046'). They are the ids
   the screens already read, and they are unique per person, not globally, so
   every table is keyed (user_id, id). */

-- ---------------------------------------------------------------- people ---

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text not null,
  name        text not null default '',
  role        text not null default 'user' check (role in ('user', 'staff')),
  avatar      text,
  created_at  timestamptz not null default now()
);

comment on table public.profiles is
  'One row per signed-up person. role=staff is what the console checks; it is set by hand, never by sign-up.';

/* Staff reads appear in half the policies below, so the check is a function
   rather than a subquery repeated nine times. SECURITY DEFINER because a
   policy on profiles cannot read profiles without recursing. */
create function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'staff'
  );
$$;

/* The business record behind every invoice: name, address, tax label, how a
   client is told to pay. One row per person, created with the account. */
create table public.business_settings (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  name        text not null default '',
  address     text not null default '',
  email       text not null default '',
  phone       text not null default '',
  accent      text not null default '#4F5CB2',
  currency    text not null default '$',
  tax_label   text not null default 'VAT',
  tax_rate    numeric(6,3) not null default 0,
  payment     text not null default '',
  footer      text not null default '',
  updated_at  timestamptz not null default now()
);

-- ------------------------------------------------------------- the work ---

create table public.clients (
  user_id     uuid not null references auth.users (id) on delete cascade,
  id          text not null,
  name        text not null,
  contact     text not null default '',
  email       text not null default '',
  address     text not null default '',
  created_at  timestamptz not null default now(),
  primary key (user_id, id)
);

create table public.projects (
  user_id         uuid not null references auth.users (id) on delete cascade,
  id              text not null,
  name            text not null,
  client_id       text,
  tint            text not null default 'sky',
  model           text not null default 'hourly' check (model in ('hourly', 'fixed')),
  rate            numeric(12,2) not null default 0,
  price           numeric(12,2) not null default 0,
  billed          numeric(12,2) not null default 0,
  billed_minutes  integer not null default 0,
  /* the life of the project before the entry list starts — see IV.recount */
  history_minutes integer not null default 0,
  archived        boolean not null default false,
  created_at      timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, client_id) references public.clients (user_id, id) on delete set null
);

create table public.entries (
  user_id     uuid not null references auth.users (id) on delete cascade,
  id          text not null,
  project_id  text,
  description text not null default '',
  day         text not null default 'today',
  entry_date  date,
  start_time  text not null default '',
  minutes     integer not null default 0 check (minutes >= 0),
  billable    boolean not null default true,
  billed      boolean not null default false,
  running     boolean not null default false,
  note        text,
  share       boolean not null default false,
  created_at  timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, project_id) references public.projects (user_id, id) on delete cascade
);

create index entries_by_project on public.entries (user_id, project_id);
create index entries_by_day     on public.entries (user_id, entry_date desc);

/* A running timer is a single fact about a person, not a property of a row:
   two running entries is not a state the desk can draw. */
create unique index entries_one_running
  on public.entries (user_id) where running;

create table public.invoices (
  user_id       uuid not null references auth.users (id) on delete cascade,
  id            text not null,
  client_id     text,
  project       text not null default '',
  status        text not null default 'draft'
                check (status in ('draft', 'sent', 'paid', 'overdue', 'void')),
  currency      text not null default 'USD',
  issued        date,
  due           date,
  amount        numeric(12,2) not null default 0,
  subtotal      numeric(12,2) not null default 0,
  tax           numeric(12,2) not null default 0,
  total         numeric(12,2) not null default 0,
  /* the line items and the payment snapshot as issued: both are frozen at
     the moment of issue, so they are documents rather than live joins */
  lines         jsonb not null default '[]'::jsonb,
  pay           jsonb not null default '[]'::jsonb,
  paid_at       timestamptz,
  created_at    timestamptz not null default now(),
  primary key (user_id, id),
  foreign key (user_id, client_id) references public.clients (user_id, id) on delete set null
);

create index invoices_by_status on public.invoices (user_id, status);

/* Deleting is reversible here, exactly as the desk's trash is. */
create table public.trash (
  user_id     uuid not null references auth.users (id) on delete cascade,
  id          text not null,
  kind        text not null,
  payload     jsonb not null,
  removed_at  timestamptz not null default now(),
  primary key (user_id, id)
);

-- ------------------------------------------------------- desk and store ---

/* The desk as the person left it: window positions, wallpaper, widgets.
   Opaque on purpose — the shapes belong to involets-desktop.jsx, and this
   table should not need a migration every time one gains a field. */
create table public.desktop_state (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  state       jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

/* window.IVMETA — the App Store's editable layer: version, beta, extra,
   spec, queue, state, ident, history. Same reason for jsonb as above. */
create table public.store_meta (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  meta        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now()
);

-- ------------------------------------------------------------ two-factor ---

/* The record, never the arithmetic — IV2FA still verifies codes in the
   browser through crypto.subtle. The secret is readable only by its owner:
   the console gets public.two_factor_status, which carries whether it is on
   and nothing else. */
create table public.two_factor (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  secret      text not null,
  enabled_at  timestamptz not null default now(),
  codes       jsonb not null default '[]'::jsonb
);

/* A view has no row policies of its own, so the reader is filtered here:
   definer rights to see past two_factor's owner-only policy, and one WHERE
   to give back exactly the two audiences that may look. */
create view public.two_factor_status
with (security_invoker = off) as
  select user_id, enabled_at, jsonb_array_length(codes) as code_count,
         (select count(*) from jsonb_array_elements(codes) c
          where (c ->> 'used')::boolean is not true) as codes_left
  from public.two_factor
  where user_id = auth.uid() or public.is_staff();

-- --------------------------------------------------------------- support ---

create table public.support_tickets (
  id          text primary key,
  user_id     uuid references auth.users (id) on delete set null,
  subject     text not null,
  status      text not null default 'us' check (status in ('us', 'you', 'closed')),
  priority    text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  assignee    text,
  who         jsonb not null default '{}'::jsonb,
  context     jsonb not null default '{}'::jsonb,
  opened_at   timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  /* each side keeps its own mark — that is what the badges count */
  read_user   timestamptz,
  read_staff  timestamptz
);

create index tickets_by_owner  on public.support_tickets (user_id, updated_at desc);
create index tickets_by_status on public.support_tickets (status, updated_at desc);

create table public.support_messages (
  id          text primary key,
  ticket_id   text not null references public.support_tickets (id) on delete cascade,
  side        text not null check (side in ('user', 'staff')),
  author      text not null default '',
  body        text not null default '',
  attachments jsonb not null default '[]'::jsonb,
  at          timestamptz not null default now()
);

create index messages_by_ticket on public.support_messages (ticket_id, at);

/* Internal notes are staff-only, in the policies below as well as by habit. */
create table public.support_notes (
  id          text primary key,
  ticket_id   text not null references public.support_tickets (id) on delete cascade,
  author      text not null default '',
  body        text not null default '',
  at          timestamptz not null default now()
);

/* T-1046, T-1047 — one counter for everybody, because a ticket id is quoted
   to staff and has to be unique across the queue, not per desk. */
create sequence public.ticket_seq start with 1050;

-- ------------------------------------------------------------------ mail ---

/* Every message Involets sends. The prototype called this the outbox and
   nothing left the browser; now Resend delivers it and this is the record of
   what went out — the freelancer's Support → Emails list and the console's
   Emails → Outbox both read this table. */
create table public.mail_log (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid references auth.users (id) on delete set null,
  to_address  text not null,
  name        text not null default '',
  subject     text not null,
  kind        text not null default 'notice'
              check (kind in ('verify', 'ticket', 'reply', 'security', 'notice')),
  lines       jsonb not null default '[]'::jsonb,
  action      jsonb,
  ref         text,
  provider_id text,
  status      text not null default 'queued'
              check (status in ('queued', 'sent', 'failed')),
  error       text,
  read        boolean not null default false,
  sent_at     timestamptz not null default now()
);

create index mail_by_address on public.mail_log (to_address, sent_at desc);
create index mail_by_owner   on public.mail_log (user_id, sent_at desc);
