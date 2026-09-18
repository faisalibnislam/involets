/* GET /api/timer — what is running, if anything.
 *
 * The extension's badge and the desk both ask this. It answers for the caller
 * only: the query runs under their own token, so the row policies in
 * migration 0002 do the scoping and this file does not repeat them.
 */

import { caller, send } from './_lib/supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return send(res, 405, { error: 'GET only' });

  const who = await caller(req);
  if (!who) return send(res, 401, { error: 'Sign in first' });

  const { data, error } = await who.db
    .from('entries')
    .select('id, project_id, description, minutes, started_at, billable')
    .eq('running', true)
    .maybeSingle();

  if (error) return send(res, 500, { error: error.message });
  if (!data) return send(res, 200, { running: null });

  /* The elapsed figure is computed here rather than stored, for the same
     reason the rest of the store computes rather than stores: a number
     written down every minute is a number that can be wrong. */
  const since = data.started_at ? new Date(data.started_at).getTime() : Date.now();
  const elapsed = Math.max(0, Math.round((Date.now() - since) / 60000));

  return send(res, 200, {
    running: {
      id: data.id,
      project: data.project_id,
      description: data.description,
      startedAt: data.started_at,
      /* minutes already banked on the entry, plus this run */
      minutes: (data.minutes || 0) + elapsed,
      billable: data.billable,
    },
  });
}
