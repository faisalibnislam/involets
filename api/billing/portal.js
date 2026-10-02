/* POST /api/billing/portal
 *
 * Stripe's billing portal for the signed-in person: change between monthly
 * and yearly, update the card, see invoices, or cancel. Any change comes back
 * through the webhook.
 */
import { asCaller, send, fail } from '../_lib/convex.js';
import { KEY, APP, stripe } from './_stripe.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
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
