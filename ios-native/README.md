# Involets for iPhone and iPad (native)

A from-scratch rebuild of the iPhone and iPad app, started on 2026-11-23 because
the earlier one (`ios/`) did not feel like a native app. Everything you see is the
system's own: the tab bar and the iPad sidebar, navigation, lists, forms, menus,
swipe actions, sheets, search, Liquid Glass, SF Symbols, light only (dark mode was removed in December 2026: `UIUserInterfaceStyle` is `Light` in both Info.plists). What is
Involets' own: the colours (the one blue `#B0E1F5`, the yellow and green, red only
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
| Today | The one screen on the wallpaper: greeting, notices (read-only company, overdue invoices, recurring drafts waiting), the timer card, Unbilled / Outstanding / Overdue / Paid this month, today's entries, and on iPhone tiles for Clients, Reports, Trash and Settings |
| Timesheet | The week as a strip of days with totals, the day's entries; swipe to delete, start or stop; press and hold for the menu; tap to edit |
| Projects | Grouped by client, active or archived, searchable; a project's figures, Start, New invoice, its recurring schedule (Pause, Resume, Create the ones I missed), its time and invoices; the edit form with colour, billing and owner |
| Clients | Active or archived, No client at the end; a client's figures, contact links, projects and invoices; the edit form with logo, contact details and currency, Delete client at its foot |
| Invoices | Outstanding and overdue, filters for status and client (remembered per space), swipe to mark sent or paid; an invoice's page with dates, lines (edit, add, swipe to delete on a draft), tax and total, contact person, notes, and its PDF previewed with Quick Look and shared with the share sheet; New invoice from unbilled time or an amount |
| Reports | Week, month, quarter or year; tracked and invoiced; a Swift Charts bar chart; by project or by client |
| Trash | Put back or delete for good, Empty |
| Search | The tab bar's search tab: projects, clients, invoices and time |
| Settings | Profile (name, photo), Sign-in and security (password, where you are signed in), the space's details, invoicing (numbering, terms, currency, tax, footer) and payment, Wallpaper, Notifications (reminders on the device, the recurring email), links to the desk for Branding, Companies, Plan, People and Support, Sign out, and Delete your account last |

On iPhone the tab bar holds Today, Timesheet, Projects, Invoices and Search; any more
and iOS adds a More tab. On iPad all of them are in the sidebar, with the space
switcher at its head, and Projects, Clients and Invoices show list beside detail.

The running timer sits above the tab bar (the bottom accessory) everywhere.
Outside the app: home screen and lock screen widgets, the Live Activity and Dynamic
Island with Stop, a Control Center control (also for the Action button), Siri and
Shortcuts (Start timer on a project, Stop, Time today), and Spotlight for projects,
clients and invoices.

## Standing on the wallpaper

Today is the one screen on the wallpaper, and every picture differs, so the app
measures the one on screen (`WallTone` in `App/Data/Wallpapers.swift`): how light
its top, middle and foot are where the phone or tablet shows them, counting the
darker quarter of each band so busy grass counts. From that it lays a veil
over the picture (`WallpaperBackground`): paper, most at
the foot, so the timer strip and the tab bar settle on one look with clear
glyphs; a pale picture gets none. The cards are Liquid Glass frosted to match
(`.paperGlass()`), their buttons plain filled ones (no glass in glass), and words
straight on the picture carry a soft halo (`.onWallpaper()`). Clients, Reports,
Trash and Settings are the desk's icons standing on the wallpaper, as a home
screen shows apps, on iPhone and iPad alike; the avatar has no glass circle.
A new wallpaper needs nothing extra: it is measured when it is first shown.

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

- The iPad layout is built (sidebar, list beside detail) but has not been driven in
  a simulator yet.
- No UI tests yet (`ios/UITests` drove the old shell).
- `scripts/version.mjs` still writes the number into `ios/project.yml` only; once
  this app replaces the old one, point it here (or at both).
- Brand editing, Support, companies and people stay on the desk, as before.
