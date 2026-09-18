/* Marking a message read.

   mail_log is readable by its owner and never written directly by a session —
   that is what stops one inventing a delivery record. The read mark is the one
   field a reader owns, so it comes back through mark_mail_read, which is
   bounded to the caller in supabase/migrations/0005. */

import { caller, send } from '../_lib/supabase.js';

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });

  const who = await caller(req);
  if (!who) return send(res, 401, { error: 'Sign in first' });

  const body = typeof req.body === 'string' ? safeJson(req.body) : req.body || {};

  /* No id means "all of mine". Either way the function scopes it to auth.uid(),
     so an id belonging to somebody else simply matches nothing. */
  const { error } = await who.db.rpc('mark_mail_read', { p_id: body.id || null });

  if (error) return send(res, 500, { error: error.message });
  return send(res, 200, { ok: true });
}

function safeJson(s) { try { return JSON.parse(s); } catch { return {}; } }
