/* POST /api/timer/trim { until? } — stop, keeping only the time up to
   `until`: the idle prompt's "keep up to when I stepped away". */
import { asCaller, send, body, fail } from '../_lib/convex.js';
import { withSentry } from '../_lib/sentry.js';

async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  const me = asCaller(req);
  if (!me) return send(res, 401, { error: 'Sign in first' });
  const b = body(req);
  try { return send(res, 200, await me.mutation('timer:trim', b.until ? { until: String(b.until) } : {})); } catch (e) { return fail(res, e); }
}

export default withSentry(handler, '/api/timer/trim');
