/* GET /api/extension?today=YYYY-MM-DD&week=YYYY-MM-DD
 *
 * Everything the extension's popup and the Mac's panel draw, in one answer:
 * who is signed in, what is running, the seven days of the week asked about
 * and their entries, and the projects that can be tracked against. `today`
 * is the device's own date, because only the device knows its time zone. */
import { asCaller, send, fail } from './_lib/convex.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export default async function handler(req, res) {
  if (req.method !== 'GET') return send(res, 405, { error: 'GET only' });
  const me = asCaller(req);
  if (!me) return send(res, 401, { error: 'Sign in first' });
  const q = req.query || {};
  const args = {};
  if (ISO.test(String(q.today || ''))) args.today = String(q.today);
  if (ISO.test(String(q.week || ''))) args.week = String(q.week);
  try { return send(res, 200, await me.query('timer:snapshot', args)); } catch (e) { return fail(res, e); }
}
