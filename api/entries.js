/* /api/entries — write one time entry.
 *
 * The toolbar could start and stop a timer and nothing else. Editing a row in
 * the popup called IV.updateEntry, which changes the store in the page and
 * nothing beyond it: the panel redrew with the new figure, so the edit looked
 * saved, and then the popup closed and took it with it. The desk never heard
 * about it either, because the popup deliberately has no persistence of its
 * own — it is a view of the account, and IV.persist is disabled in it.
 *
 * So the write has to leave the popup. This is where it goes.
 *
 * It answers for the caller only: the queries run under their own token and
 * the row policies in migration 0002 do the scoping, exactly as /api/timer
 * does. Nothing here repeats them.
 */

import { caller, send } from './_lib/supabase.js';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function body(req) {
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch { return {}; } }
  return req.body || {};
}

export default async function handler(req, res) {
  const who = await caller(req);
  if (!who) return send(res, 401, { error: 'Sign in first' });

  if (req.method === 'DELETE') {
    const id = String((req.query && req.query.id) || '');
    if (!id) return send(res, 400, { error: 'Which entry?' });
    const { error } = await who.db.from('entries').delete().eq('id', id);
    if (error) return send(res, 500, { error: error.message });
    return send(res, 200, { deleted: id });
  }

  if (req.method !== 'POST') return send(res, 405, { error: 'POST or DELETE' });

  const b = body(req);
  const minutes = Math.max(0, Math.round(Number(b.minutes) || 0));
  const description = String(b.description || '').slice(0, 200);
  const billable = b.billable !== false;

  /* An edit must not stop the clock. Changing the description of the entry
     that is running is an ordinary thing to do, so `running` is never
     written here; the sheet's figure for it is re-anchored below. */
  if (b.id) {
    const patch = { description, minutes, billable };
    if (b.project) patch.project_id = String(b.project);
    /* Moving an entry to another day, which the desk's sheet has always
       offered and this endpoint silently dropped. Both columns, for the
       reason the insert below gives. */
    if (ISO_DATE.test(String(b.day || ''))) { patch.day = String(b.day); patch.entry_date = String(b.day); }
    /* The running entry's figure is BANKED minutes plus the time since
       started_at. The sheet shows the whole of that as "Time so far" and
       sends it back, so writing it into `minutes` alone counted the sitting
       twice. The desk moves its anchor to the typed figure; so does this. */
    const { data: was } = await who.db.from('entries').select('running').eq('id', String(b.id)).maybeSingle();
    if (was && was.running) patch.started_at = new Date().toISOString();
    const { data, error } = await who.db
      .from('entries').update(patch).eq('id', String(b.id))
      .select('id, project_id, description, minutes, billable, day, running')
      .maybeSingle();
    if (error) {
      /* A project id that is not theirs fails the foreign key, which is the
         row policies doing their job one layer down. */
      if (error.code === '23503') return send(res, 400, { error: 'No such project' });
      return send(res, 500, { error: error.message });
    }
    if (!data) return send(res, 404, { error: 'No such entry' });
    return send(res, 200, { entry: data });
  }

  /* A new row. `day` is the desk's day KEY and entry_date is the real date;
     the popup speaks in dates, so the date is what arrives and both columns
     are filled from it. Writing one and not the other is how entry_date came
     to be null on every row in the first place. */
  const asked = String(b.day || '');
  const date = ISO_DATE.test(asked) ? asked : new Date().toISOString().slice(0, 10);
  const now = new Date();

  /* 't' rather than the desk's 'e', so a record made here cannot collide with
     the id counter the store keeps — the same rule /api/timer/start follows. */
  const id = 't' + now.getTime().toString(36) + Math.floor(Math.random() * 1296).toString(36);

  const row = {
    user_id: who.user.id,
    id,
    project_id: b.project ? String(b.project) : null,
    description,
    day: date,
    entry_date: date,
    start_time: '',
    minutes,
    billable,
    running: false,
  };

  const { error } = await who.db.from('entries').insert(row);
  if (error) {
    if (error.code === '23503') return send(res, 400, { error: 'No such project' });
    return send(res, 500, { error: error.message });
  }
  return send(res, 200, { entry: { id, project: row.project_id, description, minutes, billable, day: date } });
}
