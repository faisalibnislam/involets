/* ingest_inbound_mail stops being a public endpoint.
 *
 * It is SECURITY DEFINER and was granted to `anon`, which put it on
 * /rest/v1/rpc/ingest_inbound_mail for anybody at all. The shared secret was
 * the only thing in the way — and a secret is a thing that can be guessed at,
 * from outside, for as long as anyone likes. Proved from a shell before this
 * ran: the anon key reached the function and got its own refusal back,
 * `P0001: no`, which is the function saying "wrong secret" rather than
 * Postgres saying "not for you".
 *
 * The webhook route now calls it as the service role, deployed and confirmed
 * first — a message from faisal@upmerch.com filed three seconds after Resend
 * received it — so this revoke removes a door nobody is using.
 *
 * `authenticated` goes too. A signed-in freelancer has no more business
 * filing inbound mail than a stranger does; the only caller is the webhook,
 * and the webhook is the service role.
 *
 * WHAT IS LEFT is the same as before minus the reach: service_role executes
 * it, the secret still has to match, and the route still checks Svix's
 * signature before it gets this far. The secret goes back to being the second
 * lock rather than the only one.
 *
 * `from public` as well as the two roles, because EXECUTE on a function is
 * granted to PUBLIC by default and revoking from a role that inherits it that
 * way changes nothing — the trap 0022 described and 0023 had to come back for.
 */

revoke execute on function public.ingest_inbound_mail(text, text, text, text, text, text)
  from public, anon, authenticated;

grant execute on function public.ingest_inbound_mail(text, text, text, text, text, text)
  to service_role;
