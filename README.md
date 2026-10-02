# Involets — the desk, with a server behind it

Time tracking and invoicing for freelancers and small teams, drawn as a desktop environment.
Free for personal use; the Team plan ($6 a month or $60 a year for up to 30 people) adds a shared team space.
The product is unchanged: same seventeen modules, same design components, same
conventions in [CLAUDE.md](CLAUDE.md). What is new is that the data, the
accounts and the email are real.

| Piece | What it does |
| --- | --- |
| **Supabase** | Postgres for the working store, Auth for accounts, row policies for who reads what. |
| **Vercel** | Serves the static desk and runs the three functions in `api/`. |
| **Resend** | Delivers the messages `IVMAIL.send` used to only pretend to send. |

## The shape of it

```
public/          the desk, exactly as the design project drew it
  app/           the seventeen modules, plus the two new ones below
  _ds/           the design system bundle and tokens
  app.html       the product, at /app  admin.html   the staff console
  index.html     the marketing site's home, generated from site/ by scripts/build-site.mjs
api/
  config.js      the two public values the browser is allowed to know
  mail/send.js   the one place a message leaves the building
  mail/read.js   the read mark, which is the one field a reader owns
supabase/migrations/   0001 schema · 0002 policies · 0003 derived · 0004 hardening · 0005 mail
```

Two files carry the whole integration, and both fill existing namespaces **in
place** — the convention the rest of the project runs on:

- **`public/app/involets-backend.js`** — `window.IVDB`. Replaces `IV.persist`,
  the `IVACC` account calls and `IVMAIL`, and adds `IVDB.auth`.
- **`public/app/involets-support-sync.js`** — refills `window.IVSUP` from
  `support_tickets` / `support_messages` / `support_notes`, so the desk and the
  console are finally two people rather than two tabs.

**The off switch is the point.** If `/api/config` answers `configured: false`,
or the document is opened off disk, neither file installs anything and the desk
runs on local storage exactly as the prototype did. Opening a `.dc.html`
straight from the repository still works, and the console stays silent.

## What is stored, and what is counted

`app/involets-store.jsx` keeps one rule: nothing is stored that can be counted.
That rule survived the move. A project's tracked minutes, a client's unbilled
value and its project count are views — `project_totals` and `client_totals` —
not columns, so they cannot drift.

Record ids stay text (`wr`, `e1`, `INV-0142`) and every table is keyed
`(user_id, id)`, because those are the ids the screens already read.

## Who reads what

One desk belongs to one person. Every table in the working set is owner-only
through `auth.uid()`, **with no staff exception** — the console does not read a
freelancer's projects, clients, invoices or time, and turning that on later
should be a deliberate change with a reason next to it.

Teams (October 2026) are the one sharing there is: a team's rows carry its
`teamId`, and every member of that team reads and writes them (`convex/teams.ts`
checks membership on each call). A person's own rows — no `teamId` — stay theirs
alone, and staff still read neither.

Support is the shared surface: staff see the whole queue, a person sees their
own threads, and internal notes are staff-only as a row policy rather than a
habit. Two-factor keeps its own wall — the secret is owner-only, and the console
reads `profiles.twofa_on`, which carries *that* it is on and nothing else.

Verified against a live pair of accounts: forging another `user_id`, promoting
yourself to staff, posting a message wearing the staff badge, and reading
somebody else's secret are each refused by a policy.

## URLs

`cleanUrls` serves each document without its extension, so the desk is `/`, the
staff console is `/admin`, and the static pages are `/terms`, `/privacy`,
`/support`, `/review`, `/extension`.

`/app` and `/console` are **redirects** to the first two rather than rewrites:
under `cleanUrls` a rewrite to `/admin.html` resolves against nothing and 404s,
and a redirect also shows the reader where they actually ended up.

## Running it

```bash
npm install
node scripts/dev-server.mjs      # http://localhost:4321
```

That server serves `public/` and runs `api/` the way the platform does, so the
whole thing can be checked without the Vercel CLI. With no environment set it
answers `configured: false` and you get the local-storage desk.

## Environment

Copy `.env.example`. Only one of these is a secret, and it belongs to the
functions in `api/`.

There is **no service-role key**. `mail_log` has to be written past its own
read-only policy, and the obvious way to do that was a credential that bypasses
row security entirely — a very large key for two inserts. The writes go through
`record_mail` / `mark_mail` instead: `SECURITY DEFINER`, bounded to the caller,
defined in migration `0005`. Nothing this deployment holds can read another
person's desk.

| Name | Where it comes from |
| --- | --- |
| `SUPABASE_URL` | the project's API URL |
| `SUPABASE_ANON_KEY` | the publishable key — public by design |
| `RESEND_API_KEY` | **secret.** Sending permission only |
| `MAIL_FROM` | `Involets <notifications@involets.com>` |
| `MAIL_REPLY_TO` | where a reply to a notification lands |
| `APP_URL` | used to build the link inside a notification |

## Email

`IVMAIL.send` keeps its argument shape, so the eight call sites did not change.
It now posts to `/api/mail/send`, which is the only thing holding the Resend
key.

The rule that makes that endpoint safe to expose: **a signed-in person may send
to their own address and nobody else's.** Staff may additionally write to the
requester on a ticket they name. Without it, an authenticated session would be
a free relay from a verified domain.

Confirmation and password reset are **not** sent through that endpoint —
Supabase Auth mints those tokens, so it sends those messages. Point Auth's SMTP
at Resend so they arrive on the same paper as everything else.

Every message is recorded in `mail_log` before the attempt, so one that Resend
drops is visible in Emails → Outbox as `failed` rather than silently missing.

## Applying the Supabase config

`supabase/config.toml` and the three templates are the intent; the project is
the state. `.github/workflows/supabase-config.yml` closes that gap: a merge to
`main` that touches `supabase/**` links the project, prints the diff into the
job log and pushes.

**The pull request is the gate, not the prompt.** `config push` writes every
property the file declares, and a run with no TTY proceeds without asking — so
the review of the diff has to happen before the merge, not during the job. The
workflow prints `config diff` immediately before writing, so what was applied
stays recoverable from the log afterwards.

On a pull request the workflow runs one check and no push: it regenerates the
auth templates and fails if they differ from what is committed. Hand-editing
`supabase/templates/*.html` is how the auth mail drifts away from the product
mail, and that check is what catches it while somebody can still act on it.

It needs two repository secrets:

| Secret | Where it comes from |
| --- | --- |
| `SUPABASE_ACCESS_TOKEN` | a personal access token, supabase.com/dashboard/account/tokens |
| `RESEND_API_KEY` | the same key `config.toml` reads through `env(...)` |

To apply it by hand instead, `./scripts/push-auth-config.sh` does the same
three steps and asks before writing.

**A template change takes a few minutes to reach the mailer.** A message sent
straight after a merge can still use the previous template, which reads
exactly like a failed push. Wait and send another before concluding anything.

## Staff

`role` is not the account holder's to set — a restrictive policy refuses
self-promotion. Make somebody staff deliberately:

```sql
update public.profiles set role = 'staff' where email = 'you@involets.com';
```
