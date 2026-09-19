/* The one place a message leaves the building.

   The prototype's IVMAIL.send wrote an entry to localStorage and the design
   said so rather than implying delivery. This is that same call with a
   delivery behind it — same argument shape, same five kinds — so
   involets-backend.js can swap the implementation and no screen changes.

   The rule that makes this endpoint safe to expose: a signed-in person may
   send to their own address, and nobody else's. Staff may additionally write
   to the requester on a ticket they name. Without that, an authenticated
   session would be a free relay from a verified domain, which is exactly the
   thing worth not building. */

import { caller, send } from '../_lib/supabase.js';
import { render, plain } from '../_lib/email.js';

const FROM = process.env.MAIL_FROM || 'Involets <notifications@involets.com>';
const REPLY_TO = process.env.MAIL_REPLY_TO || 'support@involets.com';
const APP_URL = process.env.APP_URL || '';

/* Staging shares production's database, which is a deliberate trade — but mail
   is where that sharing stops being harmless. A ticket opened while testing
   would otherwise land in a real person's inbox, from the real domain, saying
   something real. So on staging every recipient is rewritten to Resend's test
   address, which accepts and reports delivered without an inbox behind it.
   The intended recipient is kept in the subject so the outbox still shows who
   it was for. */
const IS_STAGING = process.env.INVOLETS_ENV === 'staging';
const SINK = 'delivered@resend.dev';

const KINDS = ['ticket', 'reply', 'security', 'notice'];

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });

  const who = await caller(req);
  if (!who) return send(res, 401, { error: 'Sign in first' });

  const body = typeof req.body === 'string' ? safeJson(req.body) : req.body || {};
  const to = String(body.to || '').trim().toLowerCase();
  const subject = String(body.subject || '').trim();
  const kind = String(body.kind || 'notice');
  const lines = Array.isArray(body.lines) ? body.lines.slice(0, 20).map(String) : [];
  const ref = body.ref ? String(body.ref) : null;
  const action = sanitiseAction(body.action);

  if (!to || !subject) return send(res, 400, { error: 'A recipient and a subject are required' });

  /* Supabase Auth owns confirmation and password reset: it mints the token,
     so a second path that claims to verify an address would either be lying
     or be a way to mint one here. */
  if (kind === 'verify') {
    return send(res, 400, { error: 'Verification email is sent by Supabase Auth, not this endpoint' });
  }
  if (!KINDS.includes(kind)) return send(res, 400, { error: 'Unknown kind' });

  const allowed = await mayWriteTo(who, to, ref);
  if (!allowed) return send(res, 403, { error: 'You can only send to your own address' });

  /* Logged before the attempt, so a message that Resend drops is still
     visible in Emails → Outbox rather than silently missing. */
  const { data: rowId, error: logErr } = await who.db.rpc('record_mail', {
    p_to: to,
    p_name: String(body.name || ''),
    p_subject: subject,
    p_kind: kind,
    p_lines: lines,
    p_action: action,
    p_ref: ref,
  });

  if (logErr || !rowId) {
    return send(res, 500, { error: 'Could not record the message', detail: logErr?.message || null });
  }

  const payload = { subject, name: body.name, lines, action, appUrl: APP_URL };

  const recipient = IS_STAGING ? SINK : to;
  const outSubject = IS_STAGING ? `[staging → ${to}] ${subject}` : subject;

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        'content-type': 'application/json',
        /* One retry of the same click must not send twice. */
        'Idempotency-Key': rowId,
      },
      body: JSON.stringify({
        from: FROM,
        to: [recipient],
        /* Addressed to the thread when there is one. A flat support@ address
           cannot tell one reply from another, and api/mail/inbound.js reads
           this plus-address back off the envelope to find the ticket — it is
           the half of threading that survives every mail client, because the
           client replies to whatever this says. */
        reply_to: replyTo(ref),
        subject: outSubject,
        html: render(payload),
        text: plain(payload),
        tags: [{ name: 'kind', value: kind }, { name: 'env', value: IS_STAGING ? 'staging' : 'production' }],
      }),
    });

    const out = await r.json().catch(() => ({}));

    if (!r.ok) {
      await who.db.rpc('mark_mail', {
        p_id: rowId, p_status: 'failed', p_error: out?.message || `Resend ${r.status}`,
      });
      return send(res, 502, { error: 'The message was not accepted', detail: out?.message || null });
    }

    await who.db.rpc('mark_mail', {
      p_id: rowId, p_status: 'sent', p_provider_id: out?.id || null,
    });

    return send(res, 200, { id: rowId, providerId: out?.id || null, status: 'sent' });
  } catch (e) {
    await who.db.rpc('mark_mail', { p_id: rowId, p_status: 'failed', p_error: String(e.message || e) });
    return send(res, 502, { error: 'The message could not be sent' });
  }
}

/* support@involets.com becomes support+T-1046@involets.com. Everything after
   the + is ignored for delivery and comes back on the envelope, which is what
   lets a reply name its own thread without asking the sender to. */
function replyTo(ref) {
  if (!ref) return REPLY_TO;
  const at = REPLY_TO.lastIndexOf('@');
  if (at < 1) return REPLY_TO;
  const tag = String(ref).replace(/[^A-Za-z0-9-]/g, '');
  if (!tag) return REPLY_TO;
  return `${REPLY_TO.slice(0, at)}+${tag}${REPLY_TO.slice(at)}`;
}

/* True when this caller is allowed to write to this address. Which desk the
   record then belongs to is record_mail's decision, resolved from the address
   in the database rather than anywhere near the request body. */
async function mayWriteTo(who, to, ref) {
  if (to === String(who.profile.email || '').toLowerCase()) return true;

  if (who.isStaff && ref) {
    const { data: ticket } = await who.db
      .from('support_tickets')
      .select('id, who')
      .eq('id', ref)
      .maybeSingle();
    return String(ticket?.who?.email || '').toLowerCase() === to;
  }

  return false;
}

/* An action carries a kind and a reference and nothing else — the URL is
   built in the template. A stored link is a stored redirect. */
function sanitiseAction(a) {
  if (!a || typeof a !== 'object') return null;
  const kind = String(a.kind || '');
  if (!['ticket', 'verify'].includes(kind)) return null;
  return {
    kind,
    label: String(a.label || 'Open Involets').slice(0, 60),
    ref: a.ref ? String(a.ref).slice(0, 64) : null,
  };
}

function safeJson(s) { try { return JSON.parse(s); } catch { return {}; } }
