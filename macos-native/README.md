# Involets for the Mac, native

A rewrite of the Mac app in `macos/`, from scratch, all Swift: a timer in the
menu bar and a proper Mac window with the desk's records in it. Written in
November 2026 because the old app was "too finicky". `macos/` is untouched and
stays the shipping app until the owner approves this one.

## What it is

| | |
| --- | --- |
| **Menu bar** | The mark, or a play symbol and the running time (`45m`, `2:17`), ticking on the minute from the clock's own anchor. Left click opens the panel (an `NSPopover`, hung from the item's trailing edge so it does not slide as the clock grows). Right click lists the projects to start (the running one ticked: choosing it stops, another switches), Open Involets, Settings, the version, Update, Quit. If macOS has not placed the item on screen (a full menu bar, or the item hidden in System Settings → Menu Bar) the same panel opens as a small floating window instead. Dragged off the bar, the popover becomes a window that stays (the old app's pin). |
| **Panel** | The running project, client and clock (seconds), with Stop; idle, today's total and Start on the last thing you were on. Strips: update, the away question, offline, trouble. The space switcher (Personal and each company, "(plan ended)" on a read-only one, and "Timer running in …" for a timer in another space). The day with its arrows and Today, the week's circles, six of the day's rows (Start or Stop, ⋯ / right-click to edit or delete), then "N more in the timesheet". Add Time and Timesheet at the foot. Add Time is one form: leave the length empty to start a timer, type one to file time. |
| **Window** | `NavigationSplitView`. The sidebar: Overview, Timesheet, Projects, Clients, Invoices, Reports, then Trash, Account, Settings (⌘1…⌘9), and "On the desk": Brand, Support and App Store open in the browser. The toolbar: the space switcher, the timer (project, clock, Stop; or Start and Add Time), whose work (company spaces), Refresh. Signed out it is the sign-in, on the wallpaper. |
| **Settings (⌘,)** | What this Mac decides: open at login (`SMAppService`, only from Applications), the Dock icon (live), ⌥⇧T, the time in the bar; updates; the account and Sign Out. The account's own settings are the window's Settings section. |
| **Menus** | Timer: Start/Stop the Timer ⌘↩, Start ▸ (the projects), Add Time… (also ⌘N in File), Open Timesheet ⌘T, Show the Panel ⌘K. View: the nine sections ⌘1…⌘9 and Refresh ⌘R. Help: help, the desk, support. Check for Updates… in the app menu. |
| **⌥⇧T** | Global (Carbon `RegisterEventHotKey`, no Accessibility needed): stops what runs, or resumes the last thing. The handler is installed once; turning it off unregisters only the key. |

The window's sections, the same scope as the iPhone and iPad app:

| Section | What it holds |
| --- | --- |
| Overview | The wallpaper under the greeting and the timer (on Liquid Glass), the overdue and waiting-draft notices, This week, Paid this month, Ready to invoice, Outstanding, recent activity. The whole space's. |
| Timesheet | The timer's week, your own time: a day at a time, the week's circles, every entry with Start/Stop, Edit, Delete; Add Time. |
| Projects | A sortable, searchable table (Active / Archived), whose work in a company; a project's page (figures, the recurring schedule with Pause/Resume and "Create the ones I missed", its time with Mark billable, its invoices); New/Edit (name, client, the 20 folder colours, hourly / fixed / recurring with the schedule, owner); Archive; Move to Trash. |
| Clients | The four figures, a table with No client last; a client's page; New/Edit (details, phone, website, currency, logo cut to 128px), Archive, Delete (in Edit, behind a question). |
| Invoices | The list (status, client filter remembered per space, search) beside the open invoice; a draft's dates, lines, notes and contact person edited in place; Mark sent / paid and their undo, Roll back, Delete; Export PDF (the desk's layout in the brand's faces, `Data/InvoicePDF.swift`); New invoice (unbilled time ticked, or part of a fixed price). |
| Reports | Week, month, quarter, year; tracked and invoiced; bars (Swift Charts); where the time went by project or client. A member's figures in a company are their own. |
| Trash | Put back, Delete for good, Empty Trash. |
| Account | Name and photo, email and two-factor (changed on the desk), a new password, where you are signed in (with Sign out per session), Sign Out of This Mac, and Delete your account last on the page, behind the address typed back. |
| Settings | Company (the letterhead; a company's for its owner and admins, read-only for members), Invoicing (prefix, next number, currency, terms, tax, footer), Payment (the saved methods in IVPAY's shapes), Notifications (the recurring-draft email), Wallpaper (the desk's five; the pick is the desk's `paper`, so it changes the desk and the phone). |

## How it is built

`Sources/Involets/`:

| Folder | What it holds |
| --- | --- |
| `Timer/` | `Client` (an actor; `background.js`'s rules in Swift, ported from `ios/Shared/Client.swift`), `Vault` (the keychain sign-in, defaults, and `LegacySession`, which adopts the old app's sign-in once), `Snapshot` (`/api/extension`), `TimerModel`, `Away` (time away), `EntryForm`. |
| `Data/` | `DeskStore`, `DeskSync`, `Rows`, `JSON`, `Members`, `Format` (dates, money, durations, the 20 tints), `InvoicePDF`: the iPhone app's data layer, copied and kept rule for rule. |
| `Shell/` | `AppModel` (the one model behind the panel and the window), `AppDelegate` (status item, popover, right-click menu, links, one copy at a time, Dock), `MacPrefs` (+ the hotkey), `Updater` (Sparkle and `mac.json`), `Diagnostics` (the self test). |
| `Panel/`, `Window/`, `Settings/`, `UI/` | The panel; the window and its sections; the Settings scene; the theme and the wallpapers. |

SwiftPM (`Package.swift`, swift-tools 6.2, macOS 26, Swift 6 with the main actor
by default as the iPhone project has it, Sparkle 2.10.0 exact).

### The look

The system's own controls, materials, lists, tables, forms, popover and
toolbar, light and dark as the system is, Liquid Glass where macOS 26 draws it
(the sign-in card and the timer on Overview are `glassEffect`). Involets'
identity is kept where it is the product's: the one blue `#B0E1F5` as a fill
(the Start/Stop button, today's circle, the bars), never words; red only for
overdue and destructive acts; black (light) / white (dark) pills for primary
actions; Inter Tight for titles and figures (`public/app/fonts`, OFL, copied by
`build.sh`; words stay in the system face); the drawn app tiles (FC colours from
`FLAT` in `public/app/involets-icons.jsx`, with SF Symbols for the glyphs); the
project folder colours as swatches; the desk's wallpapers on Overview and the
sign-in.

## The data

- **The timer** goes through `/api/extension`, `/api/timer/start|stop|trim` and
  `/api/entries`, exactly as `background.js`: one renewal of the refresh token at
  a time, only a refused renewal ends a sign-in, Start and Stop with no
  connection kept with their moment and sent in order, Start while something runs
  switches (the 409 answered with a stop at the same moment), a company the
  person has left falls back to the personal space.
- **The records** go through `desk:load` and `desk:save` exactly as the desk and
  the phone: the shadow and the diff, never emptying a table of three or more
  rows, a trash item before every delete in the desk's shapes, the deleted and
  archived project lists in `desk:state` written one key at a time, a refused
  save (`mass-delete`, `team-inactive`) answered by reloading the server's copy,
  recurring schedules only through `recurring:*`. A change to how the desk stores
  a record means the same change in `Data/DeskStore.swift` (and in `ios/`).
- **Time away** (`Timer/Away.swift`): `background.js`'s idle rules. The system's
  idle time (IOHIDSystem `HIDIdleTime`, every 20 s, ten minutes), sleep, the
  screens sleeping and the screen locking; an absence opens only with something
  running, is not restarted while open, ends when you are back, and is settled by
  Keep it, Stop it at <time> (`/api/timer/trim`), or any start or stop. Asked in
  the panel and the window, never as a notification (the extension's page
  promises that).
- **The minimum version**: `mac.json`'s `minimum` (from `release.json`); below it,
  a red strip that cannot be put off, an alert once a launch, and "Update" in the
  menu bar, as before.

## Signing in, and what happens to someone already signed in

- **Email and password**, then the six-digit code when the account asks
  (`/api/session?action=register` → `needs2fa`, then `twofa:verify`).
- **Continue with Google** in `ASWebAuthenticationSession`, back to
  `involets://auth` (the redirect the server already allows for the phone).
- **A desk's code** as a link, `involets://connect?code=…` (and the old connect
  page's `?session=…`); always asked about first, since any page could open it.
  A phone code (Settings → Time tracking → Connect a phone) keeps the desk; a Mac
  code is the timer's only.
- **Not here: Sign in with Apple.** The account checks Apple's tokens against
  `APPLE_CLIENTS` (`app.involets.Involets`, `com.airlystudio.involets`), and a
  Developer ID app needs a provisioning profile with the capability. Adding it is
  `com.involets.menubar` (or a Services ID) in `APPLE_CLIENTS` plus that profile.
  An Apple-only account can set a password in the desk's Settings → Account.
- **No server change was needed.**

**An existing user's update.** The old app kept its sign-in as plain JSON in
`~/Library/Application Support/Involets/storage.json` (it was never sandboxed).
On its first launch this app reads it once (`LegacySession`): the tokens go into
the keychain (`com.involets.menubar.session`), and the device id, the space and
any acts waiting to be sent come along. The file is left as it is. The old app's
sign-in was made from a desk's code of kind `mac`, which the server answers for
the timer only (`convex/lib/access.ts`, `TIMER_ONLY`), so after the update:

1. the menu bar timer keeps working at once, signed in, with nothing to do;
2. the window says "Sign in to see your records" with a short why, and one
   password (or Google) sign-in later the window has everything; the timer-only
   session is ended on the server first so the account does not list the Mac
   twice. (Sessions connected before October 2026 have no `connected` mark and
   open the window straight away.)

The bundle ID stays `com.involets.menubar`, so the settings (`showInDock`,
`showTimeInMenuBar`, `hotkeyEnabled`), the login item and Sparkle's own state
carry over. Going back to the old app finds its file again; its refresh token
has moved on, so it asks to connect.

## Building

```bash
macos-native/build.sh
```

→ `macos-native/build/Involets.app`, universal, signed with the Developer ID
Application of team 7K32QQ2FX8 (hardened runtime, timestamp; Sparkle's helpers
first, never `--deep`). `--install` puts it in `/Applications` (quitting the
running copy, which has the same bundle ID: it replaces the old app).

```bash
cd macos-native && swift test
```

The desk's sync rules (from `ios/Tests`), time away, reading the old app's
sign-in and connect link, version comparison.

### Trying it beside the installed app

Two copies with one bundle ID cannot run at once (they share one sign-in and
sign each other out; the second one hands over and quits), and the real ID
would adopt the installed app's sign-in. So try it under another ID, against
the dev server:

```bash
BUNDLE_ID=com.involets.menubar.dev SITE=http://localhost:4321 macos-native/build.sh
```

A build under another ID never adopts the old app's sign-in (unless
`defaults write com.involets.menubar.dev legacy.file <a storage.json of your
own>`), keeps its own keychain item, and its own defaults
(`defaults write com.involets.menubar.dev site http://localhost:4322` moves it
to another server).

### The self test

```bash
build/Involets.app/Contents/MacOS/Involets --self-test [--shot <folder>] [--acts] [--upgrade <file>]
```

Reads the session, the week and the records, opens the panel the way a click
does, opens the window, and with `--shot` captures the panel and every section
(`screencapture -l`, so the sidebar's material and the glass are in the
picture). `--acts` writes, against whatever account it is signed in to (use a
throwaway one): trims or stops, starts, files 30 minutes, makes a client and a
project, makes and sends an invoice and exports its PDF, deletes a project to the
trash and puts it back, and reads each back from the server. `--upgrade <file>`
(lines `email=` and `password=`) signs in over what the Mac holds. Exits 0 or 1.

On a local backend the sign-up code is printed in the `npx convex dev` log; a
local deployment also needs `SITE_URL`, `JWT_PRIVATE_KEY` and `JWKS` set
(`npx convex env set`).

## Releasing

```bash
macos-native/build.sh --dmg
```

→ `macos-native/build/downloads/`: `Involets.dmg` (the app beside Applications
on the drawn background from `dmg/`, signed, notarised through the Keychain
profile `involets-notary`, stapled), `mac.json` and `appcast.xml` (Sparkle's
EdDSA signature from the Keychain account `involets`; `minimumSystemVersion`
26.0). **It never writes into `public/downloads/`** (build.sh and release.mjs
both refuse). The version is `version.json`'s; this app never changes it.

**Publishing it is the owner's decision**, and these are the steps when it is
made, in one release:

1. `node scripts/version.mjs release …` as usual (the number goes up once for
   every platform).
2. `macos-native/build.sh --dmg`.
3. Copy `build/downloads/{Involets.dmg,mac.json,appcast.xml}` into
   `public/downloads/` and commit. The next deploy offers it to every Mac.
4. Point `/mac`, the help article and `CLAUDE.md` at this folder instead of
   `macos/`.

**Before step 3, decide about Macs below macOS 26.** This app needs macOS 26,
and Sparkle skips an item whose `minimumSystemVersion` is above the Mac's. With
one item in the feed, a Mac on macOS 13–15 stays on the old app and is offered
nothing; and if `minimum` in `release.json` is ever raised above the last old
version, those Macs are told to update to something they cannot install. The
fix is a second `<item>` in the appcast for the last build of `macos/` (with its
own DMG URL and `minimumSystemVersion` 13.0); `release.mjs` writes one item today.

### Testing an update locally

```bash
DOWNLOADS=/tmp/feed/downloads UPDATE_BASE=http://127.0.0.1:8765 VERSION_OVERRIDE=1.15.99 NOTARIZE=0 \
  BUNDLE_ID=com.involets.menubar.dev macos-native/build.sh --dmg
cd /tmp/feed && python3 -m http.server 8765
```

Then an older copy of the same ID (built with a lower `VERSION_OVERRIDE`) with
`defaults write com.involets.menubar.dev update.feed http://127.0.0.1:8765/downloads/mac.json`
and `SULastCheckTime` set in the past: the server shows the appcast and the image
fetched, and quitting installs it. Neither `VERSION_OVERRIDE` nor `UPDATE_BASE`
is ever published.

## What is not done

- **Sign in with Apple** (above).
- **Not published**: `public/downloads/` still serves `macos/`'s 1.14/1.15 app.
- **Macs below macOS 26** need the two-item appcast (above) before this ships.
- **Brand, Support, the App Store, Search, company people and invitations,
  two-factor setup and a new email address** stay on the desk (links in the
  sidebar and Settings), as on the phone.
- **Reminders** (the phone's local notifications) are not on the Mac: the old
  app's promise of no notifications stands.
- **Not verified here**: the Google round trip (needs the production client),
  a company space with several members, and the status item's popover on a
  menu bar with room for it (this Mac's bar is full, so the tests saw the
  floating panel; the popover path is the old app's, unchanged in shape).
