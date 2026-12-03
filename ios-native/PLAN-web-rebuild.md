# Plan: the iPhone and iPad app as the web app, natively

**Built 2026-12-03: all phases done** (see HANDOFF.md). Decided with the owner on 2026-12-03, after the TestFlight build of the "desk look" (#332, #333) still felt
wrong: on iPad a white dock floated over system lists, glass back buttons and split views; on iPhone the
screens inside each app were plain iOS. The app is to be the web app (www.involets.com/app), screen for
screen, written in SwiftUI.

## Decisions

| Question | Answer |
| --- | --- |
| What "native" means | SwiftUI code only, no web view, drawn 1:1 in the web app's design: its colours, Inter and Inter Tight, white paper, pill buttons and fields, round icons, its sizes. iOS behaviour stays: swipe back, haptics, the text-size setting, the keyboard, the share sheet, Face ID, widgets, the Live Activity, Siri and Spotlight. |
| iPhone | The web app's phone layout exactly (`phoneShell`): the white pill bar, Home with greeting, compact timer, app grid, Today and Unbilled; each app full screen under the same bar with Back/Home, its title and a running-timer pill. No dock, no tab bar. |
| iPad | The web desk: the menu bar hanging from the top, the wallpaper, the dock, apps in windows. Below 1014 pt wide (portrait, Split View) one window at a time with workspace tabs, as the web does; at 1014 pt and up (landscape) floating windows and the widget columns. |
| Scope | Core apps (Overview, Timesheet, Projects, Clients, Invoices with PDF, Reports, Trash, Search, Settings with Account, spaces and member picker), plus Support, notifications, Brand, Companies, People, Plan, and the desk's widgets on iPad. **No App Store and no add-on apps or games.** |
| Code base | A new UI layer in `ios-native/` on its existing data layer, on its own branch, shipped to TestFlight phase by phase. |
| Type | Inter and Inter Tight bundled (SIL Open Font License, the files in `public/app/fonts`), scaled with the text-size setting. |

## Reference

- The design spec extracted from the web app's code: tokens, every control's size, the phone shell, each
  screen on phone, the tablet rules and motion, with file:line citations. It is summarised in the appendix
  below; the source of truth stays `public/app/skin.css`, `public/app.html` (the `[data-phone]` and tablet
  blocks), `public/app/involets-desktop.jsx` (`phoneShell`, from line ~3237), `public/app/involets-screens.jsx`
  and the design system bundle under `public/_ds/`.
- Captures of the owner's signed-in desk at 390×844 (iPhone), 820×1180 (iPad portrait) and 1180×820 (iPad
  landscape), taken 2026-12-03. Each phase captures the screens it builds again at the same sizes and checks
  the native screen against them.

## What stays from today's ios-native

- `App/Data` and `Shared`: `DeskStore`, `DeskSync` (the shadow and diff, the mass-delete guard, trash before
  every delete), the timer `Client` that follows `background.js`, `InvoicePDF`, `Figures`, `Members`,
  `Reminders`, `Wallpapers`, the sync tests. Nothing about how records are stored or sent changes.
- Sign-in (password and code, Apple, Google, Connect a phone), the keychain, Sentry, App Intents, Spotlight,
  the Live Activity and the widgets' data. Their screens are redrawn.
- Everything under `App/Screens`, `App/Components` (the views), `App/Timer` (the views) and `MainView` is
  replaced.

## No Liquid Glass, and why that means our own controls

iOS 26 and 27 draw `Menu`, `Picker`, `Toggle`, `DatePicker`, alerts, `confirmationDialog`, toolbars, back
buttons, search fields, sheets' grabbers and `TabView` in Liquid Glass, and the iOS 27 SDK ignores
`UIDesignRequiresCompatibility`. The web app has none of that, so the rebuild draws its own: menus that become
action sheets on iPhone, bottom sheets, alerts, pickers, date and time fields, toggles, search fields and the
bar. `ios/App/UI` already has working versions of several (`PaperMenu`, `DateField`, `TimeField`,
`PaperSwitch`, `ConfirmCard`, `.paperSheet()`, `.noEdgeGlass()`); they are the starting point, restyled to the
spec. `NavigationStack` stays for the stack and its swipe back, with the system bar hidden and the web bar
drawn in its place.

## Architecture

```
ios-native/App/
  Design/        tokens (Palette, Ink, Paper, Radius, Shadow, TypeScale, Spacing, Motion), fonts, AppGlyph (Phosphor duotone, from involets-icons.jsx)
  Controls/      PaperButton (primary/secondary/ghost/tinted × sm 32 / md 42 / lg 52, 44 min on phone), IconButton, TimerButton, PillField, SearchField,
                 Segmented, TextTabs, Chip, PaperToggle, Checkbox, Badge, StatusIndicator, ProgressBar, PaperMenu (action sheet on phone),
                 BottomSheet, PaperAlert, Toast, DateField, TimeField, MoneyField, MemberPicker, SpacePicker
  Parts/         Card, KPICard, Alert, EmptyState, AppIcon, Avatar, InvoiceRow, TimeEntryRow, ProjectCard (folder tab), ClientCard, SectionHead, SettingsRow
  Phone/         PhoneBar, PhoneHome, PhoneApp (bar + screen + timer pill), notification and account menus
  Desk/          MenuBar, Dock, DeskWindow (snug and floating), WorkspaceTabs, WidgetColumn, the desk widgets (Timer, Today, Unbilled, Rate)
  Screens/       one folder per app: Overview, Timesheet, Projects, Clients, Invoices, Reports, Trash, Search, Settings, Support, Brand, Notifications
  Data/ Session/ Intents/ (kept)
```

- Every screen is written once and placed by its shell: full screen on iPhone, in a window on iPad. Screens
  read `phone` from the environment, as the web's screens read `usePhone()`, for the same adaptations
  (header without title, rows that wrap, grids of `minmax(150, 1fr)`, Settings as a list).
- Sizes come from the spec in points. Text sizes go through `@ScaledMetric`/`Font.custom(_:size:relativeTo:)`
  so the text-size setting works; controls grow with their text.
- One type per file, folders by feature, `@Observable` models, Swift 6 concurrency, as the project already does.

## Phases (each ends in a TestFlight build the owner tries)

| Phase | Builds | Done when |
| --- | --- | --- |
| 0. Foundation | Tokens, fonts, the Phosphor glyphs as assets, every control and part, a component gallery screen (debug only) and snapshot tests of each control against the spec's sizes | Gallery matches the web's controls side by side at 390 pt |
| 1. iPhone shell | Sign-in card on the wallpaper, PhoneBar with space switcher, bell and avatar menus, Home (greeting, compact timer, grid, Today and Unbilled), the app frame with Back/Home and the timer pill, the timer sheet, toasts | Home and an empty app frame match the captures; timer starts, stops and edits |
| 2. Time | Overview, Timesheet (week strip, Day/Week/Month, member picker, entries, add and edit time) | Both match the captures with the owner's data |
| 3. Work | Projects (grid, filters, tabs, folder-tab cards), project detail (billing, recurring panel, Time/Invoices/Details), Clients and client detail, Trash (from Projects' Recently deleted), move between spaces | Create, edit, archive, delete and restore round-trip with the desk |
| 4. Money | Invoices (segments, client filter, KPIs, rows), invoice detail (the document at 50%/Fit/100%, the menu, PDF and share), New invoice (unbilled time, lines, review), Reports | An invoice made on the phone is identical on the desk and in its PDF |
| 5. Settings | Settings as the web's list and every section: Companies/Company, People, Branding, Invoicing, Time tracking, Wallpaper, Payment, Notifications, Profile, Account (with Delete at the foot), Plan; Search; the notification centre | Every setting the desk has is here and saves |
| 6. Support and Brand | Support (tickets, threads, attachments, inbox), the Brand editor (letterhead, logo, colours, type) | Parity with the desk |
| 7. iPad desk | Menu bar, wallpaper, dock (core apps, Search, Windows, Trash), DeskWindow: one snug window with workspace tabs below 1014 pt, floating and resizable windows above, the widget columns; keyboard shortcuts and pointer hover | Portrait and landscape match the captures; Split View and Stage Manager widths switch layouts by width |
| 8. Outside the app and polish | The home screen widget, lock screen widgets and Live Activity in the web's look; VoiceOver labels, Dynamic Type at the largest sizes, Reduce Motion, haptics, performance | Accessibility pass and a release-quality TestFlight |

## How each phase is checked

- Headless first (the owner's testing rule): snapshot tests of controls and screens at 390 pt and 820 pt with
  fixed data, compared against the web captures; the existing sync tests keep passing.
- The owner tries each TestFlight build; nothing is uploaded without asking.
- Screens are captured from the simulator with a debug-only sample-data mode (added in phase 0, never in a
  release build), since the simulator has no account.

## Open points to settle as they come up

- **Search on iPhone.** The web app has no way to open Search on a phone; the plan keeps today's magnifier in
  the pill bar unless the owner prefers the web's behaviour.
- **Trash on iPhone** is reached only from Projects ("Recently deleted"), as on the web.
- **Add-ons already installed** on the desk do not appear in the app; Home shows only the core apps, Brand and
  Support.
- **Android** (`android-native/`) is not part of this plan.

## Appendix: the spec in brief

- **Palette**: yellow `#FDCA41`, green `#1DCB78`, grey-1 `#EDF1F3`, grey-2 `#DDE1E3`, white, black, the one blue
  `#B0E1F5`; red `#E5372B` only for overdue and destructive (its ink ≈ `#A0261E`). Brand colours are fills; words
  on them are black.
- **Text**: black; secondary ≈ `#474747`; muted ≈ `#616161`. App screens stand on grey-1.
- **Radii**: every control a pill; 10 menus and inner panels; 14 cards and textareas; 18 windows, sheets, dock;
  22 Home's cards.
- **Type**: Inter (words) and Inter Tight (titles, figures), weights 400 and 500 only. Page title 26, section
  17, item 15, body 14, supporting 13, micro 11/12; figures 20/24/32, timer 34. On phone a screen title is 17
  and inputs are 16.
- **Controls**: buttons 32/42/52 (44 minimum on phone), black primary, white secondary with a 1 px edge;
  fields 36/44/52 white pills; segmented track a white pill with a black selected segment; toggle 44×26.
- **Phone bar**: 56 tall, 12 from the sides, safe area + 8 from the top, white, round, the bar shadow; content
  starts at safe area + 76.
- **Home**: date 13 Medium, greeting Inter Tight 28; timer card white, radius 22, TimerButton 56; grid of 4
  columns, icons 58 round, labels 12 Medium on white pills; Today and Unbilled cards.
- **Menus on phone** are action sheets 8 from the sides above the bottom; menus from the bar hang full width
  under it. Dialogs on phone are bottom sheets, radius 18 on top.
- **Motion**: 90/140/220/340/420 ms; standard easing `cubic-bezier(.22,.61,.36,1)`; sheets rise 16 pt and
  scale from .985 over 340 ms; no animation when an app opens on phone.
