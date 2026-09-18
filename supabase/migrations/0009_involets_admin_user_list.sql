/* Applied as involets_admin_user_list.

   The Users pane invented 24,812 people from a seeded random sequence — right
   for a design with no database behind it, wrong on a console a real person
   opens. The console states its own rule on screen: "Counts, dates and
   account state only." This returns exactly that; a COUNT of invoices is not
   an invoice, and the row policies still refuse staff every one of those
   tables. */

create function public.admin_user_list()
returns table (
  id uuid, email text, name text, role text, created_at timestamptz,
  onboarded boolean, twofa_on boolean,
  project_count bigint, invoice_count bigint, entry_count bigint,
  last_activity timestamptz
)
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'staff only'; end if;
  return query
  select p.id, p.email, p.name, p.role, p.created_at,
         p.onboarded_at is not null, p.twofa_on,
         (select count(*) from public.projects x where x.user_id = p.id),
         (select count(*) from public.invoices x where x.user_id = p.id),
         (select count(*) from public.entries  x where x.user_id = p.id),
         greatest(p.created_at,
           (select max(e.created_at) from public.entries  e where e.user_id = p.id),
           (select max(i.created_at) from public.invoices i where i.user_id = p.id))
  from public.profiles p order by p.created_at desc;
end;
$$;

revoke execute on function public.admin_user_list() from anon, public;
grant execute on function public.admin_user_list() to authenticated;
