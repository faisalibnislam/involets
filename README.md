# Involets

Time tracking and invoicing for freelancers and small teams, drawn as a desktop environment:
wallpaper, menu bar, dock, widgets and windows. Personal use is free with every feature; the
Team plan is $6 a month or $60 a year for a whole team of up to 30 people.

Live at **[www.involets.com](https://www.involets.com)**. The desk is at `/app`; everything else
on the site is a static marketing site generated from `site/`.

How the code is organised, and the conventions every change follows, are in
**[CLAUDE.md](CLAUDE.md)**. Read it before changing anything.

## The pieces

| Piece | What it does |
| --- | --- |
| **The desk** (`public/app.html`, `public/app/*.jsx`) | The product. Plain scripts compiled in the browser, no bundler; every screen opens in a window, and below 560px the same desk lays itself out as a phone. |
| **Convex** (`convex/`) | The database and every server function: the desk's data (`desk.load` is a live query), accounts and sign-in (Convex Auth), two-factor, teams, support, mail, billing state and the staff console. |
| **Vercel** | Serves `public/` and runs the endpoints in `api/` (the timer API for the extension and the Mac app, billing, support, inbound mail). The production build also deploys `convex/`. |
| **Resend** | Sends the sign-in codes and notifications, and receives replies to support emails. |
| **Stripe** | Takes payment for the Team plan on Stripe's own pages; its webhook updates the plan. |

## The repository

```
public/            what Vercel serves
  app.html         the desk (/app)          admin.html  the staff console (/admin)
  app/             the desk's modules, skin.css, fonts, wallpapers, icons
  _ds/             the design system bundle and tokens
  index.html …     the marketing site, GENERATED from site/ (do not edit here)
site/              the marketing site's source: pages, guides, comparisons, tools
convex/            schema and server functions
api/               Vercel endpoints (call Convex with the caller's token)
extension/         the Chrome extension (installed unpacked for now)
macos/             the Mac menu bar app (Swift panel, the extension's background.js behind it)
scripts/           the site build, the extension build, the Vercel build, the dev server
docs/              launch-kit.md: Search Console, directory listings, Chrome Web Store copy
supabase/          history only: the database before the move to Convex (September 2026)
```

## Running it locally

```bash
npm install
npx convex dev            # your own Convex dev deployment; writes .env.local
node scripts/dev-server.mjs
```

The dev server is at http://localhost:4321. It serves `public/` and runs `api/` the way Vercel
does, reading the Convex URL from `.env.local`. Without an account, `CONVEX_AGENT_MODE=anonymous
npx convex dev` runs a deployment on this machine instead.

Two things that save time, both explained in CLAUDE.md under "Verifying a change": test an edit in
a **new tab** (the page keeps its first compile of each module), and test against
http://127.0.0.1:4321 as well as localhost (separate storage, so it behaves like a first visit).

## The marketing site

`/`, `/features/*`, `/pricing`, `/for/*`, `/compare/*`, `/guides/*`, `/tools/*`, `/help/*` and the
legal and support pages are plain HTML generated from `site/`. After any change there:

```bash
node scripts/build-site.mjs && node scripts/build-seo.mjs
```

and commit the output in `public/`. Nothing in the Vercel build regenerates it.

## Environment

Copy `.env.example` to `.env.local` for local work. In Vercel these are set on Production only.

| Name | What it is |
| --- | --- |
| `CONVEX_URL` | The deployment's URL. Public: the desk connects to it directly. |
| `CONVEX_DEPLOY_KEY` | **Secret.** Lets the build deploy `convex/`, and lets two endpoints call internal functions. |
| `RESEND_API_KEY` | **Secret.** Also set on the Convex deployment, which sends the sign-in codes itself. |
| `MAIL_FROM`, `MAIL_REPLY_TO` | The sender and reply-to of every email. |
| `APP_URL` | Used to build links inside emails. |
| `RESEND_WEBHOOK_SECRET`, `RESEND_READ_KEY` | **Secret.** Inbound mail: verifying Resend's webhook and reading received messages. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | **Secret.** The Team plan. Without them every billing endpoint answers `billing-off`. |

## Deploying

A merge to `main` builds production on Vercel. `scripts/vercel-build.mjs` deploys `convex/` first
when `CONVEX_DEPLOY_KEY` is set, so a schema change and the code that needs it land together. Add a
field as optional, backfill it, and only then make it required, in separate deploys.

Pushes are batched: every push builds a preview and the account has a daily deployment limit. The
version (`#.#.##`, `version.json`) changes only when a release is called, through
`node scripts/version.mjs release patch|update` (a major release only on the owner's word), never by hand. Details, and what to check when a merge does not deploy, are under "Shipping" in
CLAUDE.md.

## The extension and the Mac app

The Chrome extension is built from `extension/` on every deploy into `public/involets-extension.zip`
and installs unpacked from [/extension](https://www.involets.com/extension). The Mac app in
`macos/` is a native panel in front of the extension's own `background.js`; `macos/README.md`
covers building it. Both share a version line in `extension/manifest.json`, separate from the
desk's.

## Staff

The console is at `/admin`. Staff roles are given from the console itself, by its owner; the
permanent owner is marked `rootOwner` on their user row and cannot be removed or deleted.
