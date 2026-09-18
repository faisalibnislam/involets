/* Applied as involets_mail_rpc. Recording a send, without handing the
   deployment a master key.

   mail_log is read-only to everybody, because a reader must not be able to
   forge a delivery record. The obvious way to write it was the service role
   key — a credential that can read and rewrite every row in the database, for
   the sake of two inserts. These do the same job with none of that reach:
   SECURITY DEFINER so they write past the policy, bounded to the caller so
   there is nothing to forge. */

create function public.record_mail(
  p_to text, p_name text, p_subject text, p_kind text,
  p_lines jsonb, p_action jsonb, p_ref text
)
returns uuid language plpgsql security definer set search_path = public as $$
declare new_id uuid; owner uuid;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;

  /* The row belongs to the recipient when the recipient is a known account —
     that is what puts a staff reply in the freelancer's Emails list — and to
     the sender otherwise. Resolved HERE, from the address, rather than taken
     from the request. */
  select id into owner from public.profiles where lower(email) = lower(p_to);

  insert into public.mail_log (user_id, to_address, name, subject, kind, lines, action, ref, status)
  values (coalesce(owner, auth.uid()), lower(p_to), coalesce(p_name, ''), p_subject,
          p_kind, coalesce(p_lines, '[]'::jsonb), p_action, p_ref, 'queued')
  returning id into new_id;

  return new_id;
end;
$$;

create function public.mark_mail(
  p_id uuid, p_status text, p_provider_id text default null, p_error text default null
)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_status not in ('queued', 'sent', 'failed') then raise exception 'unknown status'; end if;
  update public.mail_log
     set status = p_status,
         provider_id = coalesce(p_provider_id, provider_id),
         error = p_error
   where id = p_id and (user_id = auth.uid() or public.is_staff());
end;
$$;

create function public.mark_mail_read(p_id uuid default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.mail_log set read = true
   where user_id = auth.uid() and (p_id is null or id = p_id);
end;
$$;

revoke execute on function public.record_mail(text, text, text, text, jsonb, jsonb, text) from anon, public;
revoke execute on function public.mark_mail(uuid, text, text, text) from anon, public;
revoke execute on function public.mark_mail_read(uuid) from anon, public;

grant execute on function public.record_mail(text, text, text, text, jsonb, jsonb, text) to authenticated;
grant execute on function public.mark_mail(uuid, text, text, text) to authenticated;
grant execute on function public.mark_mail_read(uuid) to authenticated;
