/* Owners, admins and support — more than one of each, and what they may see.
 *
 * The console had two roles and neither of them was in the database: GRANTS in
 * involets-admin.jsx is a hard-coded table of 'support' and 'admin', and
 * profiles.role only ever said 'staff'. So there was exactly one kind of staff
 * account, and no way to make a second one except by hand in SQL.
 *
 * Three things here:
 *
 *   role        'user' | 'support' | 'admin' | 'owner'
 *   sections    which console sections this person may open, or null for
 *               whatever their role allows by default
 *   root_owner  the account that set the console up. It cannot be demoted, by
 *               anybody, including itself — see the guard in admin_set_role.
 *               There is exactly one, and no function here can create another.
 *
 * Permissions are per SECTION, matching the console's own sidebar, rather than
 * per verb. A section is either open to you or not there at all, which is a
 * thing you can hold in your head while looking at the screen.
 */

/* role has been CHECK (role in (user, staff)) since 0001, so widening the
   vocabulary has to start by widening that — the first UPDATE below fails on
   it otherwise, and the whole migration with it. 'staff' stays in the list:
   nothing should break because a row was written before this ran. */
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role = any (array['user', 'support', 'admin', 'owner', 'staff']));

alter table public.profiles
  add column if not exists root_owner boolean not null default false,
  add column if not exists sections text[];

comment on column public.profiles.sections is
  'Console sections this person may open. NULL means the role default.';
comment on column public.profiles.root_owner is
  'The permanent owner. Never more than one; never demotable.';

/* The account that already had the console keeps it, as the permanent owner. */
update public.profiles
   set role = 'owner', root_owner = true
 where role = 'staff';

/* One root owner, enforced rather than promised. */
create unique index if not exists profiles_one_root_owner
  on public.profiles ((true)) where root_owner;

/* ---------------------------------------------------------------- gates --- */

/* is_staff() asked for role = 'staff' exactly. The moment that row said
   'owner' instead, every policy and SECURITY DEFINER function that leans on
   this would have refused the person who owns the console. */
create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.role in ('owner', 'admin', 'support', 'staff')
  );
$$;

create or replace function public.is_owner()
returns boolean
language sql
stable
security definer
set search_path to 'public'
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'owner'
  );
$$;

/* --------------------------------------------------------------- the team --- */

/* Readable by any staff member — knowing who else is on the console is not a
   privilege — but only an owner can change any of it. */
create or replace function public.admin_staff_list()
returns table (
  id uuid, email text, name text, role text,
  sections text[], root_owner boolean, created_at timestamptz
)
language plpgsql
stable
security definer
set search_path to 'public'
as $$
begin
  if not public.is_staff() then
    raise exception 'staff only';
  end if;

  return query
  select p.id, p.email, p.name, p.role, p.sections, p.root_owner, p.created_at
  from public.profiles p
  where p.role in ('owner', 'admin', 'support')
  order by
    case p.role when 'owner' then 0 when 'admin' then 1 else 2 end,
    p.name, p.email;
end;
$$;

/* Promoting somebody means finding an account that already exists. Exact
   match on the address, never a prefix or a pattern: this is reachable by
   every staff member and a LIKE here would be a way to read the user table
   one letter at a time. */
create or replace function public.admin_find_account(p_email text)
returns table (id uuid, email text, name text, role text)
language plpgsql
stable
security definer
set search_path to 'public'
as $$
begin
  if not public.is_owner() then
    raise exception 'owners only';
  end if;

  return query
  select p.id, p.email, p.name, p.role
  from public.profiles p
  where lower(p.email) = lower(trim(p_email))
  limit 1;
end;
$$;

create or replace function public.admin_set_role(p_id uuid, p_role text)
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_root boolean;
begin
  if not public.is_owner() then
    raise exception 'owners only';
  end if;

  if p_role not in ('user', 'support', 'admin', 'owner') then
    raise exception 'unknown role: %', p_role;
  end if;

  select root_owner into v_root from public.profiles where id = p_id;
  if v_root is null then
    raise exception 'no such account';
  end if;

  /* The permanent owner stays the owner. This is the one rule that cannot be
     talked round: without it the console can be emptied of owners and the only
     way back in is a hand-written UPDATE against the database. */
  if v_root then
    raise exception 'the permanent owner cannot be changed';
  end if;

  update public.profiles set role = p_role where id = p_id;
end;
$$;

create or replace function public.admin_set_sections(p_id uuid, p_sections text[])
returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_root boolean;
begin
  if not public.is_owner() then
    raise exception 'owners only';
  end if;

  select root_owner into v_root from public.profiles where id = p_id;
  if v_root is null then
    raise exception 'no such account';
  end if;

  /* Not because it would be dangerous, but because it would be a lie: the
     permanent owner sees everything and no checkbox changes that. */
  if v_root then
    raise exception 'the permanent owner sees every section';
  end if;

  update public.profiles set sections = p_sections where id = p_id;
end;
$$;

revoke all on function public.admin_staff_list()             from public;
revoke all on function public.admin_find_account(text)       from public;
revoke all on function public.admin_set_role(uuid, text)     from public;
revoke all on function public.admin_set_sections(uuid, text[]) from public;

grant execute on function public.admin_staff_list()             to authenticated;
grant execute on function public.admin_find_account(text)       to authenticated;
grant execute on function public.admin_set_role(uuid, text)     to authenticated;
grant execute on function public.admin_set_sections(uuid, text[]) to authenticated;
