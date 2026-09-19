/* The inbound secret moves from a database setting to the Vault.
 *
 * 0020 kept it in app.settings.inbound_secret, on the reasoning that a GUC has
 * no row to select and so cannot be read with the anon key. Sound, and not
 * available here: Supabase does not grant ALTER DATABASE ... SET to any role
 * this project can connect as, so the setting could never be given a value.
 * A gate that cannot be configured is a gate that refuses everybody, which is
 * at least the safe direction to fail in, but it is not inbound mail working.
 *
 * The Vault is the same idea with a key management system behind it: the
 * value is encrypted at rest, vault.decrypted_secrets is readable only by
 * privileged roles, and a SECURITY DEFINER function can see through it while
 * anon still cannot. The function below is the only thing that reads it.
 *
 * The value itself is derived from RESEND_WEBHOOK_SECRET rather than chosen
 * next to it — see the note in api/mail/inbound.js. One value to configure,
 * two halves that cannot drift, and a one-way hash so this row is worth
 * nothing anywhere else even if it were read.
 */

create or replace function public.ingest_inbound_mail(
  p_secret     text,
  p_message_id text,
  p_from       text,
  p_subject    text,
  p_body       text,
  p_ticket     text default null
)
returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_expected text;
  v_from     text := lower(trim(coalesce(p_from, '')));
  v_body     text := trim(coalesce(p_body, ''));
  v_ticket   public.support_tickets%rowtype;
  v_seen     text;
begin
  select decrypted_secret into v_expected
    from vault.decrypted_secrets
   where name = 'involets_inbound_secret';

  /* Missing means refuse, not allow. A project restored without its Vault
     would otherwise accept anything from anyone. */
  if v_expected is null or v_expected = '' then
    raise exception 'inbound mail is not configured';
  end if;
  if p_secret is distinct from v_expected then
    raise exception 'no';
  end if;

  if p_message_id is null or p_message_id = '' then
    raise exception 'a message id is required';
  end if;

  /* Already handled. Answering with the earlier outcome rather than an error
     is what lets Resend stop retrying. */
  select outcome into v_seen from public.inbound_mail where message_id = p_message_id;
  if found then
    return jsonb_build_object('outcome', v_seen, 'duplicate', true);
  end if;

  if v_body = '' then
    insert into public.inbound_mail (message_id, from_address, subject, outcome)
    values (p_message_id, v_from, coalesce(p_subject, ''), 'empty');
    return jsonb_build_object('outcome', 'empty');
  end if;

  if p_ticket is not null and p_ticket <> '' then
    select * into v_ticket from public.support_tickets where id = p_ticket;
  end if;

  /* THE FROM HEADER IS NOT AN IDENTITY. Anyone can put any address in it, so
     matching on it alone would let a stranger write into a named thread as
     the person who owns it. It is used the other way round: as a second
     condition the addressed thread has to satisfy, never as the thing that
     finds the thread. A reply that fails it is recorded and dropped, where a
     human can see that it happened. */
  if v_ticket.id is null
     or lower(coalesce(v_ticket.who ->> 'email', '')) <> v_from
     or v_from = '' then
    insert into public.inbound_mail (message_id, ticket_id, from_address, subject, outcome)
    values (p_message_id, v_ticket.id, v_from, coalesce(p_subject, ''),
            case when v_ticket.id is null then 'no-thread' else 'wrong-sender' end);
    return jsonb_build_object('outcome', case when v_ticket.id is null then 'no-thread' else 'wrong-sender' end);
  end if;

  insert into public.support_messages (id, ticket_id, side, author, body, via, at)
  values ('g-in-' || replace(gen_random_uuid()::text, '-', ''),
          v_ticket.id, 'user',
          coalesce(nullif(v_ticket.who ->> 'name', ''), v_from),
          v_body, 'email', now());

  /* The same move the app makes when a reply is typed in: the ball is with
     Involets, the sender has plainly read their own words, and staff have not
     seen this yet — read_staff is left where it was, which is what makes the
     console bell count it. A closed ticket reopens, because somebody writing
     back is the definition of not finished. */
  update public.support_tickets
     set status = 'us',
         updated_at = now(),
         read_user = now()
   where id = v_ticket.id;

  insert into public.inbound_mail (message_id, ticket_id, from_address, subject, outcome)
  values (p_message_id, v_ticket.id, v_from, coalesce(p_subject, ''), 'filed');

  return jsonb_build_object('outcome', 'filed', 'ticket', v_ticket.id);
end;
$$;

revoke all on function public.ingest_inbound_mail(text, text, text, text, text, text) from public;
grant execute on function public.ingest_inbound_mail(text, text, text, text, text, text) to anon, authenticated;
