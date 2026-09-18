/* POST /api/timer/trim — stop the clock at the moment you walked away.
 *
 * The product's rule, from the extension's own notes: the timer KEEPS RUNNING
 * while you are away and nothing interrupts you. When you come back you are
 * asked what those minutes were — keep them, trim them, or stop at the moment
 * you left. This is the third answer.
 *
 * `until` is when the person went idle, which the extension recorded. It is
 * clamped between the start and now: a trim cannot invent time, and it cannot
 * take the entry below zero.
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
  if (!live) return send(res, 200, { running: null, stopped: null });

  const startedAt = new Date(live.started_at || live.created_at).getTime();
  const asked = body.until ? new Date(body.until).getTime() : Date.now();

  /* Clamped, because the caller is a browser extension and the clamp is the
     only thing between a mistyped timestamp and a negative entry. */
  const until = Math.min(Math.max(isFinite(asked) ? asked : Date.now(), startedAt), Date.now());
  const elapsed = Math.max(0, Math.round((until - startedAt) / 60000));
  const minutes = (live.minutes || 0) + elapsed;

  const { error } = await who.db
    .from('entries')
    .update({ running: false, started_at: null, minutes })
    .eq('id', live.id);

  if (error) return send(res, 500, { error: error.message });

  return send(res, 200, { running: null, stopped: { id: live.id, minutes, trimmedTo: new Date(until).toISOString() } });
}

function safeJson(s) { try { return JSON.parse(s); } catch { return {}; } }
