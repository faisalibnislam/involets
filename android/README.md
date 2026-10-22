# Involets for Android

The timer, on a phone or a tablet: what the Chrome extension's popup does, and
nothing else. Today's entries and the week, Start and Stop on each, Add time,
editing an entry, the spaces you belong to, and Open Timesheet for everything
the desk does.

Outside the app, a running timer is an ongoing notification with the clock in
it and Stop beside it (on Android 16 it is promoted to the status bar and the
lock screen as a Live Update), and the home screen widget shows today's total
with one button, or the running clock with Stop.

## How it is put together

Kotlin and Jetpack Compose, one activity, Android 8 (API 26) and later.

- `data/Client.kt` is the way to the account, and a port of
  `ios/Shared/Client.swift`. Both follow `extension/background.js` rule for rule
  (the same API, a refresh token spent once, only a refused renewal ending a
  sign-in, offline Start and Stop kept with their moment, 409 answered with a
  switch). Read that README for the reasons. The app, the widget, the
  notification's Stop and the background refresh share one process, so one
  `Mutex` keeps renewals to one at a time.
- `data/Vault.kt` holds the sign-in, sealed with an AES key that never leaves
  the Android Keystore, and everything else in plain preferences. Backup is off:
  a restored copy could not open the sign-in anyway.
- `live/` covers the notification (`Live.kt`), Stop and Start from outside the
  app (`TimerReceiver.kt`), the widget (`TimerWidget.kt`, a RemoteViews
  layout with a `Chronometer` the launcher counts itself) and a quarter-hourly
  `SyncWorker`, so a timer stopped on the desk stops here too.
- `ui/` holds the screens, drawn on the product's paper (`Theme.kt`): white,
  pills, Inter and Inter Tight, Lucide icons, light only.

## Signing in

- **Email and password**, then the six-digit code when the account asks for one.
- **Continue with Google** opens Google in a Custom Tab with the web client and
  comes back to `involets://auth?code=…`.
- **Connect from your desk**: Settings → Time tracking → Connect a phone shows
  `involets://connect?code=…` as a QR code. The app scans it with Google's code
  scanner (Play services' own camera screen, so no camera permission), or the
  phone's camera opens the app with it.

The account menu's "Delete account…" opens the desk on Settings → Account,
which Google Play asks of an app that can open an account (Continue with Google
can).

## Drawings and faces

`scripts/assets.mjs` writes the vector drawables from the site's own files: the
Lucide icons, the wordmark and the mark, Google's G, and the adaptive launcher
icon (`public/icons/icon.svg`'s gradient behind the white mark, with a
monochrome layer for themed icons). `scripts/fonts.py` cuts Inter and Inter
Tight (`public/app/fonts`) to static Regular and Medium TrueType files. Both
outputs are committed. The sixteen avatars are copied from
`public/app/avatars` at build time.

## Building

```bash
android/build.sh
```

That builds the debug app and, with an emulator or a phone connected, installs
and opens it. It also runs `adb reverse tcp:4321 tcp:4321`, because debug
builds talk to the dev server on `http://localhost:4321` (run it, and
`npx convex dev`, first). The bridge is lost when the emulator restarts; run
the script again. Release builds talk to `https://www.involets.com`.

```bash
android/build.sh --release
```

That makes the signed bundle for Play,
`app/build/outputs/bundle/release/app-release.aab`. It is signed with the
upload key, `~/.android-keys/involets-upload.jks` (alias `involets-upload`),
whose password is the login Keychain item `involets-android-upload`. Play App
Signing holds the key the app is finally signed with. The version code is the
hour of the build (`yyMMddHH`), passed in by `build.sh` as `-PversionCode` (Gradle's
configuration cache would otherwise keep the first build's hour). The version name
is the one version every platform shares, written by `scripts/version.mjs`.

Gradle 9.8 and the Android Gradle plugin 9.4 need JDK 17
(`brew install openjdk@17`); the script points `JAVA_HOME` at it.
