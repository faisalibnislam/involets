/* GET /api/extension — everything the toolbar popup draws, in one request.
 *
 * Composite on purpose, which the rest of api/ is not. A popup is open for
 * seconds and closed the rest of the time: three round trips to fill one
 * 380px panel is three chances to paint a half-drawn week, and the popup has
 * nowhere to keep what it learned between openings. So it asks once.
 *
 * It answers for the caller only — the queries run under their own token and
 * the row policies in migration 0002 do the scoping, exactly as /api/timer
 * does. Nothing here repeats them.
 */

import { caller, send } from './_lib/supabase.js';

/* The panel draws a week: this week's Monday, in UTC, because the entries it
   counts are stored with UTC dates. A timezone-correct week belongs to the
   desk, which knows the person's zone; the popup shows the same seven days
   the server would agree with. */
function mondayOf(d) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const back = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - back);
  return t;
}
const iso = (d) => d.toISOString().slice(0, 10);

export default async function handler(req, res) {
  if (req.method !== 'GET') return send(res, 405, { error: 'GET only' });

  const who = await caller(req);
  if (!who) return send(res, 401, { error: 'Sign in first' });

  const now = new Date();
  const monday = mondayOf(now);
  const days = Array.from({ length: 7 }, (_, n) => {
    const d = new Date(monday);
    d.setUTCDate(d.getUTCDate() + n);
    return iso(d);
  });

  const [projects, entries] = await Promise.all([
    who.db.from('projects').select('id, name, client_id, archived').order('name'),
    who.db.from('entries').select('id, project_id, description, minutes, day, running, started_at, billable')
      .gte('day', days[0]).lte('day', days[6]),
  ]);

  if (projects.error) return send(res, 500, { error: projects.error.message });
  if (entries.error) return send(res, 500, { error: entries.error.message });

  const rows = entries.data || [];

  /* The running entry's own figure is computed, never stored — the same rule
     /api/timer keeps, for the same reason: a number written down every minute
     is a number that can be wrong. */
  const live = (e) => {
    if (!e.running) return e.minutes || 0;
    const since = e.started_at ? new Date(e.started_at).getTime() : Date.now();
    return (e.minutes || 0) + Math.max(0, Math.round((Date.now() - since) / 60000));
  };

  return send(res, 200, {
    today: iso(now),
    week: days.map((d) => ({
      day: d,
      minutes: rows.filter((e) => e.day === d).reduce((s, e) => s + live(e), 0),
    })),
    projects: (projects.data || [])
      .filter((p) => !p.archived)
      .map((p) => ({ id: p.id, name: p.name, client: p.client_id })),
    entries: rows.map((e) => ({
      id: e.id, project: e.project_id, description: e.description || '',
      minutes: live(e), day: e.day, running: !!e.running, billable: e.billable !== false,
    })),
  });
}
