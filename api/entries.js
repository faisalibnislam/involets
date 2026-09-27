/* POST /api/entries { id?, project?, description, minutes, billable, day }
   DELETE /api/entries?id=…
 *
 * An entry written or removed in the extension's or the Mac app's sheet.
 * `day` is a date; an edit never stops the clock (convex/timer.ts). */
import { asCaller, send, body, fail } from './_lib/convex.js';

export default async function handler(req, res) {
  const me = asCaller(req);
  if (!me) return send(res, 401, { error: 'Sign in first' });

  if (req.method === 'DELETE') {
    const id = String((req.query && req.query.id) || '');
    if (!id) return send(res, 400, { error: 'Which entry?' });
    try { return send(res, 200, await me.mutation('timer:deleteEntry', { id })); } catch (e) { return fail(res, e); }
  }
  if (req.method !== 'POST') return send(res, 405, { error: 'POST or DELETE' });

  const b = body(req);
  const args = {
    minutes: Math.max(0, Math.round(Number(b.minutes) || 0)),
    description: String(b.description || '').slice(0, 200),
    billable: b.billable !== false,
  };
  if (b.id) args.id = String(b.id);
  if (b.project) args.project = String(b.project);
  if (b.day) args.day = String(b.day);
  try { return send(res, 200, await me.mutation('timer:saveEntry', args)); } catch (e) { return fail(res, e); }
}
