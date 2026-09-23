/* /api/session — the sign-in, as the server sees it.
 *
 *   POST ?action=register  { device, label, kind }
 *     Records this session beside Auth's own row: which device, and the city
 *     and country Vercel's edge read from the connection — the one place a
 *     location can come from that the browser cannot write. Answers whether
 *     the session needs a code from the authenticator (see
 *     session_register in migration 0029 for the rule). Called on sign-in,
 *     on every load of the desk, and by the extension's worker, so the list
 *     in Settings knows when each device was last seen.
 *
 *   POST ?action=recover   { code }
 *     A recovery code, for somebody whose phone is gone. Spent on the server;
 *     the lost authenticator is then removed with the admin API, which lets
 *     this sign-in through and asks for a new one to be set up.
 *
 *   POST ?action=issue     { label, kind }
 *     A session of this account's own for a device — the Mac app, the
 *     toolbar extension — so it is not handed a copy of the desk's. See
 *     migration 0032: sharing one refresh token is a race, and the loser is
 *     signed out. Answers a new access and refresh token, on a new row in
 *     auth.sessions, carrying this session's trust across.
 *
 *   POST ?action=password  { password }
 *     A new password. With 2FA on, only from a session that has just passed
 *     a code (aal2) — Auth's own updateUser does not ask, so it is done here.
 *
 * One file for four acts because the free plan allows twelve functions.
 *
 * THE SERVICE KEY. This deployment has held one since inbound mail needed
 * it; it is used here for exactly three calls the caller may not make for
 * themselves — session_register (so the country cannot be supplied by the
 * browser), spend_recovery_code, and the admin updates that follow a
 * verified caller. Every one of them is bounded to the caller's own id,
 * taken from their checked token, never from the request body. */
import { createClient } from '@supabase/supabase-js';
import { caller, bearer, send } from './_lib/supabase.js';

const URL = process.env.SUPABASE_URL;
const ANON = process.env.SUPABASE_ANON_KEY;
const SERVICE = process.env.SUPABASE_SERVICE_ROLE_KEY;

function admin() {
  return createClient(URL, SERVICE, { auth: { persistSession: false, autoRefreshToken: false } });
}

/* The token's own claims. caller() has already had Auth check the token, so
   reading the payload here is reading something Auth has vouched for. */
function claims(token) {
  try {
    const part = String(token).split('.')[1] || '';
    return JSON.parse(Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
  } catch (e) { return {}; }
}

function body(req) {
  if (typeof req.body === 'string') { try { return JSON.parse(req.body); } catch (e) { return {}; } }
  return req.body || {};
}

/* Where the connection came from, as the edge saw it. Absent in local
   development, which the rule treats as no evidence rather than as new. */
function place(req) {
  const h = req.headers || {};
  const code = String(h['x-vercel-ip-country'] || '').toUpperCase().slice(0, 2) || null;
  let city = null;
  try { city = h['x-vercel-ip-city'] ? decodeURIComponent(String(h['x-vercel-ip-city'])) : null; } catch (e) { city = null; }
  let country = null;
  if (code) {
    try { country = new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || code; } catch (e) { country = code; }
  }
  return { city, country, code };
}

const verifiedFactor = (user) => ((user && user.factors) || []).filter((f) => f.status === 'verified' && f.factor_type === 'totp')[0] || null;

export default async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST only' });
  if (!SERVICE) return send(res, 503, { error: 'Sign-in checks are not configured on this deployment.' });

  const who = await caller(req);
  if (!who) return send(res, 401, { error: 'Sign in first' });
  const token = bearer(req);
  const c = claims(token);
  const session = c.session_id || null;
  const action = String((req.query && req.query.action) || 'register');
  const b = body(req);
  const db = admin();

  if (action === 'register') {
    if (!session) return send(res, 400, { error: 'This token names no session' });
    const where = place(req);
    const { data, error } = await db.rpc('session_register', {
      p_user: who.user.id,
      p_session: session,
      p_device: b.device ? String(b.device).slice(0, 80) : null,
      p_label: b.label ? String(b.label).slice(0, 80) : null,
      p_kind: b.kind ? String(b.kind).slice(0, 20) : null,
      p_city: where.city,
      p_country: where.country,
      p_country_code: where.code,
    });
    if (error) return send(res, 500, { error: error.message });
    const f = verifiedFactor(who.user);
    return send(res, 200, Object.assign({}, data, {
      aal: c.aal || 'aal1',
      factorId: f ? f.id : null,
      place: where.city && where.country ? where.city + ', ' + where.country : (where.country || null),
    }));
  }

  if (action === 'recover') {
    const code = String(b.code || '');
    if (code.replace(/[^A-Za-z0-9]/g, '').length < 8) return send(res, 400, { error: 'That is not a recovery code.' });
    const { data: ok, error } = await db.rpc('spend_recovery_code', { p_user: who.user.id, p_code: code });
    if (error) return send(res, 500, { error: error.message });
    if (!ok) return send(res, 403, { error: 'That recovery code is not right, or it has been used.' });
    /* The authenticator is the thing that was lost; take it away so this
       sign-in goes through and a new one can be set up. */
    const { data: listed } = await db.auth.admin.mfa.listFactors({ userId: who.user.id });
    for (const f of ((listed && listed.factors) || [])) {
      await db.auth.admin.mfa.deleteFactor({ userId: who.user.id, id: f.id });
    }
    await db.from('profiles').update({ twofa_on: false, twofa_since: null }).eq('id', who.user.id);
    await db.from('recovery_codes').delete().eq('user_id', who.user.id);
    return send(res, 200, { ok: true, resetup: true });
  }

  /* A sign-in of this account's own, for a device.
   *
   * There is no admin call that says "make a session for this user", so the
   * account is sent through its own front door: a magic link generated with
   * the service key (generateLink makes one, it does not send it) and spent
   * immediately, here, against the public key. What comes back is an
   * ordinary session — a new row in auth.sessions with a refresh token of
   * its own, which is the entire point. Nothing the desk does to its token
   * touches this one.
   *
   * Bounded to the caller: the email is the one on their checked token, and
   * a session that is not itself trusted cannot mint another. */
  if (action === 'issue') {
    if (!session) return send(res, 400, { error: 'This token names no session' });
    if (!ANON) return send(res, 503, { error: 'Signing in is not configured on this deployment.' });
    const { data: trusted } = await who.db.rpc('session_ok');
    if (!trusted) return send(res, 403, { error: 'Enter a code from your authenticator first.', needs2fa: true });
    const email = who.user.email;
    if (!email) return send(res, 400, { error: 'This account has no email address.' });

    const { data: link, error: linkError } = await db.auth.admin.generateLink({ type: 'magiclink', email });
    if (linkError) return send(res, 502, { error: linkError.message });
    const hashed = link && link.properties && link.properties.hashed_token;
    if (!hashed) return send(res, 502, { error: 'Auth did not answer with a token.' });

    const anon = createClient(URL, ANON, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: made, error: otpError } = await anon.auth.verifyOtp({ token_hash: hashed, type: 'magiclink' });
    const fresh = made && made.session;
    if (otpError || !fresh || !fresh.access_token) {
      return send(res, 502, { error: (otpError && otpError.message) || 'That session could not be made.' });
    }

    /* The new session carries this one's trust, so connecting a device is
       not a second interrogation. session_adopt decides that from the
       session rows themselves — see 0032. */
    const mintedId = claims(fresh.access_token).session_id || null;
    let adopted = false;
    if (mintedId) {
      const { data: ok } = await db.rpc('session_adopt', {
        p_user: who.user.id,
        p_new: mintedId,
        p_from: session,
        p_label: b.label ? String(b.label).slice(0, 80) : null,
        p_kind: b.kind ? String(b.kind).slice(0, 20) : null,
      });
      adopted = !!ok;
    }

    return send(res, 200, {
      ok: true,
      accessToken: fresh.access_token,
      refreshToken: fresh.refresh_token,
      expiresAt: fresh.expires_at,
      email,
      verified: adopted,
    });
  }

  if (action === 'password') {
    const password = String(b.password || '');
    if (password.length < 8) return send(res, 400, { error: 'Use at least 8 characters.' });
    const { data: trusted } = await who.db.rpc('session_ok');
    if (!trusted) return send(res, 403, { error: 'Enter a code from your authenticator first.', needs2fa: true });
    if (verifiedFactor(who.user) && c.aal !== 'aal2') {
      return send(res, 403, { error: 'Enter a code from your authenticator first.', needs2fa: true });
    }
    const { error } = await db.auth.admin.updateUserById(who.user.id, { password });
    if (error) return send(res, 400, { error: error.message });
    return send(res, 200, { ok: true });
  }

  return send(res, 400, { error: 'Unknown action' });
}
