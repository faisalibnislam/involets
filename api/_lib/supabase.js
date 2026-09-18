/* One client, carrying the caller's own access token, so every query it makes
   is still filtered by the row policies in supabase/migrations/0002.

   There is deliberately NO service-role client here. mail_log is read-only to
   everybody — a reader must not be able to forge a delivery record — and the
   obvious way to write it was a key that bypasses row security entirely. That
   is a very large credential for two inserts, so the writes go through
   record_mail / mark_mail instead: SECURITY DEFINER, bounded to the caller,
   and defined in supabase/migrations/0005. Nothing this deployment holds can
   read another person's desk. */

import { createClient } from '@supabase/supabase-js';

const URL = process.env.SUPABASE_URL;
const ANON = process.env.SUPABASE_ANON_KEY;
export function asUser(token) {
  return createClient(URL, ANON, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function bearer(req) {
  const raw = req.headers.authorization || req.headers.Authorization || '';
  const m = /^Bearer\s+(.+)$/i.exec(String(raw).trim());
  return m ? m[1] : null;
}

/* Every endpoint starts here: no token, no work. Returns the caller's auth
   user and their profile row (which carries the staff flag), or null. */
export async function caller(req) {
  const token = bearer(req);
  if (!token) return null;

  const db = asUser(token);
  const { data, error } = await db.auth.getUser();
  if (error || !data?.user) return null;

  const { data: profile } = await db
    .from('profiles')
    .select('id, email, name, role')
    .eq('id', data.user.id)
    .maybeSingle();

  return {
    db,
    user: data.user,
    profile: profile || { id: data.user.id, email: data.user.email, name: '', role: 'user' },
    isStaff: profile?.role === 'staff',
  };
}

export function send(res, status, body) {
  res.status(status).setHeader('content-type', 'application/json');
  res.end(JSON.stringify(body));
}
