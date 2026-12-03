# Changelog

Every release of Involets, newest first. Written by `node scripts/version.mjs` from
`releases.json`; change that file, never this one.

## Version 1.17.11 — Big update

2026-12-03 13:34 UTC · tag `v1.17.11`

The iPhone and iPad app is rebuilt as the web app, screen for screen: the desk's look and layout on iPad, the phone layout on iPhone, with Support and Brand in the app for the first time.

Added:

- Support in the iPhone and iPad app: your tickets, their threads with attachments, the emails we sent you, and help
- The Brand editor in the iPhone and iPad app, with a live preview of your invoice
- The desk on iPad: the menu bar, the dock, windows with workspace tabs, and the timer, Today and Unbilled widgets

Improved:

- The iPhone app looks and works like the web app on a phone: the home screen with the timer and every app, and each app full screen with the same controls as the desk
- Every screen in the iPhone and iPad app: Overview, Timesheet, Projects, Clients, Invoices, Reports, Settings, Search and notifications
- The Mac installer window has Involets' own look
- The website loads over a secure connection from the first visit, and search engines see accurate page titles and dates

## Version 1.16.11 — Small update

2026-12-02 14:22 UTC · tag `v1.16.11`

The iPhone and iPad app is light only: it keeps Involets' paper look whatever the phone's appearance.

Improved:

- The iPhone and iPad app, its home screen widget and its Lock Screen timer stay light when the phone is in dark mode

## Version 1.16.10 — Small update

2026-12-01 13:42 UTC · tag `v1.16.10`

Error reporting to Sentry on the desk, the site, the API and Convex, and crash reports from the Mac, iPhone, iPad and Android apps. Reports carry only an anonymous account id.

Added:

- Crash and error reports from the Mac, iPhone, iPad and Android apps, carrying no email, name, IP address or screenshot
- Error reports from the desk, the website and the server, so problems are found and fixed sooner

Improved:

- The privacy policy names Sentry and says exactly what a report carries

## Version 1.16.09 — Small update

2026-11-27 06:12 UTC · tag `v1.16.09`

Space Cherries LLC named as the operator, Continue with Apple, and a more adaptive Android app.

Added:

- Continue with Apple on the desk's sign-in and in the Mac app.
- Space Cherries LLC, of Alexandria, Virginia, is named as the operator in the legal pages, the site, the apps and the store listing.

Improved:

- iPhone and iPad: words, the tab bar and the timer read on any wallpaper; shortcut icons stand free; polish throughout.
- Android: layouts follow the window on phones, tablets, foldables and Chromebooks, with a draggable list-and-page divider, bars that hide on scroll, tooltips and keyboard shortcuts (Ctrl+S, F5, Alt+Left).

Fixed:

- Android: a save is no longer cut off when the window is resized, folded or turned, and the app no longer closes when left on Settings with a large invoice logo.

## Version 1.16.08 — Big update

2026-11-24 00:34 UTC · tag `v1.16.08`

New native apps: the iPhone and iPad app and the Mac menu bar app are rebuilt from scratch to feel at home on Apple's platforms.

Added:

- A new iPhone and iPad app built with Apple's own controls: a tab bar and an iPad sidebar, Liquid Glass, and light and dark mode.
- On iPhone and iPad: Settings, Search, a Control Center control, Siri and Shortcuts, and Spotlight for projects, clients and invoices.
- A new Mac menu bar app written natively: the running clock in the menu bar, a right-click project menu and a shortcut that works anywhere.

Improved:

- The Mac app signs in from its own panel, with your email and password, Google, or your desk's code.
- The Mac app now needs macOS 26 or later. Older Macs keep the previous version, which still works.

## Version 1.15.08 — Big update

2026-11-19 11:36 UTC · tag `v1.15.08`

The iPhone and iPad app lets you change the wallpaper, every platform is faster to load and nicer to use, and the site now offers all the apps.

Added:

- Change the wallpaper on iPhone and iPad from Account. The choice follows you to the desk.
- The site and the desk list the iPhone and iPad app beside the Mac app and the Chrome extension.

Improved:

- Wallpapers and fonts download lighter and are cached longer, so the site and the desk open faster.
- The iPhone home screen widget refreshes only when what it shows has changed.
- Every button on the site shows a keyboard focus ring, and small controls on the iPhone and iPad are easier to tap.
- The extension popup and the Mac panel show a steadier running clock, and the Mac panel respects Reduce Motion.
- The site's copy reads more plainly.

Fixed:

- The menu bar's timer no longer changes width every minute and nudges the items beside it.

## Version 1.14.08 — Small update

2026-11-16 04:24 UTC · tag `v1.14.08`

Fixes across the Mac app, the Chrome extension and the desk, and a privacy policy that says what is true today.

Improved:

- The privacy policy now says where data is stored (the United States), which companies handle it, what the Mac app reads, and that there are no cookies.

Fixed:

- Mac app: the week stays on screen when you go offline, and the clock stays in the menu bar.
- Mac app: a refused start or save stays on screen in plain words until the next act goes through.
- Mac app: Start from the add-time sheet keeps Billable off when you switch it off, and a time it cannot read no longer starts a timer instead.
- Mac app: closing the lid or locking the screen with a timer running now asks what that time was, and says how long you were really away.
- Mac app: Connect works from an earlier tab, says why when it fails, and the panel recovers if its hidden worker stops.
- Extension: a press made offline is sent once, in order, and never lost when another is made meanwhile.
- Extension: Alt+Shift+T does nothing until the extension is connected, and a slow worker no longer shows the sign-in screen.
- Desk: notices show amounts in the right currency format, and an overdue invoice's real due date.
- Error messages say company, never team.

## Version 1.14.07 — Small update

2026-10-28 · commit `0e948debc2e4`

Sparkle updates, Developer ID signing, notarised download

## Version 1.14.06 — Small update

2026-10-28 · commit `bd55933d4309`

The Mac app and the extension carry the connect fix

## Version 1.14.05 — Small update

2026-10-24 · commit `b96fc8cf31c6`

iPhone and iPad: rearranging like the iPhone's home screen, apps zoom out of their icons

## Version 1.14.04 — Small update

2026-10-23 · commit `5826f68c1ed2`

Sign-in on the wallpaper, home scrolls under the bar, PDF names

## Version 1.14.03 — Small update

2026-10-23 · commit `f04427b5ac6c`

iPhone and iPad: menus and pickers on our own layer, no glass anywhere

## Version 1.14.02 — Small update

2026-10-23 · commit `8448ef2e1068`

iPhone and iPad: our own controls instead of system glass; Delete account out of the menu

## Version 1.14.01 — Small update

2026-10-23 · commit `10e48c4585f0`

iPhone and iPad: edge swipe back, dragging, the dock menu, the iPad window bar, Clients like the desk

## Version 1.14.00 — Big update

2026-10-23 · commit `49f6e5d92c92`

iPhone and iPad: the desk's phone home, native, with the desk's apps

## Version 1.13.00 — Big update

2026-10-23 · commit `29c7c23d8e75`

One version for every platform

## Version 1.12.01 — Small update

2026-10-22 · commit `dee32d695016`

Sign in with Apple in the iPhone app; Delete account in both apps; Android sign-in hang fixed

## Version 1.12.00 — Big update

2026-10-22 · commit `99f8d30e1cdf`

iPhone, iPad and Android apps: the timer, with Connect a phone on the desk

## Version 1.11.00 — Big update

2026-10-17 · commit `d7e8f5bc2448`

Continue with Google on the sign-in and sign-up cards, behind GOOGLE_SIGNIN; Set a password for Google-only accounts

## Version 1.10.08 — Small update

2026-10-16 · commit `6bd27382e1cc`

Chrome extension on the Chrome Web Store: site, help, desk and notes link to it

## Version 1.10.07 — Small update

2026-10-16 · commit `9d2916585697`

Chrome Web Store: package, listing text and images; idle permission dropped; site switch behind CHROME_STORE

## Version 1.10.06 — Small update

2026-10-11 · commit `943ce83585ad`

Phone: the avatar opens the account menu, with Log out

## Version 1.10.05 — Small update

2026-10-06 · commit `1688e04f4883`

Faster loading without Babel or unpkg; server-side security fixes

## Version 1.10.04 — Small update

2026-10-05 · commit `dafb87cb870c`

The desk's own right-click menu everywhere; the custom arrow on every page

## Version 1.10.03 — Small update

2026-10-04 · commit `595f3cba5a44`

Partially billed badge; client menu and Delete in the edit dialog; client phone, website and currency saved; member avatars; space remembered on the account

## Version 1.10.02 — Small update

2026-10-04 · commit `ddd69dec989e`

PDF export fix; People tab; invoice background; delete companies; per-invoice contacts; No client, archived clients, invoice client filter

## Version 1.10.01 — Small update

2026-10-04 · commit `dd28e9f9dff3`

Settings per space: Companies list, Branding tabs, joined companies and leaving, member read-only views

## Version 1.10.00 — Big update

2026-10-04 · commit `51753dc22b2c`

Teams become companies: one Company tab per space, a Plan tab, per-company branding and payments

## Version 1.9.01 — Small update

2026-10-04 · commit `6d80657c8424`

The save guard: a desk that empties by mistake can no longer wipe a space

## Version 1.9.00 — Big update

2026-10-04 · commit `98100663fd2e`

Recurring projects; several teams per plan; Safari crash fix; logos and layout

## Version 1.8.02 — Small update

2026-10-04 · commit `9341bc6a5e4b`

Mac app redesign, DMG, updates and team spaces; client logos; phone picker

## Version 1.8.00 — Big update

2026-10-04 · commit `f839d16cdbbd`

Member picker on every team screen; Settings and Safari on the phone

## Version 1.7.02 — Small update

2026-10-04 · commit `e99ddf3bd0a1`

The phone: one floating pill bar, no dock or widgets, menus that open, wallpaper to the edges

## Version 1.7.01 — Small update

2026-10-03 · commit `23d80fee3880`

Reports by member; client logos; the move dialog on top
