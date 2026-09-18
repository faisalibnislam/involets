/* POST /api/timer/stop — bank what was tracked.
 *
 * The duration is computed from started_at at the moment of stopping, not
 * accumulated by anything ticking. A laptop that slept, a popup that was
 * closed and a second browser therefore all agree, because none of them was
 * ever the one counting.
 */

import { caller, send } from '../_lib/supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });

  const who = await caller(req);
  if (!who) return send(res, 401, { error: 'Sign in first' });

  const { data: live, error: findErr } = await who.db
    .from('entries')
    .select('id, minutes, started_at, created_at')
    .eq('running', true)
    .maybeSingle();

  if (findErr) return send(res, 500, { error: findErr.message });
  /* Not an error: stopping a timer that is not running is what a second click
     means, and the answer to both is the same. */
  if (!live) return send(res, 200, { running: null, stopped: null });

  const since = new Date(live.started_at || live.created_at).getTime();
  const elapsed = Math.max(0, Math.round((Date.now() - since) / 60000));
  const minutes = (live.minutes || 0) + elapsed;

  const { error } = await who.db
    .from('entries')
    .update({ running: false, started_at: null, minutes })
    .eq('id', live.id);

  if (error) return send(res, 500, { error: error.message });

  return send(res, 200, { running: null, stopped: { id: live.id, minutes } });
}
