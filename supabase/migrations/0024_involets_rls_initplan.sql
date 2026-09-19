/* Every policy asked the same question once per row.
 *
 * `user_id = auth.uid()` is evaluated for each row a query touches, because
 * Postgres cannot know the function is constant for the statement. Wrapping it
 * as `(select auth.uid())` makes it an InitPlan: computed once, compared many
 * times. The logic is identical — a scalar subquery over a function with no
 * arguments and no correlation to the row.
 *
 * AND is_staff(), WHICH THE LINTER CANNOT SEE.
 *
 * It flags auth.<fn>() and current_setting() by name, so the eighteen policies
 * it listed are the ones mentioning auth.uid() directly. But is_staff() is the
 * expensive one: it is a SECURITY DEFINER function that SELECTS from profiles,
 * so leaving it bare would have left a table read per row in the policies this
 * migration claims to have fixed. It is hoisted the same way, everywhere it
 * appears. Same reasoning, same guarantee: stable, no arguments, not
 * correlated.
 *
 * ALTER rather than DROP and CREATE. The command, the roles and whether the
 * policy is permissive or restrictive all stay exactly as they were, and there
 * is no window — not even inside a transaction — where a table sits unguarded.
 *
 * Honest about the size of the prize: this account has nine time entries, so
 * nothing here is measurable today. It is correctness against the day it is.
 */

/* ---- one row each, the whole of a person's own desk ---- */
alter policy "own row" on public.business_settings
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "own row" on public.clients
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "own row" on public.desktop_state
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "own row" on public.entries
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "own row" on public.invoices
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "own row" on public.projects
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "own row" on public.store_meta
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "own row" on public.trash
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
alter policy "own secret" on public.two_factor
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

/* ---- yours, or everything if you are staff ---- */
alter policy "read own mail" on public.mail_log
  using ((user_id = (select auth.uid())) or (select public.is_staff()));

alter policy "read own profile" on public.profiles
  using ((id = (select auth.uid())) or (select public.is_staff()));
alter policy "write own profile" on public.profiles
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
/* Restrictive, and it stays restrictive: ALTER does not touch that. */
alter policy "no self-promotion" on public.profiles
  with check (role = (select p.role from public.profiles p where p.id = (select auth.uid())));

alter policy "open own ticket" on public.support_tickets
  with check ((user_id = (select auth.uid())) or (select public.is_staff()));
alter policy "read own or all as staff" on public.support_tickets
  using ((user_id = (select auth.uid())) or (select public.is_staff()));
alter policy "update own or all as staff" on public.support_tickets
  using ((user_id = (select auth.uid())) or (select public.is_staff()))
  with check ((user_id = (select auth.uid())) or (select public.is_staff()));

alter policy "read messages on a visible ticket" on public.support_messages
  using (exists (
    select 1 from public.support_tickets t
    where t.id = support_messages.ticket_id
      and ((t.user_id = (select auth.uid())) or (select public.is_staff()))));
/* The second half says a staff message may only be written by staff, and a
   user's only by a user. Unchanged but for the hoist. */
alter policy "write on a visible ticket" on public.support_messages
  with check ((exists (
    select 1 from public.support_tickets t
    where t.id = support_messages.ticket_id
      and ((t.user_id = (select auth.uid())) or (select public.is_staff()))))
    and ((side = 'staff'::text) = (select public.is_staff())));

/* ---- staff-only tables: not flagged, because the only call is is_staff() ---- */
alter policy "anyone signed in may read" on public.announcements
  using (live or (select public.is_staff()));
alter policy "staff may post" on public.announcements
  using ((select public.is_staff())) with check ((select public.is_staff()));
alter policy "staff may read" on public.audit_log
  using ((select public.is_staff()));
alter policy "staff may append" on public.audit_log
  with check ((select public.is_staff()));
alter policy "staff may change" on public.feature_flags
  using ((select public.is_staff())) with check ((select public.is_staff()));
alter policy "inbound_mail_staff_read" on public.inbound_mail
  using ((select public.is_staff()));
alter policy "notes are staff only" on public.support_notes
  using ((select public.is_staff())) with check ((select public.is_staff()));
