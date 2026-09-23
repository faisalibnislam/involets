/* Involets — the extension's service worker.
 *
 * The popup is a view. Everything that has to keep happening while the popup
 * is shut lives here: the badge, the idle question, and the one alarm that
 * keeps the badge honest.
 *
 * Nothing in this file invents time. The running entry belongs to the account,
 * and this worker only reports what the API says about it — which is why a
 * closed laptop, a reloaded popup and a second browser all agree.
 */

/* app.involet.app was never a real domain, and the token this file read from
   storage was never written by anything — the extension has never actually
   talked to a backend. Both halves land here: the connect page on the site
   hands over a Supabase session (see public/connect.html), and everything
   below runs against the deployment it came from. */
/* Every origin the desk answers on. involets.com redirects to www, and a
   sender check against one of them would refuse the handoff from the other.

   involets.vercel.app was here too and has been removed from the project's
   domains: an origin nobody owns any more is an origin somebody else can be
   given, and this list decides whose handoff the extension will accept. */
const ORIGINS = [
  'https://www.involets.com',
  'https://involets.com',
];
const SITE = ORIGINS[0];
const ALARM = 'involets-tick';
/* Chrome's minimum is 15 seconds; a minute is the resolution the product
   shows, so a minute is what we ask for. */
const TICK_MINUTES = 1;
/* Long enough that reading a brief or taking a call does not trip it. */
const IDLE_SECONDS = 600;

/* ---------- the running entry ---------- */

/* ---------- the session ----------
 *
 * An access token lasts an hour. A popup that stops working after an hour is
 * a popup nobody trusts, so the refresh token comes across too and is spent
 * here — a minute early, because a token that expires mid-request is the same
 * failure as an expired one.
 *
 * SPENDING IT IS DESTRUCTIVE. Supabase rotates refresh tokens: spending one
 * revokes it and issues another, so the token in storage is only good once
 * and only for whoever holds the newest. Two refreshes that overlap spend
 * the same one twice and the second is refused. That is why there is exactly
 * one in flight at a time here, and why connect.html now asks the server for
 * a session of this device's OWN rather than handing over the desk's (see
 * migration 0032) — the Mac app being signed out once or twice a day was the
 * desk and the menu bar spending one token between them.
 */

/* The renewal in flight, if there is one, and how the last one went. */
let renewing = null;
let renewal = { at: 0, refused: false };
const BACK_OFF_MS = 5 * 60 * 1000;

async function session() {
  const { session: s } = await chrome.storage.local.get('session');
  if (!s || !s.accessToken) return null;

  const expiresInMs = (s.expiresAt || 0) * 1000 - Date.now();
  if (expiresInMs > 60000) return s;
  if (!s.refreshToken || !s.supabaseUrl || !s.supabaseKey) return s;

  /* A refusal minutes ago, on a token that is still in date: nothing has
     changed, and asking every minute would only hammer Auth. */
  if (renewal.refused && Date.now() - renewal.at < BACK_OFF_MS && expiresInMs > 0) return s;

  return renew(s);
}

/* One at a time. Everybody who asks while a renewal is in flight is given
   that renewal's answer rather than starting another. */
function renew(s) {
  if (!renewing) {
    renewing = spend(s);
    const done = () => { renewing = null; };
    renewing.then(done, done);
  }
  return renewing;
}

async function spend(s) {
  let res;
  let body = {};
  try {
    res = await fetch(s.supabaseUrl + '/auth/v1/token?grant_type=refresh_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: s.supabaseKey },
      body: JSON.stringify({ refresh_token: s.refreshToken }),
    });
    body = await res.json().catch(() => ({}));
  } catch (e) {
    /* No network — a machine waking from sleep, a train. That is not a
       sign-in that has ended, and treating it as one signed the Mac out
       overnight. Keep the session; the next tick tries again, and the
       popup reads the failure as offline. */
    renewal = { at: Date.now(), refused: false };
    return s;
  }

  /* A Connect, a disconnect or the trade-in below can replace the session
     while this request is out. Writing the old chain back over the new one
     would undo that, and so would ending it. */
  const now = await held(s);
  if (!now) {
    const { session: replaced } = await chrome.storage.local.get('session');
    renewal = { at: 0, refused: false };
    return replaced || null;
  }

  if (res.ok && body.access_token) {
    const updated = {
      ...now,
      accessToken: body.access_token,
      refreshToken: body.refresh_token || s.refreshToken,
      expiresAt: body.expires_at || Math.floor(Date.now() / 1000) + (body.expires_in || 3600),
    };
    await chrome.storage.local.set({ session: updated });
    renewal = { at: Date.now(), refused: false };
    return updated;
  }

  /* REFUSED IS NOT THE SAME AS UNAVAILABLE. Any answer that was not a token
     used to end the sign-in, so an Auth that was rate limiting (429) or
     having a bad minute (5xx) signed this Mac out as surely as a token that
     had really died. Only a refusal counts, and even then not while the
     access token in hand is still good: it has an hour of work left in it,
     and the renewal may well succeed before that runs out. */
  const refused = isRefusal(res.status, body);
  renewal = { at: Date.now(), refused };
  if (!refused) return s;
  if ((s.expiresAt || 0) * 1000 > Date.now()) return s;
  return forget();
}

/* The session in storage, if it is still the one `s` was read from. */
async function held(s) {
  const { session: now } = await chrome.storage.local.get('session');
  return now && now.refreshToken === s.refreshToken ? now : null;
}

/* Auth saying the token itself is no good, rather than saying it cannot
   answer just now. */
function isRefusal(status, body) {
  if (status !== 400 && status !== 401 && status !== 403) return false;
  const said = String(
    (body && (body.error_code || body.error || body.msg || body.error_description || body.message)) || ''
  );
  /* An empty body with a 400 from the token endpoint is a refusal too —
     there is nothing else a 400 there can mean. */
  return !said || /token|grant|jwt|session|expired|revoked|not_found/i.test(said);
}

/* The end of a sign-in: the saved week goes with it, because left behind the
   Mac panel went on drawing the account's figures under a session that no
   longer existed. */
async function forget() {
  await chrome.storage.local.remove(['session', 'snapshotCache']);
  renewal = { at: 0, refused: false };
  return null;
}

/* ---------- a session of this device's own ----------
 *
 * Connect now mints one (connect.html, /api/session?action=issue). A device
 * connected before that is still holding the DESK's session, and would go on
 * losing the race for its refresh token until somebody thought to press
 * Connect again — which nobody would, because nothing says why. So it trades
 * it in by itself, once: the same request the connect page makes, asked with
 * the session it already has. The desk keeps its own; this device stops
 * spending it. Tried at most every ten minutes, so a deployment that does
 * not know the action yet costs nothing. */
let ownTriedAt = 0;
const OWN_RETRY_MS = 10 * 60 * 1000;

async function ownIt() {
  const s = await session();
  if (!s || s.own) return;
  if (Date.now() - ownTriedAt < OWN_RETRY_MS) return;
  ownTriedAt = Date.now();
  let out = null;
  try {
    const mac = typeof navigator !== 'undefined' && /Involets/i.test(navigator.userAgent || '');
    const res = await fetch((s.apiBase || SITE) + '/api/session?action=issue', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.accessToken },
      body: JSON.stringify({ label: mac ? 'Involets for Mac' : 'Chrome extension', kind: mac ? 'mac' : 'extension' }),
    });
    if (!res.ok) return;
    out = await res.json();
  } catch (e) { return; }
  if (!out || !out.accessToken || !out.refreshToken) return;

  /* Only over a desk session that is still here. Disconnected meanwhile, or
     connected afresh with one of its own: leave that alone. */
  const { session: now } = await chrome.storage.local.get('session');
  if (!now || now.own) return;
  await chrome.storage.local.set({
    session: {
      ...now,
      accessToken: out.accessToken,
      refreshToken: out.refreshToken,
      expiresAt: out.expiresAt || Math.floor(Date.now() / 1000) + 3600,
      own: true,
    },
  });
  renewal = { at: 0, refused: false };
}

/* The machine's own date, not the server's. /api/extension resolves day keys
   like 'today' and 'thursday', and it runs in UTC: without this, somebody far
   enough east or west is told about the wrong day. */
function localDate() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

async function api(path, init, retried) {
  const s = await session();
  if (!s) return null;
  const res = await fetch((s.apiBase || SITE) + '/api' + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.accessToken, ...(init && init.headers) },
  });
  if (res.status === 401) {
    /* A token the API would not take. Before reading that as a sign-in that
       has ended — which is what put the Connect screen back up on a Mac that
       was signed in perfectly well — spend the refresh token once and ask
       again with what comes back. Only a REFUSED renewal ends it. */
    if (!retried) {
      const fresh = await renew(s);
      if (!fresh) return null;
      if (renewal.refused) { await forget(); return null; }
      if (fresh.accessToken !== s.accessToken) return api(path, init, true);
    }
    /* Still signed in as far as anything can tell, and still no answer. That
       is the network's kind of failure, not the account's: thrown WITHOUT a
       status, so the panel shows the saved week marked offline and the queue
       keeps the act — where returning null would have drawn the Connect
       screen over a sign-in that is still there. */
    throw new Error(path + ' \u2192 401');
  }
  if (!res.ok) {
    /* Marked, because the queue below has to tell two failures apart: a
       server that refused (409, 400 — sending it again will be refused
       again) from a network that was not there (fetch throws, and there is
       no status at all). Only the second is worth keeping. */
    const err = new Error(path + ' \u2192 ' + res.status);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

/* ---------- acts made with no connection ----------
 *
 * The clock keeps going offline -- the badge is derived from a start time in
 * local storage and needs nobody -- but pressing Start or Stop used to reach
 * api() and throw, and the handler never replied. Nothing was written, queued
 * or reported: the panel sat there and the act was gone. The download page
 * has been promising the opposite of that.
 *
 * So an act that cannot be sent is written down with the MOMENT it happened
 * and sent when the connection returns. The moment is the whole point -- a
 * stop replayed an hour later would otherwise bank that hour -- which is why
 * /api/timer/start and /api/timer/stop now take an `at`.
 */
const QUEUE = 'pendingActs';

async function queued() {
  const { [QUEUE]: q } = await chrome.storage.local.get(QUEUE);
  return Array.isArray(q) ? q : [];
}

async function enqueue(act) {
  const q = await queued();
  q.push(act);
  await chrome.storage.local.set({ [QUEUE]: q });
}

/* One at a time and in order, because these acts are a sequence: a start
   replayed after the stop that followed it leaves a timer running that the
   person stopped. A refusal is dropped rather than retried -- the server has
   answered, and it will answer the same way for ever -- and the first
   network failure ends the run, leaving the rest for the next attempt. */
async function flush() {
  const q = await queued();
  if (!q.length) return false;
  let sent = 0;
  for (const act of q) {
    try {
      await api(act.path, { method: 'POST', body: JSON.stringify(act.body || {}) });
      sent += 1;
    } catch (e) {
      if (e && e.status) { sent += 1; continue; }
      break;
    }
  }
  if (!sent) return false;
  await chrome.storage.local.set({ [QUEUE]: q.slice(sent) });
  return true;
}

/* What the badge and the panel read while the queue waits. The store's own
   cache is the only description of "running" this worker has offline, so a
   queued act updates it as if it had been accepted -- which it will be. */
async function assume(entry) {
  await chrome.storage.local.set({ running: entry, at: Date.now() });
}

/* Every timer act goes through here, from the popup and from the keyboard
   shortcut alike, so there is one answer to what happens with no network. */
async function timer(type, body) {
  const at = new Date().toISOString();
  /* The day it is HERE, taken at the same moment as `at`, so an act queued
     offline keeps the date it was made on. /timer/start files the sitting
     under it rather than under the date in UTC. */
  const payload = Object.assign({}, body, { at: at, date: localDate() });
  try {
    /* Anything already waiting goes FIRST. These acts are a sequence, and a
       start replayed after the stop that followed it leaves a timer running
       that the person stopped. flush() swallows its own failures, so this
       cannot stop the act in hand from being sent. */
    await flush();
    try {
      await api('/timer/' + type, { method: 'POST', body: JSON.stringify(payload) });
    } catch (e) {
      /* Play on another row while one is running SWITCHES, the way it does on
         the desk. /timer/start refuses with 409 while anything is running —
         one person, one clock — so the running one is banked first, at the
         same moment, and the start is sent again. Here rather than in each
         caller, so the popup, the shortcut and the Mac panel all switch. */
      if (type !== 'start' || !e || e.status !== 409) throw e;
      await api('/timer/stop', { method: 'POST', body: JSON.stringify({ at: at }) });
      await api('/timer/start', { method: 'POST', body: JSON.stringify(payload) });
    }
    return { ok: true };
  } catch (e) {
    if (e && e.status) return { ok: false, error: e.message };
    await enqueue({ path: '/timer/' + type, body: payload, at: at });
    if (type === 'start') {
      await assume({
        id: 'queued-' + Date.now().toString(36),
        project: (body && body.project) || null,
        description: (body && body.description) || '',
        startedAt: at,
        minutes: 0,
      });
    } else {
      await assume(null);
    }
    return { ok: true, queued: true };
  }
}

/* The handoff. The site is listed in externally_connectable, so the connect
   page — and only that origin — can reach this. */
chrome.runtime.onMessageExternal.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== 'involets:session') { reply({ ok: false }); return false; }
  /* Belt and braces: the manifest already restricts the origin, and this
     refuses anything that slipped past a future manifest edit. */
  if (!sender || !sender.url || !ORIGINS.some(function (o) { return sender.url.indexOf(o + '/') === 0; })) { reply({ ok: false }); return false; }

  chrome.storage.local.set({
    session: {
      accessToken: msg.accessToken,
      refreshToken: msg.refreshToken,
      expiresAt: msg.expiresAt,
      email: msg.email,
      apiBase: msg.apiBase || SITE,
      supabaseUrl: msg.supabaseUrl,
      supabaseKey: msg.supabaseKey,
      /* Minted for this device by /api/session?action=issue, rather than
         being the desk's own session handed over. Its own to refresh, and
         its own to end when this device disconnects. */
      own: !!msg.own,
    },
  }).then(() => paintBadge()).then(() => reply({ ok: true }));

  return true;
});

/* SIGNING IN FROM THE POPUP.
 *
 * Connect hands over the desk's own session, which needs a desk that is
 * signed in. This is the other door: the account's email and password,
 * spent here against the same Supabase project the desk signs in to, so the
 * popup never holds the password beyond the one message that carries it and
 * nothing writes it down.
 *
 * The project's URL and publishable key come from the site's /api/config —
 * the same answer the desk reads — rather than being written into the
 * extension, so a rotated key does not strand every installed copy. */
async function signIn(email, password) {
  let cfg;
  try {
    const res = await fetch(SITE + '/api/config', { cache: 'no-store' });
    cfg = await res.json();
  } catch (e) {
    return { ok: false, error: 'Involets could not be reached. Check your connection and try again.' };
  }
  if (!cfg || !cfg.configured || !cfg.supabaseUrl || !cfg.supabaseKey) {
    return { ok: false, error: 'Signing in is not available just now. Try again in a few minutes.' };
  }
  let res;
  let body;
  try {
    res = await fetch(cfg.supabaseUrl + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: cfg.supabaseKey },
      body: JSON.stringify({ email: String(email || '').trim().toLowerCase(), password: String(password || '') }),
    });
    body = await res.json().catch(() => ({}));
  } catch (e) {
    return { ok: false, error: 'Involets could not be reached. Check your connection and try again.' };
  }
  if (!res.ok || !body.access_token) {
    /* The desk's own wording (involets-backend.js signIn): the one error worth
       naming is an account that never confirmed; everything else stays
       deliberately vague. */
    const said = String(body.error_description || body.msg || body.message || body.error_code || '');
    if (/confirm/i.test(said)) return { ok: false, error: 'Confirm your email address before signing in.' };
    return { ok: false, error: 'That email and password do not match an account.' };
  }
  await chrome.storage.local.set({
    session: {
      accessToken: body.access_token,
      refreshToken: body.refresh_token,
      expiresAt: body.expires_at || Math.floor(Date.now() / 1000) + (body.expires_in || 3600),
      email: (body.user && body.user.email) || email,
      apiBase: SITE,
      supabaseUrl: cfg.supabaseUrl,
      supabaseKey: cfg.supabaseKey,
      /* This session is the extension's own, so logging out may end it on
         the server. So is one Connect minted for this device; only a desk
         session handed over by an older Connect page is not, and ending
         that would sign the desk out too. */
      own: true,
    },
  });
  await chrome.storage.local.remove(['snapshotCache', 'running', 'awaySince', 'awayKind']);
  /* The server may want a code for this sign-in — a new device, or a
     country the account has not been seen in (migration 0029). */
  const gate = await registerOwn();
  if (gate && gate.needs2fa) return { ok: true, needs2fa: true, reason: gate.reason, place: gate.place };
  await paintBadge();
  return { ok: true };
}

/* ---------- this sign-in, as the server sees it ----------
 *
 * Only for a session that is this device's own — signed in from the popup,
 * or minted for it by Connect. The desk's own session, handed over by an
 * older Connect page, is the desk's row: recording it here too would rename
 * it "Chrome extension". */
const DEVICE = 'deviceId';
async function deviceId() {
  const { [DEVICE]: id } = await chrome.storage.local.get(DEVICE);
  if (id) return id;
  const fresh = (self.crypto && self.crypto.randomUUID) ? self.crypto.randomUUID() : String(Date.now()) + Math.random().toString(36).slice(2);
  await chrome.storage.local.set({ [DEVICE]: fresh });
  return fresh;
}

async function registerOwn() {
  const s = await session();
  if (!s || !s.own) return null;
  try {
    /* The Mac runs this same file in a web view with its own marker. */
    const mac = typeof navigator !== 'undefined' && /Involets/i.test(navigator.userAgent || '');
    const res = await fetch((s.apiBase || SITE) + '/api/session?action=register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.accessToken },
      body: JSON.stringify({ device: await deviceId(), label: mac ? 'Involets for Mac' : 'Chrome extension', kind: mac ? 'mac' : 'extension' }),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) { return null; }
}

/* The code, for a sign-in the server asked about. Auth's own challenge and
   verify, the REST calls supabase-js makes on the desk; the answer is a
   session at aal2, which the server then trusts for thirty days. */
async function verify2fa(code) {
  const s = await session();
  if (!s) return { ok: false, error: 'Sign in again.' };
  const headers = { 'Content-Type': 'application/json', apikey: s.supabaseKey, Authorization: 'Bearer ' + s.accessToken };
  try {
    const userRes = await fetch(s.supabaseUrl + '/auth/v1/user', { headers });
    const user = await userRes.json();
    const factor = ((user && user.factors) || []).filter((f) => f.status === 'verified' && f.factor_type === 'totp')[0];
    if (!factor) return { ok: false, error: 'No authenticator is set up on this account.' };
    const ch = await fetch(s.supabaseUrl + '/auth/v1/factors/' + factor.id + '/challenge', { method: 'POST', headers, body: '{}' });
    const challenge = await ch.json();
    if (!ch.ok || !challenge.id) return { ok: false, error: 'That could not be checked. Try again.' };
    const vr = await fetch(s.supabaseUrl + '/auth/v1/factors/' + factor.id + '/verify', {
      method: 'POST', headers,
      body: JSON.stringify({ challenge_id: challenge.id, code: String(code || '').replace(/\s/g, '') }),
    });
    const next = await vr.json();
    if (!vr.ok || !next.access_token) return { ok: false, error: 'That code is not right. Codes change every thirty seconds.' };
    await chrome.storage.local.set({
      session: Object.assign({}, s, {
        accessToken: next.access_token,
        refreshToken: next.refresh_token || s.refreshToken,
        expiresAt: next.expires_at || Math.floor(Date.now() / 1000) + (next.expires_in || 3600),
      }),
    });
  } catch (e) {
    return { ok: false, error: 'Involets could not be reached. Try again.' };
  }
  const gate = await registerOwn();
  if (gate && gate.needs2fa) return { ok: false, error: 'That did not go through. Try the next code.' };
  await paintBadge();
  return { ok: true };
}

/* The entry on the clock, or null. Cached so the badge survives a worker
   restart without a request. */
async function running() {
  try {
    const res = await api('/timer');
    const live = res && res.running ? res.running : null;
    await chrome.storage.local.set({ running: live, at: Date.now() });
    return live;
  } catch (e) {
    const { running: cached } = await chrome.storage.local.get('running');
    return cached || null;
  }
}

/* ---------- the badge ---------- */

/* Elapsed minutes are DERIVED from when the sitting started, never counted:
   a throttled worker, a sleeping machine and a reopened browser all come back
   with the right figure. */
/* The minutes already banked on the entry count too: a sitting resumed
   with five minutes on it reads 5m, not 0m, which is what the panel beside
   it says. /api/timer sends `banked`; an entry assumed offline has none. */
function anchorOf(entry) {
  if (!entry || !entry.startedAt) return null;
  return new Date(entry.startedAt).getTime() - (Number(entry.banked) || 0) * 60000;
}
function minutesOf(entry) {
  const anchor = anchorOf(entry);
  if (anchor == null) return 0;
  return Math.max(0, Math.floor((Date.now() - anchor) / 60000));
}

function badgeText(entry) {
  if (!entry) return '';
  const m = minutesOf(entry);
  return m < 60 ? String(m) + 'm' : Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
}

/* THE BAR ANSWERS THE PRESS, NOT THE SERVER.
 *
 * paintBadge waits for two round trips — the act, then "what is running
 * now?" — which is the second or two between pressing Start and seeing the
 * time in the menu bar (the Mac's) or on the toolbar button (Chrome's). The
 * outcome of a Start or a Stop is known the moment it is pressed, so it is
 * drawn then; the paintBadge that follows the answer corrects it if the
 * account disagrees. A sitting that has just started reads 0m, which is
 * what badgeText would say of it anyway. */
async function showNow(type) {
  if (type === 'start') {
    await chrome.action.setBadgeText({ text: '0m' });
    await chrome.action.setBadgeBackgroundColor({ color: '#4F5CB2' });
  } else if (type === 'stop') {
    await chrome.action.setBadgeText({ text: '' });
  }
}

async function paintBadge() {
  const entry = await running();
  await chrome.action.setBadgeText({ text: badgeText(entry) });
  await chrome.action.setBadgeBackgroundColor({ color: '#4F5CB2' });
  /* ON THE MINUTE, NOT A MINUTE AFTER INSTALL. A plain one-minute period
     fires at whatever second the alarm happened to be made, so the badge
     turned over up to 59 seconds after the panel did. The next firing is
     put on the running entry's own minute boundary instead. */
  const anchor = anchorOf(entry);
  if (anchor != null) {
    const next = anchor + (Math.floor((Date.now() - anchor) / 60000) + 1) * 60000 + 250;
    try { await chrome.alarms.create(ALARM, { when: next, periodInMinutes: TICK_MINUTES }); } catch (e) { /* the plain period still runs */ }
  }
}

/* ---------- idle ----------
 *
 * The product's rule, and it matters: the timer KEEPS RUNNING while you are
 * away and nothing interrupts you. When you come back, the popup asks what
 * those minutes were — keep them, trim them, or stop the timer at the moment
 * you left. This worker only records when you went away; the popup asks.
 *
 * `locked` is the stronger signal (the machine was shut), so it is recorded
 * separately from plain `idle`.
 */
chrome.idle.setDetectionInterval(IDLE_SECONDS);

chrome.idle.onStateChanged.addListener(async (state) => {
  if (state === 'active') return;
  const entry = await running();
  if (!entry) return;
  await chrome.storage.local.set({
    awaySince: Date.now() - IDLE_SECONDS * 1000,
    awayKind: state, /* 'idle' | 'locked' */
  });
});

/* ---------- wiring ---------- */

chrome.runtime.onInstalled.addListener(async () => {
  await chrome.alarms.create(ALARM, { periodInMinutes: TICK_MINUTES });
  await paintBadge();
});

chrome.runtime.onStartup.addListener(async () => { await flush(); await paintBadge(); });

/* The minute tick is also when the queue drains: it is already the one thing
   that wakes this worker on its own, and a flush costs nothing when there is
   nothing to send. */
chrome.alarms.onAlarm.addListener(async (a) => {
  if (a.name !== ALARM) return;
  await ownIt();
  await flush();
  await paintBadge();
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-timer') return;
  const entry = await running();
  /* Through timer(), so Alt+Shift+T offline is queued like a press in the
     popup rather than thrown away. */
  await showNow(entry ? 'stop' : 'start');
  await timer(entry ? 'stop' : 'start');
  await paintBadge();
});

/* The popup asks for these rather than reaching into storage itself, so there
   is one description of what "running" means. */
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  (async () => {
    if (msg.type === 'state') {
      const s = await session();
      /* Without this the popup cannot tell "nothing is running" from "you
         have never connected", and those want opposite screens. */
      if (!s) { reply({ connected: false }); return; }
      const entry = await running();
      const { awaySince, awayKind } = await chrome.storage.local.get(['awaySince', 'awayKind']);
      reply({
        connected: true, email: s.email || null,
        entry, minutes: minutesOf(entry),
        awaySince: awaySince || null, awayKind: awayKind || null,
      });
      return;
    }
    /* Everything the panel draws, proxied rather than fetched by the popup:
       the token lives here, and a popup that held one would have to refresh
       it too. One round trip, because a popup is open for seconds. */
    /* ANOTHER WEEK.
     *
     * /api/extension has always drawn the week around whatever date it is
     * given; nothing ever gave it one but today, so no surface could look
     * back. This is that message, and it is deliberately NOT `snapshot`:
     * snapshot caches its answer so the next panel opens instantly, and a
     * cache holding last week is a panel that opens on last week. */
    if (msg.type === 'week') {
      const s = await session();
      if (!s) { reply({ connected: false }); return; }
      try {
        /* Today stays today: the endpoint reads named day keys relative to
           it. `week` is only which seven days to answer for. */
        const day = (msg.body && msg.body.day) || localDate();
        const data = await api('/extension?today=' + localDate() + '&week=' + encodeURIComponent(day));
        if (!data) { reply({ connected: false }); return; }
        reply(Object.assign({ connected: true, email: s.email || null }, data));
      } catch (e) {
        reply({ connected: true, offline: true });
      }
      return;
    }

    if (msg.type === 'snapshot') {
      const s = await session();
      if (!s) { reply({ connected: false }); return; }
      /* Its own sign-in is also its heartbeat, and the moment to learn that
         the server wants a code — the account's work would come back empty
         until it has one. */
      if (s.own) {
        const gate = await registerOwn();
        if (gate && gate.needs2fa) { reply({ connected: true, needs2fa: true, reason: gate.reason, place: gate.place, email: s.email || null }); return; }
      }
      try {
        const data = await api('/extension?today=' + localDate());
        if (!data) { reply({ connected: false }); return; }
        const { awaySince, awayKind } = await chrome.storage.local.get(['awaySince', 'awayKind']);
        const payload = { connected: true, email: s.email || null, awaySince: awaySince || null, awayKind: awayKind || null, ...data };
        /* Kept so the next popup has something to draw the instant it opens.
           A popup that waits for this worker to wake and then for a request
           to come back is a popup that shows a white rectangle for seconds. */
        await chrome.storage.local.set({ snapshotCache: { at: Date.now(), payload } });
        reply(payload);
      } catch (e) {
        /* Offline is not signed out: the clock kept running, and the panel
           says so rather than asking the person to connect again.

           `who` comes off the last good snapshot. The panel reads the name,
           the address and the picture from it, so without this the account
           block vanished the moment the connection did -- the one part of
           the head that has nothing to do with the network. */
        const { snapshotCache } = await chrome.storage.local.get('snapshotCache');
        const last = (snapshotCache && snapshotCache.payload) || {};
        reply({
          connected: true, email: s.email || null, offline: true,
          who: last.who || (s.email ? { email: s.email } : null),
          today: last.today || null,
          pending: (await queued()).length,
          error: String((e && e.message) || e),
        });
      }
      return;
    }

    /* An edit made in the popup has to leave the popup: the page's store is a
       view of the account with persistence switched off, so a write that
       stops there is a write that disappears when the window closes. The
       cached snapshot goes with it, or the next open would paint the figure
       that was just replaced. */
    if (msg.type === 'saveEntry' || msg.type === 'deleteEntry') {
      try {
        if (msg.type === 'deleteEntry') {
          await api('/entries?id=' + encodeURIComponent((msg.body || {}).id || ''), { method: 'DELETE' });
        } else {
          await api('/entries', { method: 'POST', body: JSON.stringify(msg.body || {}) });
        }
      } catch (e) {
        await chrome.storage.local.remove('snapshotCache');
        reply({ ok: false, error: String((e && e.message) || e) });
        return;
      }
      await chrome.storage.local.remove('snapshotCache');
      await paintBadge();
      reply({ ok: true });
      return;
    }

    if (msg.type === 'verify2fa') {
      reply(await verify2fa(msg.body && msg.body.code));
      return;
    }

    if (msg.type === 'signIn') {
      reply(await signIn(msg.body && msg.body.email, msg.body && msg.body.password));
      return;
    }

    if (msg.type === 'disconnect') {
      /* A session this extension signed in for itself is ended on the server
         too, so a copied token is worth nothing afterwards. Scope `local`:
         only this sign-in, never the desk's. A handed-over session is only
         forgotten — see signIn. */
      const { session: s } = await chrome.storage.local.get('session');
      if (s && s.own && s.supabaseUrl && s.supabaseKey && s.accessToken) {
        try {
          await fetch(s.supabaseUrl + '/auth/v1/logout?scope=local', {
            method: 'POST',
            headers: { apikey: s.supabaseKey, Authorization: 'Bearer ' + s.accessToken },
          });
        } catch (e) { /* offline: forgetting it here is still logging out */ }
      }
      await chrome.storage.local.remove(['session', 'running', 'awaySince', 'awayKind', 'snapshotCache', QUEUE]);
      await chrome.action.setBadgeText({ text: '' });
      reply({ ok: true });
      return;
    }
    if (msg.type === 'clearAway') {
      await chrome.storage.local.remove(['awaySince', 'awayKind']);
      reply({ ok: true });
      return;
    }
    if (msg.type === 'start' || msg.type === 'stop' || msg.type === 'trim') {
      let body = msg.body || {};
      if (msg.type === 'trim' && !body.until) {
        /* The endpoint stops the clock at a MOMENT, not after a count of
           minutes. The moment is the one this worker recorded when the idle
           state changed; without it a trim banks the whole sitting, which is
           what Stop already does. */
        const { awaySince } = await chrome.storage.local.get('awaySince');
        if (awaySince) body = Object.assign({}, body, { until: new Date(awaySince).toISOString() });
      }
      await showNow(msg.type);
      const out = await timer(msg.type, body);
      await chrome.storage.local.remove(['awaySince', 'awayKind']);
      await paintBadge();
      reply(out);
      return;
    }
    reply({ ok: false, error: 'unknown message: ' + msg.type });
  })();
  /* keep the channel open for the async reply */
  return true;
});
