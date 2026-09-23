/* POST /api/timer/start — begin tracking.
 *
 * One person can have one timer running: entries_one_running is a unique
 * index in migration 0001, so a second start is refused by the database
 * rather than by a check here that could race with another tab. That
 * rejection is caught and turned into the honest answer — what is already
 * running — instead of an error, because two surfaces pressing start at once
 * is ordinary, not exceptional.
 *
 * `entry` PICKS UP A SITTING that was stopped rather than beginning a new
 * one. This endpoint could only ever insert, so pressing play on a row that
 * already had time on it wrote a SECOND row for the same work: the desk
 * resumes (IV.resumeEntry marks the entry running again), the extension and
 * the Mac app could not, and the day filled up with duplicates.
 *
 * Resuming is only ever: running = true, started_at = now. The minutes
 * already banked stay where they are, and /timer/stop adds the new elapsed
 * on top of them — which is what it has always done, and the reason this
 * needed nothing else.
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

  /* THE PERSON'S DATE, NOT UTC'S. toISOString() is the day in London, so
     anybody east of it who started before their UTC midnight — before six
     in the morning in Dhaka — had the sitting filed under yesterday, and
     somebody west of it had the evening filed under tomorrow. The caller
     knows which day it is having and says so; it is believed only within a
     day of the UTC one, which is as far as any time zone can be from it. */
  const utcDate = now.toISOString().slice(0, 10);
  const saidDate = /^\d{4}-\d{2}-\d{2}$/.test(String(body.date || '')) ? String(body.date) : null;
  const apart = saidDate ? Math.abs(Date.parse(saidDate + 'T00:00:00Z') - Date.parse(utcDate + 'T00:00:00Z')) : Infinity;
  const entryDate = apart <= 24 * 60 * 60 * 1000 ? saidDate : utcDate;

  /* Picking up a sitting rather than starting one. */
  if (body.entry) {
    const { data: found, error: findErr } = await who.db
      .from('entries')
      .select('id, project_id, description, minutes, entry_date, running')
      .eq('id', String(body.entry))
      .maybeSingle();
    if (findErr) return send(res, 500, { error: findErr.message });

    /* Two reasons to start a new row instead, and both of them mean the
       press was still a request to track THIS work:

       — the entry is gone (deleted on the desk while the panel held it), and
       — the entry belongs to another day. Resuming yesterday's row would
         file today's work under yesterday's date, which is worse than a
         duplicate: a duplicate can be seen and merged, a misdated entry
         invoices the wrong week. */
    if (found && found.entry_date === entryDate) {
      if (found.running) {
        return send(res, 200, {
          running: { id: found.id, project: found.project_id, description: found.description, startedAt: now.toISOString(), minutes: found.minutes || 0 },
        });
      }
      const { error: resumeErr } = await who.db
        .from('entries')
        .update({ running: true, started_at: now.toISOString() })
        .eq('id', found.id);
      if (resumeErr) {
        if (resumeErr.code === '23505') return alreadyRunning(who, res);
        return send(res, 500, { error: resumeErr.message });
      }
      return send(res, 200, {
        resumed: true,
        running: { id: found.id, project: found.project_id, description: found.description, startedAt: now.toISOString(), minutes: found.minutes || 0 },
      });
    }
  }

  /* 't' rather than the desk's 'e', so a record made here is identifiable —
     and so it cannot collide with the id counter the store keeps. */
  const id = 't' + now.getTime().toString(36);

  const row = {
    user_id: who.user.id,
    id,
    project_id: body.project ? String(body.project) : null,
    description: String(body.description || '').slice(0, 200),
    day: 'today',
    entry_date: entryDate,
    start_time: now.toTimeString().slice(0, 5),
    minutes: 0,
    billable: body.billable !== false,
    running: true,
    started_at: now.toISOString(),
  };

  const { error } = await who.db.from('entries').insert(row);

  if (error) {
    /* 23505 is the unique violation from entries_one_running. */
    if (error.code === '23505') return alreadyRunning(who, res);
    /* A project id that is not theirs fails the foreign key, which is the
       row policies doing their job one layer down. */
    if (error.code === '23503') return send(res, 400, { error: 'No such project' });
    return send(res, 500, { error: error.message });
  }

  return send(res, 200, { running: { id, project: row.project_id, description: row.description, startedAt: row.started_at, minutes: 0 } });
}

/* Same shape as the 200, or the caller has to know which columns two
   branches of one endpoint happened to select. */
async function alreadyRunning(who, res) {
  const { data: live } = await who.db
    .from('entries')
    .select('id, project_id, description, started_at, minutes')
    .eq('running', true)
    .maybeSingle();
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

function safeJson(s) { try { return JSON.parse(s); } catch { return {}; } }
