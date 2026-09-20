# Involets in the menu bar

The Chrome extension's panel, living on the macOS menu bar instead of in a
browser toolbar.

## What it is

Not a second app. `popup.html`, `background.js` and everything under
`vendor/` are the extension's own files, copied into the bundle by `build.sh`
after it has run `scripts/build-extension.mjs` — the same build a deploy runs.
The panel you click is that popup in a `WKWebView`, so it is identical to the
one in Chrome because it *is* the one in Chrome. The worker runs in a second,
hidden web view, so the timer, the badge, the idle question and the queue of
acts made offline all keep their single implementation.

`Sources/Involets/Resources/chrome-shim.js` is what stands where `chrome.*`
used to: storage on disk, messages routed between the two web views, alarms
on an `NSTimer`, idle from `IOHIDSystem`, the badge on the status item. The
two extension files are unmodified.

`fetch` is in there too, and for a reason worth knowing: a page may only ask
the network for what its origin allows, and in Chrome the extension's
`host_permissions` are what make `https://www.involets.com` ordinary for the
popup. There is no such grant here, so the request goes out through
`URLSession`, which is what a native app does and is subject to no origin
policy at all. `background.js` reads `res.ok`, `res.status` and `res.json()`,
and that is exactly what comes back — including a throw on a transport
failure, which is how the offline queue tells "no network" from "the server
refused".

## The origin (`Scheme.swift`)

Both web views are served from `involets-ext://panel/` by a
`WKURLSchemeHandler` reading the bundle, rather than from `file://`.

That is not tidiness. **In WebKit every `file://` document is an opaque
origin**: it can be shown things, but it may not *read* anything through a
path that is origin-checked — not even the file lying beside it in the same
folder. An `<img src>` is not origin-checked, and drew perfectly. A CSS mask
is. The design system draws every icon as a `mask-image` filled with
`currentColor`, so on `file://` the panel came up with an empty circle where
the play triangle belongs, another where your picture belongs, and nothing on
any button — with a document that was, by every other measure, correct.

Chrome never meets this, because the popup runs on `chrome-extension://<id>/`:
a real origin, with its icons same-origin beside it. So the panel is given a
real origin here too. Both views share it, as they do in Chrome. The worker's
one-line document is made up by the handler at `/worker.html` rather than
written into `extension/`, which is carried in exactly as it ships.

## What is native, because it has to be

| | |
| --- | --- |
| Menu bar item | the mark, plus the running time beside it — the toolbar badge's equivalent |
| Panel | `NSPopover`, sized to whatever the document turns out to be |
| Dock icon | on by default, turned off in Settings — the activation policy changes live, no restart |
| Open at login | `SMAppService.mainApp` |
| ⌥⇧T | registered with the system, so it works whatever is in front |
| Connect | `involets://` and the `?target=mac` branch of `public/connect.html` |
| Settings | `⌘,`, or from the menu bar item — an ordinary AppKit window |

### What is in Settings, and what is deliberately not

Open at login, the Dock icon, the ⌥⇧T shortcut, whether the bar shows the
running time, and the account this Mac is connected to. That is the whole
list, and the rule behind it is that **only what this Mac decides lives
here**. Rates, rounding, the working week and everything else about your time
belong to the account and are set on the desk, where they follow you between
machines; a second copy here would be a second copy to drift.

The away threshold is the one that looks like it belongs and does not.
`background.js` holds it as `IDLE_SECONDS` and writes `awaySince` by
subtracting it from the clock, so a Mac that disagreed with that constant
would not shorten the away question — it would misdate it. The setting is
worth having the day that constant is asked for rather than assumed.

"Open at login" is dimmed unless the app is in `/Applications`: macOS keeps a
login item only for an app it can find again, and a switch that turns on and
then quietly does nothing is worse than one that explains itself.

## Building it

```
./build.sh              # → build/Involets.app
./build.sh --install    # → /Applications/Involets.app, which is where
                        #   "Open at login" needs it to be
open build/Involets.app
```

Needs Xcode's Swift toolchain. The signature is ad-hoc, which is enough to
run it on the machine that built it.

### Checking a build without clicking it

```
./build/Involets.app/Contents/MacOS/Involets --self-test
```

It opens and closes its own panel two seconds after launch, says what
happened, and exits — non-zero if anything failed, so it can go in a script.

```
Involets — self test
  ✓ worker — background.js ran and reached storage
  ✓ panel — the view was built and popup.html loaded
  ✓ popover — opened by the same path a click takes
  ✓ connect — /connect?target=mac&nonce=…
  ✓ menu bar — running shows play + 2:17, stopped shows mark, no time
  · session — connected
  ✓ panel says — your week, not a sign-in screen
  ✓ reaches the account — yes, the week came back from the API
  ✓ icons — the play icon is drawn, not a blank shape
  ✓ settings — the window builds and reads this Mac
All good.
```

The same findings are written to `~/Library/Application
Support/Involets/storage.json`, which is what a script would read.

This exists because the first build crashed on the first click and the person
who wrote it cannot see a menu bar. **Every check below the fourth was added
after something shipped broken with the ones above it all green** — a panel
still asking you to sign in with a session in storage, a panel showing
Offline with a working connection, a panel of blank shapes where the icons
belong. The pattern each time was the same: the plumbing was tested and the
screen was not. So the last checks read the panel — its words, and then its
picture.

### Looking at it

```
Involets --shot panel.png
Involets --shot-settings settings.png
```

The panel is asked what it drew (`WKWebView.takeSnapshot`) and the settings
window is drawn through its own PDF path; neither is a screen capture, so
neither needs permission to record anything and both work with the window
behind something else. `--shot-settings` does *not* use `cacheDisplay`, which
brings back a picture of the controls with every word missing from them.

## The two icons

`Resources/menubar-icon.svg` is the bar's, loaded as a vector — `NSImage`
reads SVG, so there is no ladder of PNGs to keep and it is sharp at any
scale. It is a *template* image, which is what lets macOS ignore its colours
and re-tint the silhouette: black on a light bar, white on a dark one, white
again while the panel is open.

The app's own icon is built by `build.sh` from `public/icons/icon-512.png` —
the same drawing the PWA and the extension use — through `sips` and
`iconutil`. One drawing for every place Involets has an icon.

## Two things to know before shipping it to anybody else

**It is not notarised.** An ad-hoc signature runs here and nowhere else.
Distributing it means a Developer ID certificate, `codesign --options
runtime`, and `notarytool submit`. Until then it is a build for you.

**The handoff uses a custom URL scheme.** `connect.html` hands the session to
`involets://connect?session=…`, and the app checks a nonce it minted itself,
so a page somebody else wrote cannot push a session at a running app. What a
nonce cannot fix is that *any* app on the Mac may claim the `involets://`
scheme and receive the handoff instead. The sturdier version is a loopback
listener: the app opens a port on `127.0.0.1`, passes it in the connect URL,
and the page POSTs the session to it — a port cannot be squatted the way a
scheme can. That is the change to make if this ever leaves your own machine.
