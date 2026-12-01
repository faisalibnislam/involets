/* POST /api/timer/start { project?, description?, billable?, entry?, at?, date?, team? }
 *
 * Begin tracking, or pick today's sitting back up (`entry`). `at` is when
 * the person pressed Start, for an act queued offline; `date` is the day
 * they are having, which only the device knows. One timer runs per account:
 * a second start is answered 409 with what is already running, because two
 * surfaces pressing start at once is ordinary, not exceptional. */
import { asCaller, send, body, fail } from '../_lib/convex.js';
import { withSentry } from '../_lib/sentry.js';

async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  const me = asCaller(req);
  if (!me) return send(res, 401, { error: 'Sign in first' });
  const b = body(req);
  const args = {};
  if (b.project) args.project = String(b.project);
  if (b.description !== undefined) args.description = String(b.description || '');
  if (b.billable !== undefined) args.billable = b.billable !== false;
  if (b.entry) args.entry = String(b.entry);
  if (b.at) args.at = String(b.at);
  if (b.date) args.date = String(b.date);
  /* the space the project is in: a team's id, or absent for personal */
  if (b.team && /^[a-z0-9]{8,64}$/.test(String(b.team))) args.team = String(b.team);
  try {
    const out = await me.mutation('timer:start', args);
    if (out.conflict) return send(res, 409, { error: 'A timer is already running', running: out.running });
    const { conflict, ...rest } = out;
    return send(res, 200, rest);
  } catch (e) { return fail(res, e); }
}

export default withSentry(handler, '/api/timer/start');
