# Involets for Chrome — ready to develop

A Manifest V3 extension whose whole job is the timer: start it, stop it, see
today's total, and pick up a sitting from earlier — without leaving the tab
you are in.

The design is already built and interactive. Open `Involets Extension.dc.html`
in the project root: it shows the popup at its real 380px width, in a browser
frame, with every state reachable from the strip along the top (running, idle,
offline, signed out, no projects). **That document is the specification.** What
is in this folder is the shell the popup drops into.

## What is here

| File | State |
| --- | --- |
| `manifest.json` | Ready. MV3, `action` popup, `storage` + `alarms` + `idle`, one keyboard command. |
| `background.js` | Ready. The badge, the idle record, the toggle command, and the message contract the popup speaks. |
| `popup.html` | Built. The design system's own panel, not a second one. |
| `popup.js` | Built. Fills the store from the worker's snapshot and mounts `IVEXT.Popup`. |
| `vendor/`, `app/` | **Generated** by `scripts/build-extension.mjs` — run it before Load unpacked. |
| `icons/` | Ready. `app/logo/involets-mark.svg` rasterised to 16/32/48/128 — the paper mark on `#12100C` ink, per the design system's icon rule. |

**Build first, then load unpacked.** `npm run build` writes `vendor/` and
`app/` into this folder: React, the design system, and the app modules with
their JSX transformed. Manifest V3 refuses a remote script and refuses eval,
so neither the CDN the desk uses nor the in-browser transpiler is available
here — the same files are carried in instead, in the same order, filling the
same globals. That is deliberately not a bundler: "globals, not modules" holds
inside the extension too.

Then `chrome://extensions` → Developer mode → Load unpacked → pick this
folder. The badge, the Alt+Shift+T toggle and the idle record all work.

## Connecting

The popup has no password field. The desk is where you are already signed in,
so **Connect** opens `/connect?ext=<this extension's id>` and the page hands
the session over with `chrome.runtime.sendMessage`, which the site is allowed
to do because it is listed in `externally_connectable`.

The parameter is **`ext`**. `connect.html` reads `q.get('ext')` and refuses
anything else with "this page has to be opened from the extension itself" —
a correct refusal that is indistinguishable, from the outside, from spelling
the parameter wrong. It has been spelled wrong once.

The id comes from `chrome.runtime.id` rather than being written down: an
unpacked extension is assigned one at load time, so it cannot be known here.
The page checks it against `/^[a-p]{32}$/` before using it.

`apiBase` in the handoff is the connect page's own `location.origin`, so every
later request goes straight to the origin that authorised it — no redirect
between www and the apex, and so no chance of the Authorization header being
dropped across one.

## Where the popup's data comes from

`GET /api/extension` answers with everything the panel draws — this week's
totals, the week's entries, and the projects to track against — in one request,
because a popup is open for seconds and has nowhere to keep what it learned.
`background.js` proxies it as the `snapshot` message: the token lives in the
worker, and a popup that held one would have to refresh it too.

The popup then fills `window.IV` with that and mounts the panel. It disables
`IV.persist` first: it is a view of the account, not an owner of it.

## The popup is not a new design

The popup in `Involets Extension.dc.html` mounts **the desk's own timer panel**
(`IVC.TimerPanel` from `app/involets-chrome.jsx`) — the same week strip, the
same day rows with a play and a ⋯ on each, the same *Add time* and *Open
Timesheet* along the foot. That is deliberate: somebody who uses the menu-bar
panel already knows the extension, and a second implementation of a timer is a
second set of bugs.

So the popup is the panel plus four things that belong to a browser:

1. A header: the wordmark, *Open Involets* (a new tab to the app), and a close ×.
2. An offline strip — the clock keeps running, the entry syncs when the
   connection is back.
3. A *saved · Undo* row after a stop, which restores the whole entry (project,
   description and minutes), not just the duration.
4. The away question (below).

When you build it for real, keep that split: the panel comes from the app, the
four pieces above are the extension's.

## What the popup and the worker say to each other

`background.js` owns everything that must be true while the popup is shut.
The popup asks; it does not reach into storage.

```js
chrome.runtime.sendMessage({ type: 'state' })
// → { entry, minutes, awaySince, awayKind }

chrome.runtime.sendMessage({ type: 'start', body: { projectId, description } })
chrome.runtime.sendMessage({ type: 'stop' })
chrome.runtime.sendMessage({ type: 'trim',  body: { toMs: awaySince } })
chrome.runtime.sendMessage({ type: 'clearAway' })
```

## Two rules worth keeping

**Elapsed time is derived, never counted.** `minutesOf()` computes
`(now − startedAt) / 60000`. A ticking counter drifts the moment the worker is
throttled, the machine sleeps or the popup reloads — and the prototype had
exactly that bug: a minute every five seconds. The running entry belongs to the
account, so the API is the source of truth and the badge only reports it.

**Nothing interrupts you while you are away.** The timer keeps running and no
notification fires. The worker records *when* you went idle (and whether the
machine was `locked`, which is the stronger signal); the popup asks the
question when you come back:

> You were away 22 minutes. **Keep it** · **Trim those 22 minutes** ·
> **Stop the timer at 14:38**

Keeping is the default. `locked` can be trusted more than plain `idle` —
reading a printed brief also looks idle — so the copy may be firmer for it, but
the answer is always the person's.

## Not in scope

No content scripts, no host permissions beyond the app's own origin, and the
extension never reads the page you are on. It shows your projects and starts a
timer; per-tab or per-site activity tracking is a different product and reads
as surveillance.

## Before submitting to the Web Store

- Swap `API` in `background.js` for the real origin, and match
  `host_permissions`.
- A privacy disclosure. `Involets Privacy.dc.html` has the wording already:
  the extension holds only what it needs to talk to your account and reads the
  page for nothing at all.
- Decide how the token is obtained. The worker reads
  `chrome.storage.local.token` and clears it on a 401; an OAuth flow through
  `chrome.identity` is the usual answer, and the signed-out popup state in the
  design document is where it starts.
