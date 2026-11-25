# Involets for Android (native)

The desk's core on Android: phones, tablets, foldables (folded and open) and
Chromebooks or other Android laptops. Built from scratch in November 2026 in
Kotlin and Jetpack Compose, beside the old timer-only app in `android/`, which
stays as it was so it can be gone back to.

Package `com.airlystudio.involets` (the old app's, as there is no Play record
yet), Android 10 (API 29) and later, compiled against API 37, targeting 36.

## What it does

| App | What it holds |
| --- | --- |
| Overview | On the chosen wallpaper: today and the timer, overdue money and recurring drafts waiting, This week, Paid this month, Ready to invoice, Outstanding, recent time |
| Timesheet | The week as bars, a day's entries, Start again or Stop on each, the time editor (add, edit, delete, billable) |
| Projects | Cards in the project's folder colour, active or archived; a project's page with its figures, time, invoices and, for a recurring one, its schedule (pause, resume, draft now, skip, create the missed ones); new and edit for hourly, fixed and recurring |
| Clients | The four figures, a card each with logo and a money bar, and No client last; a client's page; new and edit with logo, phone, website and currency; archive; delete (to the trash, with its projects) |
| Invoices | Status chips, the client filter (remembered per space), archived clients' invoices apart; an invoice's page (sent, paid and their undo, roll back, delete, draft edits: dates, lines, tax, notes, contact person); new invoice from tracked time or a fixed price; Share PDF |
| Reports | Week, month, quarter or year; tracked, worth, invoiced, paid; bars; by project or by client |
| Trash | Put back, delete for good, empty |
| Account | Name and picture (the sixteen avatars or a photo), how you sign in, where you are signed in (and signing others out), the wallpaper, the version, sign out, and Delete your account last on the page |
| Settings | Following the space: company (or your business), invoicing, payment, notifications, wallpaper |

Brand, Support, the App Store, Search and the rest of Settings stay on the
desk: More, Account and Settings open them in a Custom Tab.

**Spaces.** The switcher at the top holds Personal and every company. In a
company's space Projects, Clients, Invoices and Reports share one member picker
(kept per company in `involet.member.v1`, you until somebody picks), with the
desk's rules for whose work is whose; Overview stays the whole company's; the
Timesheet is your own time. A company whose plan has ended says so and offers
nothing that would write. A timer running in another space shows in the bar.

**Outside the app:** the running timer as an ongoing notification with the
clock and Stop (asks for promotion to a Live Update on Android 16), two Glance
widgets (Timer: today or the running clock with Start or Stop; Money: unbilled,
outstanding, overdue), a Quick Settings tile (on while a timer runs; a tap stops
it or starts the last thing again), four launcher shortcuts (Start timer, Add
time, New invoice, Timesheet) and, once, a notification when a recurring
project drafts an invoice. A quarter-hourly WorkManager job keeps them in step
with the account.

## The shape of it

- **Navigation** is Material 3's adaptive navigation suite: a bottom bar under
  600dp (Overview, Timesheet, Projects, Invoices, More), a rail to 1240dp, a
  drawer above. Inside it, Navigation 3 with Material's list-detail scenes:
  Projects, Clients, Invoices and Settings show their page beside the list when
  the window is wide enough, and cover it on a phone; the line between them
  drags (a resize cursor over it) to give either side more room, and the first
  page beside its list has no back arrow. Back is predictive. A project's name
  carries from its card to its page as a shared element.
- **Columns follow the pane, not the window.** Every screen is a `Page`, a lazy
  grid: rows span it, and cards (projects, clients, the More tiles) flow into
  as many columns as fit at their `cardWidth`, so a list beside its page and a
  list alone lay themselves out differently. Pages are held to 980dp, so the
  340dp project and client cards stop at two columns; a desktop window gets
  two wider cards, not three.
- **On a phone the bars step aside** while you scroll down (the navigation bar
  and the strip with the space switcher and the timer) and come back on the
  first scroll up or when another app opens. The rail and the drawer stay.
- **Nothing is lost when the window changes.** The activity has no
  `configChanges`: a resize, a fold, a turn or a dark-mode switch makes it
  again. `AppState` lives for the process, so where you are and the records
  stay; every form and open dialog keeps what was typed (`rememberSaveable`,
  with `ui/Saved.kt` writing records down as their own JSON); and the
  navigation is saved with the activity, so a process Android ended in the
  background comes back on the same page. Menus close (their anchor moved),
  passwords and one-time codes (sign-in, two-factor) are never written into
  saved state, nor are pictures (`Saved` keeps them in memory and names them),
  saves run on the process's scope so a remade window cannot cut one off
  (`rememberWorkScope`), and a refresh asked for by a
  remade window waits five seconds after the last (`AppState.look`).
- **Chromebooks and keyboards:** resizable windows, hover states, tooltips on
  every control that is only a glyph (`Tip`), right-click menus on every card
  and row (the same items as a long press and "⋯"), and shortcuts: Ctrl+1…8
  and Ctrl+, for the apps, Ctrl+Shift+Space start or stop, Ctrl+T add time,
  Ctrl+N new, Ctrl+S save the open form (`saveKey`), Ctrl+R or F5 refresh,
  Alt+Left back, Escape closes a menu, a dialog or the time editor (Meta+/
  lists them). Cursors stay the arrow everywhere but the divider: the
  project's one-arrow rule outranks Android's pointing hand.
- **The look** is the desk's, not dynamic colour: the palette and the one blue
  from `public/app/skin.css`, red only for overdue and destructive acts, Inter
  and Inter Tight, pills, the desk's drawn app tiles. Light and dark follow the
  system. `ui/Theme.kt` and `ui/Controls.kt` hold it.

| Folder | What it holds |
| --- | --- |
| `data/` | `Rows` (the account's records, field for field as `desk:save` takes them), `DeskSync` (the diff and the guard), `DeskStore` (`desk:load` and `desk:save`, the trash, the desk's state, the figures, the member scope), `Client` (the timer and sign-in, after `background.js`), `Vault`, `Snapshot`, `InvoicePdf`, `Json`, `Figures` (money, durations, dates, the 20 folder tints) |
| `model/` | The session, the timer and the wallpapers |
| `shell/` | `AppState`, `Nav`, `Shell` (the navigation suite, the panes, the top strip, shortcuts) |
| `session/`, `timer/`, `screens/` | The sign-in, the timer card and editor, one file per app |
| `live/` | The notification, the receiver, the tile, the widgets, the sync job |
| `ui/` | The theme, the controls, the pictures |

## The records

`DeskStore` follows `ios/App/Data/DeskStore.swift` function for function, which
follows the desk: `desk:load`, then `desk:save` with only the rows that changed
and the ids removed, measured against a shadow of what the server last sent. A
table that would be emptied (three rows or more) is never sent; a trash item is
filed before every delete in the desk's own shape; a deleted project stays a
row and goes on `desk:state`'s deleted list, which is patched one key at a time
(as is the wallpaper, the desk's own `paper`). A refusal (`mass-delete`,
`team-inactive`) reloads the server's copy. A recurring schedule changes only
through `recurring:*`. A change to how the desk stores a record means the same
change here, in `ios/` and in `ios-native/`.

The timer goes through `Client` and `/api/extension`, `/api/timer/*` and
`/api/entries`, rule for rule as `extension/background.js`: one renewal at a
time, only a refused renewal ends a sign-in, Start and Stop with no connection
kept with their moment and sent in order, Start while running switches, a
company left falls back to personal.

## Signing in

- Email and password, then the six-digit code when the account asks for one.
- **Continue with Google**: Google's own sheet through Credential Manager when
  the build knows the web client (see below); otherwise, or if the sheet is not
  available, Google in a Custom Tab back to `involets://auth?code=…`, which
  works today with nothing to set up.
- **Connect from your desk**: Settings → Time tracking on the desk shows
  `involets://connect?code=…` as a QR; the app scans it with Google's code
  scanner (no camera permission), or the camera opens the app with it, and the
  app asks before connecting.

Creating an account and resetting a password open the site.

## Building and testing

```bash
android-native/build.sh
```

Builds the debug app and installs and opens it on every connected emulator or
phone. Debug builds talk to `http://localhost:4321` on the device; `build.sh`
bridges that with `adb reverse` to the dev server on this Mac (`DEV_PORT`,
default 4321) and to the local Convex backend `/api/config` names. Run
`node scripts/dev-server.mjs` and `npx convex dev` first. Release builds talk to
`https://www.involets.com`.

```bash
android-native/build.sh --check
```

Lint and the unit tests as well: the sync rules (`DeskSyncTest`, the iPhone's
tests case for case) and the store against a pretend account (`DeskStoreTest`:
only changed rows go up, a run of edits is one save, a delete files its trash
item in the same save, an emptied table is put back and never sent, an invoice
and its rollback leave the books as they were, a refusal takes the account's
copy, a read-only company saves nothing, a state patch keeps what the desk
saved).

```bash
cd android-native && ./gradlew :app:validateDebugScreenshotTest
```

Compose Preview Screenshot Testing (`com.android.compose.screenshot`
0.0.1-alpha16): the shell drawn by layoutlib, with no emulator, at four form
factors (`@FormFactorPreviews`: phone, foldable, tablet, desktop) and compared
with the committed references in `app/src/screenshotTestDebug/reference`.
The previews (`app/src/screenshotTest/kotlin/…/preview`) cover Overview,
Projects, a project open (beside its list on a tablet or desktop, over it on a
phone), Clients, Invoices and the sign-in screen, on the account
`seed-local.mjs` makes, written out in `Seed.kt` with the clock held at
Tuesday 24 November 2026, 10:00. `rememberPreviewApp` builds an `AppState`
around a pretend `DeskBackend` (`SeededAccount`) with `live = false`: no
sign-in from the Keystore, no network, no first look or refresh, no clock
ticking, no notification prompt, pictures decoded on the spot and no shared
transitions caught mid-flight. After a deliberate change to how something
looks, record new references and commit them with the change:

```bash
cd android-native && ./gradlew :app:updateDebugScreenshotTest
```

```bash
node android-native/scripts/seed-local.mjs http://localhost:4321 <convex-dev-log>
```

On a LOCAL backend only: a throwaway account with clients, projects of every
kind, two weeks of time, invoices in every state and a company with a second
member (the test addresses and passwords are in the script). The sign-up codes
are read from the `npx convex dev` log.

```bash
node android-native/scripts/assets.mjs
```

Writes the drawables from the site's own drawings (Lucide, the desk's app
glyphs, the logo, Google's G, the launcher icon). The output is committed. The
fonts are Inter and Inter Tight from `public/app/fonts`, cut to static Regular
and Medium (the same files as `android/`), under the OFL (`assets/licenses`).
The avatars and the five wallpapers' 4K cuts are copied from `public/app` at
build time, never committed here.

Needs JDK 17 (`brew install openjdk@17`), the Android SDK with platform 37 and
build tools 36 (`~/Library/Android/sdk`). Gradle 9.8 and the Android Gradle
plugin 9.4 come through the wrapper. The Compose BOM is 2026.09.00: the November
one needs compileSdk 37.1, which this Mac does not have yet.

## What the owner sets up

**Google sign-in through Credential Manager** (the browser flow works without
any of this):

1. In the Google Cloud project `involets`, APIs & Services → Credentials →
   Create credentials → OAuth client ID → **Android**.
2. Package name `com.airlystudio.involets`.
3. SHA-1 of the key the app is signed with. One client per key:
   - this Mac's debug key: `43:D5:99:49:09:DE:29:82:2E:DB:4A:AA:AA:7F:3B:63:8A:54:27:F4`
   - the upload key: `keytool -list -v -keystore ~/.android-keys/involets-upload.jks -alias involets-upload`
   - Play App Signing's key, from the Play Console once the app exists there
     (App integrity), because that is the key users' copies carry.
4. Nothing to paste back from the Android client. The app sends the **web**
   client's id (the existing "Involets web", `AUTH_GOOGLE_ID`) as the audience:
   build with `-PgoogleWebClientId=<that id>` or
   `INVOLETS_GOOGLE_WEB_CLIENT_ID=<that id>` in the environment.
5. Deploy `convex/` (it gained the `google-id` provider, `convex/lib/googleid.ts`).
   Until the Android client exists the sheet refuses and the app quietly falls
   back to the browser.

**Signing:** release builds use the old app's upload key,
`~/.android-keys/involets-upload.jks` (alias `involets-upload`, password in the
login Keychain item `involets-android-upload`). `build.sh --release` makes the
bundle.

**Play:** the Play Console record is the old app's (`com.airlystudio.involets`,
developer account Airly.io). 1.16.08 (version code 26112412) went to **internal
testing** on 24 November 2026, replacing the old timer app's 1.0.0 there; testers
join at https://play.google.com/apps/internaltest/4701218887485696226 and see the
temporary name "com.airlystudio.involets (unreviewed)" until the store listing and
the data safety form are done and reviewed. Still to do before any wider track: the
listing, data safety (account, email, the records), Play App Signing's SHA-1 added to
Google as above, and debug symbols (Play warns they are missing). Raising the minimum
to Android 10 dropped about 3,600 devices the old app reached.

## Not done yet

- Wiring `scripts/version.mjs` to this folder (the version is read from
  `version.json` at build time; `versionCode` is the build's hour, from
  `build.sh --release`).
- The invoice PDF is set in Inter and Inter Tight with the brand's primary
  colour; the desk's brand faces (Recoleta and the rest) are not fetched yet.
- Adding a payment method is on the desk (they can be removed here).
- Moving a project between spaces, company management (people, roles,
  invitations) and two-factor setup stay on the desk.
- The recurring-draft notification is told by the quarter-hourly job, so it can
  be up to fifteen minutes late; there is no push.
- Promotion of the timer notification to a Live Update was requested but not
  seen on the API 36 emulator image; check on an Android 16 QPR device.
- The "desktop" emulator is a large-screen Android image with a desktop-size
  display, not ChromeOS; try it on a real Chromebook before Play.
- No UI tests (instrumented, on a device). The screenshot tests cover only
  the shell's main lists, a project's page and the sign-in, in light mode;
  Timesheet, Reports, Settings, the forms, dark mode and a company's space are
  not drawn yet, and the timer card is drawn with no week fetched (no running
  clock). They run on the standalone plugin, which is experimental; on AGP
  9.5.0-alpha03 or later they can move to the AGP test suites.
- The references are about 19 MB, nearly all of it the wallpaper behind
  Overview and the sign-in.
- No tabletop (half-folded) layout: nothing here is media, a camera or a call,
  which is what the posture is for.
