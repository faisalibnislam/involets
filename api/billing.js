/* /api/billing?action=checkout | portal | webhook — the Team plan's billing.
 *
 * One function rather than three: the account is on Vercel's free plan,
 * which allows twelve serverless functions to a deployment, and these three
 * would have made thirteen.
 *
 *   checkout  POST { interval: 'month' | 'year' } — a Stripe Checkout session
 *             for the signed-in person, and its URL. The plan is switched on
 *             by the webhook when Stripe confirms it, never by this request
 *             or by the page Stripe returns to.
 *   portal    POST — Stripe's billing portal: change interval, update the
 *             card, see receipts, cancel. Changes come back by the webhook.
 *   webhook   POST from Stripe. Two things have to be true before an event
 *             changes anybody's plan: Stripe really sent it (the
 *             Stripe-Signature header, an HMAC-SHA256 of "timestamp.rawbody"
 *             with the endpoint's signing secret, inside five minutes), and it
 *             has not been applied before (billing:apply records each event
 *             id). The endpoint must be on www.involets.com — involets.com
 *             answers with a 308 that Stripe will not follow.
 *
 * The body is read raw for every action: the webhook's signature covers the
 * bytes as sent, and a parsed body would not verify.
 */
import crypto from 'node:crypto';
import { asCaller, asServer, send, fail } from './_lib/convex.js';
import { KEY, WEBHOOK_SECRET, APP, PRICES, stripe } from './_lib/stripe.js';
import { withSentry } from './_lib/sentry.js';

export const config = { api: { bodyParser: false } };

async function rawBody(req) {
  if (typeof req.rawBody === 'string') return req.rawBody;
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody.toString('utf8');
  if (typeof req.body === 'string') return req.body;
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    return chunks.length ? Buffer.concat(chunks).toString('utf8') : '';
  } catch {
    return '';
  }
}
const json = (raw) => { try { return JSON.parse(raw || '{}'); } catch { return {}; } };

/* ------------------------------------------------------------ checkout */
async function checkout(req, res, raw) {
  if (!KEY) return send(res, 503, { error: 'Card payments are not switched on yet.', code: 'billing-off' });
  const me = asCaller(req);
  if (!me) return send(res, 401, { error: 'Sign in first.' });
  let who;
  try { who = await me.query('billing:identity', {}); } catch (e) { return fail(res, e); }
  if (who.plan === 'team') return send(res, 409, { error: 'You already have the Company plan.', code: 'has-plan' });

  const interval = json(raw).interval === 'year' ? 'year' : 'month';
  const price = PRICES[interval];
  try {
    const session = await stripe('POST', 'checkout/sessions', {
      mode: 'subscription',
      client_reference_id: String(who.id),
      ...(who.customer ? { customer: who.customer } : { customer_email: who.email || undefined }),
      line_items: {
        0: {
          quantity: 1,
          price_data: {
            currency: 'usd',
            unit_amount: price.amount,
            recurring: { interval },
            product_data: {
              name: 'Involets Company',
              description: 'Shared company spaces, each for up to 30 people. One price for every company you run.',
            },
          },
        },
      },
      subscription_data: { metadata: { userId: String(who.id) } },
      metadata: { userId: String(who.id) },
      allow_promotion_codes: 'true',
      success_url: `${APP}/app?team=welcome`,
      cancel_url: `${APP}/app?team=cancelled`,
    });
    return send(res, 200, { url: session.url });
  } catch (e) {
    return send(res, 502, { error: 'Stripe could not start the checkout. Try again in a moment.' });
  }
}

/* -------------------------------------------------------------- portal */
async function portal(req, res) {
  if (!KEY) return send(res, 503, { error: 'Card payments are not switched on yet.', code: 'billing-off' });
  const me = asCaller(req);
  if (!me) return send(res, 401, { error: 'Sign in first.' });
  let who;
  try { who = await me.query('billing:identity', {}); } catch (e) { return fail(res, e); }
  if (!who.customer) return send(res, 404, { error: 'There is no card on this account to manage.', code: 'no-customer' });
  try {
    const session = await stripe('POST', 'billing_portal/sessions', { customer: who.customer, return_url: `${APP}/app` });
    return send(res, 200, { url: session.url });
  } catch (e) {
    return send(res, 502, { error: 'Stripe could not open billing. Try again in a moment.' });
  }
}

/* ------------------------------------------------------------- webhook */
const TOLERANCE_S = 5 * 60;

function verify(raw, header) {
  if (!raw || !header || !WEBHOOK_SECRET) return false;
  const fields = String(header).split(',').map((p) => p.trim());
  const t = Number((fields.find((p) => p.startsWith('t=')) || '').slice(2));
  if (!t || Math.abs(Date.now() / 1000 - t) > TOLERANCE_S) return false;
  const sigs = fields.filter((p) => p.startsWith('v1=')).map((p) => p.slice(3));
  const want = crypto.createHmac('sha256', WEBHOOK_SECRET).update(`${t}.${raw}`, 'utf8').digest('hex');
  return sigs.some((s) => s.length === want.length && crypto.timingSafeEqual(Buffer.from(s), Buffer.from(want)));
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

async function webhook(req, res, raw) {
  if (!WEBHOOK_SECRET || !KEY) return send(res, 503, { error: 'Billing is not configured.' });
  if (!verify(raw, req.headers['stripe-signature'])) return send(res, 400, { error: 'Bad signature' });
  const event = json(raw);
  const server = asServer();
  if (!server) return send(res, 503, { error: 'Billing is not configured.' });
  try {
    let f = null;
    const o = event.data && event.data.object;
    if (event.type === 'checkout.session.completed' && o && o.mode === 'subscription' && o.subscription) {
      /* the session does not carry the subscription's status or interval */
      const sub = await stripe('GET', `subscriptions/${o.subscription}`);
      f = facts(sub);
      f.userId = o.client_reference_id || f.userId;
      /* fetched just now, so its facts are as of now, not as of the event */
      f.at = Math.floor(Date.now() / 1000);
    } else if (/^customer\.subscription\.(created|updated|deleted|paused|resumed)$/.test(event.type) && o) {
      f = facts(o);
      f.at = Number(event.created) || undefined;
    }
    if (!f) return send(res, 200, { ignored: event.type });
    const out = await server.mutation('billing:apply', {
      eventId: String(event.id), type: String(event.type),
      ...Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined && v !== null)),
    });
    return send(res, 200, out);
  } catch (e) {
    /* a 500 makes Stripe retry, which is what a passing failure wants. The
       reason goes to the log, not back over the wire. */
    console.error('[billing] webhook', (e && e.message) || e);
    return send(res, 500, { error: 'Could not apply the event. Stripe will retry.' });
  }
}

async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  const action = String((req.query && req.query.action) || new URL(req.url, 'http://x').searchParams.get('action') || '');
  const raw = await rawBody(req);
  if (action === 'checkout') return checkout(req, res, raw);
  if (action === 'portal') return portal(req, res);
  if (action === 'webhook') return webhook(req, res, raw);
  return send(res, 404, { error: 'No such billing action.' });
}

export default withSentry(handler, '/api/billing');
