/* entry_date, for the rows written before anything filled it.
 *
 * entry_date was added in 0001 and nothing ever wrote to it: the store carries
 * a day KEY ('today', 'thursday', 'lastfri') rather than a date, and the sync
 * sent that key to a date column, which is to say it sent null. Every row
 * written before the client started resolving the key had an empty date, and
 * entries_by_day — the index the whole timesheet reads through — indexed
 * nothing.
 *
 * Two kinds of row are left behind by that, and they are not the same problem.
 *
 * A row whose `day` is already an ISO date carries its own answer. Those are
 * recovered exactly, below, and there is no judgement in it.
 *
 * A row whose `day` is a relative key does not. 'thursday' means the most
 * recent Thursday RELATIVE TO WHOEVER IS ASKING, and the only anchor the
 * server has is created_at — which is when the row reached the database, not
 * when the work happened. An entry filed on Monday for last Thursday would be
 * dated wrong, and this is billing data: a date that is confidently wrong ends
 * up on an invoice, while a date that is absent is merely absent. So those
 * rows are left null deliberately, and the count is raised as a notice rather
 * than guessed at.
 *
 * On the production database as this is written the backfill is a no-op —
 * every row already has a date, because the sync mirrors the whole desk on
 * each push and rewrote all nine of them the moment the client learned to
 * resolve the key. It is still worth running: any database restored from
 * before that, and any account whose browser has not pushed since, still has
 * the empty column.
 */

do $$
declare
  v_fixed  integer;
  v_stuck  integer;
begin
  with recovered as (
    update public.entries
       set entry_date = day::date
     where entry_date is null
       and day ~ '^\d{4}-\d{2}-\d{2}$'
    returning 1
  )
  select count(*) into v_fixed from recovered;

  select count(*) into v_stuck
    from public.entries
   where entry_date is null;

  raise notice 'entry_date: % row(s) recovered from an ISO day', v_fixed;
  if v_stuck > 0 then
    raise notice 'entry_date: % row(s) left null — their day is a relative key and the date cannot be recovered without inventing it', v_stuck;
  end if;
end
$$;

/* And the same rule, from now on, so the column cannot quietly go empty again.
 *
 * The client resolves the key and sends a real date; this is only the floor
 * under that. It fires when a date is absent and the day says plainly what it
 * should be, and it never touches a date that is already there — an entry
 * moved to another day is the client's decision to make, not this trigger's. */
create or replace function public.entries_fill_entry_date()
returns trigger
language plpgsql
as $$
begin
  if new.entry_date is null and new.day ~ '^\d{4}-\d{2}-\d{2}$' then
    new.entry_date := new.day::date;
  end if;
  return new;
end;
$$;

drop trigger if exists entries_fill_entry_date on public.entries;
create trigger entries_fill_entry_date
  before insert or update on public.entries
  for each row execute function public.entries_fill_entry_date();

comment on column public.entries.entry_date is
  'The day the work happened. Written by the client, which is the only place that can resolve a relative day key; backfilled from an ISO `day` where one was stored.';
