/* POST /api/timer/stop { at? } — bank the running sitting. `at` is when the
   person pressed Stop, for an act queued offline, clamped between the start
   and now so a replayed stop cannot bank the hours in between. */
import { asCaller, send, body, fail } from '../_lib/convex.js';
import { withSentry } from '../_lib/sentry.js';

async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  const me = asCaller(req);
  if (!me) return send(res, 401, { error: 'Sign in first' });
  const b = body(req);
  try { return send(res, 200, await me.mutation('timer:stop', b.at ? { at: String(b.at) } : {})); } catch (e) { return fail(res, e); }
}

export default withSentry(handler, '/api/timer/stop');
