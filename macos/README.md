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

`fetch` is in there too, and for a reason worth knowing: these documents load
from `file://`, and a `file://` page asking for `https://www.involets.com` is
a cross-origin request with an origin of `null` — refused before it leaves,
whatever the server would have said. In Chrome the extension's
`host_permissions` make that request ordinary; there is no such grant here.
So the request goes out through `URLSession`, which is what a native app
does and is subject to no origin policy at all. `background.js` reads
`res.ok`, `res.status` and `res.json()`, and that is exactly what comes back
— including a throw on a transport failure, which is how the offline queue
tells "no network" from "the server refused".

## What is native, because it has to be

| | |
| --- | --- |
| Menu bar item | the mark, plus the running time beside it — the toolbar badge's equivalent |
| Panel | `NSPopover`, sized to whatever the document turns out to be |
| Dock icon | on by default, and turned off from the menu bar item's own menu — the activation policy changes live, no restart |
| Open at login | `SMAppService.mainApp` — right-click the menu bar item |
| ⌥⇧T | registered with the system, so it works whatever is in front |
| Connect | `involets://` and the `?target=mac` branch of `public/connect.html` |

## Building it

```
./build.sh          # → build/Involets.app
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
  · session — not yet; use “Connect this Mac…” in the menu bar item
All good.
```

The same findings are written to `~/Library/Application
Support/Involets/storage.json`, which is what a script would read.

This exists because the first build crashed on the first click and the person
who wrote it cannot see a menu bar.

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
