/* Applied as involets_timer_started_at.

   start_time is 'HH:MM' for the timesheet to draw, and created_at is when the
   row was written — neither answers "how long has this been running". They
   coincide for an entry the extension creates and diverge for one resumed on
   the desk, so stopping a timer from the other surface computed the wrong
   duration. */

alter table public.entries
  add column started_at timestamptz;

comment on column public.entries.started_at is
  'Set when running becomes true, cleared when it stops. The only honest basis for elapsed time.';

update public.entries set started_at = created_at where running and started_at is null;
