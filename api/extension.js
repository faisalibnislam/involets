/* GET /api/extension?today=YYYY-MM-DD&week=YYYY-MM-DD&team=…
 *
 * Everything the extension's popup and the Mac's panel draw, in one answer:
 * who is signed in, what is running, the seven days of the week asked about
 * and their entries, and the projects that can be tracked against. `today`
 * is the device's own date, because only the device knows its time zone.
 * `team` asks for a team's space instead of the personal one (convex/timer.ts),
 * and the answer lists the spaces there are to switch between. */
import { asCaller, send, fail } from './_lib/convex.js';
import { withSentry } from './_lib/sentry.js';

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const TEAM = /^[a-z0-9]{8,64}$/;

async function handler(req, res) {
  if (req.method !== 'GET') return send(res, 405, { error: 'GET only' });
  const me = asCaller(req);
  if (!me) return send(res, 401, { error: 'Sign in first' });
  const q = req.query || {};
  const args = {};
  if (ISO.test(String(q.today || ''))) args.today = String(q.today);
  if (ISO.test(String(q.week || ''))) args.week = String(q.week);
  if (TEAM.test(String(q.team || ''))) args.team = String(q.team);
  try { return send(res, 200, await me.query('timer:snapshot', args)); } catch (e) { return fail(res, e); }
}

export default withSentry(handler, '/api/extension');
