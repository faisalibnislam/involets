# Involets for Chrome — ready to develop

A Manifest V3 extension whose whole job is the timer: start it, stop it, see
today's total, and pick up a sitting from earlier — without leaving the tab
you are in.

**The specification is the menu bar's timer panel on the desk.** The popup is
that panel — 330px, the same week strip, rows, menu and sheet — plus sign-in,
the account block and an offline strip. The live demonstration is on
`/extension` (`public/extension.html`), where the same component runs against
the sample store with no worker behind it.

## What is here

| File | State |
| --- | --- |
| `manifest.json` | Ready. MV3, `action` popup, `storage` + `alarms`, one keyboard command. |
| `background.js` | Ready. The badge, the idle record, the toggle command, and the message contract the popup speaks. |
| `popup.html` | Built. The design system's own panel, not a second one. |
| `popup.js` | Built. The host: fills the store from the worker's snapshot, carries every act to the worker, signs in and out, and mounts `IVEXT.Popup`. |
| `vendor/`, `app/` | **Generated** by `scripts/build-extension.mjs` — run it before Load unpacked. |
| `icons/` | Ready. `app/logo/involets-mark.svg` rasterised to 16/32/48/128 — the paper mark on `#12100C` ink, per the design system's icon rule. |

**Build first, then load unpacked.** `npm run build` writes `vendor/` and
`app/` into this folder: React, the design system, and the app modules with
their JSX transformed. Manifest V3 refuses a remote script and refuses eval,
so neither the CDN the desk uses nor the in-browser transpiler is available
here — the same files are carried in instead, in the same order, filling the
same globals. That is deliberately not a bundler: "globals, not modules" holds
inside the extension too.

Then, for development, `chrome://extensions` → Developer mode → Load unpacked →
pick this folder. The badge and the Alt+Shift+T toggle work; the idle record
runs only in the Mac app, which supplies its own `chrome.idle`.

## Signing in

Two doors, and either is enough.

**Email and password.** The popup sends them to the worker in one `signIn`
message; the worker reads the Convex deployment's URL from the site's own
`/api/config` and signs in with Convex Auth's password provider — exactly the
sign-in the desk uses. The password is never stored. The sign-in is the
extension's own, so **Log out** ends it on the server too (Convex Auth's
`signOut` — this sign-in only, never the desk's or any other device's).
Creating an account and resetting a password stay on the site.

**Connect.** For somebody already signed in on the desk, **Connect to your
desk** opens `/connect?ext=<this extension's id>`. The page asks the server
for a one-time code (five minutes, single use, stored only as a hash) and
hands it over with `chrome.runtime.sendMessage`, which the site is allowed to
do because it is listed in `externally_connectable`. The worker spends the
code on a sign-in of its own; no token ever travels.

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

## The popup is the menu bar's panel

`IVEXT.Popup` (`app/involets-ext.jsx`) mounts **the desk's own components**:
`IVC.TimerPanel` for the week and the rows, `IVC.TimerSheet` for starting,
adding and editing, and the design system's `ConfirmDialog` and `Toast` — and
answers them with the same handlers as the menu bar in `involets-desktop.jsx`:

| In the panel | What happens |
| --- | --- |
| ‹ › and a day | Any week, any day. A week other than this one is fetched from the account (`week`). |
| Play on a row | Resumes that sitting; its clock carries on from the minutes it has. Whatever was running is banked first. |
| Stop on the running row | Banks it. |
| Start a timer / play on a new project | Opens the sheet in start mode. |
| ⋯ or right-click | Edit timer, Delete entry. Delete asks first, in the desk's words. |
| Add time | The sheet in add mode, dated to the day the strip is showing. |
| The sheet | The duration field decides: empty starts the clock, a length files it. Editing the running entry re-anchors the clock to the typed figure. |
| Open Timesheet / New project | A tab to the desk at `/?app=time` or `/?app=projects`. |

Every act goes to `window.IV` first, as on the desk, so the row redraws at
once, and then to the worker; the store is filled again from the server
afterwards, so what stays on screen is what the account kept.

What the extension adds is only what a browser needs: the sign-in screen, the
account block in the head (*Open Involets*, *Log out*), and an offline strip.
Keep that split — the panel comes from the app.

## What the popup and the worker say to each other

`background.js` owns everything that must be true while the popup is shut.
The popup asks; it does not reach into storage beyond the cached snapshot.

```js
{ type: 'snapshot' }                       // this week, the running entry, who
{ type: 'week', body: { day } }            // the seven days around `day`
{ type: 'start', body: { project, description, entry?, billable? } }
{ type: 'stop' }
{ type: 'saveEntry', body: { id?, project, description, minutes, billable, day } }
{ type: 'deleteEntry', body: { id } }
{ type: 'signIn', body: { email, password } }   // → { ok, error? }
{ type: 'disconnect' }
{ type: 'state' } { type: 'trim' } { type: 'clearAway' }   // the Mac panel's
```

`start` while something else is running switches: the worker banks the
running entry and sends the start again, so the popup, the shortcut and the
Mac panel all behave the same way.

## Two rules worth keeping

**Elapsed time is derived, never counted.** `minutesOf()` computes
`(now − startedAt) / 60000`. A ticking counter drifts the moment the worker is
throttled, the machine sleeps or the popup reloads — and the prototype had
exactly that bug: a minute every five seconds. The running entry belongs to the
account, so the API is the source of truth and the badge only reports it.

**Nothing interrupts you while you are away.** The timer keeps running and no
notification fires. The worker records *when* you went idle (and whether the
machine was `locked`, which is the stronger signal). The Mac panel asks the
question when you come back; the toolbar popup does not, because the desk's
panel it copies has no such question:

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

## On the Chrome Web Store

Published in October 2026 as
[Involets](https://chromewebstore.google.com/detail/involets/nfpnodnmfkdggjkoabhlpjnllkikemma),
id `nfpnodnmfkdggjkoabhlpjnllkikemma`. Installed copies update from the store,
so a change here reaches people only once a new version is uploaded there:

1. Make the release: `node scripts/version.mjs release patch|update --summary "…"`
   writes the new number into `manifest.json` (the store refuses a version it
   has already seen; every platform shares the number). Never edit it by hand.
2. `node scripts/build-extension.mjs`, then, with the dev server running,
   `node scripts/build-store-assets.mjs`: `store/chrome/involets-chrome-<version>.zip`.
3. Upload it in the developer dashboard, Package → Upload new package, and
   submit for review. The listing text is in `store/chrome/listing.md`; keep its
   permission justifications true when `manifest.json` changes.

| File | State |
| --- | --- |
| `manifest.json` | Ready. MV3, `action` popup, `storage` + `alarms`, one keyboard command. |
| `background.js` | Ready. The badge, the idle record, the toggle command, and the message contract the popup speaks. |
| `popup.html` | Built. The design system's own panel, not a second one. |
| `popup.js` | Built. The host: fills the store from the worker's snapshot, carries every act to the worker, signs in and out, and mounts `IVEXT.Popup`. |
| `vendor/`, `app/` | **Generated** by `scripts/build-extension.mjs` — run it before Load unpacked. |
| `icons/` | Ready. `app/logo/involets-mark.svg` rasterised to 16/32/48/128 — the paper mark on `#12100C` ink, per the design system's icon rule. |

**Build first, then load unpacked.** `npm run build` writes `vendor/` and
`app/` into this folder: React, the design system, and the app modules with
their JSX transformed. Manifest V3 refuses a remote script and refuses eval,
so neither the CDN the desk uses nor the in-browser transpiler is available
here — the same files are carried in instead, in the same order, filling the
same globals. That is deliberately not a bundler: "globals, not modules" holds
inside the extension too.

Then, for development, `chrome://extensions` → Developer mode → Load unpacked →
pick this folder. The badge and the Alt+Shift+T toggle work; the idle record
runs only in the Mac app, which supplies its own `chrome.idle`.

## Signing in

Two doors, and either is enough.

**Email and password.** The popup sends them to the worker in one `signIn`
message; the worker reads the Convex deployment's URL from the site's own
`/api/config` and signs in with Convex Auth's password provider — exactly the
sign-in the desk uses. The password is never stored. The sign-in is the
extension's own, so **Log out** ends it on the server too (Convex Auth's
`signOut` — this sign-in only, never the desk's or any other device's).
Creating an account and resetting a password stay on the site.

**Connect.** For somebody already signed in on the desk, **Connect to your
desk** opens `/connect?ext=<this extension's id>`. The page asks the server
for a one-time code (five minutes, single use, stored only as a hash) and
hands it over with `chrome.runtime.sendMessage`, which the site is allowed to
do because it is listed in `externally_connectable`. The worker spends the
code on a sign-in of its own; no token ever travels.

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

## The popup is the menu bar's panel

`IVEXT.Popup` (`app/involets-ext.jsx`) mounts **the desk's own components**:
`IVC.TimerPanel` for the week and the rows, `IVC.TimerSheet` for starting,
adding and editing, and the design system's `ConfirmDialog` and `Toast` — and
answers them with the same handlers as the menu bar in `involets-desktop.jsx`:

| In the panel | What happens |
| --- | --- |
| ‹ › and a day | Any week, any day. A week other than this one is fetched from the account (`week`). |
| Play on a row | Resumes that sitting; its clock carries on from the minutes it has. Whatever was running is banked first. |
| Stop on the running row | Banks it. |
| Start a timer / play on a new project | Opens the sheet in start mode. |
| ⋯ or right-click | Edit timer, Delete entry. Delete asks first, in the desk's words. |
| Add time | The sheet in add mode, dated to the day the strip is showing. |
| The sheet | The duration field decides: empty starts the clock, a length files it. Editing the running entry re-anchors the clock to the typed figure. |
| Open Timesheet / New project | A tab to the desk at `/?app=time` or `/?app=projects`. |

Every act goes to `window.IV` first, as on the desk, so the row redraws at
once, and then to the worker; the store is filled again from the server
afterwards, so what stays on screen is what the account kept.

What the extension adds is only what a browser needs: the sign-in screen, the
account block in the head (*Open Involets*, *Log out*), and an offline strip.
Keep that split — the panel comes from the app.

## What the popup and the worker say to each other

`background.js` owns everything that must be true while the popup is shut.
The popup asks; it does not reach into storage beyond the cached snapshot.

```js
{ type: 'snapshot' }                       // this week, the running entry, who
{ type: 'week', body: { day } }            // the seven days around `day`
{ type: 'start', body: { project, description, entry?, billable? } }
{ type: 'stop' }
{ type: 'saveEntry', body: { id?, project, description, minutes, billable, day } }
{ type: 'deleteEntry', body: { id } }
{ type: 'signIn', body: { email, password } }   // → { ok, error? }
{ type: 'disconnect' }
{ type: 'state' } { type: 'trim' } { type: 'clearAway' }   // the Mac panel's
```

`start` while something else is running switches: the worker banks the
running entry and sends the start again, so the popup, the shortcut and the
Mac panel all behave the same way.

## Two rules worth keeping

**Elapsed time is derived, never counted.** `minutesOf()` computes
`(now − startedAt) / 60000`. A ticking counter drifts the moment the worker is
throttled, the machine sleeps or the popup reloads — and the prototype had
exactly that bug: a minute every five seconds. The running entry belongs to the
account, so the API is the source of truth and the badge only reports it.

**Nothing interrupts you while you are away.** The timer keeps running and no
notification fires. The worker records *when* you went idle (and whether the
machine was `locked`, which is the stronger signal). The Mac panel asks the
question when you come back; the toolbar popup does not, because the desk's
panel it copies has no such question:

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
