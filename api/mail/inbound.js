/* Where a reply comes back in.
 *
 * Support mail has always gone out with a Reply-To on it, and replying to one
 * put the answer in a mailbox nothing read. From where the person was
 * standing they had answered; in the console the ticket still said it was
 * waiting on them. That is worse than not offering the address at all.
 *
 * Resend delivers an inbound message here as a webhook. Three things have to
 * be true before a word of it reaches a thread:
 *
 *   1. Resend really sent it   — the Svix signature over the RAW body.
 *   2. It names a thread       — the plus-address it was sent to, or the tag
 *                                in the subject. Never the sender's address:
 *                                see the note in ingest_inbound_mail on what
 *                                a From header is worth.
 *   3. It is from the person   — checked in the database, against the thread
 *                                that step 2 named.
 *
 * Steps 2 and 3 are in that order on purpose. Finding a thread BY the sender
 * would let anyone with a forged From write into somebody else's ticket; the
 * address is only ever a condition on a thread already named.
 */

import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';
import { send } from '../_lib/supabase.js';

/* The signature covers the bytes as sent. A parsed and re-serialised body is
   a different string and will not verify. */
export const config = { api: { bodyParser: false } };

const SIGNING_SECRET = process.env.RESEND_WEBHOOK_SECRET || '';
/* READING INBOUND MAIL NEEDS A DIFFERENT KEY FROM SENDING IT.
 *
 * RESEND_API_KEY is a sending key, and Resend answers a read with a 401 and
 * "This API key is restricted to only send emails". Fetching the body needs
 * full access — Resend has no read-only tier, so the key that can do this can
 * also do everything else on the account.
 *
 * Which is why it is its own variable rather than an upgrade of the sending
 * one. Two keys means the powerful one is used by exactly this endpoint and
 * can be revoked on its own, without taking every outgoing email down with
 * it; one key would put full access behind every send in the product.
 *
 * It falls back to RESEND_API_KEY so nothing breaks if the two are ever
 * merged deliberately — and a sending key failing here says so in the log,
 * by name, rather than looking like a wrong path. */
const API_KEY = process.env.RESEND_READ_KEY || process.env.RESEND_API_KEY || '';

/* The word this endpoint says to the database to prove it is this endpoint.
 *
 * It was a second secret of its own, and a second secret is a second thing to
 * keep in step: the same string has to sit in the deployment AND in a database
 * setting, and the day they drift apart inbound mail stops with a 500 that
 * looks like a database fault. Nobody has two of anything on purpose.
 *
 * So it is DERIVED from the signing secret rather than chosen beside it. One
 * value to configure, and the two halves cannot disagree — whatever Resend
 * signs with, both sides compute the same word from it.
 *
 * Derived, not reused. A key that verifies signatures must not also be a
 * password that is handed over in a request body: anyone who learned the
 * database setting could then forge Resend's signature too. The hash is one
 * way, so the setting is worth nothing anywhere else.
 *
 * INBOUND_SHARED_SECRET still wins if it is set, for rotating one side ahead
 * of the other. */
const INBOUND_SECRET = process.env.INBOUND_SHARED_SECRET
  || (process.env.RESEND_WEBHOOK_SECRET
    ? crypto.createHash('sha256').update(`involets-inbound:${process.env.RESEND_WEBHOOK_SECRET}`).digest('hex')
    : '');
const URL = process.env.SUPABASE_URL;
/* The service key, with the anon key only as a bridge.
 *
 * ingest_inbound_mail is SECURITY DEFINER and was granted to `anon`, which
 * made it reachable at /rest/v1/rpc/ingest_inbound_mail by anybody at all.
 * The shared secret was the only thing in the way, and a secret is a thing
 * that can be guessed at — from outside, for as long as anyone likes. Calling
 * it as the service role is what lets that grant be taken away, so the
 * endpoint stops being public and the secret goes back to being the second
 * lock rather than the only one.
 *
 * The fallback is deliberate and temporary: it is what lets the key be
 * deployed BEFORE the grant is revoked, so neither step breaks delivery on
 * its own. After the revoke, a deployment without the service key fails at
 * the RPC and returns 500 — which asks Resend to retry, and is fixed by
 * setting the variable. */
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY;

/* Five minutes, which is Svix's own tolerance. A signature is only as good as
   the window it is valid in: without this, one captured request is a forever
   replay. */
const TOLERANCE_MS = 5 * 60 * 1000;

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });

  /* Unconfigured means closed. A deployment missing either secret must refuse
     rather than wave things through, and it must say which is missing to the
     log and nothing at all to the caller. */
  if (!SIGNING_SECRET || !INBOUND_SECRET || !API_KEY) {
    console.warn('Involets: inbound mail is not configured —',
      !API_KEY ? 'RESEND_READ_KEY is unset' : 'RESEND_WEBHOOK_SECRET is unset');
    return send(res, 503, { error: 'Inbound mail is not configured' });
  }

  const raw = await rawBody(req);
  if (raw === null) return send(res, 400, { error: 'No body' });

  const id = header(req, 'svix-id');
  const timestamp = header(req, 'svix-timestamp');
  const signature = header(req, 'svix-signature');

  if (!verify({ id, timestamp, signature, raw })) {
    return send(res, 401, { error: 'Bad signature' });
  }

  let event;
  try { event = JSON.parse(raw); } catch { return send(res, 400, { error: 'Not JSON' }); }

  /* Resend sends more than one kind down the same hook. Anything that is not
     a delivery in is acknowledged and dropped — a 200, so it is not retried
     forever for being uninteresting. */
  const type = String(event?.type || '');
  if (type && type !== 'email.received' && type !== 'inbound.email.received') {
    return send(res, 200, { ignored: type });
  }

  const mail = event?.data || event || {};
  /* received_for is the ENVELOPE recipient — the address the sending server
     was actually told to deliver to. That is where a plus-address lives most
     reliably; a To: header can be rewritten by a forward or carry a list the
     reader was only bcc'd on. To and Cc stay as a fallback. */
  const to = addresses(mail.received_for).concat(addresses(mail.to)).concat(addresses(mail.cc));
  const from = addressOf(mail.from);
  const subject = String(mail.subject || '').slice(0, 300);

  /* THE WEBHOOK DOES NOT CARRY THE MESSAGE.
   *
   * email.received is metadata and nothing else: from, to, cc, subject,
   * message_id, email_id, a list of attachments. No text, no html. This code
   * read data.text, found nothing, and filed a real reply as 'empty' — the
   * ticket never moved and the words were never anywhere. It reads as a
   * delivery that worked, which is the worst way for this to fail.
   *
   * The body is a second call, by the id the webhook hands over. */
  const body = readable(await fetchMessage(mail.email_id, mail));
  if (body === null) {
    console.warn('Involets: could not fetch the body of', mail.email_id);
    return send(res, 500, { error: 'Could not read the message' });
  }

  /* The webhook's own id, not the message's. Svix reuses it across retries of
     the same delivery, which is exactly what makes it the right idempotency
     key: a retry we already filed must not post the sentence twice. */
  const messageId = id || String(mail.message_id || mail.email_id || mail.id || '');
  if (!messageId) return send(res, 400, { error: 'No message id' });

  const ticket = ticketFrom(to, subject);

  const db = createClient(URL, KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await db.rpc('ingest_inbound_mail', {
    p_secret: INBOUND_SECRET,
    p_message_id: messageId,
    p_from: from,
    p_subject: subject,
    p_body: body,
    p_ticket: ticket,
  });

  if (error) {
    /* A 500 asks Resend to try again, which is right for a database that was
       briefly unavailable and harmless for one that refuses us — the
       idempotency key means a later success files it exactly once. */
    console.warn('Involets: could not file an inbound message —', error.message);
    return send(res, 500, { error: 'Could not file the message' });
  }

  return send(res, 200, data || { outcome: 'unknown' });
}

/* ------------------------------------------------------------ the proof --- */

function verify({ id, timestamp, signature, raw }) {
  if (!id || !timestamp || !signature) return false;

  const when = Number(timestamp) * 1000;
  if (!isFinite(when) || Math.abs(Date.now() - when) > TOLERANCE_MS) return false;

  const key = Buffer.from(SIGNING_SECRET.replace(/^whsec_/, ''), 'base64');
  const expected = crypto
    .createHmac('sha256', key)
    .update(`${id}.${timestamp}.${raw}`)
    .digest('base64');

  /* The header carries a list, because a secret being rotated means two are
     briefly valid. Compared byte-for-byte in constant time: a === on a
     signature leaks how much of it was right. */
  return String(signature).split(' ').some((part) => {
    const value = part.startsWith('v1,') ? part.slice(3) : null;
    if (!value) return false;
    const a = Buffer.from(value);
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  });
}

/* ----------------------------------------------------------- the reading --- */

/* Which thread this is a reply to. The plus-address first, because it is on
   the envelope and survives every mail client; the subject tag second,
   because a client that strips the address still carries "Re: [T-1046] …".
   Both name the thread. Neither is trusted to say WHO — that is checked in
   the database, against this thread. */
function ticketFrom(to, subject) {
  for (const address of to) {
    const m = /\+([A-Za-z]{1,4}-\d{2,})@/.exec(address);
    if (m) return m[1].toUpperCase();
  }
  const tag = /\[([A-Za-z]{1,4}-\d{2,})\]/.exec(String(subject || ''));
  return tag ? tag[1].toUpperCase() : null;
}

/* The words, fetched by id. Resend sends the notification and keeps the
   message; GET /emails/receiving/{id} is where the text and html live.

   An inline text/html on the payload still wins if one is ever there, so a
   future shape that does carry the body costs no extra call. */
async function fetchMessage(id, fallback) {
  if (fallback && (fallback.text || fallback.html)) return fallback;
  if (!id || !API_KEY) return null;
  const url = `https://api.resend.com/emails/receiving/${encodeURIComponent(id)}`;
  try {
    const r = await fetch(url, { headers: { Authorization: `Bearer ${API_KEY}` } });
    if (!r.ok) {
      /* Say WHICH failure. "Could not fetch the body" is true of a wrong path,
         a key without permission to read and a message that has expired, and
         those are three different things to go and do. A 404 is the path, a
         401 or 403 is the key. */
      const detail = await r.text().catch(() => '');
      console.warn('Involets: Resend refused the body —', r.status, detail.slice(0, 300));
      return null;
    }
    return await r.json();
  } catch (e) {
    console.warn('Involets: could not reach Resend for the body —', String(e && e.message || e));
    return null;
  }
}

/* What the person actually wrote, without the copy of our own email that
   every mail client staples underneath it. Conservative on purpose: a quoted
   history left in is untidy, and a reply cut short has lost what somebody
   said, so anything not clearly a separator is kept. */
function readable(mail) {
  if (!mail) return null;
  let text = String(mail.text || '');
  if (!text && mail.html) text = stripTags(String(mail.html));

  const cuts = [
    /^On .*wrote:\s*$/m,
    /^-{2,}\s*Original Message\s*-{2,}\s*$/mi,
    /^_{5,}\s*$/m,
    /^From:\s.*$/m,
    /^>.*$/m,
  ];
  let end = text.length;
  for (const rule of cuts) {
    const hit = rule.exec(text);
    if (hit && hit.index < end) end = hit.index;
  }
  /* Only if something is left. A reply that is nothing but quoted text is
     better filed whole than filed empty. */
  const trimmed = text.slice(0, end).trim();
  return (trimmed || text.trim()).slice(0, 20000);
}

function stripTags(html) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
    /* An HTML reply carries its quoted history inside markup rather than
       behind an "On … wrote:" line, so the text rules below never see it.
       blockquote is the standard; the other two are what Gmail and Outlook
       actually emit. Without these the whole of our own email came back
       stapled to the answer. */
    .replace(/<blockquote[\s\S]*?<\/blockquote>/gi, '')
    .replace(/<div[^>]*class="[^"]*(gmail_quote|yahoo_quoted)[^"]*"[\s\S]*$/i, '')
    .replace(/<div[^>]*id="(divRplyFwdMsg|appendonsend)"[\s\S]*$/i, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, '\n\n');
}

/* Resend has sent `to` as a string and as a list over the life of the API,
   and a header may carry a display name around the address. All of it comes
   back as bare lowercase addresses. */
function addresses(value) {
  if (!value) return [];
  const list = Array.isArray(value) ? value : String(value).split(',');
  return list.map(addressOf).filter(Boolean);
}

function addressOf(value) {
  if (!value) return '';
  const raw = typeof value === 'object' ? (value.address || value.email || '') : String(value);
  const angled = /<([^>]+)>/.exec(raw);
  return String(angled ? angled[1] : raw).trim().toLowerCase();
}

/* ------------------------------------------------------------- plumbing --- */

function header(req, name) {
  const v = req.headers[name] ?? req.headers[name.toLowerCase()];
  return Array.isArray(v) ? v[0] : (v ? String(v) : '');
}

/* The platform is asked not to parse this, and the development server hands
   the same bytes over as rawBody. Either way what is hashed is what arrived. */
async function rawBody(req) {
  if (typeof req.rawBody === 'string') return req.rawBody;
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody.toString('utf8');
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    if (!chunks.length) return null;
    return Buffer.concat(chunks).toString('utf8');
  } catch {
    return null;
  }
}
