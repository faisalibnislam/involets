# Involets for iPhone and iPad (native)

> **December 2026: the UI is now the web app in SwiftUI.** See `PLAN-web-rebuild.md` and CLAUDE.md for the design system, the rules (no Liquid Glass, no system-drawn controls) and the debug sample mode (`IV_SAMPLE=1`, `IV_OPEN=<app>`, `IV_PUSH=<route>`). Parts of this README below describe the earlier native UI.

A from-scratch rebuild of the iPhone and iPad app, started on 2026-11-23 because
the earlier one (`ios/`) did not feel like a native app. Inside each app everything
is the system's own: navigation, lists, forms, menus, swipe actions, sheets,
search, SF Symbols, light only (dark mode was removed in December 2026: `UIUserInterfaceStyle` is `Light` in both Info.plists). The frame is
the desk's own since December 2026 (see "Home and the dock"). Also Involets' own: the colours (the one blue `#B0E1F5`, the yellow and green, red only
for overdue and destructive), the desk's drawn app tiles, the project colours, the
wordmark and the five wallpapers.

`ios/` stays exactly as it was, so the owner can go back to it. Both use the App
Store Connect record's bundle IDs (`com.airlystudio.involets`, widgets
`.widgets`), App Group `group.app.involets` and keychain group
`app.involets.shared`: whichever one is installed keeps the sign-in, and a build of
either replaces the other in TestFlight.

## What it does

| Where | What |
| --- | --- |
| Home | The one screen on the wallpaper: the pill bar (space, Search, account), the date and greeting, the timer card, and the eight apps as round icons (Invoices shows its overdue count) |
| Overview | Notices (read-only company, overdue invoices, recurring drafts waiting), Unbilled / Outstanding / Overdue / Paid this month, today's entries |
| Timesheet | The week as a strip of days with totals, the day's entries; swipe to delete, start or stop; press and hold for the menu; tap to edit |
| Projects | Grouped by client, active or archived, searchable; a project's figures, Start, New invoice, its recurring schedule (Pause, Resume, Create the ones I missed), its time and invoices; the edit form with colour, billing and owner |
| Clients | Active or archived, No client at the end; a client's figures, contact links, projects and invoices; the edit form with logo, contact details and currency, Delete client at its foot |
| Invoices | Outstanding and overdue, filters for status and client (remembered per space), swipe to mark sent or paid; an invoice's page with dates, lines (edit, add, swipe to delete on a draft), tax and total, contact person, notes, and its PDF previewed with Quick Look and shared with the share sheet; New invoice from unbilled time or an amount |
| Reports | Week, month, quarter or year; tracked and invoiced; a Swift Charts bar chart; by project or by client |
| Trash | Put back or delete for good, Empty |
| Search | From the magnifier in Home's pill bar: projects, clients, invoices and time |
| Settings | Profile (name, photo), Sign-in and security (password, where you are signed in), the space's details, invoicing (numbering, terms, currency, tax, footer) and payment, Wallpaper, Notifications (reminders on the device, the recurring email), links to the desk for Branding, Companies, Plan, People and Support, Sign out, and Delete your account last |

On iPad every screen has the dock (Home, Timesheet, Projects, Invoices). On iPhone
there is no dock: every app opens from Home, and each app's first screen has Home at
its top left. On iPad Projects, Clients and Invoices show list beside detail.

Inside an app, while the timer runs, a white pill at the bottom shows it with Stop.
Outside the app: home screen and lock screen widgets, the Live Activity and Dynamic
Island with Stop, a Control Center control (also for the Action button), Siri and
Shortcuts (Start timer on a project, Stop, Time today), and Spotlight for projects,
clients and invoices.

## Home and the dock

The owner's design (December 2026), after the system's Liquid Glass tab bar and
frosted cards looked out of place beside the desk. Home (`TodayView`) is the
wallpaper as it is, with no wash over it; the desk's white pill bar; the date and
greeting with a soft halo (`.onWallpaper()`); the timer card; and the apps as round
icons (`RoundIcon`) with their names on small white pills. The dock (`Dock` in
`MainView.swift`) is the desk's: solid white, 18-point corners, a hairline and a
light shadow, round icons with labels. Every white surface uses `.paperCard()`.
Because the dock covers the bottom of the screen, search fields sit at the top
(`.navigationBarDrawer`). `WallTone` still measures the picture, though nothing
lays a veil from it now.

## How it is put together

| Folder | What |
| --- | --- |
| `App/Data` | Carried over from `ios/` unchanged in what they do: `DeskStore` (desk:load and desk:save, the shadow and diff, the mass-delete guard, trash before every delete), `DeskSync`, the rows, `Figures` (money, dates, the twenty project colours, now with a swatch), `Members`, `Reminders`, `InvoicePDF`, `Wallpapers`. New: `saveBusiness`, `setMailRecurring`, `account()`. |
| `App/Session`, `App/Timer` | `SessionModel` and `TimerModel` from `ios/`; the sign-in, code and scanner screens and every timer view are new. |
| `App/Screens` | One file per section, plus `MainView` (the tab view). |
| `App/Components` | `Brand` (tiles, badges, wallpaper background, pictures), `Navigator` (tabs, selections, deep links). |
| `App/Intents` | App Shortcuts and Spotlight. |
| `Shared` | Compiled into the app and the widgets: the client, the vault, the snapshot, the Live Activity, the intents, the theme (adaptive brand colours). |
| `Widgets` | Widgets, the Live Activity and the control. |
| `Tests` | The sync rules and the wallpapers, carried over (Swift Testing). |

The sync rules and the timer client are the earlier app's: a change to how the desk
stores a record still means the same change in `DeskStore.swift`, and the timer
still follows `extension/background.js` through `Shared/Client.swift`.

## Building and testing

```bash
ios-native/build.sh
```

Generates `Involets.xcodeproj` from `project.yml` (XcodeGen) and builds for the
simulator. Debug builds talk to the dev server on `localhost:4321`; run it and the
local backend first. On this Mac the Convex CLI needs a temp folder without spaces:

```bash
TMPDIR=/private/tmp/claude-501/convex-tmp CONVEX_AGENT_MODE=anonymous npx convex dev --typecheck=disable
```

```bash
xcodebuild -project ios-native/Involets.xcodeproj -scheme Involets -destination 'platform=iOS Simulator,name=<a simulator>' test
```

`ios-native/build.sh --archive`, `--export` and `--upload` work as in `ios/`.
Uploading is a release: ask first, every time.

## Not done yet

- The iPad layout is built (Home, list beside detail) but has not been driven in
  a simulator yet.
- No UI tests yet (`ios/UITests` drove the old shell).
- `scripts/version.mjs` still writes the number into `ios/project.yml` only; once
  this app replaces the old one, point it here (or at both).
- Brand editing, Support, companies and people stay on the desk, as before.
