# Involets — handoff

> Read this first if you are a Claude (or any agent) picking this project up, on this Mac or another one. Then read CLAUDE.md / AGENTS.md. Keep this file current: after every change to the project, update "Current state", "Next steps" and "Change log", and commit it.

Last updated: 2026-12-30 · Written on: Faisal's MacBook Pro M5

## 1. What this is

Involets is time tracking and invoicing for freelancers and small companies, drawn as a desktop environment (wallpaper, menu bar, dock, widgets, draggable windows). Personal use is free with every feature; the Company plan is $6/month or $60/year per company (up to 30 people, never per seat).

Status: **shipped and live**, current release **1.15.08** (2026-11-19). One version number covers every platform.

| Platform | Where it lives / is sold |
| --- | --- |
| Web desk | https://www.involets.com/app (Vercel) |
| Marketing site, help centre, guides, compare pages | https://www.involets.com (static HTML generated from `site/`) |
| Staff console | https://www.involets.com/admin |
| Chrome extension | Chrome Web Store, id `nfpnodnmfkdggjkoabhlpjnllkikemma` |
| Mac menu bar app | Direct download, notarised DMG at `/downloads/Involets.dmg`, Sparkle auto-update (no Mac App Store build) |
| iPhone and iPad app | Rebuilt November 2026; TestFlight. App Store link on the site is still a placeholder (`id0000000000`), so it is not public on the App Store yet |
| Android | Exists in `android/` but is **paused**: no work, builds or Play uploads unless the owner asks by name |

## 2. Where it lives

- GitHub: `https://github.com/faisalibnislam/involets` (remote `origin`). Default branch `main` (squash-merged PRs).
- Current branch on this Mac: `release-1.15.08` (same content as `origin/main` at `ea97c103 Release 1.15.08 (#304)`).
- Path on this Mac: `/Volumes/Corsair/Github External/Airly Studio External/involets`, also reachable as `~/Documents/GitHub/Airly Studio/involets` (that folder is a symlink to the Corsair drive). On a new Mac: `git clone https://github.com/faisalibnislam/involets.git`.
- Backend: Convex production deployment `adept-sardine-864` (public URL, referenced in `vercel.json`).
- Related: `supabase/` is history only (the database before the move to Convex in September 2026). No shared packages with other repos.

## 3. Setting up on a new Mac

Toolchain seen on this Mac: Node v24.22.2 (package.json requires >= 20; CI uses Node 24), npm (lockfile is `package-lock.json`), Xcode 27.2, Swift tools 5.9+ for `macos/` (SwiftPM), XcodeGen for `ios/project.yml` (the generated `Involets.xcodeproj` is committed), `dmgbuild` (Python) for the Mac DMG, Vercel CLI, `gh`.

```bash
git clone https://github.com/faisalibnislam/involets.git
cd involets
npm install
npx convex dev                         # your own Convex dev deployment; writes .env.local
# or, without a Convex account:
CONVEX_AGENT_MODE=anonymous npx convex dev
node scripts/dev-server.mjs            # http://localhost:4321
```

Config: copy `.env.example` to `.env.local` for local work (names in section 7). There is no `.env.local` on this Mac right now; `.convex/local/default` holds the local anonymous deployment state.

Signing: team `7K32QQ2FX8`, automatic signing for iOS. Mac app signs with "Developer ID Application: Abu Mohammad Faisal (7K32QQ2FX8)" found in the login Keychain by `macos/build.sh`.

Accounts the machine needs: GitHub (`gh auth login`), Vercel CLI (project linked to the `involets` Vercel project; no `.vercel/` folder is checked out here), Convex (`npx convex login`), Xcode signed into the Apple Developer account for team 7K32QQ2FX8, Chrome Web Store developer dashboard (browser, for uploads), Stripe and Resend dashboards (browser).

## 4. Architecture

- **The desk** (`public/app.html`, `public/app/*.jsx`): plain React 18 scripts, no bundler. Modules publish into `window` namespaces (`IV`, `IVC`, `IVS`, `IVADD`, `IVMETA`, ...), filled in place with `Object.assign`. Since October 2026 `scripts/build-app.mjs` precompiles every `public/app/*.jsx` to `public/app/dist/*.js` with esbuild during the Vercel build (not committed); the dev server compiles on request. Below 560px the desk lays itself out as a phone. The DC runtime is `public/support.js` (has local "Involets patch" edits).
- **Design system**: `public/_ds/involet-design-system-8d248931-.../`; style against its tokens, compose its components.
- **Convex backend** (`convex/`): `schema.ts`, `auth.ts` (Convex Auth: password + 8-digit codes via Resend, device codes, Google, Apple), `desk.ts` (`load` live query, `save` diff with the mass-delete guard and the `graveyard` table), `teams.ts`, `billing.ts`, `support.ts`, `mail.ts`, `admin.ts`, `timer.ts`, `twofa.ts`, `sessions.ts`, `account.ts`, `server.ts` (narrow `SERVER_SECRET` entry), `lib/access.ts` (every public function starts with `requireTrusted`/`requireUser`/`requireStaff`), `lib/apple.ts`.
- **Vercel endpoints** (`api/`): timer API for the extension and Mac app, billing (Stripe), support, inbound mail (`api/mail/inbound.js`), `api/config.js` (public config and CSP reports). They call Convex with the caller's token (`api/_lib/convex.js`).
- **Marketing site** (`site/*.mjs`) generated into `public/` by `node scripts/build-site.mjs && node scripts/build-seo.mjs`. Output is committed.
- **Chrome extension** (`extension/`): MV3, `background.js` is the timer logic shared with the Mac app.
- **Mac app** (`macos/`): SwiftPM package (`Package.swift`, macOS 13+, Sparkle 2.10.0 pinned). Native SwiftUI panel (`PanelView.swift`, `Model.swift`, `Theme.swift`, `Updater.swift`) in front of the extension's own `background.js` run in a hidden web view via `Resources/chrome-shim.js`. Bundle ID `com.involets.menubar`.
- **Native Mac app, not shipped** (`macos-native/`, November 2026): a from-scratch Swift rewrite of `macos/` as a menu bar app only (the owner's choice: no window). Status item, popover panel, right-click quick start, ⌥⇧T, Settings; `Timer/Client.swift` follows `background.js` rule for rule (no web view). Same bundle ID, feed and EdDSA key; macOS 26+. Adopts the old app's sign-in from `~/Library/Application Support/Involets/storage.json`. `macos-native/README.md` has the map, the self test and how to publish it.
- **iOS/iPadOS app** (`ios/`): SwiftUI, iOS 26, XcodeGen. `App/Shell`, `App/Session`, `App/Timer`, `App/Data` (`DeskStore.swift`, `DeskSync.swift` mirror `desk:load`/`desk:save`), `App/Apps`, `App/UI` (own "paper" controls, no system Liquid Glass), `Shared/Client.swift` (follows `background.js` rule for rule), `Widgets` (widget + Live Activity), `Tests`, `UITests`. `ios/README.md` has the full map.
- **Android** (`android/`): Kotlin/Gradle, paused.
- **External services**: Convex (DB + functions + auth), Vercel (hosting + endpoints), Resend (outbound and inbound mail), Stripe (Company plan), Google and Apple sign-in, Vercel Analytics, frankfurter.dev (currency rates), jsDelivr (invoice PDF fonts).
- **Persistence on the client**: versioned localStorage keys (`involet.data.v4`, `involet.store.meta.v1`, ...). Change the shape means bump the key.

## 5. Build, run, test

```bash
node scripts/dev-server.mjs                      # local site + desk + api on :4321
node scripts/build-site.mjs && node scripts/build-seo.mjs   # regenerate the marketing site into public/ (commit output)
npm run build                                    # build the Chrome extension zip
npm run vercel-build                             # what Vercel runs (also version --check)
bash scripts/check-vercel-build.sh               # build against what Vercel is actually given (.vercelignore applied)
npm test                                         # node --test scripts/version.test.mjs scripts/inbound.test.mjs
node scripts/version.mjs prepare                 # what a release would contain
node scripts/version.mjs --check                 # all version files agree
```

Mac app (from `macos/`):

```bash
./build.sh              # build/Involets.app
./build.sh --install    # /Applications/Involets.app
./build.sh --dmg        # universal, signed, notarised, stapled public/downloads/Involets.dmg + appcast.xml + mac.json
```

iOS (from `ios/`): `./build.sh` (build/sign), `./build.sh --export` (.ipa), `./build.sh --upload` (TestFlight; a release step, ask first). Tests: `xcodebuild ... test` on scheme `Involets` (exact destination flags unverified; see `ios/README.md`).

Verify in a browser: test every edit in a **new tab**, and against both `http://localhost:4321` and `http://127.0.0.1:4321` (separate storage = first visit). Check PDFs with `qlmanage -t -s 1200 -o /tmp/out file.pdf`, not a browser.

## 6. Release / deploy

- **A push/merge to `main` deploys production on Vercel** (Vercel git integration; every push to any branch also builds a preview). The account is on Vercel's free plan with a 100-deployments-a-day limit, so batch pushes and push only when the owner asks.
- **GitHub Actions**: `convex.yml` deploys `convex/` to production on pushes to `main` touching `convex/**` or the lockfile (secret `CONVEX_DEPLOY_KEY`); `extension.yml` checks the extension build; `audit.yml` runs `npm audit` (high/critical fail) on changes and weekly.
- **Versioning**: MAJOR.UPDATE.PATCH, set only by `node scripts/version.mjs release patch|update` when the owner calls a release (major only with the owner's explicit word and `--major-authorized`). It writes `version.json`, `releases.json`, `CHANGELOG.md`, the desk, `extension/manifest.json`, `ios/project.yml`, `android/app/build.gradle.kts`. Then commit, `node scripts/version.mjs tag`, push the tag only when asked.
- **A release ships all platforms together**: desk deploys; Mac DMG rebuilt with `macos/build.sh --dmg` and committed (Vercel cannot build it); extension packaged (`scripts/build-extension.mjs`, then `scripts/build-store-assets.mjs` with the dev server running) and uploaded by the owner from `store/chrome/involets-chrome-<version>.zip`; iOS archive uploaded to TestFlight (ask first). Android skipped while paused.
- Never promote a preview deployment to production (env vars are production-only). If a merge does not deploy: `gh api repos/faisalibnislam/involets/commits/<sha>/status` (rate limit). `vercel --prod --yes` ships the working tree without a push.
- Schema changes: add a field optional, backfill, then require, in separate deploys.

## 7. Secrets and accounts (locations only, never values)

| Secret | Where it lives | Moving to a new Mac |
| --- | --- | --- |
| `CONVEX_URL`, `RESEND_API_KEY`, `MAIL_FROM`, `MAIL_REPLY_TO`, `APP_URL`, `RESEND_WEBHOOK_SECRET`, `RESEND_READ_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `SERVER_SECRET`, `GOOGLE_SIGNIN`, `PHONE_APPS`, `INVOLETS_ENV` | Vercel project env (Production only; staging branch scoped by `scripts/setup-staging-env.sh`) | Nothing to move; `vercel env pull` if a local copy is needed |
| `CONVEX_DEPLOY_KEY` | GitHub Actions secret (repo Settings > Secrets > Actions). CLAUDE.md says Vercel may still hold it too, which it should not | Nothing to move |
| Convex deployment env: `RESEND_API_KEY`, `JWT_PRIVATE_KEY`, `JWKS`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `APPLE_CLIENTS`, `APPLE_SIGNIN_KEY`, `APPLE_SIGNIN_KEY_ID`, `SERVER_SECRET`, `SITE_URL`, `CUSTOM_AUTH_SITE_URL` (names found in code) | Convex dashboard / `npx convex env` on deployment `adept-sardine-864`. `scripts/convex-auth-keys.mjs` regenerates the JWT pair (signs everybody out) | Nothing to move |
| Local dev values | `.env.local` (not present on this Mac now; created by `npx convex dev`) | Recreate |
| Notarisation | Keychain profile **`involets-notary`** (Apple ID + app-specific password, team 7K32QQ2FX8) used by `macos/build.sh --dmg` | Recreate with `xcrun notarytool store-credentials involets-notary ...`, or switch the script to the account-wide `airly-notary` profile |
| Sparkle EdDSA private key | Login Keychain of the releasing Mac, Sparkle account `involets`. **Without it no Mac update can be published** | Export: `.build/artifacts/sparkle/Sparkle/bin/generate_keys --account involets -x <file>`; import on the new Mac with `-f <file>`; delete the file afterwards |
| Developer ID / Apple Development / Distribution certs | Login Keychain (team 7K32QQ2FX8) | Export .p12 from Keychain Access or let Xcode recreate |
| App Store Connect API key `HS88CK5RQF` (issuer in global CLAUDE.md) | `~/.appstoreconnect/private_keys/AuthKey_HS88CK5RQF.p8`, used by `ios/build.sh --upload` | Copy the .p8 file securely; never read or commit it |
| Stripe, Resend, Google Cloud OAuth, Apple Sign in key, Chrome Web Store | Their web dashboards (owner's accounts) | Sign in on the new Mac |

## 8. Rules and conventions

Read `CLAUDE.md` (long, authoritative), `README.md`, `macos/README.md`, `ios/README.md`, `extension/README.md`. The ones newcomers break most:

- Edit `site/`, never the generated HTML in `public/`; rebuild and commit the output.
- Never edit `CHANGELOG.md` or bump a version by hand; only `scripts/version.mjs` on the owner's call.
- Push only when asked; batch commits; rebase onto `origin/main` before pushing (main squash-merges).
- Never test by emptying the live store in a signed-in tab (the desk autosaves; see the save guard).
- Every new Convex public function starts with `requireTrusted`/`requireUser`/`requireStaff`.
- Desk globals: pre-create namespaces and fill with `Object.assign`; read shared state off `window` at call time.
- Inline styles in DC templates; tokens not raw hex; Money and Duration helpers; no emoji; sentence case.
- No pointing/grab hand cursors anywhere; no browser right-click menu on the desk.
- No system Liquid Glass controls in the iOS app (use `ios/App/UI` controls).
- Account deletion lives only at the foot of account settings, never in menus.
- A change to how the desk stores a record also changes `ios/App/Data/DeskStore.swift`; a timer change in `background.js` also changes `ios/Shared/Client.swift`. Note Android-relevant changes in commit messages.
- Ask before every TestFlight/App Store upload. Never commit `NOTARIZE=0` output or an appcast built with `UPDATE_BASE`.

## 9. Current state (as of 2026-12-28)

**Brand guidelines (2026-12-30), shipped with the `brand-guidelines` PR:** `/brand`, one page with overview, voice, logo, color, typography, visual language, motion and examples (`site/brand.mjs`, `brand.css`, `brand.js`). No logo animation existed, so two were made from the logo's own paths (`site/logo-motion.mjs`, `logo-motion.js`), used on that page only, where they loop with a Pause button (the owner's choice; still under reduced motion). It opens on the wallpaper, the logo and the dock, playing the power-on once a session (the owner's choice), has a Merchandise section of ideas (cards, shirt, shorts, mugs, bags and more; none of it exists or is for sale; prompts in `docs/brand-merch-prompts.md`), and every product view is HTML (`site/brand-screens.mjs`). It is in the sitemap but nothing links to it yet.

**Read-only API (2026-12-27), live 2026-12-27, PR #343:** Settings → Connections makes a key (`ivk_…`) for the space on screen, and another app reads that space with it.
- `GET /api/v1/me` answers `{ id, name, kind }`; `GET /api/v1/invoices?cursor=` answers `{ data, next_cursor }`, 100 at a time, oldest first. Errors answer `{ message }`: 401 for a key that doesn't work, 429 with `Retry-After` past 600 requests an hour for one key, 400 for a bad cursor.
- `convex/publicApi.ts` answers, `convex/apiKeys.ts` is the screen's side, `convex/lib/keys.ts` decides whether a key still opens its space, `convex/lib/money.ts` converts amounts, rounded as the PDF prints them. `vercel.json` and `scripts/dev-server.mjs` pass `/api/v1/*` to Convex, so there is no new Vercel function.
- Keys are kept as hashes. A company's key needs its maker to be the owner or an admin, checked on every request; leaving, losing the role, or deleting the company or account deletes the keys.
- The schema gains the `apiKeys` table and the `by_user_team` index on `invoices`. No record changed shape, so the phone and Mac apps notice nothing.
- `scripts/public-api.test.mjs` (in `npm test`) runs `convex/` in memory with `convex-test`.

**Sentry (2026-12-01), on:** the owner's Sentry organization `faisal-islam` (US region) has six projects, each with "Prevent Storing of IP Addresses" on: `involets-web` (browser), `involets-api` (Vercel functions), `involets-mac`, `involets-ios`, `involets-android` and `involets-convex`. `SENTRY_DSN_BROWSER` and `SENTRY_DSN_API` are set in Vercel Production; the three apps carry their DSNs in `CrashReports` (they report from the next release); Convex production (`adept-sardine-864`) has the Sentry exception-reporting integration active. Reports carry the account's opaque id and no IP, email, query, body, screenshot or session ping. See CLAUDE.md, "Errors go to Sentry".

**Release 1.17.11 (2026-12-03, big update, tag `v1.17.11`):** the iPhone and iPad app rebuilt as the web app in SwiftUI (PR #336), plus the Mac installer window, HSTS preload and the SEO work since 1.16.11. The desk is 1.17.11. The native Mac app 1.17.11 is the download and the Sparkle update, notarised and stapled, with the feed's legacy item for macOS 13 to 15 kept. The iPhone/iPad app 1.17.11 (build 202612031400) is uploaded to App Store Connect for TestFlight. The Chrome extension package `store/chrome/involets-chrome-1.17.11.zip` is built (not committed) for the owner to upload; its listing images were not re-rendered (port 4321 was taken) and are unchanged. Android not sent to Play (the owner's choice).

**Operator named (2026-11-27):** Involets is operated by Space Cherries LLC, 5242 Elbetee Lane, Alexandria, VA 22312, USA (www.spacecherries.com). The privacy policy and terms name it with the address (terms add Virginia governing law), every email ends with it (`OPERATOR` in `api/_lib/email.js`), the copyright line is "© <year> Space Cherries LLC" (site footer, desk About, both Mac apps' Info.plist), the site's Organization data has it as `parentOrganization`, and `store/chrome/listing.md` gives it for the Chrome dashboard's publisher fields. Store seller names (Apple: Abu Mohammad Faisal; Play: Airly.io) and the `com.airlystudio.*` bundle IDs are unchanged on purpose. The Mac copyright reaches users only with the next Mac build; the extension's next upload needs nothing new.

**Continue with Apple (2026-11-24, merged as #311, live on the desk):** the desk's sign-in cards and the Mac app's panel open Apple's sign-in page (Services ID `app.involets.web`); `/api/apple/return` hands the token back to the desk or `involets://apple`, which signs in with provider `apple`. Production answers `apple: true` and `/api/apple/return` routes correctly; nobody has yet completed a real Apple sign-in. The Mac app gets the button with the next release.

**Native Android app (2026-11-23):** merged as #305; it adds `android-native/`, a Kotlin and Compose rewrite with the native iPhone app's scope, beside the untouched `android/`, plus an additive Convex provider `google-id` (`convex/lib/googleid.ts`). Lint and 15 unit tests pass; it was run on phone, tablet, foldable and desktop-size emulators against a local backend. Adaptive pass (2026-11-24, branch `claude/android-native-732823`): the activity is remade on every window change with forms, dialogs and navigation kept, pane-sized card grids, a draggable list-detail divider, bars that hide on scroll on phones, tooltips and Ctrl+S / F5 / Alt+Left. Screenshot tests (2026-11-24, same branch): Compose Preview Screenshot Testing at phone, foldable, tablet and desktop for Overview, Projects (list and a project open), Clients, Invoices and the sign-in, on a seeded pretend account; `./gradlew :app:validateDebugScreenshotTest` in `android-native/`, references committed for the owner to review. See `android-native/README.md`. **On Play (2026-11-24):** 1.16.08 (version code 26112412, built from this branch) is live on the Involets record's internal testing track (developer account Airly.io), replacing the old timer app's 1.0.0 there; join link in `android-native/README.md`. Store listing and data safety are not done, so testers see a temporary name.

**Git (only on this Mac unless pushed):**
- Branch `release-1.15.08`, tracking `origin/release-1.15.08`, nothing unpushed against its upstream. Its 3 commits differ by SHA from `origin/main` but the content is identical (squash-merged as #304).
- Uncommitted: only `graphify-out/` (untracked, generated by the knowledge-graph tool; not project work).
- Tag `v1.15.08` exists locally (whether it was pushed is unverified).
- Local-only branches: `backup/ios-polish-old`, `claude/no-glass` (upstream deleted), `version-rules` (upstream deleted).
- Stash: 1 (`stash@{0}` "fluffy-clouds-undone-2026-10-02", on `claude/fluffy-clouds`, touches site files). Exists only on this Mac.
- Worktrees under `.claude/worktrees/`: `feel-better` (interface-polish), `humanize` (apps-everywhere), `ios-rebuild` (ios-home-polish), `ios-wallpaper`, `perf-pass`. None has uncommitted changes. `apps-everywhere` has **15 local commits not pushed** to `origin/apps-everywhere` (site copy humanizer pass and "iPhone and iPad app everywhere"); their content very likely already landed on main as #299/#300 (guess, not verified line by line).
- Many `claude/*` branches are old feature branches already squash-merged into main.

**Recent activity (last ~15 commits on main, newest first):** Release 1.15.08 with notarised Mac DMG, signed appcast and Chrome Web Store images (2026-11-19); interface polish on every platform (#303); performance pass (#302); iPhone/iPad wallpaper picker (#301); iPhone/iPad app offered on the site and desk with a placeholder App Store link (#300); humanizer pass over site/help/legal copy (#299); release 1.14.08 with a corrected privacy policy (#297); kept the App Store record's iOS bundle ID (#296); gitignore cleanup (#295); iPhone/iPad rebuild merged (#292); design skills added (#294); inbound mail filter (2026-10-31); version scheme MAJOR.UPDATE.PATCH (#291); Mac app 1.14.07 with Sparkle and Developer ID (#290); SEO and AI visibility pages (#288).

**What works:** desk, site, Convex backend, Stripe Company plan, Chrome extension on the store, Mac app with Sparkle updates, iOS app on TestFlight.

**Native Mac app (2026-11-23):** built on branch `claude/mac-native-38749d` (worktree `.claude/worktrees/mac-native-38749d`), not pushed, not published. Tests and its self test pass against a local backend; a notarised DMG is in `macos-native/build/downloads/` (gitignored). `public/downloads/` still serves `macos/`'s app.

**Half-done:** iOS App Store listing (placeholder link), CSP still report-only, Convex deploy key possibly still in Vercel, Android paused.

**Native rewrites (2026-11-23), merged; released in 1.16.08 (2026-11-24) for iPhone/iPad and Mac:**
- iPhone and iPad: `ios-native/` (#306), fully Apple-native, on TestFlight as 1.15.08 (202611231617); `ios/` kept so the owner can go back. See `ios-native/README.md`.
- Android: `android-native/` (#305), plus the additive Convex provider `google-id` (deployed); old `android/` untouched and still paused.
- Mac: `macos-native/` (#307), a menu bar app only, is the download and the Sparkle update since 1.16.08 (macOS 26+). Macs on 13–15 get `Involets-legacy.dmg` (old 1.15.08) through a second appcast item.

## 10. Next steps / open work

1. **Creating clients and invoices by key:** live since 2026-12-28 (PR 346, `docs/API-WRITE-PLAN.md`). Tried on 2026-12-27 against a local backend: the native iPhone app on a simulator, Android's own `DeskStore` run from a unit test (not on an emulator: the system images on this Mac are incomplete), and the desk as it is live today with the new server. In all three a payment made by the API stood, a number used twice kept both invoices, and the total stayed as made. Left for the next app releases: after a refusal the iPhone also shows its own "is outstanding again" for a moment; and a phone that sent other changes too gets no message. **Undoing it:** a plain revert is refused by Convex once an invoice has a `rev` or the graveyard a `refused` row. Revert the code and keep `convex/schema.ts` (rehearsed locally). The new site works with the old functions.
   **Connect, Allow (live since 2026-12-28, branch `crossway-connect`):** another app gets in without a pasted key. `convex/oauth.ts` is a small OAuth 2.1 server for public clients (`/.well-known/oauth-authorization-server`, `/oauth/register`, `/oauth/token`, `/oauth/revoke`, passed on by `vercel.json`), and `public/oauth/authorize.html` is the Allow page. What an app gets is a row in `apiKeys` with `app` on it, so a key's rules, limits and clean-ups are its too. Scopes `invoices:read` and `invoices:write`. Access lasts an hour, a refresh token 90 days from its last use and is replaced each time; the one before works for one more minute, in case the answer was lost, and after that ends the connection. Settings, Connections lists the apps. Signed out, the request waits in the tab (`involet.connect.v1`) and the desk sends the person back after signing in, two-factor included. Tried on 2026-12-28 on a local desk with a pretend app. Not tried: signing in with Google or Apple on the way, and whether Vercel passes the caller's address on to Convex. If it doesn't, everybody shares one limit (20 registrations and 600 token requests an hour), so check that after the release. **Undoing it:** revert the code and keep `convex/schema.ts`; the older code refuses these tokens.
   **A link to one invoice (branch `invoice-link`, live 2026-12-28):** every invoice in the API's answers carries `url`, `/app?app=invoices&invoice=INV-0171&space=<id>`, where the id is the one `/me` gives (numbers repeat between spaces). `takeLink` in `involets-backend.js` keeps the link in the tab through sign-in, switches the desk to that space, and falls back with a message when the space isn't the person's or the invoice is gone. Messages on the desk now count their 3.6 seconds from when the power-on screen clears. Tried locally with made-up accounts; not tried by way of Google or Apple.
   **Lines and undo (same branch, live 2026-12-28):** one invoice (`GET /api/v1/invoices/{id}` and the replies to POST) also carries `subtotal`, `tax` and `lines` (`label`, `detail`, `quantity`, `rate`, `amount`), never the list. Only a key or connection with `lines` on its `apiKeys` row gets them, and `/me` then says `lines` in `can`: what was let in earlier was told an app couldn't see time, so it must connect again. `POST /invoices/{id}/status` takes `{ "undo": "paid" }` or `{ "undo": "sent" }`, which names the status it takes back; anything else is 409, and the version before goes to the graveyard. The Allow page, Settings, Connections and the privacy policy say all this.
   **Whose project (branch `invoice-owner`, live 2026-12-28):** every invoice in the API's answers has `owner`, `{ id, name }` or null: the project's owner while they are in the company, by the desk's own rule (`invoicePerson`) but never the invoice's contact person. Null in a personal space. No new permission; the Allow page, Settings, Connections and the privacy policy mention it.
1. **The invoice page on a phone (branch `phone-invoice`, live 2026-12-28):** below 700px the side cards go under the sheet and scroll with it, and Fit shrinks the sheet to the room there is at any width (`InvoicePreviewBody`, `involets-screens.jsx`).
   **Payment details (branch `api-pay`, live 2026-12-29):** a draft made through the API starts with its space's default payment methods (`freshPay`, `convex/lib/pay.ts`), and every invoice gives out its own copy as `pay` to a key or connection that has the new permission: scope `invoices:payment`, its own tick on the Allow page, a switch for keys. Existing connections were told an app can't see bank details, so they must connect again. The shape is in `docs/API-WRITE-PLAN.md`. The site and `convex/` go live together; making a key fails for the minute between them only if the payment switch is on.
   **The PDF (same branch, live 2026-12-29):** it prints the invoice's own payment methods with every account detail (`IVPAY.payOf` and `rowsOf`, shared with the sheet, which no longer cuts the account number to four digits). It takes as many pages as it needs, where a long invoice used to run off its one page with the total, and wrapped descriptions no longer print over each other. An invoice drafted by a recurring project or another app with no methods prints the space's defaults; one made on the desk with none prints none, where it used to print every saved method. Recurring drafts now get the default methods as they are made. The iPhone app's PDF also prints a method's extra instructions (next app release). `android-native/`'s `InvoicePdf.kt` looks for payment fields that don't exist and prints none of them: still to fix.
1. Signed events for invoices are planned there too, and wait until Crossway has a public address.
1. `npx convex dev` 1.52 adds its own block to CLAUDE.md and writes AGENTS.md. Neither is wanted here; undo both before committing.
1. Try Continue with Google and Continue with Apple on the live desk after the sign-in library update; only real accounts can test them.
1. Copy pass (PR #340, live 2026-12-16; sitemap dates PR #341; IndexNow sent for 84 pages): full voice pass with a company "we" and US spelling across the site, help, desk, App Store, emails, extension and the three native apps. Open questions left in the PR: the /pricing title says "$6 a month per company" while the plan covers every company you run; the Projects "Recently deleted" note says deleted projects go after 30 days, and no code purges them; the iPhone Brand screen gives the logo limit as 400 KB in one place and 500 KB in another; the extension's unused install page still says it is not on the Chrome Web Store.
1. Sentry is on (2026-12-01). The Mac, iPhone/iPad and Android apps report from the next release. Check the privacy policy against the Sentry plan's retention.
1. If wanted, change the seller or developer names in App Store Connect, Play Console and the Chrome Web Store dashboard to Space Cherries LLC (none of it can be done from the repo).
1. Native rewrites: the owner tries the new iPhone app on TestFlight. If it is kept, point `scripts/version.mjs` at `ios-native/project.yml`, drive the iPad layout, add UI tests, then retire `ios/`.
1. Put the real App Store URL in `APP_STORE` in `site/layout.mjs` and in `involets-desktop.jsx` once the iPhone/iPad app is approved, then rebuild the site.
2. Upload `store/chrome/involets-chrome-1.17.11.zip` to the Chrome Web Store (built 2026-12-03 on the releasing Mac; rebuild it with `scripts/build-extension.mjs` and `scripts/build-store-assets.mjs` if it is gone). Once TestFlight has processed 1.17.11, hand it to testers and try it with a real account (first real-account run of the rebuilt app). Send Android 1.17.11 to Play's internal track when wanted.
3. When CSP report logs are clean, rename `Content-Security-Policy-Report-Only` to `Content-Security-Policy` in `vercel.json` and `scripts/dev-server.mjs`.
4. Remove `CONVEX_DEPLOY_KEY` from Vercel's env now that GitHub Actions deploys Convex (CLAUDE.md, Shipping).
5. Decide on bundle IDs per the global convention: Mac app is `com.involets.menubar`, iOS `com.airlystudio.involets` (kept deliberately because the App Store record owns it), Android `com.airlystudio.involets`. Renaming the Mac app resets its settings, keychain items and privacy permissions. Ask the owner.
6. Consider switching the notary profile from `involets-notary` to the account-wide `airly-notary`.
7. Mac app handoff via `involets://` URL scheme could be replaced by a loopback listener (macos README) if the app is widely distributed.
8. Android: the native rewrite is in `android-native/` (#305). Still to do: the owner creates an Android OAuth client in the Google project `involets` (package and SHA-1s in `android-native/README.md`) and builds with the web client id; wire `scripts/version.mjs` to `android-native/`; check the widgets, the recurring-draft notification and a real Chromebook; Play Console record later. Old `android/` stays paused.
9. Housekeeping (ask first): prune merged `claude/*` branches, the old stash and finished worktrees.
10. Native Mac app (`macos-native/`): owner to approve; then publish it in a release (README, "Releasing"). Before that, add a second appcast item so Macs below macOS 26 stay on the old app, Continue with Apple is merged (#311): try a real Apple sign-in on www.involets.com, and in the Mac app once a release ships it. If people choose Hide My Email, register `involets.com` (the Resend sender) under Sign in with Apple → Email Communication in the developer portal, or mail to their relay address bounces.
11. Remind the owner in January 2027 to renew the Developer ID certificates (expire 2027-02-01); the Mac DMG cannot be signed without them.

## 11. Gotchas

- The repo lives on an external drive (`/Volumes/Corsair/...`); `~/Documents/GitHub/Airly Studio` is a symlink to it. Without the drive, clone fresh.
- `public/app/dist/` is built at deploy time and not committed; locally the dev server compiles `.jsx` on request. The DC runtime caches compiled modules per tab: test in a new tab.
- Generated site HTML in `public/` is committed and is NOT rebuilt by Vercel.
- `public/downloads/Involets.dmg`, `appcast.xml` and `mac.json` are committed; rebuild them on Mac changes.
- `involets.com` 308-redirects to `www`; webhooks must target `www.involets.com`.
- Preview deployments have no backend env; never promote one.
- The design system bundle publishes globals with the same names as app screens (`DashboardScreen`, ...): never re-export a screen by reading the global.
- Mac `--shot` renders placeholders for TextField/Toggle; use `--shot --sheet` geometry output. Two copies of the Mac app rotate each other's refresh token.
- Convex Auth sessions last a year and expire after 90 days unused; rerunning `scripts/convex-auth-keys.mjs --prod` signs everyone out.
- iOS 26/27 SDK ignores `UIDesignRequiresCompatibility`; system controls draw Liquid Glass, hence the custom controls.
- The Mac package targets macOS 13, not the newer default of 26 in the global conventions (deliberate for reach; unverified).
- Vercel free plan: 100 deployments/day, rolling window.

## 12. Change log

- 2026-12-30: Brand page merchandise, the last four photographs: mugs, shorts, cap and a full-width letterhead (Nano Banana 3), each logo checked (branch `brand-merch-photos`).
- 2026-12-30: Brand page merchandise: tote, notebook, clock, poster, bag and stickers are now realistic photographs (Nano Banana 3 through the Gemini CLI), each logo checked.
- 2026-12-30 — Brand guidelines at `/brand`, with two new logo reveals (shipped with the `brand-guidelines` PR). Checked in headless Chrome at 320, 390, 820 and 1440 px; not checked in Safari or Firefox.
- 2026-12-29 — Invoice PDFs: the invoice's own payment details in full, as many pages as needed, and readable long descriptions (branch `api-pay`, live 2026-12-29). 78 tests; PDFs checked with Quartz.
- 2026-12-29 — Payment details on drafts made through the API, and `pay` in its answers with its own permission (branch `api-pay`, live 2026-12-29). 77 tests.
- 2026-12-28 — The invoice page's "⋯" menu shows again, and page menus open properly on a phone (they collapsed to a line on projects, clients and payment methods too). `Money` rounds the whole amount once, as the PDF does (99.996 read "$99.100"; the bundle is `?v=11`; the extension takes it with its next upload). Deleting an invoice, project or client from its own page goes back to the list instead of closing the main window. New help article `connect-another-app`. In the iPhone app, a refused change no longer leaves its "done" message up (`InvoletsApp.swift`, with the next app release).
- 2026-12-28 — The invoice page fits a phone (branch `phone-invoice`, live 2026-12-28).
- 2026-12-28 — `owner` on the API's invoices: whose project it is (branch `invoice-owner`, live 2026-12-28). 73 tests.
- 2026-12-28 — Invoice lines and undo in the API (branch `invoice-link`, live 2026-12-28). 72 tests, and tried against an open local desk.
- 2026-12-28 — A link that opens one invoice, and `url` in the API's answers (branch `invoice-link`, live 2026-12-28).
- 2026-12-28 — Apps connect with "Connect, Allow" in place of a pasted key (branch `crossway-connect`, live 2026-12-28). Privacy policy updated and dated. 68 tests.
- 2026-12-27 — Creating clients and draft invoices with a key, and the rule that an older copy never replaces a newer invoice (PR 346, live 2026-12-28). 53 tests, and tried on a local desk and backend.
- 2026-12-27 — Read-only API and Settings → Connections, for Crossway (PR #343). Tested in memory and against a local backend with made-up records.
- 2026-12-27 — Sign-in library `@convex-dev/auth` 0.0.95 to 0.0.101, `convex` 1.46.0 to 1.52.0 (the browser file is `convex-1.52.0.browser.bundle.js`) and `ws`, for the December 2026 advisories (#344, live 2026-12-27). On 0.0.95 a password could be guessed without limit through sign-up. Sessions, passwords and codes from before the update keep working (tested by updating a local database in place). `scripts/auth.test.mjs` runs in `npm test`, with `convex-test`.
- 2026-12-01 — Sentry turned on: six projects in `faisal-islam` with IP storage off, the browser and API DSNs in Vercel Production, the app DSNs in `CrashReports`, and Convex's Sentry integration on production.
- 2026-12-01 — Sentry error reporting wired into the browser, the API and the three native apps, off until DSNs are set; CSP allows Sentry's ingest hosts; the privacy policy names Sentry.
- 2026-12-03 — Release 1.17.11 (big update): the rebuilt iPhone and iPad app. Shipped: the desk, the notarised Mac app and feed, the iPhone/iPad build to App Store Connect (202612031400); the extension zip built for the owner to upload; Android not sent to Play.
- 2026-12-03 — iPhone and iPad app rebuilt as the web app in SwiftUI, all nine phases of `ios-native/PLAN-web-rebuild.md`: the web design system, the phone layout, every core app, Support, Brand, notifications and the iPad desk, widgets restyled. Checked in the simulator with sample data on iPhone and iPad; not yet tried with a real account; not uploaded.
- 2026-12-03 — Plan agreed for rebuilding the iPhone and iPad app as the web app in SwiftUI (`ios-native/PLAN-web-rebuild.md`): web phone layout on iPhone, the web desk on iPad, core apps plus Support, notifications, Brand, Companies and desk widgets, no App Store or add-ons, on ios-native's data layer, in nine phases. Not started.
- 2026-12-03 — iPhone: the dock removed (the owner's call); each app's first screen has Home at its top left. iPad keeps the dock. Uploaded to App Store Connect as 1.16.11 (build 202612030507). `ios-native/build.sh --upload` now always archives anew; it had reused a stale archive.
- 2026-12-03 — iPhone and iPad (`ios-native/`): Liquid Glass tab bar, sidebar and glass cards replaced by the desk's look (white pill bar, white timer card, round icon grid, white dock with Home, Timesheet, Projects, Invoices, white timer pill inside apps); the white wash over the wallpaper removed; new Overview app; search fields moved to the top; home screen widget white. Not released; ships with the next TestFlight build.
- 2026-12-03 — The bare domain is served by the project (Vercel's domain redirect off): `vercel.json` 308s every path but `/` to www, and `/` answers 200 with the preload header and a script to www, as the preload list requires.
- 2026-12-03 — HSTS now `includeSubDomains; preload`, and involets.com submitted to hstspreload.org, so browsers skip the http hop of the bare-domain redirect.
- 2026-12-02 — SEO quick wins: sitemap `lastmod` follows real content changes (not the layout or release commits); every title ≤ 60 and description ≤ 160 characters; `/email-templates/*` sent `X-Robots-Tag: noindex`; IndexNow key and `scripts/indexnow.mjs`. Done the same day in the owner's accounts: Google Search Console (`https://www.involets.com/` property) showed 67 of 84 pages indexed and 16 discovered but not indexed (mostly help articles); the sitemap was resubmitted and indexing requested for 10 key pages. Bing Webmaster Tools: www.involets.com added, verified by the `msvalidate.01` meta tag near the top of every page's head (keep it), sitemap submitted. #325 accidentally reverted these SEO changes and #327 put them back.
- 2026-12-02 — The Mac installer window redesigned in Involets' look (`macos-native/dmg/`): the Bliss wallpaper, the desk's hanging menu bar with the wordmark, a frosted paper tray for the two 128-point icons, a dotted hop, Inter Tight and Inter, the app's icon on the volume. Ships with the next Mac build; the live download keeps the old window until then.
- 2026-12-02 — Release 1.16.11 (small update): the iPhone and iPad app light only. Shipped: the desk, the notarised Mac app and feed, the iPhone/iPad build to App Store Connect; the extension zip built for the owner to upload; Android not sent to Play.
- 2026-12-02 — iPhone and iPad app made light only (#320): dark mode removed from `ios-native/` (UIUserInterfaceStyle Light, dark colour variants gone). Released in 1.16.11.
- 2026-12-01 — Release 1.16.10 (small update): Sentry error and crash reporting on every platform. Shipped: the desk, the notarised Mac app and feed, the iPhone/iPad build to App Store Connect; the extension zip built for the owner to upload; Android not sent to Play.
- 2026-11-27 — Release 1.16.09 (small update): Space Cherries LLC as operator, Continue with Apple, iPhone/iPad polish, the Android adaptive pass and its review fixes. Shipped: the desk (#314), the notarised Mac app and feed (#315), the iPhone/iPad build to App Store Connect (202611270615); the extension zip built for the owner to upload; Android not sent to Play (the owner's choice).
- 2026-11-27 — Named Space Cherries LLC as the operator: privacy and terms (Who we are, postal contact, Virginia law in the terms), email footers, copyright lines on the site, desk and Mac apps, structured data, Chrome listing notes and CLAUDE.md. Site rebuilt.
- 2026-11-25 — PR #310's three minor review points: Ctrl+S saves a settings page however far it is scrolled (`SaveShortcut`), sign-in and two-factor codes are no longer kept in saved state, and the README and `Page` comment say cards stop at two columns.
- 2026-11-25 — Review fixes for PR #310 (native Android adaptive pass), on branch `claude/android-native-review-fixes` from its tip, not pushed. Saves, stops, sign-ins and account changes now run on the process's scope (`rememberWorkScope` in `shell/AppState.kt`), so a resize, fold or turn no longer cancels them halfway (a recurring project was kept without its schedule). Saved state no longer carries pictures: client logos wait in memory and the bundle names them, the business row is saved without its brand and payment methods, a trash item as its id (`ui/Saved.kt`), so a large invoice logo cannot crash the app on leaving Settings.
- 2026-11-24 — Native Android app 1.16.08 (26112412) uploaded to Play internal testing at the owner's request, from `claude/android-native-732823`. No version bump; nothing on production.
- 2026-11-24 — Branch sync: every branch checked against `main`. The screenshot tests from `claude/festive-tharp-cff423` are merged into `claude/android-native-732823` (PR #310), where 15 unit tests and 24 screenshot checks pass; every other branch is merged or superseded. Not pushed yet.
- 2026-11-24 — Native Android app: Compose Preview Screenshot Tests (24 references, four form factors) and a preview seam in `AppState` (`live`, a pretend `DeskBackend`); production unchanged.
- 2026-11-24 — Native Android app made adaptive (android-skills:adaptive): no configChanges, saved state, pane-sized grids, draggable divider, scroll-hiding bars, tooltips, more shortcuts.
- 2026-11-24 — Merged #311 (Continue with Apple; Convex deployed by Actions, production live) and #312 (native iPhone/iPad polish; ships with the next TestFlight build). Neither is released.
- 2026-11-24 — Native iPhone/iPad app polish on branch `ios-native-polish` (not pushed): the wallpaper is measured and veiled per band so the tab bar, timer strip and words read on any of the five; frosted cards with plain buttons inside; the shortcut icons stand free on the wallpaper (iPad too); the avatar has no glass; equal-height iPad cards; the wallpaper picker's overflowing previews fixed; a solid Sign in button. Checked on iPhone 18 Pro (light, dark, Bliss and Dreamy hills) and Involets iPad.
- 2026-11-24 — Continue with Apple on the desk and in the Mac app, on branch `mac-apple-signin` (not pushed). Apple allows the native Mac entitlement only for App Store apps (a Developer ID profile, made in the portal, left it out), so both open Apple's web page: Services ID `app.involets.web` (registered, grouped with `com.airlystudio.involets`), back through `/api/apple/return` (`api/config.js`). The profile-embedding in `macos-native/build.sh` was taken out again. The unused Developer ID profile "Involets Mac Developer ID" exists in the portal and can be deleted.
- 2026-11-24 — (Superseded) Sign in with Apple for the Mac app on branch `mac-apple-signin` (not pushed): the button, `build.sh` embeds a Developer ID profile from `macos-native/signing/`, and `convex/lib/apple.ts` accepts `com.involets.menubar`. Xcode registered the App ID `com.involets.menubar` with the capability. Waiting on the owner's Developer ID profile.
- 2026-11-24 — Release 1.16.08 (big update): native iPhone/iPad app to TestFlight, native Mac app published with a legacy feed item for macOS 13–15, extension zip built, Android built but not uploaded anywhere.
- 2026-11-23 — Merged the three native rewrites to `main`: iPhone and iPad (#306), Android (#305, with the Convex `google-id` provider, deployed) and Mac (#307). None released.
- 2026-11-23 — Native iPhone/iPad app uploaded to TestFlight as 1.15.08 build 202611231617 (from `ios-native/`; it replaces the `ios/` build there), at the owner's request.
- 2026-11-23 — Started the native iPhone/iPad app in `ios-native/` (branch `ios-native`); Android and Mac rewrites started in their own sessions.
- 2026-11-23 — Native Android app in `android-native/` (Kotlin, Compose, Material 3 adaptive, Navigation 3) with the native iPhone app's scope; Convex gains the additive `google-id` provider. Not released, nothing uploaded.
- 2026-11-23 — Native menu bar Mac app written in `macos-native/` (#307), not published.
- 2026-11-19 — Handoff created.
- 2026-12-16 — Copy pass: every user-facing sentence on the site, help, desk, App Store listings, emails, extension and the native iPhone, Mac and Android apps rewritten to sound less machine-written, with a company "we" and US spelling. Labels, page titles, meta descriptions, the privacy policy, the terms and competitor facts unchanged. Also fixed: the core apps' About sheet showed "Involets 2.4.0" (now the real version), old "Team plan" wording, the invite FAQ pointing at Settings → Company (now People), and three App Store claims the code does not back.
