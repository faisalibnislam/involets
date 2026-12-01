/* The endpoints under /api, as Convex sees them.
 *
 * Two clients and no more:
 *
 *   asCaller(req) — carries the caller's own token, so every function checks
 *   them exactly as it would if their browser had asked. Nearly every
 *   endpoint uses only this; the server holds nothing that could read
 *   another person's desk on their behalf.
 *
 *   asServer() — for the four internal jobs a browser must never be able to
 *   do for itself: recording the country Vercel's edge read for a sign-in (a
 *   browser could name any country), applying a Stripe event and filing an
 *   emailed reply after their signatures have been checked, and filing a
 *   message from the support page for somebody who is not signed in
 *   (rate-limited there). It holds SERVER_SECRET, which opens those four and
 *   nothing else (convex/server.ts). Without it — this Mac, with the local
 *   deployment's admin key, or production before the secret was set — it
 *   falls back to the deployment's key, which opens everything.
 */
import { ConvexHttpClient } from 'convex/browser';
import { report } from './sentry.js';

const URL = process.env.CONVEX_URL;
const SECRET = process.env.SERVER_SECRET;
const KEY = process.env.CONVEX_DEPLOY_KEY || process.env.CONVEX_ADMIN_KEY;

export function bearer(req) {
  const raw = req.headers.authorization || req.headers.Authorization || '';
  const m = /^Bearer\s+(.+)$/i.exec(String(raw).trim());
  return m ? m[1] : null;
}

export function send(res, status, body) {
  res.status(status).setHeader('content-type', 'application/json');
  res.end(JSON.stringify(body));
}

export function configured() { return !!URL; }

export function asCaller(req) {
  const token = bearer(req);
  if (!token || !URL) return null;
  const c = new ConvexHttpClient(URL);
  c.setAuth(token);
  return c;
}

export function asServer() {
  if (!URL) return null;
  if (SECRET) {
    const c = new ConvexHttpClient(URL);
    return { mutation: (fn, args) => c.mutation('server:call', { secret: SECRET, fn, args }) };
  }
  if (!KEY) return null;
  const c = new ConvexHttpClient(URL);
  c.setAdminAuth(KEY);
  return c;
}

export function body(req) {
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (e) { return {}; } }
  return req.body || {};
}

/* A function's refusal as the HTTP answer the apps already understand: 401
   for a sign-in that has ended (the extension renews once and retries), 403
   for one that needs a code, 400 and 404 for what the functions say. */
const STATUS = { 'signed-out': 401, needs2fa: 403, forbidden: 403, stepup: 403, 'no-project': 400, 'not-found': 404, rate: 429 };
export function fail(res, e) {
  const d = e && e.data;
  const code = d && typeof d === 'object' ? d.code : null;
  const message = d && typeof d === 'object' ? d.message : typeof d === 'string' ? d : 'Something went wrong';
  const status = STATUS[code] || (d ? 400 : 500);
  send(res, status, { error: message, ...(code === 'needs2fa' ? { needs2fa: true } : {}) });
  /* a 500 is ours, not the caller's: Sentry hears of it (the handler returns
     this promise, which keeps the function alive until the report has left) */
  if (status >= 500) return report(e, res.req && res.req.url ? res.req.url.split('?')[0] : '');
}
