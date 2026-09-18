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

const API = 'https://app.involet.app/api';
const ALARM = 'involets-tick';
/* Chrome's minimum is 15 seconds; a minute is the resolution the product
   shows, so a minute is what we ask for. */
const TICK_MINUTES = 1;
/* Long enough that reading a brief or taking a call does not trip it. */
const IDLE_SECONDS = 600;

/* ---------- the running entry ---------- */

async function token() {
  const { token: t } = await chrome.storage.local.get('token');
  return t || null;
}

async function api(path, init) {
  const t = await token();
  if (!t) return null;
  const res = await fetch(API + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t, ...(init && init.headers) },
  });
  if (res.status === 401) {
    await chrome.storage.local.remove('token');
    return null;
  }
  if (!res.ok) throw new Error(path + ' → ' + res.status);
  return res.json();
}

/* The entry on the clock, or null. Cached so the badge survives a worker
   restart without a request. */
async function running() {
  try {
    const live = await api('/timer');
    await chrome.storage.local.set({ running: live || null, at: Date.now() });
    return live || null;
  } catch (e) {
    const { running: cached } = await chrome.storage.local.get('running');
    return cached || null;
  }
}

/* ---------- the badge ---------- */

/* Elapsed minutes are DERIVED from when the sitting started, never counted:
   a throttled worker, a sleeping machine and a reopened browser all come back
   with the right figure. */
function minutesOf(entry) {
  if (!entry || !entry.startedAt) return 0;
  return Math.max(0, Math.floor((Date.now() - new Date(entry.startedAt).getTime()) / 60000));
}

function badgeText(entry) {
  if (!entry) return '';
  const m = minutesOf(entry);
  return m < 60 ? String(m) + 'm' : Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0');
}

async function paintBadge() {
  const entry = await running();
  await chrome.action.setBadgeText({ text: badgeText(entry) });
  await chrome.action.setBadgeBackgroundColor({ color: '#4F5CB2' });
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

chrome.runtime.onStartup.addListener(paintBadge);

chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === ALARM) paintBadge();
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-timer') return;
  const entry = await running();
  await api(entry ? '/timer/stop' : '/timer/start', { method: 'POST' });
  await paintBadge();
});

/* The popup asks for these rather than reaching into storage itself, so there
   is one description of what "running" means. */
chrome.runtime.onMessage.addListener((msg, _sender, reply) => {
  (async () => {
    if (msg.type === 'state') {
      const entry = await running();
      const { awaySince, awayKind } = await chrome.storage.local.get(['awaySince', 'awayKind']);
      reply({ entry, minutes: minutesOf(entry), awaySince: awaySince || null, awayKind: awayKind || null });
      return;
    }
    if (msg.type === 'clearAway') {
      await chrome.storage.local.remove(['awaySince', 'awayKind']);
      reply({ ok: true });
      return;
    }
    if (msg.type === 'start' || msg.type === 'stop' || msg.type === 'trim') {
      await api('/timer/' + msg.type, { method: 'POST', body: JSON.stringify(msg.body || {}) });
      await chrome.storage.local.remove(['awaySince', 'awayKind']);
      await paintBadge();
      reply({ ok: true });
      return;
    }
    reply({ ok: false, error: 'unknown message: ' + msg.type });
  })();
  /* keep the channel open for the async reply */
  return true;
});
