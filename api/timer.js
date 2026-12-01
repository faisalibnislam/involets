/* GET /api/timer — what is running, for the Mac app and the extension:
   { running: { id, project, description, startedAt, minutes, banked,
   billable } | null }. The figure is banked minutes plus whole minutes since
   startedAt, computed (convex/timer.ts). */
import { asCaller, send, fail } from './_lib/convex.js';
import { withSentry } from './_lib/sentry.js';

async function handler(req, res) {
  if (req.method !== 'GET') return send(res, 405, { error: 'GET only' });
  const me = asCaller(req);
  if (!me) return send(res, 401, { error: 'Sign in first' });
  try { return send(res, 200, await me.query('timer:running', {})); } catch (e) { return fail(res, e); }
}

export default withSentry(handler, '/api/timer');
