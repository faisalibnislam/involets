/* POST /api/timer/start — begin tracking.
 *
 * One person can have one timer running: entries_one_running is a unique
 * index in migration 0001, so a second start is refused by the database
 * rather than by a check here that could race with another tab. That
 * rejection is caught and turned into the honest answer — what is already
 * running — instead of an error, because two surfaces pressing start at once
 * is ordinary, not exceptional.
 */

import { caller, send } from '../_lib/supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });

  const who = await caller(req);
  if (!who) return send(res, 401, { error: 'Sign in first' });

  const body = typeof req.body === 'string' ? safeJson(req.body) : req.body || {};
  /* `at` is when the person actually pressed Start, for a caller that could
     not reach us then — the extension queues the act offline and sends it on
     reconnection. Without it the sitting would begin when the connection
     came back and every offline minute would be lost. Clamped to the last
     day and never to the future: the clamp is the only thing between a
     mistyped timestamp and an entry that started in 1970 or tomorrow. */
  const asked = body.at ? new Date(body.at).getTime() : Date.now();
  const floor = Date.now() - 24 * 60 * 60 * 1000;
  const now = new Date(Math.min(Math.max(isFinite(asked) ? asked : Date.now(), floor), Date.now()));

  /* 't' rather than the desk's 'e', so a record made here is identifiable —
     and so it cannot collide with the id counter the store keeps. */
  const id = 't' + now.getTime().toString(36);

  const row = {
    user_id: who.user.id,
    id,
    project_id: body.project ? String(body.project) : null,
    description: String(body.description || '').slice(0, 200),
    day: 'today',
    entry_date: now.toISOString().slice(0, 10),
    start_time: now.toTimeString().slice(0, 5),
    minutes: 0,
    billable: body.billable !== false,
    running: true,
    started_at: now.toISOString(),
  };

  const { error } = await who.db.from('entries').insert(row);

  if (error) {
    /* 23505 is the unique violation from entries_one_running. */
    if (error.code === '23505') {
      const { data: live } = await who.db
        .from('entries')
        .select('id, project_id, description, started_at, minutes')
        .eq('running', true)
        .maybeSingle();
      /* Same shape as the 200, or the caller has to know which columns two
         branches of one endpoint happened to select. */
      return send(res, 409, {
        error: 'A timer is already running',
        running: live ? {
          id: live.id,
          project: live.project_id,
          description: live.description,
          startedAt: live.started_at,
          minutes: live.minutes || 0,
        } : null,
      });
    }
    /* A project id that is not theirs fails the foreign key, which is the
       row policies doing their job one layer down. */
    if (error.code === '23503') return send(res, 400, { error: 'No such project' });
    return send(res, 500, { error: error.message });
  }

  return send(res, 200, { running: { id, project: row.project_id, description: row.description, startedAt: row.started_at, minutes: 0 } });
}

function safeJson(s) { try { return JSON.parse(s); } catch { return {}; } }
