/* The endpoints under /api, as Convex sees them.
 *
 * Two clients and no more:
 *
 *   asCaller(req) — carries the caller's own token, so every function checks
 *   them exactly as it would if their browser had asked. Nearly every
 *   endpoint uses only this; the server holds nothing that could read
 *   another person's desk on their behalf.
 *
 *   asServer() — the deployment's key, for the three internal jobs a browser
 *   must never be able to do for itself: recording the country Vercel's edge
 *   read for a sign-in (a browser could name any country), filing an emailed
 *   reply after its signature has been checked, and filing a message from
 *   the support page for somebody who is not signed in (rate-limited there).
 */
import { ConvexHttpClient } from 'convex/browser';

const URL = process.env.CONVEX_URL;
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
  if (!URL || !KEY) return null;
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
const STATUS = { 'signed-out': 401, needs2fa: 403, forbidden: 403, stepup: 403, 'no-project': 400, 'not-found': 404 };
export function fail(res, e) {
  const d = e && e.data;
  const code = d && typeof d === 'object' ? d.code : null;
  const message = d && typeof d === 'object' ? d.message : typeof d === 'string' ? d : 'Something went wrong';
  const status = STATUS[code] || (d ? 400 : 500);
  return send(res, status, { error: message, ...(code === 'needs2fa' ? { needs2fa: true } : {}) });
}
