/* POST /api/billing/webhook — Stripe's events about the Team plan.
 *
 * Two things have to be true before an event changes anybody's plan:
 *
 *   1. Stripe really sent it — the Stripe-Signature header, an HMAC-SHA256
 *      of "timestamp.rawbody" with the endpoint's signing secret, inside a
 *      five-minute window so a captured request cannot be replayed.
 *   2. It has not been applied before — billing:apply records each event id.
 *
 * The plan follows the subscription's status: active, trialing or past_due
 * hold the Team plan; anything else ends it (unless staff gave it). The
 * endpoint must be www.involets.com/api/billing/webhook — involets.com
 * answers with a 308 that Stripe will not follow.
 */
import crypto from 'node:crypto';
import { send, asServer } from '../_lib/convex.js';
import { KEY, WEBHOOK_SECRET, stripe } from './_stripe.js';

export const config = { api: { bodyParser: false } };

const TOLERANCE_S = 5 * 60;

function verify(raw, header) {
  if (!raw || !header || !WEBHOOK_SECRET) return false;
  const parts = Object.fromEntries(String(header).split(',').map((p) => p.split('=').map((s) => s.trim())));
  const t = Number(parts.t);
  if (!t || Math.abs(Date.now() / 1000 - t) > TOLERANCE_S) return false;
  const sigs = String(header).split(',').filter((p) => p.trim().startsWith('v1=')).map((p) => p.trim().slice(3));
  const want = crypto.createHmac('sha256', WEBHOOK_SECRET).update(`${t}.${raw}`, 'utf8').digest('hex');
  return sigs.some((s) => s.length === want.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(want)));
}

async function rawBody(req) {
  if (typeof req.rawBody === 'string') return req.rawBody;
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody.toString('utf8');
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    return chunks.length ? Buffer.concat(chunks).toString('utf8') : null;
  } catch {
    return null;
  }
}

/* The subscription's facts, as billing:apply takes them. */
function facts(sub) {
  const item = sub.items && sub.items.data && sub.items.data[0];
  const periodEnd = sub.current_period_end || (item && item.current_period_end) || undefined;
  return {
    subscription: sub.id,
    customer: typeof sub.customer === 'string' ? sub.customer : sub.customer && sub.customer.id,
    status: sub.status,
    interval: item && item.price && item.price.recurring ? item.price.recurring.interval : undefined,
    periodEnd: periodEnd ? Number(periodEnd) : undefined,
    userId: sub.metadata && sub.metadata.userId ? String(sub.metadata.userId) : undefined,
  };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  if (!WEBHOOK_SECRET || !KEY) return send(res, 503, { error: 'Billing is not configured.' });
  const raw = await rawBody(req);
  if (!verify(raw, req.headers['stripe-signature'])) return send(res, 400, { error: 'Bad signature' });

  let event;
  try { event = JSON.parse(raw); } catch { return send(res, 400, { error: 'Bad body' }); }
  const server = asServer();
  if (!server) return send(res, 503, { error: 'Billing is not configured.' });

  try {
    let f = null;
    const o = event.data && event.data.object;
    if (event.type === 'checkout.session.completed' && o && o.mode === 'subscription' && o.subscription) {
      /* Read the subscription itself: the session does not carry its status
         or interval. */
      const sub = await stripe('GET', `subscriptions/${o.subscription}`);
      f = facts(sub);
      f.userId = o.client_reference_id || f.userId;
    } else if (/^customer\.subscription\.(created|updated|deleted|paused|resumed)$/.test(event.type) && o) {
      f = facts(o);
    }
    if (!f) return send(res, 200, { ignored: event.type });
    const out = await server.mutation('billing:apply', {
      eventId: String(event.id), type: String(event.type),
      ...Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined && v !== null)),
    });
    return send(res, 200, out);
  } catch (e) {
    /* A 500 makes Stripe retry, which is what a passing failure wants. */
    return send(res, 500, { error: String((e && e.message) || e) });
  }
}
