# Launch kit: getting involets.com found

The October 2026 SEO work left three jobs that need your own accounts. Everything
each one asks for is below, ready to paste. Keep the copy true to what the desk
does today: no emailed invoices, no card payments, no phone app.

## 1. Google Search Console and Bing Webmaster Tools

**Google (15 minutes)**

1. Go to [search.google.com/search-console](https://search.google.com/search-console) and add a **Domain** property for `involets.com` (this covers `www` and every page).
2. Google shows a `google-site-verification=…` TXT record. In Vercel: Project → Settings → Domains → `involets.com` → DNS records (or wherever the domain's DNS lives), add it as a TXT record on `@`, then press Verify.
3. Sitemaps → submit `https://www.involets.com/sitemap.xml` (68 pages).
4. URL inspection → Request indexing for these, one at a time:
   - `https://www.involets.com/`
   - `https://www.involets.com/compare/harvest`
   - `https://www.involets.com/pricing`
   - `https://www.involets.com/extension`
   - `https://www.involets.com/tools/hourly-rate-calculator`
   - `https://www.involets.com/features/invoicing`

**Bing (5 minutes)**

1. Go to [bing.com/webmasters](https://www.bing.com/webmasters) and choose **Import from Google Search Console**. It copies the verified site and the sitemap.

Check both after a week: Pages → Indexed. Anything "Discovered, not indexed" is usually waiting on links (step 2).

## 2. Directory listings

Do these in one sitting. Each is a link to the site and a place people compare tools.

| Site | Where | Notes |
| --- | --- | --- |
| AlternativeTo | alternativeto.net → Add application | Add Involets as an alternative to **Harvest**, Toggl Track and Clockify. This is the highest-intent listing. |
| Product Hunt | producthunt.com → Submit | Launch on a Tuesday to Thursday, 00:01 Pacific. Reply to every comment that day. |
| SaaSHub | saashub.com → Submit | Also add the Harvest alternative relation. |
| Capterra / GetApp / Software Advice | vendors.capterra.com | One free listing covers all three. Ask a few users for reviews. |
| G2 | sell.g2.com → Get listed | Free profile. |
| Indie Hackers | indiehackers.com → Products | Optional; good for a build-in-public post. |

**Copy to paste**

- **Name:** Involets
- **Website:** https://www.involets.com
- **Tagline (60 max):** Time tracking and invoicing, free for you, $6 for your team
- **Short description (160 max):** Track your hours and turn them into branded PDF invoices. Free for one person with every feature; $6 a month for a whole team of up to 30, not per person.
- **Long description:**

  Involets is time tracking and invoicing for freelancers and small teams, laid out as a desktop you arrange: a timer, a timesheet, clients, projects, invoices and reports, each in its own window.

  Start the timer from the desk, from Chrome's toolbar or from your Mac's menu bar. Bill projects by the hour or at a fixed price. Tick the unbilled hours and each becomes an invoice line at the project's rate; add your tax, terms and payment details, and download a PDF with your logo and typefaces. Reports show what you billed, what is still unbilled and your effective hourly rate.

  Personal is free with every feature, unlimited projects, clients and invoices, and no card. The Team plan adds a shared space for up to 30 people, with project owners and roles, for $6 a month or $60 a year for the whole team. People you invite join free.

  Involets makes the invoice; you send it from your own email, and your client pays you directly.

- **Key features:** Timer and timesheet · Hourly and fixed-price projects · Branded PDF invoices · Effective hourly rate · Shared team spaces for up to 30 people · Chrome extension · Mac menu bar app · Two-factor sign-in · CSV export · 30 free add-on apps
- **Pricing:** Free (Personal). Team: $6/month or $60/year for up to 30 people.
- **Categories:** Time tracking, Invoicing, Freelancer tools, Billing
- **Alternatives to:** Harvest, Toggl Track, Clockify, FreshBooks
- **Logo:** `public/icons/icon-512.png`
- **Social image:** `public/icons/og.jpg` (1200 × 630)
- **Support email:** support@involets.com

## 3. Chrome Web Store

Today the extension installs unpacked from `/involets-extension.zip`. A store listing removes four install steps and Chrome's developer-mode warning, and the listing itself is a link Google trusts.

1. Register at [chrome.google.com/webstore/devconsole](https://chrome.google.com/webstore/devconsole) (one-time $5 fee).
2. **Before uploading, decide about `idle`.** `extension/manifest.json` asks for the `idle` permission. `background.js` uses it to record when you step away, but only the Mac panel asks about those minutes; the Chrome popup never does. Reviewers reject permissions an extension does not use. Either drop `idle` from the Chrome build in `scripts/build-extension.mjs`, or give the Chrome popup the same keep/trim question the Mac panel has.
3. Upload the zip that `scripts/build-extension.mjs` writes (`public/involets-extension.zip`).

**Listing copy**

- **Name:** Involets: time tracker and invoicing
- **Summary (132 max):** Start and stop your Involets timer from any tab with Alt+Shift+T, and see today's total. Free.
- **Category:** Productivity → Workflow & Planning
- **Description:**

  The Involets timer, one click from any tab. Start and stop the clock without leaving what you are doing, and see what today comes to. It is the same timer as the one on your Involets desk, with the same projects and the same figures.

  • Alt+Shift+T opens the popup, and stops a running timer
  • The toolbar button shows the running time
  • Keeps counting offline, and catches up when you reconnect
  • Shows whose account it is, so two accounts are never mixed up
  • No notifications, and it reads nothing on the pages you visit

  You need an Involets account, free for personal use: https://www.involets.com

- **Single purpose:** Start, stop and show the user's Involets time-tracking timer from the browser toolbar.
- **Permission justifications:**
  - `storage`: keeps the sign-in and the last snapshot of the timer so the popup opens instantly and works offline.
  - `alarms`: one timer that refreshes the elapsed time on the toolbar badge each minute.
  - `idle`: see step 2.
  - Host access to `involets.com` and `*.convex.cloud`: the extension's own API and the Involets backend. No other sites.
- **Data usage:** collects personally identifiable information (the account email) and authentication information (the sign-in token), only to sign in to the user's own account. Not sold, not used for anything unrelated, not used for credit.
- **Privacy policy URL:** https://www.involets.com/privacy
- **Screenshots:** 1280 × 800, at least one. The popup over a browser window is the obvious one.

After it is approved, update `/extension` (the install steps in `site/legal.mjs`), the help article `use-the-chrome-extension` in `site/help.mjs`, and the note in `CLAUDE.md` that the extension installs unpacked.
