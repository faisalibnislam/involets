/* POST /api/session?action=register { device, label, kind }
 *
 * Records this sign-in beside Convex Auth's own session: which device, and
 * the city and country Vercel's edge read from the connection — the one
 * place a location can come from that a browser cannot write. Answers
 * whether the sign-in needs a code (convex/sessions.ts, the rule of 0029).
 * Called on sign-in, on every load of the desk, every ten minutes while it
 * is open, and by the extension and the Mac app, so "Where you are signed
 * in" knows when each device was last seen.
 *
 * Everything else this endpoint used to do — recovery codes, a new
 * password, minting a device's sign-in — is a Convex function the apps call
 * directly now (convex/twofa.ts, account.ts, devices.ts). */
import { asCaller, asServer, send, body, fail } from './_lib/convex.js';
import { withSentry } from './_lib/sentry.js';

function place(req) {
  const h = req.headers || {};
  const code = String(h['x-vercel-ip-country'] || '').toUpperCase().slice(0, 2) || undefined;
  let city;
  try { city = h['x-vercel-ip-city'] ? decodeURIComponent(String(h['x-vercel-ip-city'])) : undefined; } catch (e) { city = undefined; }
  let country;
  if (code) {
    try { country = new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || code; } catch (e) { country = code; }
  }
  return { city, country, code };
}

async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  const action = String((req.query && req.query.action) || 'register');
  if (action !== 'register') return send(res, 400, { error: 'Unknown action' });
  const me = asCaller(req);
  const server = asServer();
  if (!me) return send(res, 401, { error: 'Sign in first' });
  if (!server) return send(res, 503, { error: 'Sign-in checks are not configured on this deployment.' });

  let who;
  try { who = await me.query('sessions:whoami', {}); } catch (e) { return fail(res, e); }
  if (!who) return send(res, 401, { error: 'Sign in first' });

  const b = body(req);
  const where = place(req);
  const args = { userId: who.userId, sessionId: who.sessionId };
  if (b.device) args.deviceId = String(b.device).slice(0, 80);
  if (b.label) args.label = String(b.label).slice(0, 80);
  if (b.kind) args.kind = String(b.kind).slice(0, 20);
  const ua = req.headers['user-agent'];
  if (ua) args.userAgent = String(ua).slice(0, 300);
  if (where.city) args.city = where.city;
  if (where.country) args.country = where.country;
  if (where.code) args.countryCode = where.code;

  try {
    const out = await server.mutation('sessions:register', args);
    return send(res, 200, {
      ...out,
      place: where.city && where.country ? where.city + ', ' + where.country : (where.country || null),
    });
  } catch (e) { return fail(res, e); }
}

export default withSentry(handler, '/api/session');
