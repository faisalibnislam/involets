/* Stripe, over its REST API with nothing but fetch.
 *
 * The Team plan is $6 a month or $60 a year for a whole team. The prices are
 * written here rather than kept as Price objects in a Stripe account, so a
 * fresh Stripe account works with no setup beyond its secret key: Checkout
 * makes the product and the price from price_data as it goes.
 *
 * STRIPE_SECRET_KEY switches billing on. Without it every billing endpoint
 * answers 503 with code "billing-off", and the desk says card payments are
 * not open yet rather than pretending.
 */
export const KEY = process.env.STRIPE_SECRET_KEY || '';
export const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET || '';
export const APP = (process.env.APP_URL || 'https://www.involets.com').replace(/\/+$/, '');

export const PRICES = {
  month: { amount: 600, label: '$6 a month' },
  year: { amount: 6000, label: '$60 a year' },
};

/* Stripe takes form encoding, with nested keys in brackets. */
function form(obj, prefix, out = []) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') form(v, key, out);
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
  }
  return out;
}

export async function stripe(method, path, params) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, 'content-type': 'application/x-www-form-urlencoded' },
    body: params ? form(params).join('&') : undefined,
  });
  const out = await r.json().catch(() => ({}));
  if (!r.ok) {
    const e = new Error((out.error && out.error.message) || `Stripe ${r.status}`);
    e.status = r.status;
    throw e;
  }
  return out;
}
