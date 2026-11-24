# Involets for the Mac, native

A menu bar app: the Involets timer in the menu bar, and nothing else in the
way. A rewrite from scratch of `macos/`, in Swift alone, made in November
2026 because the old app was "too finicky". `macos/` is untouched and stays
the shipping app until the owner approves this one.

Projects, clients, invoices, reports and every account setting stay on the
desk, a click away (the panel's Timesheet button, Open Your Desk, Help).

## What it does

| | |
| --- | --- |
| **Menu bar** | The mark, or a play symbol and the running time (`45m`, `2:17`), ticking on the minute from the clock's own anchor; "Update" beside it when this version no longer works. Left click opens the panel, an `NSPopover` hung from the item's trailing edge so it does not slide as the clock grows. Right click: the projects to start (the running one ticked: choosing it stops, another switches), Stop the Timer, Open Your Desk, Settings…, the version, Update Involets…, Quit. Dragged off the bar, the popover becomes a window that stays (the old app's pin). If macOS has not placed the item on screen (a full menu bar, or the item hidden in System Settings → Menu Bar), the same panel opens as a small floating window under the bar instead. |
| **Panel** | Running: the project, client and clock (seconds), with Stop. Idle: today's total and Start on the last thing you were on. Strips for an update, the away question, being offline and anything refused. The space switcher (Personal and each company, "(plan ended)" on a read-only one; "Timer running in …" for a timer in another space). The day with its arrows and Today, the week's circles with each day's total, six of the day's rows (Start or Stop; ⋯ or right-click to edit or delete), then "N more in the timesheet". Add Time and Timesheet at the foot, and ⋯ for the desk, Settings, Sign Out, Quit. |
| **Add Time** | One form, in the panel: a project (hourly ones only), a length, a date, what you were doing, billable. Leave the length empty to start a timer; type one to file time; an entry being edited is saved. Return does it, Escape cancels. |
| **Away** | Lid closed, screen locked or ten minutes without a key or a click, with a timer running: "The clock kept going while you were away for about 25 minutes", Keep it or Stop it at 2:14 PM. A strip, never a notification (the product promises no prompts about idle time). |
| **Shortcuts** | ⌥⇧T anywhere (Carbon `RegisterEventHotKey`, no Accessibility needed): stop, or resume the last thing. While the app is in front: ⌘↩ Start or Stop, ⌘N Add Time, ⌘T Open Timesheet (on the desk), ⌘K Show the Panel, ⌘, Settings, and the Timer menu's Start ▸. |
| **Settings (⌘,)** | General: Open at login (`SMAppService`; only from Applications, and it says so), Show in the Dock (off by default; switches at once), Start and stop with ⌥⇧T, Show the running time in the menu bar. Updates: the version, Check Now or Update, check and install automatically. Account: who this Mac is signed in as, Sign Out of This Mac, or Connect / Sign In. |
| **Signing in** | In the panel. **Connect This Mac** opens the desk's connect page (`/connect?target=mac&nonce=…`), where you are signed in already; it hands this Mac a code of its own down `involets://connect?session=…`, honoured only with a nonce this Mac made in the last ten minutes, once. Or **Sign In with Email** (then the six-digit code if the account asks), or **Continue with Google** (`ASWebAuthenticationSession`, back to `involets://auth`). Or **Continue with Apple** (Apple's own button and sheet; the identity token checked by the server, which accepts `com.involets.menubar` in `APPLE_CLIENTS`), shown only in a build that carries the entitlement (see below). A phone code link from the desk (`involets://connect?code=…`) is spent only after asking. |

## How it is built

All Swift, no web view. SwiftPM (`Package.swift`, swift-tools 6.2, macOS 26,
Swift 6 with the main actor by default, Sparkle 2.10.0 exact).

| File | What it holds |
| --- | --- |
| `Timer/Client.swift` | The account: `background.js`'s rules in Swift (ported from `ios/Shared/Client.swift`). `/api/extension`, `/api/timer/start|stop|trim`, `/api/entries`, `/api/session?action=register`, Convex Auth's `auth:signIn` (password, device code, Google, refresh). One renewal of the refresh token at a time; only a refused renewal ends a sign-in; Start, Stop and trim with no connection kept with their moment and sent in order; Start while something runs switches (the 409 answered by a stop at the same moment); a company you have left falls back to your own space. |
| `Timer/Vault.swift` | The sign-in in the keychain (`<bundle id>.session`), the rest in defaults; `LegacySession`, which adopts the old app's sign-in once. |
| `Timer/Snapshot.swift`, `TimerModel.swift`, `EntryForm.swift` | The week as `/api/extension` answers it; the panel's model (a press shows at once and is sent behind it; an answer asked for before it is not believed over it); the form. |
| `Timer/Away.swift` | Time away: `background.js`'s idle rules over IOHIDSystem's idle time, sleep, the screens sleeping and the screen locking. |
| `Shell/` | `AppModel` (the one model), `AppDelegate` (status item, popover, right-click menu, links, one copy at a time, Dock), `MacPrefs` and the hotkey, `Updater` (Sparkle and `mac.json`), `Diagnostics` (the self test). |
| `Panel/`, `Settings/`, `UI/` | The panel, Settings, the theme. |

**The look**: the system's own popover, controls and type, light and dark as
the system is. Involets' identity where it is the product's: the one blue
`#B0E1F5` as a fill (the Start/Stop button, the selected day), never words; red
only for what is refused or overdue; black (light) or white (dark) pills for the
primary action; Inter Tight for the clock and the figures (`public/app/fonts`,
OFL, copied by `build.sh`); each project's folder colour as a dot.

## Someone already using the old app

The update reaches them through Sparkle as any other: the same bundle ID
(`com.involets.menubar`), the same feed and the same EdDSA key. On its first
launch this app reads the old app's sign-in once from
`~/Library/Application Support/Involets/storage.json` (plain JSON; the old app
was not sandboxed) into the keychain, with the Mac's device id, its space and
any starts or stops waiting to be sent. The menu bar timer carries on signed
in, with nothing to do. The file is left as it is. The settings
(`showInDock`, `showTimeInMenuBar`, `hotkeyEnabled`) and the login item carry
over; a Mac that kept the Dock icon keeps it.

## Building and testing

```bash
macos-native/build.sh             # → build/Involets.app, universal, Developer ID signed
macos-native/build.sh --install   # → /Applications (quits the running copy: it replaces the old app)
cd macos-native && swift test     # time away, the old sign-in, the connect link and its nonce, versions
```

Two copies with one bundle ID cannot run together (they share one sign-in and
sign each other out; the second hands over and quits), and the real ID would
adopt the installed app's sign-in. Try it under another ID against the dev server:

```bash
BUNDLE_ID=com.involets.menubar.dev SITE=http://localhost:4321 macos-native/build.sh
```

A build under another ID never adopts the old app's sign-in (unless
`defaults write com.involets.menubar.dev legacy.file <a storage.json of your
own>`) and keeps its own keychain item and defaults.

```bash
build/Involets.app/Contents/MacOS/Involets --self-test [--shot <folder>] [--signin <file>] [--acts]
```

Reads the session and the week, checks the connect link's nonce, walks the
day arrows, opens the panel the way a click does, reads the right-click menu,
opens Settings; exits 0 or 1. `--shot` captures the panel (signed out, signed
in, Add Time) and Settings with `screencapture -l`. `--signin` (a file with
`email=` and `password=` lines) signs in through the panel's path first.
`--acts` writes, so use a throwaway account: trims or stops, starts, ⌘↩ stop
and resume, files 30 minutes and deletes it, each read back from the server.
On a local backend the sign-up code is printed in the `npx convex dev` log, and
a local deployment needs `SITE_URL`, `JWT_PRIVATE_KEY` and `JWKS` set.

## Sign in with Apple

A restricted entitlement: outside the App Store, macOS lets an app use it only
with a **Developer ID provisioning profile** for `com.involets.menubar` that
carries the capability, embedded in the app, and entitlements that match it.
`build.sh` embeds `signing/Involets_Developer_ID.provisionprofile` (or
`PROFILE=…`) and signs the app with `com.apple.application-identifier`,
`com.apple.developer.team-identifier` and `com.apple.developer.applesignin`.
Without the file it signs the app as before, and the app does not show the
button (`AppModel.canSignInWithApple` reads its own entitlement), because an
app that claims the entitlement without a profile does not open at all. An
expired profile stops the build.

The App ID `com.involets.menubar` has the capability (Xcode registered it on
24 November 2026). The Developer ID profile itself can only be made by the
account holder (the App Store Connect key's Developer role cannot): in
Certificates, Identifiers & Profiles → Profiles → +, **Developer ID** under
Distribution, App ID `com.involets.menubar`, the certificate Developer ID
Application: Abu Mohammad Faisal, named `Involets Mac Developer ID`; download
it to `macos-native/signing/Involets_Developer_ID.provisionprofile` and commit
it (a profile holds no secret). Renew it before it expires, with the Developer
ID certificate (February 2027).

So that Apple's token endpoint accepts the Mac's sign-ins too (the server
spends the one-time code for a refresh token it revokes when an account is
deleted), the Mac App ID's Sign in with Apple configuration should be grouped
with the iPhone app's primary App ID (`com.airlystudio.involets`), whose key is
`APPLE_SIGNIN_KEY`. Until it is, signing in works and only that token is not
kept (`convex/apple.ts` logs it).

A local test with Xcode's development profile (this Mac is on it):
`PROFILE=<the Mac Team Provisioning Profile> SIGN_IDENTITY="Apple Development: …" ./build.sh`.
Delete the keychain item such a build makes (`com.involets.menubar.session`)
before running the Developer ID build again, or macOS asks to share it.

## Releasing

```bash
macos-native/build.sh --dmg
```

→ `macos-native/build/downloads/`: `Involets.dmg` (the app beside Applications
on the drawn background from `dmg/`, signed, notarised through the Keychain
profile `involets-notary`, stapled), `mac.json` and `appcast.xml` (signed with
Sparkle's EdDSA key from the Keychain account `involets`;
`minimumSystemVersion` 26.0). **It never writes into `public/downloads/`**
(`build.sh` and `release.mjs` refuse; `DOWNLOADS` picks another folder). The
version is `version.json`'s; this app never changes it.

Publishing it is the owner's decision, in a release:

1. `node scripts/version.mjs release …` (the number goes up once for every platform).
2. `macos-native/build.sh --dmg`.
3. Copy `build/downloads/{Involets.dmg,mac.json,appcast.xml}` into `public/downloads/` and commit.
4. Point `CLAUDE.md`, `/mac` and the help article at `macos-native/`.

**Before step 3, decide about Macs below macOS 26.** Sparkle skips an item
whose `minimumSystemVersion` is above the Mac's, so with one item in the feed a
Mac on macOS 13 to 15 stays on the old app and is offered nothing; and if
`minimum` in `release.json` is ever raised past the last old version, those
Macs are told to update to something they cannot install. The fix is a second
`<item>` for the last build of `macos/` (its own DMG URL,
`minimumSystemVersion` 13.0); `release.mjs` writes one item today.

### Testing an update locally

```bash
DOWNLOADS=/tmp/feed/downloads UPDATE_BASE=http://127.0.0.1:8765 VERSION_OVERRIDE=1.15.99 NOTARIZE=0 \
  BUNDLE_ID=com.involets.menubar.dev macos-native/build.sh --dmg
cd /tmp/feed && python3 -m http.server 8765
```

Then run an older copy under the same ID with
`defaults write com.involets.menubar.dev update.feed http://127.0.0.1:8765/downloads/mac.json`
and `SULastCheckTime` in the past: the server shows the appcast and the image
fetched, and quitting installs it (done on 23 November 2026: 1.15.08 → 1.15.99).
Never publish a feed or a build made with `UPDATE_BASE` or `VERSION_OVERRIDE`.

## What is not done

- Sign in with Apple needs the Developer ID profile in `signing/` (above); until then the release build does not offer it.
- Not published: `public/downloads/` still serves `macos/`'s app.
- Macs below macOS 26 need the two-item appcast (above) before this ships.
- Not verified here: the Google round trip (it needs the production client),
  a company with several members, and the popover anchored to the status item
  (this Mac's menu bar is full, so the tests saw the floating panel).
