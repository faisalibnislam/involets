/* Who may read what.

   One desk belongs to one person: every table in the working set is owner-only
   through auth.uid(), with no staff exception. The console does not read a
   freelancer's projects, clients, invoices or time — it was never able to, and
   turning that on later should be a deliberate change with a reason next to it.

   Support is the shared surface, so it is the exception: staff see the whole
   queue, a person sees their own threads, and internal notes are staff-only on
   both sides of the wall. */

alter table public.profiles          enable row level security;
alter table public.business_settings enable row level security;
alter table public.clients           enable row level security;
alter table public.projects          enable row level security;
alter table public.entries           enable row level security;
alter table public.invoices          enable row level security;
alter table public.trash             enable row level security;
alter table public.desktop_state     enable row level security;
alter table public.store_meta        enable row level security;
alter table public.two_factor        enable row level security;
alter table public.support_tickets   enable row level security;
alter table public.support_messages  enable row level security;
alter table public.support_notes     enable row level security;
alter table public.mail_log          enable row level security;

-- ---------------------------------------------------------------- people ---

create policy "read own profile" on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_staff());

create policy "write own profile" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

/* role is not the account holder's to set. The sign-up trigger writes the row
   as 'user'; making somebody staff is a deliberate act in the dashboard. */
create policy "no self-promotion" on public.profiles
  as restrictive for update to authenticated
  with check (role = (select p.role from public.profiles p where p.id = auth.uid()));

-- ------------------------------------------------- one desk, one person ---

/* Nine tables, one rule. Written out per table rather than through a loop so
   that `\d+` shows the policy on the table it governs. */

create policy "own row" on public.business_settings
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own row" on public.clients
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own row" on public.projects
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own row" on public.entries
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own row" on public.invoices
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own row" on public.trash
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own row" on public.desktop_state
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own row" on public.store_meta
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

/* The secret is the owner's alone. Staff read two_factor_status instead, which
   carries whether it is on and how many recovery codes are left — never the
   shared secret, and never a code. */
create policy "own secret" on public.two_factor
  for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- --------------------------------------------------------------- support ---

create policy "read own or all as staff" on public.support_tickets
  for select to authenticated
  using (user_id = auth.uid() or public.is_staff());

create policy "open own ticket" on public.support_tickets
  for insert to authenticated
  with check (user_id = auth.uid() or public.is_staff());

/* A person may reopen a thread and clear their own read mark; status,
   priority and assignee past that are the console's. The columns are not
   separable in a policy, so the split is enforced in the API layer and this
   keeps the coarse boundary: your own thread, or staff. */
create policy "update own or all as staff" on public.support_tickets
  for update to authenticated
  using (user_id = auth.uid() or public.is_staff())
  with check (user_id = auth.uid() or public.is_staff());

create policy "read messages on a visible ticket" on public.support_messages
  for select to authenticated
  using (exists (
    select 1 from public.support_tickets t
    where t.id = ticket_id and (t.user_id = auth.uid() or public.is_staff())
  ));

/* You write as yourself: a freelancer cannot post a message wearing the
   staff badge, which is what the side check is for. */
create policy "write on a visible ticket" on public.support_messages
  for insert to authenticated
  with check (
    exists (
      select 1 from public.support_tickets t
      where t.id = ticket_id and (t.user_id = auth.uid() or public.is_staff())
    )
    and (side = 'staff') = public.is_staff()
  );

create policy "notes are staff only" on public.support_notes
  for all to authenticated using (public.is_staff()) with check (public.is_staff());

-- ------------------------------------------------------------------ mail ---

/* Read-only to everybody: rows are written by the send endpoint with the
   service key, after Resend has accepted the message. The one thing a reader
   may change is their own read mark, which the API does on their behalf. */
create policy "read own mail" on public.mail_log
  for select to authenticated
  using (user_id = auth.uid() or public.is_staff());

grant select on public.two_factor_status to authenticated;
