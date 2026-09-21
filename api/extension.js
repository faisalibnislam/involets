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

/* The panel draws a week, ending on the day the CALLER is having. The popup
   sends it, because only the browser knows the person's zone and this runs in
   UTC: a week computed here was a day out for anyone far enough east or west,
   and 'today' resolved to the wrong date with it. */
function mondayOf(d) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const back = (t.getUTCDay() + 6) % 7;
  t.setUTCDate(t.getUTCDate() - back);
  return t;
}
const iso = (d) => d.toISOString().slice(0, 10);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/* An entry is filed under a day KEY, not a date. For anything outside the
   named week the key IS the ISO date, but the week itself is named — 'today',
   'yesterday', 'thursday' — and those names only mean something relative to
   the day you are reading them on.

   This is the same map involets-store.jsx builds in realIso(), and it has to
   stay the same map: filtering the key column against ISO bounds instead is
   what made this endpoint drop every named day, 'today' among them. A running
   timer filed under 'today' then never reached the popup, so the badge
   counted while the panel said nothing was running.

   entry_date would be the honest column to read, and it is in the schema, but
   the desk has never written it — it is null on every row — so the key is all
   there is to go on. */
function dayIndex(anchor) {
  const at = (back) => { const d = new Date(anchor); d.setUTCDate(d.getUTCDate() - back); return d; };
  /* A weekday name means the most recent one that has already happened,
     which is what 'thursday' means to somebody filing time on a Friday. */
  const lastWeekday = (target, atLeast) => {
    for (let i = atLeast || 1; i < 14; i += 1) { const d = at(i); if (d.getUTCDay() === target) return d; }
    return at(1);
  };
  return {
    today: iso(at(0)),
    yesterday: iso(at(1)),
    monday: iso(lastWeekday(1)),
    tuesday: iso(lastWeekday(2)),
    wednesday: iso(lastWeekday(3)),
    thursday: iso(lastWeekday(4)),
    friday: iso(lastWeekday(5)),
    saturday: iso(lastWeekday(6)),
    sunday: iso(lastWeekday(0)),
    lastfri: iso(lastWeekday(5, 8)),
  };
}

function dateOf(entry, index) {
  if (entry.entry_date) return String(entry.entry_date).slice(0, 10);
  const key = String(entry.day || '');
  if (ISO_DATE.test(key)) return key;
  return index[key] || null;
}

export default async function handler(req, res) {
  if (req.method !== 'GET') return send(res, 405, { error: 'GET only' });

  const who = await caller(req);
  if (!who) return send(res, 401, { error: 'Sign in first' });

  /* The caller's own date, when it sent one. Anything else is not a date and
     is not trusted to be one. */
  const asked = String((req.query && req.query.today) || '');
  const now = ISO_DATE.test(asked) ? new Date(asked + 'T12:00:00Z') : new Date();
  const index = dayIndex(now);
  /* ANOTHER WEEK is asked for separately from today. Moving `today` back to
     reach it also moved every named key with it — a row filed under 'today'
     would have been drawn a fortnight ago. The names stay read from the
     real today; only the range moves. */
  const askedWeek = String((req.query && req.query.week) || '');
  const monday = mondayOf(ISO_DATE.test(askedWeek) ? new Date(askedWeek + 'T12:00:00Z') : now);
  const days = Array.from({ length: 7 }, (_, n) => {
    const d = new Date(monday);
    d.setUTCDate(d.getUTCDate() + n);
    return iso(d);
  });

  const [projects, entries, clients, photo] = await Promise.all([
    /* The popup draws a project the way the desk does — its colour, how it
       bills and at what rate — so it needs the same columns the desk reads.
       Asking for id and name alone is what left every project in the toolbar
       priced at $0/h. */
    who.db.from('projects')
      .select('id, name, client_id, tint, model, rate, price, billed, billed_minutes, history_minutes, archived')
      .order('name'),
    /* No range filter: 'day' holds keys, and comparing a key against a date
       is what this endpoint got wrong. The week is chosen below, once each
       key has been resolved to the date it stands for. Newest first, so the
       bound cannot cut off the week being drawn. */
    who.db.from('entries').select('id, project_id, description, minutes, day, entry_date, running, started_at, billable')
      .order('created_at', { ascending: false }).limit(2000),
    /* A row says who the work is for, and client_id is not a name. */
    who.db.from('clients').select('id, name'),
    /* The uploaded photo, when there is one. Asked for here and not in
       caller(), which every endpoint runs: it is tens of kilobytes that only
       this answer draws. */
    who.db.from('profiles').select('avatar_photo').eq('id', who.user.id).maybeSingle(),
  ]);

  if (projects.error) return send(res, 500, { error: projects.error.message });
  if (entries.error) return send(res, 500, { error: entries.error.message });
  if (clients.error) return send(res, 500, { error: clients.error.message });

  const clientName = {};
  (clients.data || []).forEach((c) => { clientName[c.id] = c.name; });

  /* Every row, with the date its key stands for. Rows whose key resolves to
     nothing are dropped here rather than silently earlier. */
  const rows = (entries.data || [])
    .map((e) => Object.assign({}, e, { at: dateOf(e, index) }))
    .filter((e) => e.at);
  const thisWeek = rows.filter((e) => e.at >= days[0] && e.at <= days[6]);

  /* The running entry's own figure is computed, never stored — the same rule
     /api/timer keeps, for the same reason: a number written down every minute
     is a number that can be wrong. */
  const live = (e) => {
    if (!e.running) return e.minutes || 0;
    const since = e.started_at ? new Date(e.started_at).getTime() : Date.now();
    /* Rounded down, like every clock in the product: see api/timer.js. */
    return (e.minutes || 0) + Math.max(0, Math.floor((Date.now() - since) / 60000));
  };

  /* One entry can be running at a time. It is reported on its own as well as
     in the week, because a timer started before midnight is still running
     after it and the popup must not decide it has stopped just because the
     week it belongs to has rolled over. */
  const onClock = rows.filter((e) => e.running)[0] || null;

  return send(res, 200, {
    /* Whose week this is. The popup is a window onto one account and used to
       say so nowhere — a person signed into two of them had no way to tell
       which one the toolbar was counting for, and no way to leave. */
    who: {
      name: who.profile.name || '',
      email: who.profile.email || '',
      avatar: who.profile.avatar || '',
      photo: (photo && photo.data && photo.data.avatar_photo) || '',
    },
    today: iso(now),
    running: onClock ? {
      id: onClock.id, project: onClock.project_id, description: onClock.description || '',
      day: onClock.at, minutes: live(onClock), startedAt: onClock.started_at,
      /* see api/timer.js: with startedAt, the anchor to count from */
      banked: onClock.minutes || 0,
    } : null,
    week: days.map((d) => ({
      day: d,
      minutes: thisWeek.filter((e) => e.at === d).reduce((s, e) => s + live(e), 0),
    })),
    projects: (projects.data || [])
      .filter((p) => !p.archived)
      .map((p) => ({
        id: p.id,
        name: p.name,
        clientId: p.client_id || '',
        client: clientName[p.client_id] || '',
        tint: p.tint,
        model: p.model,
        rate: Number(p.rate),
        price: Number(p.price),
        billed: Number(p.billed),
        billedMinutes: p.billed_minutes || 0,
        historyMinutes: p.history_minutes || 0,
      })),
    /* day is the resolved DATE, which is the key the popup files rows under
       and looks back up. One spelling on both sides of the wire. */
    entries: thisWeek.map((e) => ({
      id: e.id, project: e.project_id, description: e.description || '',
      minutes: live(e), day: e.at, running: !!e.running, billable: e.billable !== false,
    })),
  });
}
