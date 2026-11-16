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
   hands over a one-time code (see public/connect.html) that is spent on a
   sign-in of this device's own, and everything below runs against the
   deployment it came from. */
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
 * a popup nobody trusts, so the refresh token is kept too and is spent here —
 * a minute early, because a token that expires mid-request is the same
 * failure as an expired one.
 *
 * The sign-in is Convex Auth's (convex/auth.ts), and it is ALWAYS this
 * device's own: signed in from the popup, or connected from the desk with a
 * one-time code (convex/devices.ts). It lasts a year and ends early only
 * after ninety days unused.
 *
 * SPENDING A REFRESH TOKEN IS DESTRUCTIVE. It is rotated on use, so the one
 * in storage is good once and only for whoever holds the newest; two renewals
 * that overlap spend it twice and the second ends the sign-in. Exactly one is
 * in flight at a time here.
 */

/* Convex's HTTP API: the same functions the desk calls, by path. */
async function convex(s, kind, path, args, token) {
  const res = await fetch(s.convexUrl + '/api/' + kind, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
    body: JSON.stringify({ path, args: args || {}, format: 'json' }),
  });
  const body = await res.json().catch(() => ({}));
  if (body.status === 'success') return body.value;
  const err = new Error(body.errorMessage || 'convex ' + res.status);
  err.data = body.errorData;
  err.status = res.status || 500;
  throw err;
}

/* When a token lapses, in seconds, read from the token itself. */
function expiresOf(jwt) {
  try {
    let part = String(jwt).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    while (part.length % 4) part += '=';
    return JSON.parse(atob(part)).exp || 0;
  } catch (e) { return Math.floor(Date.now() / 1000) + 3600; }
}

/* The renewal in flight, if there is one, and how the last one went. */
let renewing = null;
let renewal = { at: 0, refused: false };
const BACK_OFF_MS = 5 * 60 * 1000;

async function session() {
  const { session: s } = await chrome.storage.local.get('session');
  if (!s || !s.accessToken) return null;
  /* A sign-in from before the move to Convex names a server that no longer
     answers for Involets. It is over; the popup asks to connect again. */
  if (!s.convexUrl) { await forget(); return null; }

  const expiresInMs = (s.expiresAt || 0) * 1000 - Date.now();
  if (expiresInMs > 60000) return s;
  if (!s.refreshToken) return s;

  /* A refusal minutes ago, on a token that is still in date: nothing has
     changed, and asking every minute would only hammer the server. */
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
  let value;
  try {
    value = await convex(s, 'action', 'auth:signIn', { refreshToken: s.refreshToken });
  } catch (e) {
    /* No network (a machine waking from sleep, a train), or a server having
       a bad minute. Neither is a sign-in that has ended, and treating either
       as one signed the Mac out overnight. Keep it; the next tick tries
       again, and the popup reads the failure as offline. */
    renewal = { at: Date.now(), refused: false };
    return s;
  }

  /* A Connect or a disconnect can replace the session while this request is
     out. Writing the old chain back over the new one would undo that, and so
     would ending it. */
  const now = await held(s);
  if (!now) {
    const { session: replaced } = await chrome.storage.local.get('session');
    renewal = { at: 0, refused: false };
    return replaced || null;
  }

  if (value && value.tokens) {
    const updated = {
      ...now,
      accessToken: value.tokens.token,
      refreshToken: value.tokens.refreshToken,
      expiresAt: expiresOf(value.tokens.token),
    };
    await chrome.storage.local.set({ session: updated });
    renewal = { at: Date.now(), refused: false };
    return updated;
  }

  /* No tokens back is the server REFUSING the refresh token: the sign-in was
     ended (from Settings, or by signing out here) or has lapsed. Even then
     not while the access token in hand is still good — it has work left in
     it — but once that is spent, it is over. */
  renewal = { at: Date.now(), refused: true };
  if ((s.expiresAt || 0) * 1000 > Date.now()) return s;
  return forget();
}

/* The session in storage, if it is still the one `s` was read from. */
async function held(s) {
  const { session: now } = await chrome.storage.local.get('session');
  return now && now.refreshToken === s.refreshToken ? now : null;
}

/* The end of a sign-in: the saved week goes with it, because left behind the
   Mac panel went on drawing the account's figures under a session that no
   longer existed. */
async function forget() {
  await chrome.storage.local.remove(['session', 'snapshotCache']);
  renewal = { at: 0, refused: false };
  return null;
}

/* The deployment and the site, from /api/config — the same answer the desk
   reads — rather than written into the extension, so a moved deployment
   does not strand every installed copy. */
async function siteConfig() {
  const res = await fetch(SITE + '/api/config', { cache: 'no-store' });
  const cfg = await res.json();
  return cfg && cfg.configured && cfg.convexUrl ? cfg : null;
}

/* Keep a new sign-in: the tokens, where to reach the server, whose it is. */
async function adoptTokens(tokens, where, email) {
  await chrome.storage.local.set({
    session: {
      accessToken: tokens.token,
      refreshToken: tokens.refreshToken,
      expiresAt: expiresOf(tokens.token),
      email: email || null,
      apiBase: where.apiBase || SITE,
      convexUrl: where.convexUrl,
      own: true,
    },
  });
  await chrome.storage.local.remove(['snapshotCache', 'running', 'awaySince', 'awayKind', 'awayUntil']);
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
    /* The API says why in words (api/_lib/convex.js, fail): "This company's
       plan has ended", not "/timer/start → 403". That is what is shown. */
    try { const b = await res.json(); if (b && typeof b.error === 'string') err.said = b.error; } catch (_) { /* no body */ }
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
/* ONE FLUSH AT A TIME. The minute tick, a press and the browser starting
   can all ask at once; two runs over the same queue sent each act twice, and
   the second to finish wrote back its own stale copy, which dropped any act
   queued while it was out. Whoever asks during a run is given that run. */
let flushing = null;
function flush() {
  if (!flushing) {
    flushing = drain();
    const done = () => { flushing = null; };
    flushing.then(done, done);
  }
  return flushing;
}

async function drain() {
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
  /* Remove what was sent from the queue as it is NOW, so an act added while
     this run was out stays for the next one. */
  const gone = q.slice(0, sent);
  const now = await queued();
  const rest = now.filter((a) => !gone.some((g) => g.at === a.at && g.path === a.path));
  await chrome.storage.local.set({ [QUEUE]: rest });
  return true;
}

/* WHICH SPACE (October 2026).
 *
 * The person's own, or one of their teams', as on the desk. Remembered here,
 * so the popup, the keyboard shortcut and the Mac's panel are all in the same
 * one. It decides which projects and which of the person's entries the panel
 * draws, and where a new timer or entry is filed; Stop is not scoped to it,
 * because a person has one timer across all of their spaces. '' is personal. */
async function space() {
  const { space: s } = await chrome.storage.local.get('space');
  return typeof s === 'string' ? s : '';
}
function inSpace(path, team) {
  return team ? path + (path.indexOf('?') === -1 ? '?' : '&') + 'team=' + encodeURIComponent(team) : path;
}

/* What the badge and the panel read while the queue waits. The store's own
   cache is the only description of "running" this worker has offline, so a
   queued act updates it as if it had been accepted -- which it will be. */
async function assume(entry) {
  await chrome.storage.local.set({ running: entry, at: Date.now() });
}

/* A refusal in words a person can read. */
function said(e) {
  return (e && e.said) || 'That did not reach your account. Try again.';
}

/* Every timer act goes through here, from the popup and from the keyboard
   shortcut alike, so there is one answer to what happens with no network. */
async function timer(type, body) {
  const at = new Date().toISOString();
  /* The day it is HERE, taken at the same moment as `at`, so an act queued
     offline keeps the date it was made on. /timer/start files the sitting
     under it rather than under the date in UTC. */
  const payload = Object.assign({}, body, { at: at, date: localDate() });
  /* A start is filed in the space on screen; stop and trim end whichever
     sitting is running, wherever it is. */
  if (type === 'start') { const team = await space(); if (team) payload.team = team; }
  /* Signed out, there is nobody to send it for, and api() answers null
     rather than throwing: without this the act counted as sent, and the
     shortcut drew a running timer on a browser that is not connected. */
  if (!(await session())) return { ok: false, error: 'Connect Involets first.' };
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
    if (e && e.status) return { ok: false, error: said(e) };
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

/* CONNECT. The desk hands over a one-time code (connect.html), which is
   spent here on a sign-in of this device's own; no token ever travels. The
   site is listed in externally_connectable, so the connect page — and only
   that origin — can reach this. The Mac app hands the same message over
   from its involets:// scheme. */
chrome.runtime.onMessageExternal.addListener((msg, sender, reply) => {
  if (!msg || msg.type !== 'involets:device' || !msg.code) { reply({ ok: false }); return false; }
  /* Belt and braces: the manifest already restricts the origin, and this
     refuses anything that slipped past a future manifest edit. */
  if (!sender || !sender.url || !ORIGINS.some(function (o) { return sender.url.indexOf(o + '/') === 0; })) { reply({ ok: false }); return false; }

  (async () => {
    /* Where to spend the code is the site's own answer (/api/config), as
       for signing in with a password, never the message's: the page may
       send convexUrl and apiBase, but a script injected into it could name
       a server of its own, and the tokens would be kept for that server. */
    let cfg;
    try { cfg = await siteConfig(); } catch (e) { cfg = null; }
    if (!cfg) { reply({ ok: false, error: 'Involets could not be reached. Try again.' }); return; }
    const where = { convexUrl: cfg.convexUrl, apiBase: SITE };
    let value;
    try {
      value = await convex(where, 'action', 'auth:signIn', {
        provider: 'device',
        params: { code: String(msg.code), userAgent: (typeof navigator !== 'undefined' && navigator.userAgent) || '' },
      });
    } catch (e) {
      reply({ ok: false, error: 'Involets could not be reached. Try again.' });
      return;
    }
    /* No tokens: the code was already used, or it lapsed, or the desk that
       made it has since signed out. */
    if (!value || !value.tokens) {
      reply({ ok: false, error: 'That connection expired. Press Connect again.' });
      return;
    }
    await adoptTokens(value.tokens, where, null);
    await registerOwn();
    await paintBadge();
    reply({ ok: true });
  })();

  return true;
});

/* SIGNING IN FROM THE POPUP.
 *
 * The other door beside Connect: the account's email and password, spent
 * against the same server the desk signs in to, so the popup never holds the
 * password beyond the one message that carries it and nothing writes it
 * down. */
async function signIn(email, password) {
  let cfg;
  try {
    cfg = await siteConfig();
  } catch (e) {
    return { ok: false, error: 'Involets could not be reached. Check your connection and try again.' };
  }
  if (!cfg) return { ok: false, error: 'Signing in is not available just now. Try again in a few minutes.' };
  const where = { convexUrl: cfg.convexUrl, apiBase: SITE };
  const address = String(email || '').trim().toLowerCase();
  let value;
  try {
    value = await convex(where, 'action', 'auth:signIn', {
      provider: 'password', params: { email: address, password: String(password || ''), flow: 'signIn' },
    });
  } catch (e) {
    if (!e.status) return { ok: false, error: 'Involets could not be reached. Check your connection and try again.' };
    /* The desk's own wording: deliberately vague about which half was wrong. */
    return { ok: false, error: 'That email and password do not match an account.' };
  }
  /* The right password on an account that never confirmed its address: a
     code has just gone to it. The one failure worth naming. */
  if (!value || !value.tokens) return { ok: false, error: 'Confirm your email address first: we have sent you a code. Then sign in again.' };
  await adoptTokens(value.tokens, where, address);
  /* The server may want a code for this sign-in — a new device, or a
     country the account has not been seen in. */
  const gate = await registerOwn();
  if (gate && gate.needs2fa) return { ok: true, needs2fa: true, reason: gate.reason, place: gate.place };
  await paintBadge();
  return { ok: true };
}

/* ---------- this sign-in, as the server sees it ----------
 *
 * Every sign-in here is this device's own, so it is recorded as this device:
 * "Involets for Mac" or "Chrome extension" in the desk's list. */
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

/* The code, for a sign-in the server asked about (convex/twofa.ts). The
   server marks this sign-in as having passed one and trusts the device for
   thirty days. */
async function verify2fa(code) {
  const s = await session();
  if (!s) return { ok: false, error: 'Sign in again.' };
  try {
    const r = await convex(s, 'mutation', 'twofa:verify', { code: String(code || '').replace(/\s/g, '') }, s.accessToken);
    if (r && r.ok === false) return { ok: false, error: r.error || 'That code is not right. Codes change every thirty seconds.' };
  } catch (e) {
    if (!e.status) return { ok: false, error: 'Involets could not be reached. Try again.' };
    const said = e.data && (typeof e.data === 'string' ? e.data : e.data.message);
    return { ok: false, error: said || 'That code is not right. Codes change every thirty seconds.' };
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
    await chrome.action.setBadgeBackgroundColor({ color: '#B0E1F5' });
    if (chrome.action.setBadgeTextColor) await chrome.action.setBadgeTextColor({ color: '#000000' });
  } else if (type === 'stop') {
    await chrome.action.setBadgeText({ text: '' });
  }
}

async function paintBadge() {
  const entry = await running();
  await chrome.action.setBadgeText({ text: badgeText(entry) });
  /* the one blue, #B0E1F5, with black words on it (app/skin.css) */
  await chrome.action.setBadgeBackgroundColor({ color: '#B0E1F5' });
  if (chrome.action.setBadgeTextColor) await chrome.action.setBadgeTextColor({ color: '#000000' });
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
 *
 * Only the Mac app asks the question (PanelView.swift, Away), through its own
 * chrome.idle in chrome-shim.js. Chrome's popup never does, so the extension
 * does not ask Chrome for the `idle` permission (the Web Store refuses one
 * that is not used) and chrome.idle is simply absent there.
 */
if (chrome.idle) {
  chrome.idle.setDetectionInterval(IDLE_SECONDS);

  chrome.idle.onStateChanged.addListener(async (state) => {
    const { awaySince, awayUntil } = await chrome.storage.local.get(['awaySince', 'awayUntil']);
    /* Back: the moment is written down, so "away for about" is the time
       away, not the time until the panel was next opened. */
    if (state === 'active') {
      if (awaySince && !awayUntil) await chrome.storage.local.set({ awayUntil: Date.now() });
      return;
    }
    const entry = await running();
    if (!entry) return;
    /* Idle turning into locked is the same absence: it keeps its start. */
    if (awaySince && !awayUntil) { await chrome.storage.local.set({ awayKind: state }); return; }
    await chrome.storage.local.set({
      /* Idle is noticed IDLE_SECONDS after the last touch; a lock or a
         sleep is noticed the moment it happens. */
      awaySince: state === 'idle' ? Date.now() - IDLE_SECONDS * 1000 : Date.now(),
      awayKind: state, /* 'idle' | 'locked' */
    });
    await chrome.storage.local.remove('awayUntil');
  });
}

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
  await flush();
  await paintBadge();
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-timer') return;
  if (!(await session())) return;
  const entry = await running();
  /* Through timer(), so Alt+Shift+T offline is queued like a press in the
     popup rather than thrown away. */
  await showNow(entry ? 'stop' : 'start');
  await timer(entry ? 'stop' : 'start');
  /* As a press in the panel does: whatever the away question was about,
     the shortcut has answered it. */
  await chrome.storage.local.remove(['awaySince', 'awayKind', 'awayUntil']);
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
      const { awaySince, awayKind, awayUntil } = await chrome.storage.local.get(['awaySince', 'awayKind', 'awayUntil']);
      reply({
        connected: true, email: s.email || null,
        entry, minutes: minutesOf(entry),
        awaySince: awaySince || null, awayKind: awayKind || null, awayUntil: awayUntil || null,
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
        const data = await api(inSpace('/extension?today=' + localDate() + '&week=' + encodeURIComponent(day), await space()));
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
        let team = await space();
        let data;
        try {
          data = await api(inSpace('/extension?today=' + localDate(), team));
        } catch (e) {
          /* A team this person has left, or that has gone: back to their own
             space rather than an error on every open. */
          if (!team || !e || !e.status || e.status === 401) throw e;
          await chrome.storage.local.set({ space: '' });
          team = '';
          data = await api('/extension?today=' + localDate());
        }
        if (!data) { reply({ connected: false }); return; }
        const { awaySince, awayKind, awayUntil } = await chrome.storage.local.get(['awaySince', 'awayKind', 'awayUntil']);
        const payload = { connected: true, email: s.email || null, awaySince: awaySince || null, awayKind: awayKind || null, awayUntil: awayUntil || null, ...data };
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
          teams: last.teams || [], space: last.space || '',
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
          await api(inSpace('/entries?id=' + encodeURIComponent((msg.body || {}).id || ''), await space()), { method: 'DELETE' });
        } else {
          const team = await space();
          await api('/entries', { method: 'POST', body: JSON.stringify(Object.assign({}, msg.body || {}, team ? { team } : {})) });
        }
      } catch (e) {
        await chrome.storage.local.remove('snapshotCache');
        /* With no status the network was not there: nothing was saved. */
        reply({ ok: false, error: e && e.status ? said(e) : 'Involets could not be reached. Nothing was saved; try again when you are back online.' });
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
      /* This device's sign-in is ended on the server too, so a copied
         token is worth nothing afterwards. Only this sign-in: the desk and
         every other device keep their own. */
      const { session: s } = await chrome.storage.local.get('session');
      if (s && s.convexUrl && s.accessToken) {
        try { await convex(s, 'action', 'auth:signOut', {}, s.accessToken); }
        catch (e) { /* offline: forgetting it here is still signing out */ }
      }
      await chrome.storage.local.remove(['session', 'running', 'awaySince', 'awayKind', 'awayUntil', 'snapshotCache', 'space', QUEUE]);
      await chrome.action.setBadgeText({ text: '' });
      reply({ ok: true });
      return;
    }
    /* Switch spaces. The cached week belongs to the space it was fetched in,
       so it goes; the panel asks for a snapshot straight after. */
    if (msg.type === 'space') {
      const team = String((msg.body && msg.body.team) || '');
      await chrome.storage.local.set({ space: /^[a-z0-9]{8,64}$/.test(team) ? team : '' });
      await chrome.storage.local.remove('snapshotCache');
      reply({ ok: true, space: await space() });
      return;
    }
    if (msg.type === 'clearAway') {
      await chrome.storage.local.remove(['awaySince', 'awayKind', 'awayUntil']);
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
      await chrome.storage.local.remove(['awaySince', 'awayKind', 'awayUntil']);
      await paintBadge();
      reply(out);
      return;
    }
    reply({ ok: false, error: 'unknown message: ' + msg.type });
  })().catch((e) => {
    /* Anything that throws above still answers. A handler that never replied
       left the popup and the Mac panel waiting on a message that would not
       come, and the popup read the silence as signed out. */
    try { reply({ ok: false, error: String((e && e.message) || e) }); } catch (_) { /* already answered */ }
  });
  /* keep the channel open for the async reply */
  return true;
});
