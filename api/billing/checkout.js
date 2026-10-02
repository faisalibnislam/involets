/* POST /api/billing/checkout { interval: 'month' | 'year' }
 *
 * Starts the Team plan: a Stripe Checkout session for the signed-in person,
 * and its URL to send them to. Stripe takes the card on its own page; the
 * plan is switched on by the webhook (./webhook.js) when Stripe confirms it,
 * never by this request or by the page Stripe returns to.
 */
import { asCaller, send, body, fail } from '../_lib/convex.js';
import { KEY, APP, PRICES, stripe } from './_stripe.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  if (!KEY) return send(res, 503, { error: 'Card payments are not switched on yet.', code: 'billing-off' });
  const me = asCaller(req);
  if (!me) return send(res, 401, { error: 'Sign in first.' });
  let who;
  try { who = await me.query('billing:identity', {}); } catch (e) { return fail(res, e); }
  if (who.plan === 'team') return send(res, 409, { error: 'You already have the Team plan.', code: 'has-plan' });

  const interval = body(req).interval === 'year' ? 'year' : 'month';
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
              name: 'Involets Team',
              description: 'A shared team space for up to 30 people. One price for the whole team.',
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
