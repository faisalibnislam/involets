/* The figures that are counted, not stored.

   app/involets-store.jsx keeps one rule: a project's tracked minutes, a
   client's project count and a client's unbilled value are all derived from
   the entries and the invoices, so they can never drift. These views are that
   rule moved to where the data now lives. Screens read them exactly as they
   read IV.recount's output.

   security_invoker = on so each view is filtered by the reader's own policies
   rather than the owner's — a view is not a way around row level security. */

create view public.project_totals with (security_invoker = on) as
  select
    p.user_id,
    p.id,
    /* the whole life of the project: the fortnight of entries below, plus
       everything before the list starts */
    p.history_minutes + coalesce(sum(e.minutes) filter (where e.billable), 0)
      + coalesce(sum(e.minutes) filter (where not e.billable), 0) as tracked_minutes,
    p.history_minutes + coalesce(sum(e.minutes) filter (where e.billable), 0) as billable_minutes,
    p.billed_minutes,
    count(e.id) as entry_count,
    case p.model
      when 'hourly' then round(
        greatest(0, p.history_minutes + coalesce(sum(e.minutes) filter (where e.billable), 0) - p.billed_minutes)
        / 60.0 * p.rate, 2)
      else greatest(0, p.price - p.billed)
    end as unbilled_value
  from public.projects p
  left join public.entries e on e.user_id = p.user_id and e.project_id = p.id
  group by p.user_id, p.id, p.history_minutes, p.billed_minutes, p.model, p.rate, p.price, p.billed;

create view public.client_totals with (security_invoker = on) as
  select
    c.user_id,
    c.id,
    coalesce((
      select sum(i.total) from public.invoices i
      where i.user_id = c.user_id and i.client_id = c.id and i.status in ('sent', 'overdue')
    ), 0) as outstanding,
    coalesce((
      select sum(t.unbilled_value) from public.project_totals t
      join public.projects p on p.user_id = t.user_id and p.id = t.id
      where p.user_id = c.user_id and p.client_id = c.id and not p.archived
    ), 0) as unbilled,
    (
      select count(*) from public.projects p
      where p.user_id = c.user_id and p.client_id = c.id and not p.archived
    ) as projects,
    exists (
      select 1 from public.invoices i
      where i.user_id = c.user_id and i.client_id = c.id and i.status = 'overdue'
    ) as overdue
  from public.clients c;

grant select on public.project_totals, public.client_totals to authenticated;

-- ------------------------------------------------------------ new account ---

/* A desk exists the moment an account does: the profile and the business
   record are written here rather than on first sign-in, so nothing downstream
   has to cope with a signed-in person who has no rows at all. */
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'name', '')
  )
  on conflict (id) do nothing;

  insert into public.business_settings (user_id, name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', ''),
    new.email
  )
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------- housekeeping ---

create function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger touch_business  before update on public.business_settings
  for each row execute function public.touch_updated_at();
create trigger touch_desktop   before update on public.desktop_state
  for each row execute function public.touch_updated_at();
create trigger touch_storemeta before update on public.store_meta
  for each row execute function public.touch_updated_at();
create trigger touch_ticket    before update on public.support_tickets
  for each row execute function public.touch_updated_at();

/* T-1050 onward, from the shared counter. A ticket id is quoted to staff, so
   it is unique across the queue rather than per desk. */
create function public.next_ticket_id()
returns text
language sql
volatile
as $$
  select 'T-' || nextval('public.ticket_seq')::text;
$$;

grant execute on function public.next_ticket_id() to authenticated;
