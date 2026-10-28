# Involets in the menu bar

A native menu bar app for Involets, with the Chrome extension's own worker
running inside it.

## What it is

**A native Mac app with the extension's engine inside it.**

The panel is drawn by AppKit and SwiftUI. Everything behind the panel — what
"running" means, the badge, the idle question, the queue of acts made with no
connection — is `background.js`, the extension's own file, carried into the
bundle unmodified and run in a web view nobody sees. Swift stands where
`chrome.*` was (`Resources/chrome-shim.js`): storage on disk, alarms on an
`NSTimer`, idle from `IOHIDSystem`, the badge on the status item, and `fetch`
out through `URLSession`.

That line is the whole design. A timer described twice is a timer that will
disagree with itself, and there is exactly one description of it in this
repository. What was worth writing again was the panel — because a panel is
something you look at on a particular machine, and this machine has opinions.

### It was the popup, and then it was not

The first version mounted `popup.html` in a `WKWebView`: React, the design
system's bundle, the desk's own `TimerPanel`, four megabytes of it. That was
the right way to get the app working — the panel could not disagree with the
one in Chrome, because it *was* the one in Chrome — and the wrong way for it
to stay. What it cost, in the order the costs turned up:

- **An origin.** A `file://` document is an opaque origin in WebKit, so every
  icon — each one a CSS mask — drew nothing. That needed a
  `WKURLSchemeHandler` serving the bundle over `involets-ext://panel/`.
- **A network.** A page may only ask the network for what its origin allows,
  and there is no `host_permissions` here. That needed `fetch` routed through
  Swift.
- **A frame.** The popup's head spends its first and most valuable row on a
  wordmark, your name, your address and a close button — exactly right in a
  browser you may be signed into twice over, and four answers to questions
  nobody asks on your own Mac. That needed a Mac-only view injected into the
  extension's document through a seam in `popup.js`.
- **A build.** JSX, esbuild, a node step, and a document assembled at request
  time so two lists of script tags could not drift apart.

Each is a reasonable answer to the question in front of it, and together they
are an app spending most of its effort on being a browser. The native panel
is about six hundred lines of Swift, needs none of the four, and the bundle
went from **4.1 MB to 1.4 MB**.

The worker's web view stays, and the scheme handler with it: `background.js`
is still served from a real origin, for the same reason it always needed one.

### Where the line is

| | |
| --- | --- |
| `Model.swift` | the only thing that talks to the worker — the very messages `popup.js` sent: `snapshot`, `state`, `start`, `stop`, `trim`, `clearAway`, `saveEntry`, `deleteEntry`, `disconnect` |
| `PanelView.swift` | the panel: head, the week, the day's rows, the away question, adding by hand |
| `Theme.swift` | the accent, both appearances of it, and the two faces |
| `background.js` | unmodified, and the only description of what running means |

### It looks like the extension (October 2026)

The panel is the Chrome extension's popup, line for line, in SwiftUI: the
head with the wordmark and the account, the day row, the week's letters in
circles, the day's rows, and the Add time / Open Timesheet footer. White
paper, black ink, the one blue as a fill, pills for every control, Inter for
words and Inter Tight for figures, Lucide icons. Light only, like the desk.

It was briefly drawn in the system's own materials, with Liquid Glass
controls. That made the Mac a different-looking product from the one in the
browser beside it, and the brief now is one product everywhere.

`Theme.swift` holds the colours (the values `app/skin.css` resolves the
tokens to), the two faces, `Glyph` (the Lucide SVGs, copied in by build.sh
with their stroke made black so they draw as templates) and `AvatarView`
(the account's photo, or one of the sixteen avatars, cut to 128px by
build.sh). The fonts are the website's own variable woff2 files, asked for
by their named instances (`Inter-Regular_Medium`); build.sh leaves out the
latin-ext subset, which carries the same names with only the accented
letters in it and can shadow the real file.

## The download

`./build.sh --dmg` builds the app for Apple silicon and Intel and writes
`public/downloads/Involets.dmg`: the app beside a link to Applications on a
drawn background (`dmg/background.swift`, laid out by `dmg/settings.py` for
dmgbuild, which writes the window's layout itself rather than scripting the
Finder). Vercel cannot build a Mac app, so the image is committed; rebuild it
whenever the app changes. The site links to it from `/mac` and the desk's user
menu (Download for Mac).

## Updates

**Sparkle installs them** (since 1.14.07, Sparkle 2.10.0, pinned in
`Package.swift`). It reads `/downloads/appcast.xml`, which `release.mjs`
writes beside the image with the image's EdDSA signature from Sparkle's
`sign_update`. The private key is in the releasing Mac's login Keychain
(account `involets`); its public half is `SUPublicEDKey` in the Info.plist
`build.sh` writes, and Sparkle installs nothing whose signature does not match
it. **Without that key no update can be published:** export it once to
somewhere safe (`.build/artifacts/sparkle/Sparkle/bin/generate_keys --account
involets -x <file>`, and `-f <file>` to import it on another Mac). Sparkle
checks every six hours, downloads on its own (Install updates automatically,
on by default, is Sparkle's `automaticallyDownloadsUpdates`) and puts the new
version in place when Involets quits; with it off, Sparkle's own window asks.
The panel's Update and Check for Updates… in the app menu open that window.

`Updater.swift` still reads `/downloads/mac.json` (version, size and SHA-256
from the image; `minimum` and `notes` from `release.json`, the part a person
edits), for the panel's strip and Settings, and because **apps before 1.14.07
install from it** with their own updater: it must stay published, beside a
DMG they can open.

**`minimum` is how the website retires an old app.** When a change to the desk
or its API would break older Mac apps, raise it in `release.json` and run
`node macos/release.mjs` (no rebuild needed if the image has not changed):
every app below it says it must update, in a red strip in the panel that
cannot be put off, in an alert once a launch, and as "Update" in the menu bar;
the appcast's `criticalUpdate` tells Sparkle the same.

Testing an update: `NOTARIZE=0 UPDATE_BASE=http://127.0.0.1:8765 ./build.sh
--dmg`, copy `Involets.dmg`, `mac.json` and `appcast.xml` into a folder's
`downloads/` and serve it on that port, then `git restore public/downloads`
(a feed with UPDATE_BASE must never be committed). Make an older copy of
`build/Involets.app` by setting its two version strings lower with PlistBuddy
and signing it again, `defaults write com.involets.menubar update.feed
http://127.0.0.1:8765/downloads/mac.json`, `defaults write
com.involets.menubar SULastCheckTime -date "2026-01-01 00:00:00 +0000"` (a
first launch otherwise waits a cycle), and open it: the server shows the
appcast and the image fetched, and quitting installs it. An app from before
1.14.07 still has `--install-update`. `--shot … --with-update` pictures the
strip. Delete the `update.feed` default afterwards.

The background is 520 points tall for a window whose content needs 420:
recent Finders show their toolbar and status bar whatever the image asks, and
everything that matters sits above where they would cut it.

## What the panel is for

What you open a menu bar timer to find out is: **is it running, on what, and
for how long.** That is the head, in the largest type on the panel, and the
whole of it is the control that stops it. Idle, the same row says what today
comes to and offers to start the last thing you were on — the commonest act
of the day.

- **It can be kept.** The pin moves the same view controller into a small
  floating window, so the panel stays while you work. This is why the menu
  bar item had to carry the time at all: the panel could not be looked at, so
  the bar did the looking.
- **The week has arrows.** `/api/extension` has always drawn the week around
  whatever date it is handed, and until now every caller handed it today — so
  no surface in this product could look back a week. The worker takes a
  `week` message for it, deliberately not `snapshot`: snapshot caches its
  answer so the next panel opens instantly, and a cache holding last week is
  a panel that opens on last week.
- **The menu bar item does the common thing on its own.** Right-click and
  today's projects are there with a tick on the one running; choosing it
  stops, choosing another switches.
- **The keyboard.** The Timer menu carries ⌘⏎, ⌘N, ⌘T and ⌘K. There are no
  bare-letter shortcuts in the panel: they would fire while the description
  field had focus, so adding "notes" would open a second sheet on the n.
- **The panel does not move.** It used to slide sideways the moment a timer
  started, and again whenever the elapsed figure gained a digit. Nothing
  about the panel changed: the menu bar ITEM gets wider when it grows a play
  triangle and a clock, and a popover anchored to the middle of something
  that is getting wider is a popover that slides. Items pack from the right,
  so it hangs from a mark's width of the trailing edge instead.
- **Today is one press away, and it is immediate.** Weeks are kept as they
  are fetched — including the one you started in, which was the omission:
  only the weeks reached with the arrows were remembered, so walking away
  and pressing Today found nothing to show and waited on the account for a
  week the panel had been holding a moment earlier. The way home was the one
  journey with no map. The way back used to appear only when you had
  walked to another week — another day of *this* week, which is the
  commonest way to end up away from today, had no way back but finding the
  right circle in the strip.
- **One plus, two things.** Starting a timer and filing time already spent
  are the same sheet: pick a project, and either leave the length empty and
  press Start, or type one and press Add it. Whichever cannot apply says so
  by looking like it cannot. There were briefly two Start buttons elsewhere
  in the panel as well, for an act that already has one on every row, one in
  the menu bar item and one in the Timer menu.
- **One copy at a time.** Two run at once and they sign you out between
  them: each has a worker on the same session, Convex Auth rotates refresh
  tokens, the second refresh fails, and `background.js` reads a failed
  refresh as a sign-in that has ended. A second copy hands over and leaves;
  `--self-test` and `--shot` say so and exit 2 rather than quietly taking
  the session down with them, which is how this was found.
- **The press answers before the network does.** Every button was `.plain`,
  which draws a label and nothing else: no pressed state between the click
  and whatever happens next. On a press followed by a round trip — which
  most of these are — that reads as the app having missed it, and the honest
  response is to click again. It is the cheapest thing in the panel and the
  largest part of whether it feels quick. *Measured*: drawing was never slow,
  at eleven milliseconds a frame. What was slow was that nothing moved when
  you touched it.
- **A week arrow is instant.** The week being moved to is seven days from
  the one on screen and this app can count, so the strip changes on the
  press — right dates, right order, totals it already knows — and the
  account is asked in the background for the ones it does not. Weeks already
  fetched are kept, so walking back and forth over a fortnight asks once.
- **Nothing waits for the network to happen.** The worker writes every good
  answer to storage, so the panel paints from that file before the request
  has left — the open went from one to three seconds of nothing to nothing at
  all. Every act shows at once and is sent behind it; the next snapshot trues
  it up. A press that waits two seconds before anything moves is a press
  people make twice, which is where "it does not work at all" comes from.
- **The panel is always light.** Its paper is a fixed colour, and every
  control left to pick its own drew in dark-mode white on a Mac in dark mode:
  a text field you could type into and not read. `view.appearance` says aqua.
- **The day is capped, not scrolled.** Eight entries, then "3 more — open the
  timesheet". A menu bar panel is a glance at today; a day with thirty
  sittings in it is a day to read in the timesheet.
- **The question about being away is asked.** `background.js` has recorded
  the moment you went idle since the day it was written, and
  `/api/timer/trim` has been able to stop the clock at that moment for just
  as long; nothing ever put the question. It is a strip and **not** a
  notification, because the extension's own page promises "no notifications,
  no nudges, no prompts about idle time", and a Mac having a Notification
  Centre is not a reason to break a promise the product makes in writing.

## What is native, because it has to be

| | |
| --- | --- |
| Menu bar item | the mark, plus the running time beside it — the toolbar badge's equivalent. Right-click starts, stops and switches project without opening anything |
| Panel | SwiftUI in an `NSPopover`, sized to what it measures — or a floating window, when it is pinned |
| Timer menu | Start or Stop ⌘⏎, Add Time ⌘N, Open Timesheet ⌘T, Keep the Panel Open ⌘K |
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

Needs Xcode's Swift toolchain. It is signed with the Developer ID Application
certificate of team 7K32QQ2FX8, with the hardened runtime and a timestamp
(Apple Development when that is missing, then ad hoc; `SIGN_IDENTITY`
overrides it), Sparkle's helpers first and the app last.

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
  ✓ draws — 380×347 points of panel
  ✓ opens in — 0 ms — painted from the cache, not the network
  ✓ week before — 2026-09-14 → 2026-09-07, and 1 entry on the day it landed on
  ✓ and back — today again in 4 ms, from memory
  ✓ controls — 15 — Button “Keep the panel open”, …
  ✓ menu bar list — 6 to start from, newest first: …
  ✓ keep open — the panel becomes a window and goes back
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
Involets --shot panel.png            # and --dark / --light for either one
Involets --shot-settings settings.png
```

Neither is a screen capture, so neither needs permission to record anything
and both work with the window behind something else. The panel goes through
`ImageRenderer`, which draws the SwiftUI tree itself; the settings window
through its own PDF path, because it is AppKit.

Both of those were arrived at by being lied to. `cacheDisplay` brings back a
picture of the settings window's controls with every word missing from them.
The view's PDF path brings back the panel's words with none of its shapes —
no play button, no pin, no circle around today. And `ImageRenderer` draws a
placeholder where a text field or a SwiftUI `Menu` would be, which is half of
why the ⋯ is an `NSMenu`. What a picture cannot show, the self test reads out
of the accessibility tree instead:

```
  ✓ controls — 15 — Button “Keep the panel open”, Button “Start Saleshood Design”, …
```

which is also the check on a claim the native panel makes and the web one
could not: that its controls are real controls, and a screen reader can find
them.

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

**It is notarised.** `build.sh --dmg` signs the image, sends it to Apple with
`notarytool` and staples the ticket, so it opens on any Mac without a warning.
The Apple ID and an app-specific password are in this Mac's Keychain under the
profile `involets-notary`, saved once with `xcrun notarytool store-credentials
involets-notary --apple-id <id> --team-id 7K32QQ2FX8`. A download without
notarising is refused unless `NOTARIZE=0`, which is for trying it here only.

**The handoff uses a custom URL scheme.** `connect.html` hands the session to
`involets://connect?session=…`, and the app checks a nonce it minted itself,
so a page somebody else wrote cannot push a session at a running app. What a
nonce cannot fix is that *any* app on the Mac may claim the `involets://`
scheme and receive the handoff instead. The sturdier version is a loopback
listener: the app opens a port on `127.0.0.1`, passes it in the connect URL,
and the page POSTs the session to it — a port cannot be squatted the way a
scheme can. That is the change to make if this ever leaves your own machine.
