# Involets — project notes

> **Handoff:** read [HANDOFF.md](HANDOFF.md) first. After every change, update its Current state, Next steps and Change log, and commit it.

This project is built and maintained in **Claude Code** from here on. Treat the repository as
the source of truth and keep changes reviewable: small commits, no bulk reformatting, no
rewriting of files you were not asked to touch.

## What this is

Involets is invoicing and time tracking for freelancers and small companies, drawn as a **desktop environment**:
wallpaper, menu bar, dock, widgets, draggable windows. Every screen opens in a window. There is
a signed-out landing desk, a live desk, a staff console and an in-app App Store of add-on apps.

The desk lives at **`/app`** (`public/app.html`). **`/`** is a static marketing site — home,
features, pricing and a help centre — built from `site/` (see "The marketing site" below).

**Who operates it.** Involets is operated by **Space Cherries LLC**, 5242 Elbetee Lane, Alexandria,
VA 22312, USA (www.spacecherries.com), since November 2026. The privacy policy and terms name it (with the
address, and Virginia law in the terms), every email ends with it (`OPERATOR` in `api/_lib/email.js`), and
the copyright line is "© <year> Space Cherries LLC" (site footer, `APP_COPYRIGHT`, the Mac apps'
`NSHumanReadableCopyright`). The site footer and About screens name the company without the address. The
store seller names and the `com.airlystudio.*` bundle IDs are unchanged on purpose.

## Entry points

| File | What it is |
| --- | --- |
| `Involets App.dc.html` | The product. Landing desk (signed out), auth, live desk, mobile. |
| `Involets Admin.dc.html` | The staff console (dark scope). |
| `/privacy`, `/terms`, `/support`, `/extension`, `/mac` | Static HTML generated from `site/legal.mjs` since October 2026 (they were DCs, and crawlers saw empty pages). The privacy and terms text, and the support FAQ, are still written once in `app/involets-pages.8.jsx` (the desk shows them too) and read out of it at build time. `app/involets-ext.jsx` still draws the popup inside the real extension. |

Each `.dc.html` is a Design Component: a template, a logic class, and a `data-props` JSON block.
It opens directly in a browser. The design system is bound at
`_ds/involet-design-system-8d248931-c2e9-49d0-b437-b8acca6e310d/` and loaded in every DC's
`<helmet>`; compose with its components (`window.DaylineDesignSystem_8d2489`) rather than
restyling raw HTML, and style against its tokens (`var(--*)`), never raw hex.

## Where the code lives

| File | What it holds |
| --- | --- |
| `app/involets-store.jsx` | `window.IV` — the working store: every write to the data, and the derived figures. |
| `app/involets-chrome.jsx` | `window.IVC` — desktop chrome: window frames, menus, the timer panel, the Z map. |
| `app/involets-currency.jsx` | `window.IVCUR` — every ISO 4217 code and the picker. |
| `app/involets-screens.jsx` | The seven core screens, the shell they share, and Settings. Publishes into `window.IVS`. |
| `app/involets-icons.jsx` | `window.IVICONS` (the drawn app icons) and `window.IVAV` (the sixteen avatars). |
| `app/involets-boot.jsx` | `window.IVBOOT` and `window.IVDELIGHT`. |
| `app/involets-games.jsx` | `window.IVGAMES` — the three games in the store. |
| `app/involets-widgets.jsx` | `window.IVWIDGETS` — the widget gallery. |
| `app/involets-payments.jsx` | `window.IVPAY` — how a client is told to pay. |
| `app/involets-addons.jsx`, `app/involets-addons2.jsx` | The App Store apps in two waves, and `window.IVADD` (the joined catalog). |
| `app/involets-appstore.jsx` | `window.IVSTORE` — the store's two screens. |
| `app/involets-brand.jsx` | Brand and appearance. |
| `app/involets-admin.jsx` | `window.IVADMIN` — the staff console. |
| `app/involets-desktop.jsx` | `window.IVS.Desktop` — the window manager and the desk. |
| `app/involets-adminpage.jsx` | `window.IVADMINPAGE` — the console as its own page. |
| `app/involets-accounts.js` | `window.IVACC` (accounts, email verification, the 2FA record) and `window.IVMAIL` (the outbox — also the user's inbox preview). |
| `app/involets-support-store.js` | `window.IVSUP` — support tickets: threads, statuses, notes, per-side unread marks. |
| `app/involets-support.jsx` | `window.IVSUPUI` — the Support app on the desk, the console's queue and thread, and the console bell. |
| `app/involets-2fa.jsx` | `window.IV2FA` — real TOTP (base32 + HMAC-SHA1 via Web Crypto), enrolment, recovery codes, and the gate. |
| `app/involets-team.jsx` | `window.IVTEAM` — companies on the desk: the menu-bar space switcher, Settings → Plan (`PlanSettings`), the company's head, people and "create another" under Settings → Company (`CompanyHead`, `CompanyExtras`), the project owner picker and badges. |
| `app/involets-workbench.jsx` | `window.IVWB` — the console's app workbench (see below). |
| `app/involets-appbuild.jsx` | `window.IVBUILD` — the Add-new-app workflow: the prompt, the build plan, the generation progress, the status vocabulary, the publish confirmation and the version history. |
| `app/involets-auth.jsx` | Landing desk, marketing bands, login/sign-up/reset, landing widgets. |
| `app/involets-store-meta.js` | `window.IVMETA` — the store's editable layer (see below). |
| `app/data.9.js` | `window.IV` — the data layer and its seed: 8 projects across 5 clients, 23 entries over two working weeks. Deliberately small and dense; see the note at the top of the file before adding records. |
| `app/involets-pages.8.jsx`, `app/involets-mobile.jsx` | Static pages; the OLD phone build, reached now only when the `platform` tweak asks for `mobile` (see "Phones and tablets"). |

## The backend

Convex, since the move from Supabase in September 2026 (`supabase/migrations/` is kept as the
history of that database and nothing reads it). The desk still sees only `window.IVDB`; what is
behind it:

| File | What it holds |
| --- | --- |
| `convex/schema.ts` | Every table. The app's own ids (`p101`, `e12`, `t…`) stay as an `id` field indexed with the owner — the desk never sees Convex's `_id`. Profiles live on Convex Auth's `users` table. |
| `convex/auth.ts` | Convex Auth: `password` (bcrypt, which is what Supabase stored, so moved accounts kept their passwords; confirmation and reset by an 8-digit code through Resend) and `device` (the Mac app and the extension spend a one-time code from `convex/devices.ts`). Sessions last a year and end after 90 days unused — the default 30-day limit would sign the Mac out monthly. |
| `convex/lib/access.ts` | The check every public function makes first: the session must still exist, and on a 2FA account it must have passed a code or been judged trustworthy. A function that skips it is readable by anybody signed in. |
| `convex/desk.ts` | `load` — a LIVE query of everything the desk draws; `save` — only the rows that changed and the ids deleted. |
| `convex/twofa.ts`, `convex/sessions.ts`, `convex/account.ts` | Two-factor (the secret never leaves the server), the device list and the unusual-sign-in rule, password and email changes. |
| `convex/timer.ts` | The timer, entries and week snapshot behind `/api/timer*`, `/api/entries`, `/api/extension`. |
| `convex/support.ts`, `convex/mail.ts`, `convex/admin.ts` | Tickets, the outbox (sent by the server, never a free relay), the staff console. |
| `convex/teams.ts`, `convex/billing.ts` | Companies: membership, invitations, roles, the 30-person limit; and the Company plan as Stripe reports it (see "Companies and the Company plan"). |
| `convex/migrate.ts`, `scripts/move-from-supabase.mjs` | The one-off move, idempotent on Supabase's ids. |
| `api/_lib/convex.js` | The endpoints under `/api` call Convex with the CALLER's token; only four server jobs (a sign-in's country, a Stripe event, an emailed reply, a signed-out support message) go through `server:call` with `SERVER_SECRET`, which opens those four and nothing else (`convex/server.ts`). The deploy key is not in Vercel: GitHub deploys `convex/` (`.github/workflows/convex.yml`, secret `CONVEX_DEPLOY_KEY`). |

**The save guard (October 2026).** `desk:save` is the desk's store minus what the server last sent it, so a
store that empties by mistake would remove everything. On 4 October 2026 a production account lost every
project, invoice and entry this way or similar, with nothing in the trash. Three defences now:

- `mirror()` in `involets-backend.js` never sends a save that removes every row of a table (3 or more); it puts
  back the server's copy instead.
- `guard()` in `convex/desk.ts` refuses a save (code `mass-delete`) whose removals are not COVERED by a trash
  item (stored, or arriving in the same save) beyond what one act makes: 2 projects, 2 clients, 10 invoices,
  60 entries; or that would take a table's last rows with nothing in the trash for them. The desk answers by
  re-applying the server's copy.
- Every row `desk:save` removes is copied whole to `graveyard` first (who, which table, when) and kept 30 days
  (`desk:clearGraveyard`, daily). To restore: `npx convex data graveyard --prod --format jsonl`, take the `row`
  of each wanted document, and `npx convex import --table <table> --append` them back.
- Since October 2026 the graveyard also keeps the version a row had before an overwrite (`kind:
  "replaced"`, at most one per row every ten minutes), entries deleted through the extension and the Mac
  app, and removed recurring schedules (`convex/lib/graveyard.ts`, `bury` and `keepBefore`). A new path
  that deletes or replaces a person's record goes through one of those two.

Never test by emptying the live store in a signed-in tab: the desk autosaves it.

**Every public function starts with `requireTrusted`, `requireUser` or `requireStaff`** — that is
what the row policies were. Only the rows a function returns leave the server.

**Numbered files are history.** Only the file a DC actually imports is live — today
`involets-app.113.jsx` and `data.9.js`. The unreferenced lower-numbered copies were deleted on
18 September 2026 (159 files: `involets-app.27…112`, every `involets-landing.*` and
`involets-marketing.*`, `data.7`, `data.8`, `store.js`, `store.1.js`, `involets-admin-page.1.jsx`
and `app/src/`). `app/` now holds only live modules — keep it that way: bumping a filename to
force a reload is the old way, and it is what produced the pile.

In Claude Code, edit in place and leave the filename alone; if a rename is needed, update every
`from=`/`src=` reference in the DC files in the same change.

**The modules are compiled ahead of time (October 2026).** `app.html` and `admin.html` import
`app/dist/<name>.js`, never the `.jsx`: `scripts/build-app.mjs` (run by `vercel-build`) compiles
every `public/app/*.jsx` there with esbuild, the same classic `React.createElement` transform Babel
did, so the browser no longer downloads Babel standalone or compiles two megabytes of JSX on every
load. Locally `scripts/dev-server.mjs` compiles each one on request, unminified and uncached, so
you still edit the `.jsx` and open a new tab. `public/app/dist/` is not committed. A new module is
a new `.jsx` in `public/app` and an `x-import` naming `./app/dist/<name>.js`. The same script puts
React (`app/vendor/`, checked against the integrity hashes in `support.js`) and the design system's
Lucide icons (`app/lucide/<version>/`, which `_ds_bundle.js` asks for) beside them, so nothing on
the desk's first paint comes from unpkg; the dev server serves both straight from `node_modules`. Since
October 2026 the Convex client, `qrcode-generator`, `pdf-lib` and fontkit are there too (`LIBS`, exact
versions in `package.json` and in the file names, which the build checks); only the invoice PDF's
Fontsource faces still come from jsDelivr.

**Errors go to Sentry (December 2026).** The owner's Sentry organization `faisal-islam` (US region), one
project per part: `involets-web`, `involets-api`, `involets-mac`, `involets-ios`, `involets-android`,
`involets-convex`. A part whose DSN is empty sends nothing:

- **Browser** (the desk, the console, `connect.html`, every site page): `scripts/sentry-browser.mjs`, bundled
  with `@sentry/browser` by `build-app.mjs` into `/app/dist/sentry.js` (dist, because `/app/vendor/` is cached
  for a year), with `SENTRY_DSN_BROWSER` from Vercel's environment written in at build time. Without it the
  file is 56 bytes and defines a `window.IVSentry` that does nothing. The desk calls `IVSentry.user(id)` on
  signing in and `user(null)` on signing out (`involets-backend.js`).
- **API** (`/api/*`): `api/_lib/sentry.js`, `SENTRY_DSN_API`. Every handler is `withSentry(handler, name)`,
  and `fail()` in `api/_lib/convex.js` reports a 500 (never a 4xx, which is the caller's).
- **Apps**: `CrashReports.swift` (Mac, iPhone and iPad; the iPhone's widget extension has no Sentry) and
  `CrashReports.kt` (Android), each with its DSN as a constant in that file (DSNs only send, so they may be
  committed). They reach people with the next release.
- **Convex**: no code. The production deployment's Sentry integration (Settings → Integrations,
  Exception Reporting) with `involets-convex`'s DSN.

What a report may carry, everywhere: the error, its stack, the path (never a query or hash), the browser or
device, the release (`involets@<version>`) and the account's opaque id (the apps read it from the token's
`sub`). Never an email, a name, an IP address, a token, a body, what was typed, a screenshot or a replay:
`sendDefaultPii` is off and every `beforeSend` keeps only the user's id. The privacy policy says so (Who else
handles your data); keep it true if a report starts carrying more. In each Sentry project, turn on "Prevent
Storing of IP Addresses" as well. The CSP allows `*.ingest.sentry.io` (and the US and EU hosts).

**A Content Security Policy, report-only for now (October 2026).** `vercel.json` sends
`Content-Security-Policy-Report-Only` on every page, and browsers post what it would block to
`/api/csp-report` (rewritten to `api/config.js?report=csp`, so it costs no function), one `[csp]` line each
in Vercel's runtime logs; `scripts/dev-server.mjs` sends the same policy locally. A new outside address
the desk talks to (a script, a font host, an API) goes into that policy in the same change. It allows
`'unsafe-eval'` because `support.js` compiles templates with `new Function`, and inline scripts because
every page has them. Once the logs are clean, rename the header to `Content-Security-Policy`. HSTS is
explicit there too: `max-age=63072000; includeSubDomains; preload` since December 2026, and involets.com is
submitted to the browsers' HSTS preload list (hstspreload.org), so a browser never asks for `http://involets.com`
and Vercel's two redirects (to https, then to www) become one. Every subdomain must therefore serve HTTPS;
coming off the list takes months, so do not drop `preload` or `includeSubDomains` casually.

**`public/support.js` (the DC runtime) carries local patches,** each marked "Involets patch": the
helmet manager no longer runs the helmet's scripts a second time, and React is loaded from
`app/vendor/`. Keep them if the runtime is ever replaced.

## The Mac app

`macos/` is the menu bar app, and the split inside it is what to understand
before changing anything: **the panel is native Swift; everything behind the
panel is the extension's own `background.js`**, carried into the bundle
unmodified and run in a web view nobody sees, with Swift standing where
`chrome.*` was (`Resources/chrome-shim.js`). One description of what
"running" means, in the same file the browser uses.

`Model.swift` is the whole of that boundary — it sends the very messages
`popup.js` sends. `PanelView.swift` draws the panel, and since October 2026 it
draws it exactly as the extension's popup is drawn (head with the wordmark and
the account, day row, week, rows, footer): white paper, pills, Inter, Lucide
icons, light only, no materials or Liquid Glass. `Theme.swift` holds a short,
deliberate copy of the skin's colours, the faces, `Glyph` and `AvatarView`. The
app's README covers the rest, including why the panel stopped being
`popup.html` in a `WKWebView`.

**The download** is `public/downloads/Involets.dmg`, made by `macos/build.sh --dmg`
(universal binary, the drawn drag-to-Applications window in `macos/dmg/`) and
committed, because Vercel cannot build a Mac app: rebuild it whenever the app
changes, with the release's version (see Shipping). `/mac` (site/legal.mjs,
`MAC_DMG`), the site's Download menu, the help article `use-the-mac-app`, the
desk's user and desktop menus (Download for Mac) and Settings → Time tracking all
point at it. The pages say nothing about signing or notarization. Since 1.14.07 it is
signed with the team's Developer ID (hardened runtime) and the image is notarised and
stapled by `build.sh --dmg`, through the Keychain profile `involets-notary`; the build
refuses an unnotarised download unless `NOTARIZE=0`, which must never be committed.

**The Mac app updates itself from the site through Sparkle** (since 1.14.07, `Updater.swift`):
Sparkle reads `public/downloads/appcast.xml`, written by `macos/release.mjs` (run by
`build.sh --dmg`) with the image's EdDSA signature; the private key is in the releasing
Mac's Keychain (Sparkle account `involets`) and without it no update can be published, so
it is exported somewhere safe (macos README). `mac.json` is still written beside it: apps
before 1.14.07 install from it, and the panel reads its `minimum`. Raise `minimum` in
`macos/release.json` whenever a change to the desk or the API would break older Mac apps;
apps below it show a red strip that cannot be put off, an alert, and "Update" in the menu
bar, and the appcast marks the release critical for them. The macos README has the details
and how to test an update locally.

## The native Mac app (November 2026, not shipped yet)

`macos-native/` is a from-scratch rewrite of `macos/` in Swift alone, waiting for the owner's approval; `macos/`
stays the shipping app until then. It is a menu bar app and nothing more (the owner's choice): the status item
with the running time, the panel (the clock and Stop, today, the week, the day's rows, Add Time, the away
question, spaces), the right-click quick start, ⌥⇧T, and Settings. Records stay on the desk. No web view:
`Timer/Client.swift` follows `background.js` rule for rule, ported from `ios/Shared/Client.swift`, so a change to
`background.js` means the same change there. Same bundle ID (`com.involets.menubar`), feed and EdDSA key, so it
arrives as a Sparkle update; macOS 26 and later; no Dock icon by default. On first launch it adopts the old app's
sign-in from `~/Library/Application Support/Involets/storage.json` into the keychain, so nobody is signed out.
Signing in is in the panel: Connect This Mac (the desk's connect page, nonce-checked), email and password, or
Google. `build.sh --dmg` writes only into `macos-native/build/downloads/`, never `public/downloads/`.
`macos-native/README.md` has the details, the self test, how to publish it and what is not done.

## The phone apps

**The iPhone and iPad app was rebuilt in November 2026** (branch `ios-rebuild`, phases 0 to 7) as a smaller
app; `ios/README.md` has the whole of it. **Android stays paused**: no work in `android/` unless asked for by
name, no builds, no Play uploads. `scripts/version.mjs` still writes the number into both projects. Changes
to the desk's records or to `background.js` are not mirrored into the native Android `Client` meanwhile: note
each one in the commit message, so resuming starts with a list of what to carry over.

**A native Android app was built in November 2026 in `android-native/`** (branch `claude/android-native-732823`),
asked for by name, beside the paused timer-only `android/`, which stays untouched. Kotlin and Compose, Material 3 with
the adaptive navigation suite (bar, rail, drawer) and Navigation 3 list-detail panes, for phones, tablets, foldables and
Chromebooks; the desk's palette, fonts, app tiles and wallpapers, light and dark. Its scope is the native iPhone app's:
Overview, Timesheet, Projects, Clients, Invoices (with a native PDF), Reports, Trash, Account, Settings, the space
switcher and member picker. Records go through `desk:load`/`desk:save` exactly as the desk does (`data/DeskStore.kt`,
`DeskSync.kt`, unit-tested), the timer through `data/Client.kt` after `background.js`; outside the app a timer
notification with Stop, two Glance widgets, a Quick Settings tile and launcher shortcuts. Continue with Google uses
Credential Manager through the `google-id` provider (`convex/lib/googleid.ts`, needs an Android OAuth client the
owner creates), else the browser. `android-native/README.md` has the rest; `scripts/version.mjs` does not write it yet.
A change to how the desk stores a record now means the same change there too.

`ios/` is SwiftUI, iOS 26, bundle ID `com.airlystudio.involets` (the App Store Connect record's, which owns the
name Involets and the testers; widgets `.widgets`), App Group `group.app.involets`, team `7K32QQ2FX8`, automatic
signing. The rebuild tried `app.involets.Involets`, but the name was taken by the existing record, so the bundle
ID stayed (November 2026); `convex/lib/apple.ts` accepts both. The home screen is the wallpaper, a pill bar (space switcher, account menu with the version, Open the
desk, Sign out), the timer card and a **fixed** grid of eight apps: Overview, Timesheet, Projects, Clients,
Invoices (with a native PDF in the brand's faces), Reports, Trash, Account. Nothing on it moves, pages or
rearranges; there is no dock and no home screen widget inside the app. Each app opens full screen under its
own bar with Back and Home (`App/Shell/Router.swift`). An iPad shows the same apps wider, with list beside
detail (Invoices, Timesheet, a project's page). Search, Brand, Support and the rest of Settings stay on the
desk; Account links to them. The wallpaper is picked in Account from the desk's five, bundled, and is the
desk's own `paper` in `desk:state` (`App/Shell/Wallpapers.swift`), so the phone and the desk show the same
one; an open desk takes up a pick made elsewhere when its next save merges it (`involets:desk-merged`). In a company's space Projects, Clients, Invoices and Reports share one member
picker (`App/Data/Members.swift`, `involet.member.v1`), and a company whose plan has ended is read-only.

The records go through `desk:load` and `desk:save` exactly as the desk does (`ios/App/Data/DeskStore.swift`
and `DeskSync.swift`: the same shadow and diff, the same mass-delete guard, a trash item before every delete
in the desk's own shapes, the deleted project list in `desk:state`); the sync rules are tested in
`ios/Tests`. A change to how the desk stores a record means the same change in `DeskStore.swift`. The timer
goes through `ios/Shared/Client.swift`, which follows `background.js` rule for rule and calls the same
endpoints, because the Live Activity's Stop and the home screen widget run outside the app, where no web view
can. Change one, change both (and the Mac's `background.js` is the one they follow). Offline, the timer keeps
working and the rest is read-only.

**No system glass in the app:** iOS 26 draws menus, pickers, switches, alerts, tab bars and split views in
Liquid Glass, and `UIDesignRequiresCompatibility` is ignored with the iOS 27 SDK. The app uses its own
controls (`ios/App/UI`: `PaperMenu`, `MoreButton`, `.holdMenu`, `DateField`, `TimeField`, `PaperSwitch`,
`ConfirmCard` via `router.confirm`, `.paperSheet()` on every sheet, `.noEdgeGlass()`) and its own bar; never
a system `Menu`, `DatePicker`, `Toggle`, `alert`, `contextMenu`, `TabView` or `NavigationSplitView`.

Sign-in is password plus code, Sign in with Apple (provider `apple`; `convex/lib/apple.ts` accepts both
client IDs, `APPLE_CLIENTS`), Continue with Google (back to `involets://auth`), or Connect a phone
(`involets://connect?code=…` from `devices:mint` kind `phone`, offered when `/api/config` says `phones`).
Debug builds talk to the dev server on `localhost:4321`, release builds to www.involets.com. Reminders are
local notifications, kept on the device. `ios/build.sh` builds, signs and packages; `xcodebuild … test` runs
the sync tests and the UI tests (`ios/UITests`, which change nothing on the account they run against).
Uploads to TestFlight are asked for every time.

## The native rewrites (November 2026)

On 2026-11-23 the owner asked for the iPhone and iPad app, the Android app and the Mac app to be rebuilt
from scratch as fully native apps, beside the old ones, so they can go back:

- **`ios-native/`**: the iPhone and iPad app, rebuilt in December 2026 as **the web app in SwiftUI**, screen for
  screen (`ios-native/PLAN-web-rebuild.md`): the phone layout on iPhone (the white pill bar, Home with the compact
  timer, the app grid, Today and Unbilled; each app full screen under the bar with Back/Home and the timer pill) and
  the desk on iPad (the hanging menu bar, the dock, a snug window with workspace tabs below 1014 pt, floating windows
  and the widget columns above). Its own design system mirrors `skin.css` (`App/Design`: `P`, `Typo`, `Radius`,
  `Icon` with the desk's Lucide SVGs; `App/Controls`: buttons, fields, segmented, toggles, pickers and the `Overlay`
  for menus, bottom sheets, confirmations and toasts). **No Liquid Glass and no system-drawn controls**: never
  `Menu`, `Picker`, `Toggle`, `DatePicker` (outside `DateField`), `.alert`, `.sheet`, `List`/`Form`, `.searchable`,
  `TabView`, toolbars or `.glassEffect`, because iOS 26/27 draw them in glass. Screens adapt through the `phone`
  environment value, as the web's do through `usePhone()`. A debug-only sample mode (`IV_SAMPLE=1`, `IV_OPEN`,
  `IV_PUSH`, `IV_FORCE_WIDTH`) shows every screen in the simulator without an account. The data layer (`DeskStore`,
  `DeskSync`, the client, the PDF) is the old app's, so the sync rules above hold for both. Same bundle IDs, App Group
  and keychain group as `ios/`. `ios-native/README.md` has the rest.
- **`android-native/`** and **`macos-native/`**: built in their own sessions; each has its own README.

**Since 1.16.08 (24 November 2026) the native apps are the ones that ship.** TestFlight gets `ios-native/`
(`scripts/version.mjs` writes its `project.yml`); the Mac download and the Sparkle feed are `macos-native/`'s
(`macos-native/build.sh --dmg`, then its `build/downloads/` files copied into `public/downloads/`). The new Mac
app needs macOS 26, so `public/downloads/Involets-legacy.dmg` is the last build of `macos/` (1.15.08) and
`appcast.xml` carries a second item for it with `minimumSystemVersion` 13.0, which Sparkle offers to older Macs;
keep that item when writing the feed (`/mac` links the legacy image). `android-native/` takes the number from
`version.json`; 1.16.08 is on Play's internal testing track only (24 November 2026, see its README). `ios/` and `macos/` stay as they were, for going back.

## Conventions that matter

- **Inline styles only.** No stylesheets or CSS classes in DC templates. The only CSS lives in
  each DC's `<helmet><style>` — resets, `@keyframes`, `@font-face`, and a long block of
  deliberate overrides against the design system. Read that block before fighting a style.
- **Globals, not modules.** These files are plain scripts loaded in order; each IIFE reads what
  it needs off `window` (`IVS`, `IVC`, `IVADD`, `IVMETA`, `IVICONS`, `IVADMIN`, `IVSTORE`,
  `IVDRAFT`, `IVGAMES`). No imports, no bundler.
- **Every shared namespace is pre-created and then filled IN PLACE.** Each of the seventeen files
  opens with a block of `window.IVC = window.IVC || {};` lines, and every defining file uses
  `Object.assign(window.IVC, {…})` rather than `window.IVC = {…}`. That is what makes seventeen
  parallel loads safe: a file that captures `window.IVC` at evaluation time holds the same object
  the chrome file fills a moment later. Replacing one of those with a wholesale assignment
  reintroduces a race that shows up as an intermittent white screen. `IVADD.CATALOG` is a getter,
  so it is installed with `Object.defineProperty` — `Object.assign` would read it once and copy a
  frozen array. `IVADD2` is an array and is assigned wholesale, which is safe only because every
  read of it is `(window.IVADD2 || [])` at call time.
- **A guard makes the object exist, not its members.** `IVS.Desktop` therefore waits: it checks
  one known member of each namespace it calls during its own first render (`NEEDS` in
  `involets-desktop.jsx`) and shows "Waking up your workspace…" until they are all there. Adding
  a first-render dependency on another module means adding it to that list.
- **Read shared state off `window` at call time**, not at module load: this file is imported
  while the page is still assembling, and a captured reference can freeze the wrong instance.
  The sharpest version of this: the **design system bundle publishes its own template screens
  under the same global names we use** (`DashboardScreen`, `CreateInvoiceScreen`, …). A file that
  snapshots `window.DashboardScreen` at its own evaluation time can therefore capture the design
  system's demo screen instead of the app's — it renders, and looks subtly wrong (a play button
  on a project card, an older invoice summary). Each screen publishes itself into `window.IVS`
  at the end of its own IIFE in `involets-screens.jsx`; never re-export one by reading the global.
- **Money and time go through `Money` and `Duration`.** Never format a figure by hand.
- **localStorage keys carry a version** (`involet.data.v4`, `involet.store.meta.v1`,
  `involet.accounts.v1`, `involet.mail.v1`, `involet.support.v1`, `involet.desktop.v*`). Changing
  the shape of what is stored means bumping the key, not migrating in place. Never clear a key
  you did not write.
- **Dates** are formatted through the store helper (`shortDate`), not per screen.
- Copy is sentence case, second person, present tense. No emoji anywhere.
- **Deleting an account is never front and centre.** Not in an account or avatar menu, a menu bar, a
  home screen or a dock, on any platform (desk, phone apps, Mac, extension). It lives at the foot of the
  account settings page (Settings → Account; Account in the iPhone and iPad app), last on the page,
  behind a confirmation. The App Store's rule that an app which opens accounts can close them is met
  there; it does not need the account menu.
- **One arrow, everywhere.** No hand of any kind in Involets — not the pointing hand on a
  button, a link, a menu row, a tab or a dock tile, and not the grab hand on a title bar
  or a widget. Each document's override block sets `cursor: default !important`
  on the affordance selectors and on `[style*="cursor: pointer"]` and `[style*="cursor:
  grab"]` (which catches `grabbing` too), so a new inline `cursor: 'pointer'` or `'grab'`
  is harmless — but do not add one, and note the design system reaches for `grab` itself,
  which is why the rule is CSS rather than a source edit. The cursors that genuinely
  differ — text, the resize edges, not-allowed on a disabled control — stay. `app.html`
  carries the reasoning; the other documents and `extension/popup.css` repeat the rule
  because none of them see that CSS.
  Since October 2026 the arrow is the site's own drawing everywhere (`public/app/cursor.svg` and its
  2x), set once at the end of `skin.css`, which every document links last; the site build points it at
  `/app/` and the extension build carries the two files beside its copy of the skin.
- **No browser right-click menu on the desk.** A listener on `document` in `involets-desktop.jsx`
  (`fallbackMenu`) answers every right-click no part of the desk handled (they call `preventDefault`):
  Cut, Copy, Paste and Select all in a field; Copy on selected text; Open and Copy link on a link; the
  window's own menu inside a window; the desktop's elsewhere. It draws in `topMenu`, over dialogs.
  Give a new kind of row or card its own menu with `onContextMenu` (or `IVS.DeskRowMenu`, whose row now
  answers a right-click with the same items as its "⋯" button) rather than relying on the fallback.
- **Personal is free; the Company plan is paid.** Personal is everything Involets does for one person,
  free, with no card, and nothing in it is held back to sell the plan. The Company plan is $6 a month or
  $60 a year for every company a person runs, up to 30 people in each, never per seat (prices live once, in `PLANS` in `site/layout.mjs`, and in
  `api/_lib/stripe.js`). No donation ask — the Coffee app and the console's Donations pane were
  removed deliberately. The legal pages in `app/involets-pages.8.jsx` describe both plans, billing and
  cancellation; keep them true when either changes.

## The look (October 2026)

`public/app/skin.css` is the whole visual layer, and every document links it last: the desk
(`app.html`), the console, the static pages, `connect`/`confirm`, the extension popup (carried
in by `scripts/build-extension.mjs`) and the marketing site (folded into `public/site/site.css`
by `scripts/build-site.mjs`). Change the look there, not per document.

- **Palette.** Eight colours (`--p-yellow`, `--p-green`, `--p-grey-1`, `--p-grey-2`, `--p-white`,
  `--p-black`, `--p-blue`, `--p-sky`) and tints of them. Red is the one exception, kept for
  overdue money and destructive actions. The brand colours are fills, not inks: where a colour
  would be words, the words are black and the colour moves to the dot, fill or arrow beside them.
  Every line of text clears 4.5:1; check new screens against that.
- **One blue: `#B0E1F5`.** `--p-blue` and `--p-sky` are both it, and every blue in the product
  is it or a lighter shade of it (mixed toward white), never darker: the tints in the skin, the
  site's bands and hero (all `color-mix` of `--p-sky`), the blue app tiles (`FC.blue/sky/indigo`,
  which therefore take a black glyph), the two blue project colours, the extension's badge
  (black text) and the Mac panel (`Theme.swift`, `Paper.accent`). Two icon tiles are exceptions, darker on purpose
  so a white glyph reads: the App Store (`FC.royal`, `#2F6BFF`, a shopping bag) and Search (`FC.navy`, `#1A2F5E`). It is too pale to be words, a
  focus ring or a link arrow, so those are black. Not covered, on purpose: the invoice inks a
  freelancer picks for their own documents, the wallpapers' loading colours (they match the
  photos), the evening wash over the wallpaper, and the deepest blue in the home page hero's
  mesh gradient (`#86CFF7`, with the one blue, white at the top and the foot), chosen by eye.
- **Type.** Inter for words and Inter Tight for titles and figures (the design system's
  `--font-serif` slot) and subtitles (`--font-subtitle`, the ledes, at their own weight), variable WOFF2 in `public/app/fonts` from Fontsource, under the SIL Open
  Font License (the `*-OFL.txt` files beside them). Set by re-pointing the design system's
  own tokens in the skin (THE TYPE SYSTEM block): six levels (page title 26, section 17, item 15,
  body 14, supporting 13, micro 11/12) and figures stepped 20 / 24 / 32 with the timer at 34.
  `--fw-semibold` is Medium: most text is Regular, emphasis is Medium, and nothing is Bold by
  default. Small labels are sentence case; capitals only for a page's eyebrow, table heads,
  sidebar category heads and status badges. Natural-width digits. The Circular Std files are
  still in `public/app/fonts` and nothing loads them. Buttons: black pill primary with icon and
  label centred, white pill with a grey outline secondary.
- **Shape.** Every control is a pill (buttons, fields, chips, tabs). The menu bar hangs from the
  top edge, 20px in from the sides, with only its bottom corners rounded; every signed-out
  page has the same bar and, turned over, the same footer standing on the bottom edge (the site
  draws both in `site/layout.mjs`; support, privacy, terms and the extension page use
  `IVPAGES.SiteHeader` and `IVPAGES.SiteFooter` from `involets-pages.8.jsx`). Corners
  otherwise: 4/8 small marks, 10 inner panels, 14 cards and textareas, 18 windows, sheets and
  the dock. Sidebars never draw a line at their edge.
- **Icons.** `FLAT` in `involets-icons.jsx`: one design for every app (a tile from twelve `FC`
  colours, a Phosphor duotone glyph in white, black on yellow). The site draws the same table
  inline through `site/icons.mjs`.
- **Project colours** are the twenty in `IVC.FOLDER_COLOURS` (October 2026: the nine palette ones
  and, at the owner's request, teal, peach, orange, red, two pinks, berry, three purples and brown —
  an exception to the eight-colour palette, for folders only). Each is painted only as its light
  `--paper-`/`--edge-` tokens in `skin.css`, where black words clear 11:1, and the picker draws each
  swatch from those same tokens, never the full-strength `hex`. The folder red is warmer than
  `--p-red`. Deep blue went with the one-blue rule and resolves to Blue; older ids resolve through
  `FOLDER_ALIAS` as projects load.
- The default wallpaper is one photograph, **Involets Bliss** (id `bliss-mls-1`, the files' name, which
  saved desks carry), in `app/wallpapers`, served in cuts from its 11520px original: 6K for desktops,
  4K for tablets and phones, and 1280px for previews (`cuts` and `wallSrc`), listed in `WALLPAPERS`
  in `involets-desktop.jsx`. The 6K and 4K cuts also exist as AVIF (`sips -s format avif`, about a
  third of the bytes), offered with the JPEG through `image-set()` (`wallImage`, and the power-on
  and phone backgrounds in `app.html`); a re-cut needs both. Four more came in October 2026 (Dreamy
  hills, Misty mountains, Serene hills, Sunny hills): their 6K WebP is the file as delivered, never
  re-encoded, with a 4K WebP (`cwebp -q 92`) for tablets and phones and a 1280px JPEG preview. Each
  wallpaper carries `ground` and the phone's `edges`, measured from its 4K cut; the desk hands them
  to `app.html` as `--iv-wall-phone`, `--iv-edge-top` and `--iv-edge-foot`, and the power-on script
  (`PAPERS`) opens on the one saved in `involet.desktop.v7`. Meadow, Hills and Blue hills were removed
  in October 2026; a desk saved with one opens on the default. The interface's colours do not follow
  the wallpaper.
- **The power-on screen** (`#iv-boot` in `app.html`) is plain HTML, CSS and a small script in the
  page, so it is the first paint, before any module compiles. It always plays in full: ten steps,
  each lit only once the module it names has arrived and at least 320ms after the last. It is
  the wallpaper, blurred at first and coming into focus as the steps light, under a white card
  holding the logo, the bar and the line; when the desk is there the card steps back and the
  sharp wallpaper hands over to the desk's own. It plays on loading `/app` signed in and again on signing
  in (`window.IVPowerOn.play()`, called by the sign-in screen); signed out there is no sequence,
  only the wallpaper until the sign-in card is there. A step's check is a fact about `window`; add
  one when a new module becomes part of the desk's first render.

## Phones and tablets

**A phone gets the desk.** Since October 2026 every viewport renders `IVS.Desktop`; at or under
`PHONE_MAX` (560px) it lays itself out as a phone (`phoneShell` in `involets-desktop.jsx`): a home screen
on the wallpaper (the space switcher, notifications and the avatar in the bar, a compact timer, every app
in a four-column grid, Today and Unbilled), and each app full screen under a bar with Back (the app's
history) and Home. Both bars are one floating white pill, `phoneBar`, 56px tall and 12px from the sides,
and the menus that open from it hang below it (`[data-phone-bar]` in `app.html`). **A phone has no dock
and no widgets**: the dock sat under Safari's floating toolbar, and an app's widget floated over every
screen; the App Store does not mention widgets there either. Safari 26 fills its status bar and toolbar with
one solid colour sampled from a fixed element at that edge, so `app.html` keeps two invisible strips there
(`.iv-edge`) in the chosen wallpaper's own edge colours (its `edges`; Bliss's sky `#50BCF6` and grass
`#73A539` until the desk is up), paper when an app is open. Re-measure them if a wallpaper changes. Because the screens are the desk's own, the phone has
every feature the desk has. Screens adapt with `window.usePhone()` (`involets-screens.jsx`): `ScreenHeader`
drops the title and back button the phone header already shows (`keepBack` keeps a back that header does
not know, as in the App Store), Settings becomes a list that opens one section at a time, the App Store's
rail becomes a search field and a row of chips, and the Timesheet's day list has compact rows. The
`[data-phone]` block in `app.html` turns dialogs into bottom sheets and menus into action sheets.
`involets-mobile.jsx` (`MobileApp`) is the old phone build, kept only for the `platform: 'mobile'` tweak.

**A tablet gets the desk as it is**, one window at a time below `MIN_DESKTOP`, with the menu bar's date and
name dropped under 1100px and larger targets on a coarse pointer (the tablet block in `app.html`).

**Signed out, the power-on screen** shows only the wallpaper, and after 700ms without the sign-in screen
the card returns with a moving bar (`is-slow`), so a phone compiling the modules never looks stuck.

## Companies and the Company plan

**Company is the word people see; `team` is the word in the code.** Since October 2026 (1.10.00) what
was a team is a company everywhere a person reads it (desk, emails, errors, the site, the help), and the
Team plan is the Company plan. The tables, functions, ids, `plan: 'team'`, `?team=` and `IVTEAM` keep
their names; do not rename them, and do not let the word "team" back into copy.

**Settings follow the space.** Company, Invoicing and Payment are the space's: in a company's space they
are the company's (`IV.business` as loaded for it), edited by its owner and admins and read-only for
members (`canEdit` in `SettingsScreen`; `desk:save` keeps only `invoiceNext` from a member's business
write). Settings → Company there is the company alone: `CompanyHead` (picture, name, people count), its
details (name — which renames the space when the field is left — contact person, address, email, phone,
website, tax ID, registration number, all printed via `IV.letterExtra` on the sheet, the Brand preview
and the PDF) and "create another"; its people (members, roles, invitations, leaving) are on its own
**People** tab (company spaces only, `IVTEAM.CompanyPeople`), and its logo, colours and type on its own
**Branding** tab. It never lists every company. In the
personal space the tab is called **Companies** and lists the companies you own and, apart, the ones you have
joined, each with Switch and the joined ones with Leave (`IVTEAM.CompanyList`; leaving anywhere goes through
`IVTEAM.LeaveCompany`, which asks for "leave" typed back; the owned ones with Delete, `IVTEAM.DeleteCompany`, which
asks for "delete" — `teams.destroy` is owner-only on the server, removes memberships, invitations and the company at
once and then its space in batches (`teams.purgeCompany`), copying every row, the company too, to the graveyard), the
invitations and "create a company"; your own letterhead and invoice branding are together on
**Branding** (tab id `brand`), and **Plan** is its own tab. Plan, Profile and Account are the person's and show only in the personal
space (a request for one in a company's space opens Company); a company's Export card is at the foot
of its Company tab instead (`exportCard`). A company's branding and payment methods are on its business row
(`brand`, `payMethods`; `brandNow`/`payNow` in `involets-desktop.jsx`); the personal space keeps its own
in the desk state as before. **A company invoice names its own contact person** (October 2026): any member, admin or owner, picked in the Contact
person card on New invoice (`IVTEAM.ContactPicker`, default `IVTEAM.contactFor` = the project's owner, else you) and
changeable from the invoice's page while it is a draft (`IV.setInvoiceContact`). The invoice keeps a copy (`invoices.contact`:
id, name, title, email, phone), from that person's personal space (`convex/lib/contact.ts`, also used by recurring drafts
and by `desk.load`'s people). Every invoice row shows that person's face (`IVTEAM.InvoicePersonFace`, `InvoiceRow`'s
`person`); an invoice with none stored shows its project's owner there and on its page, for display only (`invoicePerson`:
nothing is written, and only a stored contact prints). A project changing hands takes its drafts that named the old owner
(`draftsFollowOwner`); sent invoices and drafts naming someone else keep theirs. A company's Company tab has no Contact person or Designation fields; the personal space keeps
its own. The person's own name and occupation are never a company's: the backend
puts the personal ones on `IV.business` in a company's space and never sends them as the company's, and
the desk's `biz` state is the personal space's only.

**A space is personal or a team's.** The desk shows one space at a time (`IVDB.setSpace`, the
menu-bar switcher in `involets-team.jsx`; remembered in `involet.space.v1` and on the account,
`users.lastSpace` via `users:setLastSpace`, which a new sign-in on any device opens in). `desk:load` and
`desk:save` take an optional `team`: absent, they read and write the caller's own rows exactly as
before; named, the team's rows, after `requireMember` in `convex/teams.ts`. **Personal rows are the
owned rows with no `teamId`** — so every query on `clients`, `projects`, `entries`, `invoices`,
`trash` or `businessSettings` by `by_user` must filter `teamId === undefined`, or a member's team work
leaks into their own desk (`timer.ts`, `account.ts` and `desk.ts` all do). In a team's rows `userId` is
who wrote the row, kept when a teammate edits it; the desk reads it as `by`. Projects carry `owner`
(a member's user id; `desk:save` keeps the stored owner when it is sent one who is not in the team). A team has its own `businessSettings` row (`by_team`): letterhead and numbering.

**Moving a project between spaces** (`teams.moveProject`, `IVTEAM.MoveProjectDialog`, the "Move to …"
items in every project menu): the project moves with its time entries and its invoices; its client is
matched by name in the destination or copied there; ids are kept where free and renamed where not (an
invoice's `entryIds` follow). Into a team: any member of an active team. Out of a team: the project's
owner or the team's owner or an admin (`IVTEAM.moveTargets` offers only what the server allows). A
running timer blocks it. The client drops the moved rows from IV and the shadow after the mutation, so a
save in flight cannot resurrect them.

**A team's picture** is `teams.mark`: a data URL the client cuts to 128px (`IVTEAM.squareImage`), set by
an owner or admin (`teams.setMark`), drawn by `IVTEAM.TeamMark` wherever the team's letter was.

**Whose work, by member.** In a team's space Timesheet, Projects, Clients, Invoices and Reports carry one
member picker (`IVTEAM.MemberPicker`), and it is ONE choice for all five (`IVTEAM.useMember`), kept per team
on this device in `involet.member.v1` (`'*'` is All members, so that is remembered too); until somebody picks,
it is you. `IVTEAM.memberScope(member)` says what a member's is: entries they tracked (`e.by`; a row not yet
back from the server has none and is yours); projects they own or have tracked time on (an unowned project
with no time yet shows for everyone); the clients of those projects; invoices billing any of their entries
or on a project they own. A screen with nothing for that member says so (`IVTEAM.MemberEmpty`, with "Show
all members") instead of its first-run empty state. Reports counts a member's figures from their own
entries; invoices and fixed prices belong to the team and are left out there, and the screen says so.
Overview, the widgets and the phone's Today and Unbilled stay the whole team's, deliberately.

**Clients: No client, archiving, the invoice filter** (October 2026). Clients always ends with a **No client**
card (`NO_CLIENT`/`noClientFolder()` in `involets-screens.jsx`): every project without a client, in every space;
its page is ClientDetailScreen with no edit, archive or delete. **Archiving a client** sets `clients.archived`
(`IV.setClientArchived`); its projects count as archived while it is (the desk's project-archive effect ORs in
`IV.clientArchived`, so a project archived on its own stays archived after) and its invoices are archived with it
(`IV.invoiceArchived`, derived, nothing stored on the invoice): out of Clients, Invoices, Overview and the overdue
notices, on the Archived views, and still in Reports. Invoices has a client filter (All clients, each client, No
client; archived clients on its Archived tab), remembered per space in `involet.invclient.v1`.

**Clients carry a phone, a website and a currency** (`clients.phone`, `.website`, `.currency`; the
currency was picked in the client dialog and never saved before October 2026). Phone and website print
under the client's address on the sheet and in the PDF. Delete client is in the Edit client dialog; the
client's page keeps Edit and Archive in its "⋯" menu. A project's billing badge has three states
(`IV.billingState`): Unbilled, Partially billed (StatusIndicator's `partial`, drawn in the unbilled colours)
and Billed.

**Client logos** are `clients.logo`: a square data URL cut to 128px (`IVTEAM.squareImage`), set in the
client dialog, drawn by the design system's `ClientCard` (`logo`) and `Avatar` (`src`).

**Uploaded pictures are checked where they are stored** (`convex/lib/uploads.ts`, `picture`): a photo
(PNG, JPEG or WebP, 200 KB of data URL), a client logo or company picture (the same types, 120 KB), a
support attachment (those and GIF, 360 KB; anything else keeps its name and loses its picture) and the
invoice logo (those and SVG, which the brand page offers on purpose, 950 KB; the page itself asks for
500 KB). Never an address on another server. A new kind of upload gets its own line there.

**Who pays.** The plan is on the person (`users.plan`, `planSource` "stripe" or "gift"); holding it
lets them own several teams, all covered by the one plan. The ceiling is 30 (`OWN_MAX` in
`convex/teams.ts`) and is never shown: the desk simply stops offering another team. A given plan shows
no badge on the plan card. Members join free. A team whose owner no longer holds the plan is read-only
(`desk:save` refuses with `team-inactive`), never deleted. Deleting an owner's account hands the team
to its longest-standing admin or member; a team with nobody else in it goes with the account.

**Billing is Stripe's.** `api/billing.js` (`?action=checkout` and `?action=portal`) sends the person to Stripe's own
pages; its `?action=webhook` checks Stripe's signature and hands subscription events to
`billing:apply` (idempotent on the event id, and an event older than the last one applied to that person is
ignored: `users.planEventAt`, from Stripe's `created`). It needs `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`
in the Production environment, and a Stripe webhook at
`https://www.involets.com/api/billing?action=webhook` for `checkout.session.completed` and
`customer.subscription.*`. Without the key every billing endpoint answers 503 `billing-off` and the
desk says card payments are not open yet. A given plan (`admin:setPlan`, Users → a person → Account
actions, owner and admin only, written to the audit log in the same transaction) outlives a
cancelled subscription; only staff end it.

**What the extension and the Mac app see** is one space at a time, chosen under their head (October 2026):
`background.js` keeps it in storage (`space`, '' for personal) and sends it as `team` to `/api/extension`,
`/api/timer/start` and `/api/entries`; every function in `convex/timer.ts` takes the optional `team` and checks
membership (`spaceOf`, `requireMember`), writes refused into an inactive team. In a team they show the team's
projects and the caller's OWN entries there. Stop and trim are not scoped: one timer per person across spaces,
and a snapshot names a timer running in another space (`elsewhere`). `scripts/dev-server.mjs` now sets
`req.query` as Vercel does; before it, `?team=` and `?week=` were silently dropped locally.

## Recurring projects

A third billing model beside hourly and fixed: **recurring** (`convex/recurring.ts`). A set amount, invoiced
weekly, monthly (on the start's day of the month, clamped to the month's last day) or every N days. The rules,
as agreed with the owner:

- Each invoice is a **draft**, dated the **first day of its period**, numbered from the space's own numbering
  (reserved in the same transaction), with the business's tax and terms. Nothing is ever sent to a client.
- **Only the current period is drafted.** After a pause, or a project restored from the trash, the schedule
  jumps to the period today is in; the periods it passed over are offered on the project page ("Create the
  ones I missed"). Skipped periods (`skipped`) are never offered as missed.
- **A period is invoiced at most once**: `schedules.periods` records every period drafted, so the hourly job,
  a retry or a double press cannot bill it twice, and deleting a draft does not make it missed.
- **The person is told twice, both on by default**: an email (`users.mailRecurring`, Settings → Notifications
  → By email, saved to the account by `IVDB.recurring.setMail`) and a notice on the desk (`notif.recurring`),
  plus an alert on Overview while drafts wait.
- **Recurring projects do not track time**: they are left out of `IV.timeProjectOptions` and the extension's
  `trackable`, like fixed-price ones.

The schedule is its **own table** (`schedules`), changed only by `recurring:*` functions, never by `desk:save`,
because the desk saves whole project rows and a stale copy would rewind the next date. `desk:load` returns
`schedules` (with `next`, `made`, `missed`) and `prefs`; the desk reads them as `IV.schedules` /
`IV.scheduleOf`. An invoice a schedule drafted carries `schedule: { project, period, until }`, which
`toInvoice`/`fromInvoice` round-trip so an edit cannot strip it. `convex/crons.ts` runs `recurring:run` hourly
and checks each due schedule against its own time zone (`zone`, sent by the desk). A recurring project's
"billed" is the sum of its invoices (`IV.recurringBilled`), never a running figure. Moving a project between
spaces takes its schedule; purging it removes the schedule; deleting an account removes its schedules.

The design system's `ProjectCard` takes `recurring` ({ chip, next, billed, state }) and `logo`; `InvoiceRow`
takes `logo`. Any edit to `_ds_bundle.js` must bump the `?v=` on its script tags (app.html, admin.html,
review.html): `/_ds/` is cached immutable for a year.

## Accounts, support and two-factor

**One theme.** The console is not dark any more — staff and freelancers read the same paper. The
empty `SCOPE` object at the two console roots is where a console-only token would go.

**Email verification.** `IVACC.isVerified(email)` gates sign-in: a known account that never
confirmed its address gets the gate screen (resend + a working verify button that reads the
pending message out of `IVMAIL`) instead of a desk. An address nobody signed up with is not
blocked — there is nothing to verify. Seeded: `mira@studio.com` confirmed, `sam@northgate.co`
not. The signed-in identity is `window.IV_SESSION` (`{name, email}`), written by the auth window.

**Nothing sends mail.** Every notification is an `IVMAIL.send(…)` entry with a `kind`
(`verify` | `ticket` | `reply` | `security` | `notice`). The freelancer reads them in Support →
Emails; staff read the same list in Emails → Outbox. Keep it that way rather than implying
delivery.

**Support is one thread, two surfaces.** `IVSUP` owns the tickets; `IVSUPUI` draws them for both
sides (bubbles, attachments, canned replies, internal notes, status/priority/assignee, reopen).
Status is written from the reader's point of view: `us`, `you`, `closed`. Each side keeps its own
read mark, which is what the badges and the console bell count.

**Two-factor is real.** A 20-byte base32 secret, the standard `otpauth://` URI (QR drawn by
`qrcode-generator`, loaded in the App DC's helmet; the typed key is the fallback), and codes
verified on the server (`convex/twofa.ts`), accepting the previous and next 30-second step. Five
wrong codes rest the factor for fifteen minutes; `twofa:verify` answers a wrong code with
`{ ok: false, error }` rather than throwing, because a throw would roll the count back. A code
is asked at sign-in only when it looks unusual (`convex/sessions.ts`), and before the acts that
cannot be undone by the person they are done to: a new password, a new email address, and
deleting the account (`requireStepUp` in `convex/account.ts`). A new password or address also needs the
current password on any account that has one (`checkCurrent`, five wrong an hour), ends every other
sign-in (`endOtherSessions` in `convex/sessions.ts`) and is told to the old address by the server;
turning two-factor on ends every other sign-in too.

**Connected devices are not full sign-ins** (October 2026). A session made from a desk's one-time code
carries `sessionMeta.connected` (set only by `devices.spend`, never by `sessions.register`). The Mac
app's and the extension's answer only functions that pass `{ timer: true }` to `requireTrusted` (all of
`convex/timer.ts`); a connected phone keeps the desk. No connected session may change the password,
address or two-factor, connect more devices or delete the account (`requireOwnSignIn`). A new
first-render call from the Mac app or the extension must pass `{ timer: true }` or it is refused. `IV2FA.useGate()` is kept for its
callers' shape and no longer asks anything. Recovery codes are ten single-use strings; the console
can see whether 2FA is on, never the secret.

**Continue with Google (October 2026, 1.11.00).** A third Convex Auth provider (`google` in
`convex/auth.ts`), on the desk's sign-in and sign-up cards (`GoogleButton` in `involets-auth.jsx`).
The Google Cloud project is `involets`, client "Involets web"; the deployment's environment holds
`AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` and `CUSTOM_AUTH_SITE_URL` (production
`https://www.involets.com`, dev `http://localhost:4321`). Google returns to
`<CUSTOM_AUTH_SITE_URL>/api/auth/callback/google`, which `vercel.json` (production) and
`scripts/dev-server.mjs` (locally) pass to the deployment's own `/api/auth/*`, so Google's screen
names involets.com; both addresses are the client's authorized redirect URIs. The desk keeps the
verifier in `sessionStorage` (`involet.oauth.v1`) for the trip and spends `?code=` at boot
(`involets-backend.js`), before anything draws; `app.html` plays the power-on screen meanwhile.
`createOrUpdateUser` in `convex/auth.ts` is Convex Auth's own rule written out with two changes: an
existing person keeps their name (Google's is only filled in where there is none), and a Google-
verified address also opens an account whose password sign-up was never confirmed, after deleting
that unconfirmed password. A Google-only account sets a password in Settings → Account
(`account:changePassword` creates the password sign-in; `users:me` says `hasPassword`). The button
shows only when `GOOGLE_SIGNIN=on` in Vercel (`api/config.js`; the dev server turns it on): Google
keeps an app with a logo in "Testing", where only listed test users get through, until it has
verified it. The privacy policy's "Signing in with Google" section is what Google's reviewers read.

**Continue with Apple on the desk and the Mac (November 2026).** Apple's own sign-in page, not a native
sheet: Apple allows Sign in with Apple in a Mac app only through the App Store, so a Developer ID app cannot
(a Developer ID profile simply leaves the entitlement out). The page uses the Services ID `app.involets.web`
(grouped with `com.airlystudio.involets`, so a person's Apple id is the same as on the iPhone) and posts back
(`form_post`) to `https://www.involets.com/api/apple/return`, the only return address Apple accepts, which
`vercel.json` rewrites to `api/config.js?apple=return`. That endpoint signs nobody in: it sends the token on
to whoever opened the page, by the state's first letter (`d` the desk's `/app#apple:…`, `l` the dev server on
localhost:4321, `m` the Mac's `involets://apple?…`), and the client calls `auth:signIn` with provider `apple`
and the nonce it kept (Apple signed only its hash). `APPLE_SIGNIN=off` in Vercel hides the desk's button.
A one-time code from the page is spent with the return address as `redirect_uri` (`convex/lib/apple.ts`).

**Staff can delete an account** from the console (Users → a person → Delete…, owner and admin only):
`admin.deleteUser` asks for the account's email typed back, ends every sign-in (`account.shutAccess`, shared
with deleting your own), writes the audit log and schedules `account.purge`. The permanent owner and your
own account cannot be deleted there.

**Deleting an account is real.** Settings → Account → Delete (`IV2FA.DeleteAccount`) asks for the
address typed back, then `account:deleteAccount` ends every sign-in at once and `account:purge`
removes the rest in batches, the user row last. The console's permanent owner cannot be deleted.

**Hourly limits** (October 2026, `convex/lib/limits.ts`): 5 sign-up or confirmation codes and 5
reset codes per address, 20 invitations, 10 support tickets and 30 `mail:send` emails per person, each a
`counters` row named for what, who and which hour (`spend`), refused with code `rate`; the counts of past
hours are cleared daily (`limits:clear`). Sign-in attempts per connection are not counted here: Convex
never sees the address, so that limit belongs in Vercel's firewall.

**The support page files real tickets.** `/support` posts to `api/support.js`: signed in (the
desk's token rides along) the ticket is opened as you; signed out it goes through
`support:openPublic`, never joined to an account, three an hour per address and five per
connection.

## The App Store

The catalog compiled into `involets-addons.jsx` (`CATALOG`, `window.IVADD2` in `involets-addons2.jsx`,
`window.IVGAMES.CATALOG`, joined as `CATALOG_ALL`) is what Involets **published**. Anything a
person changes about a listing lives in `window.IVMETA` instead — local storage, key
`involet.store.meta.v1`:

- `version[id]` — per-listing version; everything defaults to `1.0`.
- `beta[id]` — the Beta badge; **on** unless explicitly turned off.
- `extra[]` — listings made in the product: `kind: 'copy'` (a duplicate pointing at the same
  build) and `kind: 'new'` (published from a brief, rendered by `window.IVDRAFT`).
- `spec[id]` — the workbench's listing override: `name`, `tagline`, `category`, `icon`, `tint`,
  `brief`, `notes[]`, `updated`. Applied by `withMeta`, so it wins over the bundle.
- `queue[id]` — change requests, in words, waiting to be carried out here.
- `state[id]` — the lifecycle: `generating` | `draft` | `testing` | `ready` | `published` |
  `unlisted` | `archived`. Bundle apps default to `published`, anything built in the console to
  `unlisted`.
- `ident[id]` — the permanent `app_…` identifier, minted once and never changed. It is what a
  later change request should name, not the app's title.
- `history[id]` — version history: `{v, note, kind: 'ai'|'admin', when}`.

**Claude Code builds; the administrator publishes.** The Add-new-app flow
(`IVBUILD.NewApp`) reads a prompt, shows a build plan derived from it, runs the generation steps
and registers the listing as **unlisted** with history `v0.1`. Nothing in the build path may set
`published` — that transition happens only in the workbench's Publish tab, behind
`IVBUILD.PublishDialog`. Keep that rule when extending this: a build may reach `unlisted` and no
further.

`window.IVADD.CATALOG` is a **getter** that joins the two and is memoised on `IVMETA.rev`. Both
the store and the console read it, so neither can show a stale listing. New listings register
themselves with the window manager through `registerAddon`, which follows the catalog rather
than being read once at load.

A catalog entry is: `id, name, tagline, category, icon, tint, w, h, view, widget?, widgetTitle?,
widgetIcon?, widgetH?, version, updated, size, publisher, blurb, overview, features[], uses[],
integration[], demo?, update?, notify?`. `view` is a React component taking
`{ data, save, ctx }`; `ctx` is the host contract (projects, clients, invoices, currency, today,
and the actions that reach back into the app).

## The app workbench (console → App Store → click an app)

`app/involets-workbench.jsx` opens one app in its own draggable window over the console list.
Five tabs, and the split between them is the contract with this repository:

| Tab | What it does |
| --- | --- |
| Preview | Runs the real `view` against the app's own `demo` data at six sizes (as published, 600×420, 1200×800, 834 tablet, 390×844 phone, 226 widget column) plus a free resize handle. If the app has a `widget`, it renders beside the app in a 226px column on real wallpaper. |
| Listing | Edits name, tagline, category, icon, tint and a brief. Saved into `IVMETA.spec[id]`, so the store shows it immediately. Only the DIFFERENCE from the bundle is stored (`app.base` holds the published values). |
| Changes | A queue of change requests written in words (`IVMETA.queue[id]`). Nothing runs them — the browser cannot edit this repository. |
| Publish | One commit of: version step (patch/minor/major), store state, beta badge off, release notes, `updated` set to today, and an audit line. |
| Claude Code | A prompt box: type the change in plain words and it becomes a copy-ready instruction naming the file, the catalog entry, the listing edits, the queued requests and the spec JSON to write. "Copy and queue it" also records the request on the app — recorded first, so a rejected clipboard write never loses it. |

**The spec file is the handoff artifact.** The workbench asks for `app/apps/<id>.spec.json`
(constant `SPEC_DIR` in the workbench). When a pasted block arrives:

1. Apply the change to the app in whichever file holds it — `involets-addons.jsx`,
   `involets-addons2.jsx` or `involets-games.jsx`; the handoff block names it (catalog entry
   and `view`).
2. Write `app/apps/<id>.spec.json` with the JSON from the block, so the repository records what
   the store is showing.
3. If the block carries listing edits, fold them into the catalog entry itself — then the
   `IVMETA.spec` override becomes redundant and the person can press "Reset to published".

The workbench is loaded by `Involets Admin.dc.html` through a hidden `x-import` of
`IVWB.Loader`; the console guards on `window.IVWB` so the list still works without it.

## The marketing site

`/`, `/features/*`, `/pricing`, `/invoicing-app`, `/for/*`, `/compare`, `/compare/*`, `/guides/*`, `/tools/*`, `/help/*`, `/privacy`, `/terms`, `/support`, `/extension` and the 404 page are plain HTML, generated —
**edit `site/`, never the files in `public/`**:

| File | What it holds |
| --- | --- |
| `site/layout.mjs` | The head (SEO tags, Organization/WebSite structured data), the floating nav, the footer, and helpers: `icon()` (Lucide, inlined from `lucide-static`), `faq()`, `closing()`. |
| `site/home.mjs`, `site/features.mjs`, `site/pricing.mjs`, `site/help.mjs` | The pages. `help.mjs` holds every help article. |
| `site/plans.mjs` | The two plans drawn once — `planCards()` and the comparison `compareTable()` — for the home page and `/pricing`. |
| `site/usecases.mjs` | `/for/*`: one page per audience (freelancers, agencies, consultants, designers, developers, writers, translators), from `FOR_NAV` in `layout.mjs`. |
| `site/compare.mjs` | `/compare` (every app in one table) and `/compare/<app>` for Harvest, FreshBooks, Toggl Track, Clockify, Wave, Invoice Ninja, Zoho Invoice and Bonsai (`COMPARE_NAV`). Harvest is the main competitor and is listed first everywhere. Every competitor price carries the date it was checked (`CHECKED`, or a product's own `checked`); re-check and update both together, and the hub's `HUB` figures with them. Each page says what the other product does that Involets does not. |
| `site/landing.mjs` | `/invoicing-app`: the page for "free invoicing app" searches, with a plain table of what Involets does and does not do. |
| `site/llms.mjs` | `/llms.txt`, written by `build-site.mjs` from every page's own title and description; only its summary is written by hand. |
| `site/guides.mjs` | `/guides` and its articles: general advice first, then a short "How Involets does it" section. |
| `site/brand.mjs` | `/brand`: the brand guidelines (December 2026). It documents what ships and reads colors, project colors, app icons and logo paths from their sources at build time; measured sizes and quoted copy are typed in, so change them there when the product changes. Its own files, loaded by that page only: `brand.css`, `brand.js`, `logo-motion.js`. `brand-screens.mjs` draws its dock and power-on (steps copied from `app.html`; it plays once a session), invoice document, New invoice, and sign-in in HTML; `brand-social.mjs` draws the posts, stories and ads, using only copy the site already uses. `public/site/brand/` holds the page's lighter pictures (a portrait and 1280px cuts of the wallpapers for phones, the avatars as WebP) and the pictures of its Merchandise section (`item-*.webp`: cards and shirt are finished photographs, the others generated blanks with the real SVG laid over; `docs/brand-merch-prompts.md` has the prompts for the rest), made by hand from the originals with `sips` and `cwebp`: re-cut them if a wallpaper or avatar changes. |
| `site/logo-motion.mjs`, `site/logo-motion.js` | The logo's two reveals, made for `/brand` and used nowhere else yet: `logoMotion('signature')` (1.8 s, full logo) and `logoMotion('short')` (0.6 s, symbol). Built from the logo SVGs, ending on the untouched artwork. |
| `site/tools.mjs` | `/tools/hourly-rate-calculator`: the desk's Rate Calculator sum on a public page (`site.js`, `[data-rate-calc]`). |
| `site/legal.mjs` | `/privacy`, `/terms`, `/support` (the form posts to `/api/support`, `site.js` `[data-support]`), `/extension`, `/mac` (the Mac app's download) and `404.html`. |
| `site/mocks.mjs` | The desk drawn in HTML for every page: windows (`mockShot()` for the feature pages), the hero's stand-in desk, the App Store, the extension popup and the Mac menu bar. `site.js` animates them. |
| `site/site.css`, `site/site.js` | The site's styles (on the design system's tokens) and the little that runs in the browser. |
| `scripts/build-site.mjs` | Writes the pages and `public/site/site.css` (tokens + `app/theme.css` + `site.css`, one file). |
| `scripts/build-seo.mjs` | Then robots.txt and the sitemap, which lists these pages with `lastmod` from git. |

Run `node scripts/build-site.mjs && node scripts/build-seo.mjs` after any change in `site/`, and commit
the output — nothing in the Vercel build regenerates it. Once that deploy is live, tell the search engines:
`node scripts/indexnow.mjs --since <the day of the change>` (IndexNow, which Bing uses; the key is
`public/37085580910ece1fb27dade0c79be6f7.txt`, which must stay served). The sitemap's `lastmod` is the last
commit to a page's own sources, ignoring the shared layout and release commits (December 2026), so a release
no longer marks every page changed. Keep titles to 60 characters and descriptions to 160, suffix included. The `msvalidate.01` meta tag near the top of `head()` in `site/layout.mjs` verifies the site in Bing
Webmaster Tools; Bing did not find it lower down, so keep it there. Mark a commit that touches every page
without changing what it says with `[not content]` in its subject, so the sitemap dates ignore it.

**The layout is panels.** The page is `#E9F5FB`; every section is a rounded panel
20px in from the window's edges with 20px between panels (12px and 12px on a phone), in its own
colour (white where it has none), its content the column (`--wrap`, at most 1360px, narrowing with the window) centred inside. The
first panel meets the top of the window under the hanging bar; the closing band and the footer are
the last panel together (the band's blue fading into the footer's white), on the bottom edge. On the home page each section is a panel; on every
other page the page's own sections are one panel together. It is all one block at the end of
`site/site.css` (PANELS).

Four rules hold the site together:

- **No screenshots anywhere on the site.** Every picture of the product is HTML from
  `site/mocks.mjs`, animated where it helps. The feature pages use `mockShot()`: the same windows
  laid out at a design width and zoomed to their column by `site.js` (`[data-fit]`), reflowing
  narrower rather than shrinking past .8 on a phone. `public/site/shots/` and the script that took
  them were removed in October 2026.
  The hero's background is a light blue gradient with clouds drifting across it in a CSS loop
  (`public/site/hero-wisps.webp`); it is the site's alone, and the desk keeps its own wallpapers.

- **Every claim is something the desk does today.** The pages say nothing about budgets, emailing
  invoices, taking payments, a timer on the phone or deleting an account from the Mac app,
  because none of those work for a user yet (deleting from Settings → Account does, and the help says so). When one ships, add it; when the desk changes a label,
  change the help article that names it.
- **The way in is landing page, sign-in screen, desk.** A signed-out visit to `/app` shows only the
  sign-in screen (`SignInScreen` in `involets-auth.jsx`: the card on the wallpaper); `?signup` opens
  it on sign-up. The desk-shaped signed-out page (`LandingDesk`) is only the hero's demo at
  `/app?demo`. Logging out ends the session and goes to `/`.
- **A signed-in visitor never sees the brochure.** The head script on `/` sends anyone holding
  `involet.auth.v1` tokens straight to `/app`, and so does any old desk link (`/?app=…`, `/?staff=1`,
  `/#support/…`, `/#verify`, `#reset`) — which is why the extension, the Mac app and the emails did not
  need changing when the desk moved.
- **The hero's live desk is the real `/app` in an iframe**, loaded only after the page itself has
  finished and never below 720px. Signing up inside it works; the page notices the sign-in through the
  `storage` event and takes the whole window to `/app`.
- **The App Store band is the real store**, `/app?store` (`StoreEmbed` in `involets-auth.jsx`): the
  app's own `AppStoreScreen`, full size, put in by `site.js` when the band comes near (never on a
  phone, where the drawn store stays). Installing works there and is kept only until the page goes.

## Verifying a change

Open the DC in a browser. The console should be silent — the Babel 500 KB note is gone with the
split, so a new warning means something you just did. The App DC loads its modules
through 0×0 `IVS.Loader` mounts of `app/dist/*.js`; adding a module means adding one of those (and
to the console and extension documents too, if they need it).

**Test an edit in a NEW tab.** The DC runtime compiles each `app/*.jsx` once per browsing
context and keeps that copy: reloading, a new query string, or `fetch(…, {cache: 'reload'})`
all go on running the old compile. A revert is only tested once the page is seen loading the
reverted bytes, and "it still reproduces after I reverted" is evidence about the runtime, not
the code, until the runtime is proven fresh. The browser pane's console log also survives
navigation, so an error in it may belong to a build that is no longer there.

**Test against a first-visit store.** `http://localhost:4321` carries weeks of saved
`involet.data.v4`; `http://127.0.0.1:4321` is a separate origin with separate storage, so it
seeds fresh — and the shipped seed differs (it arrives with a timer already running). A fix
measured only on localhost can be exactly wrong for everyone else.

**Verify a PDF with Quartz, not a browser.** `qlmanage -t -s 1200 -o /tmp/out <file>.pdf`, then
read the PNG. Chrome's PDFium rendered a broken woff2 font embed perfectly while Preview drew
every glyph as `.notdef`. `IVPDF.__loaded` keeps an old exporter alive in a tab that has already
exported. Check all fourteen brand families, not only the default.

**The Mac panel cannot be photographed honestly.** `--shot` renders through `ImageRenderer`,
which draws placeholders for TextField, Toggle and system DatePicker — and a placeholder expands
to fill, so a broken layout and a correct one look the same. `--shot --sheet` opens the
add-time sheet and prints every control's real geometry from the accessibility tree; read that.
The app refuses `--shot`/`--self-test` while another copy is running, correctly: two copies share
one sign-in and rotate each other's refresh token away.

## Shipping

**One version for every platform, MAJOR.UPDATE.PATCH** (`1.14.07`, `1.10.100`, `2.0.00`). No part has
a ceiling and nothing carries. A **small update** adds one to PATCH (`1.0.99` → `1.0.100`); a **big
update** adds one to UPDATE and keeps PATCH (`1.9.99` → `1.10.99`); a **major release** adds one to
MAJOR and resets the rest (`1.100.1000` → `2.0.00`). PATCH has at least two digits (`00`…`09`, then
`10`, `100`); no other leading zeros, so never `1.0.1`, `1.0.001` or `1.01.00`. The rules are
`scripts/lib/version.mjs` (BigInt parts, numeric comparison), tested by `npm test`. Plain digits
everywhere people see it, never a build number beside it.

**The number changes only when the owner asks for a release**, never with an ordinary commit, fix
or feature. `node scripts/version.mjs prepare` shows the commits since the last release and what each
kind would make. "Release a small update" is `release patch`, "a big update" `release update`; asked
for a release without a kind, pick patch or update from what changed (patch when in doubt) and say
why in a line. **Never a major release unless the owner says major in so many words**; only then
pass `--major-authorized` with `release major`, which refuses without it. Describe the release with
`--summary`, `--added`, `--improved`, `--fixed` and `--breaking` (each repeatable), from what really
changed. The command works the number out (it cannot be typed), refuses one that is invalid, already
released, already tagged or not above the current one, and writes every file or none: `version.json`,
`releases.json` (the history, newest first: version, date and time, type, summary, the lists, and the
tag or commit; never remove or rewrite an entry), `CHANGELOG.md` (written from it, never by hand),
the desk (`APP_VERSION`, About Involets), `extension/manifest.json` (`version_name` as written,
`version` as plain integers, because Chrome compares that one, refuses leading zeros and allows at
most 65535 a part), `ios/project.yml` and `android/app/build.gradle.kts`; the Mac app
(`macos/build.sh`) and the site's footer read it from there. Commit the release, then
`node scripts/version.mjs tag` puts `v<version>` on that commit; tags are pushed with the release
(`git push origin v<version>`), only when a push is asked for. `--check` says whether everything
agrees and the history is sound; the Vercel build and `macos/build.sh` run it, so a wrong number
does not ship. The version is shown in About Involets, the phone apps' account menus, the Mac menu,
the extension popup's account menu and the site footer. The stores' hidden build numbers
(`CFBundleVersion`, `versionCode`) are the time of the build and only go up; Sparkle compares those.

**Releases, not pushes.** Desk changes deploy as they are ready without a new number. When the
owner calls a release, the number goes up once and all five platforms ship with it together: the
desk deploys, the Mac download is rebuilt, the extension is packaged for the owner to upload, and
the iPhone and Android builds go to TestFlight and Play (asking before each upload). While Android is
paused (see "The phone apps"), it is four: the desk, the Mac app, the extension and the iPhone and iPad app.

**Batch changes; push only when asked.** Every push builds a Vercel preview and every merge to
`main` builds production, and the account is on the free plan's 100-deployments-a-day limit.
Commit locally and say what is waiting. When a push is asked for, rebase onto `origin/main`
first: `main` squash-merges, so a branch often still carries commits whose content is already
live, and git drops them in the rebase instead of spending builds on them.

**When a merge does not deploy,** check the commit status before anything else:
`gh api repos/faisalibnislam/involets/commits/<sha>/status`. "Deployment rate limited — retry in
24 hours" means the limit, and the window is rolling. `vercel --prod --yes` from a linked
checkout ships the working tree without a push. **Never promote a preview deployment to
production:** every environment variable here is production-only, so a preview was built without
the Convex and Resend credentials. The MCP `create_deployment` tool rejects its own request
body; use the CLI.

**`involets.com` redirects to `www` with a 308.** `curl` without `-L` reports 308 for
everything, which reads as a missing deploy. Since December 2026 the bare domain is served by the project, not
Vercel's domain-level redirect: every path but the root is a 308 from `vercel.json`'s first redirect, and the
root answers 200 (Vercel attaches `vercel.json` headers only to answers, not redirects, and the HSTS preload
list needs `includeSubDomains; preload` on the root) and moves the visitor with the one-line script at the top
of `head()` in `site/layout.mjs`; its canonical link already names www. Do not switch the domain back to a
Vercel redirect while involets.com is on the preload list. Webhooks must target `www.involets.com` — the
Resend inbound one is `https://www.involets.com/api/mail/inbound`.

**The schema ships with the functions, beside the site.** `convex/` is deployed by GitHub on every merge
to `main` that touches it (`.github/workflows/convex.yml`, with the `CONVEX_DEPLOY_KEY` Actions secret),
since October 2026; before that the Vercel build did it, and still does while Vercel holds the key
(`scripts/vercel-build.mjs`), which it should not. The site and the functions now go out side by side,
not one after the other, so a desk change must not need a function that is not deployed yet. Convex refuses a
schema the existing documents do not satisfy: add a field as optional, backfill it, then tighten
it — in that order, in separate deploys. Locally, `npx convex dev` (or `CONVEX_AGENT_MODE=anonymous
npx convex dev` without an account) runs a deployment on this Mac; `scripts/dev-server.mjs` picks
its URL and key up from `.env.local` and `.convex/local`.

**The extension is on the Chrome Web Store** (October 2026,
`https://chromewebstore.google.com/detail/involets/nfpnodnmfkdggjkoabhlpjnllkikemma`, id
`nfpnodnmfkdggjkoabhlpjnllkikemma`). The address lives in `CHROME_STORE` in `site/layout.mjs`
(`/extension`, the help article, the home page and the time-tracking feature page) and in
`involets-desktop.jsx` (the desk's Get Chrome extension and Settings → Time tracking); change both
together. Installed copies update from the store, so **an extension change ships only when a new
version is uploaded there**: set the release's version (`scripts/version.mjs`), run `scripts/build-extension.mjs` and
then `scripts/build-store-assets.mjs` (dev server running), and upload
`store/chrome/involets-chrome-<version>.zip` in the developer dashboard; the steps are in
`extension/README.md` and every listing field is in `store/chrome/listing.md`. Vercel still
rebuilds `public/involets-extension.zip` and `extension/vendor/` on every deploy (not committed);
nothing links to the zip now. Keep the permissions to what Chrome's popup uses: `idle` was dropped
because only the Mac app asks about time away, so `background.js` runs its idle code only where
`chrome.idle` exists (the Mac's `chrome-shim.js`). The connect page takes the extension's id from
its query string, so the store copy needed no change there.
