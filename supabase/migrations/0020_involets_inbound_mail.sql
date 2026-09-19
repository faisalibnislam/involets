/* A reply by email reaches the thread it is a reply to.
 *
 * Every support email goes out with a Reply-To, and until now replying to one
 * sent the answer into a mailbox nothing read. The freelancer had answered;
 * the console showed a ticket still waiting on them. That is worse than not
 * offering email at all, because the reply looks delivered from where they
 * are standing.
 *
 * WHY THIS IS A FUNCTION AND NOT A SERVICE-ROLE KEY.
 *
 * api/_lib/supabase.js says, at some length, that this deployment holds no
 * key that bypasses row security — mail_log is written through two bounded
 * SECURITY DEFINER functions rather than by a credential that could read
 * every desk in the database. A webhook has no session to act as, so the
 * obvious answer is the very credential that comment refuses. This is the
 * same shape as record_mail instead: one function, one thing it can do, and
 * a shared secret standing in for the session the caller does not have.
 *
 * The secret lives in a database setting rather than a table, so a reader who
 * somehow got the anon key still cannot fetch it and call this — there is no
 * row to select. It is set out of band, next to this migration, and the
 * function refuses rather than defaults when it is missing: an unset secret
 * must not mean an open door.
 */

/* Where a message came from. A reply typed into the app and a reply that
   arrived as email are both the person's words and both belong in the thread,
   but only one of them can be trusted to be them — see the note in
   ingest_inbound_mail on what the From header is worth. */
alter table public.support_messages
  add column if not exists via text not null default 'app'
  check (via in ('app', 'email'));

comment on column public.support_messages.via is
  'app = typed into Involets. email = arrived as a reply and was matched to this thread.';

/* Every accepted delivery, once. Resend retries a webhook it did not get a
   200 from, and a retried reply posted twice is the same sentence twice in
   somebody's thread. The provider's message id is the natural key. */
create table if not exists public.inbound_mail (
  message_id  text primary key,
  ticket_id   text references public.support_tickets (id) on delete set null,
  from_address text not null default '',
  subject     text not null default '',
  outcome     text not null,
  at          timestamptz not null default now()
);

comment on table public.inbound_mail is
  'One row per inbound message Resend handed us, matched or not. The primary key is what makes a retry idempotent.';

create index if not exists inbound_by_time on public.inbound_mail (at desc);

alter table public.inbound_mail enable row level security;

/* Staff can see what arrived and what became of it; nobody else has any
   business reading other people's mail, and the function below writes it as
   definer regardless. */
drop policy if exists inbound_mail_staff_read on public.inbound_mail;
create policy inbound_mail_staff_read on public.inbound_mail
  for select using (public.is_staff());

/* ------------------------------------------------------------- ingest --- */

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
  v_expected text := current_setting('app.settings.inbound_secret', true);
  v_from     text := lower(trim(coalesce(p_from, '')));
  v_body     text := trim(coalesce(p_body, ''));
  v_ticket   public.support_tickets%rowtype;
  v_seen     text;
begin
  /* Missing means refuse, not allow. A deployment that forgot to set this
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

  /* No thread, or a thread this address has nothing to do with.
   *
   * THE FROM HEADER IS NOT AN IDENTITY. Anyone can put any address in it, so
   * matching on it alone would let a stranger write into a named thread as
   * the person who owns it. It is used the other way round here: as a second
   * condition that the addressed thread has to satisfy, never as the thing
   * that finds the thread. A reply that fails it is recorded and dropped, and
   * a human can look at inbound_mail and see that it happened. */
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

/* Reachable without a session, because a webhook has none — and useless
   without the secret, which is the whole of its protection. */
revoke all on function public.ingest_inbound_mail(text, text, text, text, text, text) from public;
grant execute on function public.ingest_inbound_mail(text, text, text, text, text, text) to anon, authenticated;
