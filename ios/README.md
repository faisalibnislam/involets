# Involets for iPhone and iPad

The desk's core, native, on a phone and a tablet. Rebuilt in November 2026 as a
smaller app than the 1.14 one it replaced: a fixed grid of eight apps on the
wallpaper, each opening full screen under its own bar, with nothing on the home
screen that moves, pages or rearranges.

Bundle ID `com.airlystudio.involets` (widget `com.airlystudio.involets.widgets`),
the App Store Connect record's, which owns the name Involets and the TestFlight
testers; everything else follows the `app.involets` root: App Group
`group.app.involets`, keychain group `app.involets.shared`, team `7K32QQ2FX8`,
automatic signing, iOS 26. A device that had the build before the rebuild
starts signed out with this one (new App Group and keychain group).

## What it does

The home screen: the space switcher, the account menu (Account, Open the desk,
Sign out), a greeting, the timer card (Start, Stop, Add time) and the apps.

| App | What it holds | On a wide screen |
| --- | --- | --- |
| Overview | Overdue and waiting-draft notices, This week, Paid this month, Ready to invoice, Outstanding, recent activity | Four figures in a row |
| Timesheet | The week, a day's entries, Start and Stop on each, the entry editor | The week beside the day |
| Projects | Cards in the project's folder colour; a project's figures, time, invoices and recurring schedule; New and Edit | Time beside invoices |
| Clients | The four figures, billing bars, No client; a client's page, Archive, Edit with logo, phone, website, currency | Cards in columns |
| Invoices | Status chips, client filter, an invoice's page (dates, lines, notes, contact person while a draft), sent and paid and their undo, roll back, delete, New invoice, Share PDF | The list beside the open invoice |
| Reports | Week, month, quarter or year; tracked and invoiced; bars; by project or by client | Summary beside the split |
| Trash | Put back, delete for good, empty | — |
| Account | Name and photo, email and two-factor status, the wallpaper, a new password, where you are signed in, reminders, links to the desk's other settings, sign out, and Delete your account last on the page | — |

Search, Brand, Support and every other part of Settings stay on the desk; Account
links to them. Outside the app: a Live Activity with Stop while a timer runs, a
home screen widget with today's total and one button, and local reminders.

**In a company's space** Projects, Clients, Invoices and Reports share one member
picker (`App/Data/Members.swift`, kept per company in `involet.member.v1`, you
until somebody picks), with the desk's rules for whose work is whose. Overview
and the home screen stay the whole company's; the Timesheet is the timer's view,
which is your own time. A company whose owner's plan has ended shows a read-only
notice and offers nothing that would write.

**Deleting the account** is in Account, last on the page: the address typed back,
and a code first on a two-factor account (`account:deleteAccount`). A connected
device (signed in with a desk's code) is refused there by the server.

**Offline**, the timer keeps working (Start and Stop are kept with their moment
and sent in order later) and everything else is read from the last load.

## Where the code is

| Folder | What it holds |
| --- | --- |
| `App/Shell` | `Router` (the open app, its page stack, the sheet and the question over everything), the home screen, `AppScreen` and its bar, `Menus` (the same list on "⋯" and on a press and hold). |
| `App/Session` | `SessionModel` (signed out, code, ready), the sign-in screen and the QR scanner. |
| `App/Timer` | `TimerModel` over `Shared/Client.swift`, the timer card, the entry editor. |
| `App/Data` | `DeskStore` (`desk:load` and `desk:save`), `DeskSync` (the diff and the guard), rows, figures, the 20 folder tints, `InvoicePDF`, `Members`, `Reminders`. |
| `App/Apps` | One file per app. |
| `App/UI` | The paper controls and the floating layer they draw on. |
| `Shared` | The client, the keychain and App Group vault, the snapshot, the Live Activity and its intents, the theme. Compiled into the app and the widget. |
| `Widgets` | The home screen widget and the Live Activity's views. |
| `Tests`, `UITests` | The sync rules without a server; the shell driven in a simulator. |

## The records

`DeskStore` reads and writes exactly as the desk does: `desk:load`, then
`desk:save` with only the rows that changed and the ids removed, measured
against a shadow of what the server last sent. A table that would be emptied
(three rows or more) is never sent; a trash item is filed before every delete,
in the desk's own shape; a deleted project stays a row and its id goes on
`desk:state`'s deleted list. A refusal from the server (`mass-delete`,
`team-inactive`) reloads the server's copy. A recurring schedule is changed only
through `recurring:*`. A change to how the desk stores a record means the same
change here.

## The timer is not background.js

The Mac app runs `extension/background.js` in a hidden web view. A phone cannot:
the widget and the Live Activity's Stop run in their own processes, often while
the app is not running, and neither can host a web view. So the client is native
(`Shared/Client.swift`) and follows `background.js` rule for rule:

- the same API: `/api/extension`, `/api/timer/start|stop`, `/api/entries`,
  `/api/session?action=register`, and Convex Auth's `auth:signIn` for the
  password, the device code, Google, Apple and the refresh token;
- **a refresh token is spent once**, so only one renewal runs at a time across
  the app, the widget and the intents (an `flock` in the App Group), and whoever
  waited reads the session again before trying;
- **only a refused renewal ends a sign-in**, never a network that is down;
- Start and Stop with no connection are kept with their moment and sent in order;
- Start while another timer runs switches: the server's 409 is answered with a
  stop at the same moment, then the start;
- a company the person has left falls back to their personal space.

The session is in the keychain (`$(AppIdentifierPrefix)app.involets.shared`,
readable after first unlock so Stop works on the lock screen); the snapshot,
the space and the waiting acts are in `group.app.involets`.

## Signing in

- **Sign in with Apple**: the identity token is checked against Apple's keys
  (`convex/lib/apple.ts`). The server accepts both client IDs,
  `app.involets.Involets` and the old `com.airlystudio.involets`
  (`APPLE_CLIENTS`), and revokes Apple's token with the client it came from.
- **Email and password**, then the six-digit code when the account asks for one.
- **Continue with Google** through `ASWebAuthenticationSession`, back to
  `involets://auth?code=…`.
- **Connect from your desk**: Settings → Time tracking shows
  `involets://connect?code=…`; the app scans it, or the Camera opens the app
  with it, and the app asks before connecting.

Creating an account and resetting a password stay on the site, where the
confirmation email is.

## The look

Light only, the desk's paper: white cards on `#F7F9FA`, pills, Inter and Inter
Tight from `public/app/fonts`, Lucide glyphs as template images, the one blue.
**No system Liquid Glass**: iOS 26 draws its menus, pickers, switches, alerts,
tab bars and split views in glass, and `UIDesignRequiresCompatibility` is
ignored once the app is built with the iOS 27 SDK. So the app uses its own
controls (`App/UI/Controls.swift`, `App/UI/Floating.swift`: `PaperMenu`,
`MoreButton`, `.holdMenu`, `DateField`, `TimeField`, `PaperSwitch`,
`ConfirmCard` through `router.confirm`, `.paperSheet()` on every sheet,
`.noEdgeGlass()` on scroll views), and its own bar instead of a navigation bar.
Never a system `Menu`, `DatePicker`, `Toggle`, `alert`, `contextMenu`,
`TabView` or `NavigationSplitView`. The share sheet and the notification
permission prompt are the system's and stay as they are.

The PDF (`App/Data/InvoicePDF.swift`) follows the desk's exporter and is set in
the brand's heading and body faces (Recoleta and Public Sans by default),
fetched once from the site and Fontsource and kept in Caches; Inter when a face
cannot be had. Check it with `qlmanage -t -s 1200 -o <dir> <file>.pdf`.

`scripts/assets.mjs` writes `Assets.xcassets` (glyphs and the app icon);
`scripts/resources.sh` copies the fonts, the five wallpapers and the avatars into the
bundle at build time.

## The wallpaper

Account → Wallpaper offers the desk's five (`WALLPAPERS` in
`public/app/involets-desktop.jsx`), each in its 4K cut, bundled (about 5 MB
together, copied as they are). The choice is the desk's own `paper` in
`desk:state`, written one key at a time (`DeskStore.patchState`), so a pick here
changes the desk and the desk's pick shows here at the next refresh. The device
keeps the last one it knew (`involet.wallpaper.v1`) for the sign-in screen and
a start with no connection. Your own photos are not offered, as on the desk.
Adding a wallpaper is its cut in `resources.sh`, a line in
`App/Shell/Wallpapers.swift` and its line on the desk.

## Building and testing

```bash
ios/build.sh
```

Generates `Involets.xcodeproj` from `project.yml` (XcodeGen; edit the YAML,
never the project) and builds for the simulator. Debug builds talk to the dev
server on `http://localhost:4321`, so run it and `npx convex dev` first.

```bash
xcodebuild -project ios/Involets.xcodeproj -scheme Involets -destination 'platform=iOS Simulator,name=<a simulator>' test
```

Runs the sync tests and the UI tests. The UI tests use whatever the simulator
is signed in to and change nothing on it; signed out, they check the sign-in
screen and skip the rest.

```bash
ios/build.sh --archive
ios/build.sh --export
ios/build.sh --upload
```

A signed Release archive, the `.ipa`, or the upload to App Store Connect for
TestFlight. Uploading is a release: ask first, every time.

- Live Activity and widget buttons work in the simulator; read what ran with
  `xcrun simctl spawn booted log show --last 1m | grep "Starting to run action"`.
- A connect link opens without a camera:
  `xcrun simctl openurl booted "involets://connect?code=…"`.
- On a local backend the sign-up and reset codes are printed in the
  `npx convex dev` log (`convex/auth.ts`), which is how a throwaway account is
  made to test deleting one.
