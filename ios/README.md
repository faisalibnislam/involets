# Involets for iPhone and iPad

**Being rebuilt (November 2026).** The app is being rebuilt as a smaller one:
a fixed grid of the desk's core apps on the wallpaper, each app full screen
under its own bar, with no pages, dock, widgets or rearranging on the home
screen. Bundle ID `app.involets.Involets`, App Group `group.app.involets`,
iOS 26. Done so far: the project, the paper controls (`App/UI`), the shell
(`App/Shell`), signing in (`App/Session`, phase 1), and the timer and the
Timesheet (`App/Timer`, `App/Apps/TimesheetApp.swift`, phase 2), and the
desk's records with Projects and Clients (`App/Data`, phase 3; its sync rules
are tested in `Tests/`), and Invoices (`App/Apps/InvoicesApp.swift`, phase 4;
the PDF, `App/Data/InvoicePDF.swift`, is set in the brand's own faces, fetched
once from the site and Fontsource and kept in Caches), and Overview, Reports,
Trash and Account with the reminders (phase 5; deleting the account is real,
last on the Account page, behind the email typed back). Every app on the home
screen now works; companies' member picker comes next. What follows describes the client, the sign-in and the
widget, which carry over; this file is rewritten when the rebuild is done.

The timer, on a phone: what the Chrome extension's popup and the Mac panel do,
and nothing else. Today's entries and the week, Start and Stop on each, Add
time, editing an entry, the spaces you belong to, and Open Timesheet for
everything the desk does.

Outside the app it is on the lock screen and in the Dynamic Island while a
timer runs (a Live Activity), and on the home screen as a widget with today's
total and one button.

## Why it is not background.js

The Mac app carries `extension/background.js` and runs it in a hidden web view.
That works on a Mac because the app is always running. On a phone it is not:
the widget and the Live Activity's Stop button run in their own processes,
often while the app is suspended or not running at all, and neither can host a
web view. So the client is native (`Shared/Client.swift`), and it follows
`background.js` rule for rule:

- the same API: `/api/extension`, `/api/timer/start|stop`, `/api/entries`,
  `/api/session?action=register`, and Convex Auth's `auth:signIn` for the
  password, the device code, Google and the refresh token;
- **a refresh token is spent once**, so only one renewal runs at a time, across
  the app, the widget and the intents (an `flock` on a file in the App Group),
  and whoever waited reads the session again before trying;
- **only a refused renewal ends a sign-in**, never a network that is down;
- Start and Stop with no connection are kept with their moment and sent in
  order when it is back;
- Start while another timer runs switches: the server's 409 is answered with a
  stop at the same moment, then the start;
- a company the person has left falls back to their personal space.

`Shared/` is compiled into both the app and the widget extension. The session
is in the keychain (shared through `7K32QQ2FX8.com.airlystudio.involets.shared`,
readable after the first unlock so a Stop on the lock screen works); the last
snapshot, the space and the waiting acts are in the App Group
`group.com.airlystudio.involets`.

## Signing in

- **Sign in with Apple** (the App Store asks for it beside Google): Apple's own
  sheet, whose identity token the server checks against Apple's keys
  (`convex/lib/apple.ts`, provider `apple` in `convex/auth.ts`). An address
  Apple has verified opens the account that has it; a hidden one arrives as a
  private relay address and a new account. With `APPLE_SIGNIN_KEY` and
  `APPLE_SIGNIN_KEY_ID` set on the deployment, the server keeps Apple's refresh
  token and revokes it when the account is deleted.
- **Email and password**, then the six-digit code when the account asks for one.
- **Continue with Google**: `ASWebAuthenticationSession` opens Google with the
  web client and comes back to `involets://auth?code=…`, which Convex Auth's
  redirect callback allows (`convex/auth.ts`).
- **Connect from your desk**: Settings → Time tracking → Connect a phone shows
  `involets://connect?code=…` as a QR code. The app scans it (VisionKit), or
  the phone's own Camera opens the app with it. The code is single-use and
  lasts five minutes (`convex/devices.ts`, kind `phone`).

Creating an account and resetting a password stay on the site, where the
confirmation email is. Deleting one too: the account menu's "Delete account…"
opens the desk on Settings → Account (`/app?app=settings&tab=account`), which
is what the App Store asks of an app that can open an account.

## The look

Light only, like the popup: white paper, pills, Inter and Inter Tight from
`public/app/fonts` (registered with CoreText as they are), Lucide icons from
`node_modules/lucide-static` as template images, and the wordmark from
`public/app/logo`. `Shared/Theme.swift` holds the few colours, as the Mac's
does. `scripts/assets.mjs` writes `Assets.xcassets` (the icons and the app
icon, which is `public/icons/icon.svg` drawn square and full-bleed); run it
again when an icon is added. `scripts/resources.sh` copies the fonts and the
avatars into the bundle at build time.

## Building

```bash
ios/build.sh
```

That generates `Involets.xcodeproj` from `project.yml` (XcodeGen; the project
is not committed) and builds for the simulator. Debug builds talk to the dev
server on `http://localhost:4321`, so run it (and `npx convex dev`) first;
Release builds talk to `https://www.involets.com`.

```bash
ios/build.sh --archive
ios/build.sh --export
ios/build.sh --upload
```

These make a signed Release archive (team `7K32QQ2FX8`, automatic signing,
build number from the time), export the `.ipa` (Apple Distribution), or send it
to App Store Connect for TestFlight. Archiving and exporting sign through the
Apple Account signed in to Xcode: automatic signing has to register the App
Group and make a development profile (which needs an iPhone or iPad registered
to the team), and Xcode's signing service refused to do that for the App Store
Connect API key. The upload uses the key. Uploading is a release: run it on
purpose.

## Testing

- Live Activity buttons and widget buttons work in the simulator, but the
  first tap on a dimmed lock screen only wakes it, and the simulator's
  screenshots can lag a few seconds behind what it shows. Read what really ran
  in the log: `xcrun simctl spawn booted log show --last 1m | grep "Starting to run action"`.
- A connect link can be opened without a camera:
  `xcrun simctl openurl booted "involets://connect?code=…"` with a code from
  `IVDB.auth.deviceCode('phone')` in a signed-in desk's console.
