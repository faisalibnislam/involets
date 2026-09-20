/* POST /api/timer/stop — bank what was tracked.
 *
 * The duration is computed from started_at at the moment of stopping, not
 * accumulated by anything ticking. A laptop that slept, a popup that was
 * closed and a second browser therefore all agree, because none of them was
 * ever the one counting.
 *
 * `at` is when the person actually pressed Stop, for a caller that could not
 * reach us when they did — the extension queues the act offline and sends it
 * when the connection returns, and without this the sitting would be banked
 * with every minute the connection was down added to it. Clamped between the
 * start and now, the same way trim clamps `until`: a stop cannot invent time
 * and cannot take an entry below zero. Omitted, it is now, which is what
 * every online caller means.
 */

import { caller, send } from '../_lib/supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });

  const who = await caller(req);
  if (!who) return send(res, 401, { error: 'Sign in first' });

  const body = typeof req.body === 'string' ? safeJson(req.body) : req.body || {};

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
  const asked = body.at ? new Date(body.at).getTime() : Date.now();
  const at = Math.min(Math.max(isFinite(asked) ? asked : Date.now(), since), Date.now());
  const elapsed = Math.max(0, Math.round((at - since) / 60000));
  const minutes = (live.minutes || 0) + elapsed;

  const { error } = await who.db
    .from('entries')
    .update({ running: false, started_at: null, minutes })
    .eq('id', live.id);

  if (error) return send(res, 500, { error: error.message });

  return send(res, 200, { running: null, stopped: { id: live.id, minutes } });
}

function safeJson(t) { try { return JSON.parse(t); } catch (e) { return {}; } }
