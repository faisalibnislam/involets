/* /llms.txt: the site described for AI assistants (llmstxt.org), written by
 * scripts/build-site.mjs from the pages themselves, so a new page is listed
 * the day it is built. Each link carries the page's own title and meta
 * description; only the summary at the top is written here.
 *
 * Same rule as every page: only what the desk does today.
 */
import { PLANS, CHROME_STORE, APP_STORE, SITE } from './layout.mjs';

const T = PLANS.team;

const INTRO = `# Involets

> Involets is a free invoicing app and time tracker for freelancers and small businesses. Track hours with a timer or a timesheet, bill hourly, fixed-price and recurring projects, and download branded PDF invoices in any currency, with tax, numbering, due dates and overdue tracking. Reports show billed, unbilled and your effective hourly rate. Personal use is free with every feature and no card; the Company plan is $${T.month} a month or $${T.year} a year for every company a person runs, each with up to ${T.max} people, not per seat.

Key facts:

- Price: Personal is free with no limit on clients, projects or invoices. Company is $${T.month} a month or $${T.year} a year, one price for up to ${T.max} people, not per user.
- Where it runs: in the browser (drawn as a desktop of windows, a dock and widgets, and laid out for phones), an iPhone and iPad app (${APP_STORE}), a Mac menu bar app and a Chrome extension (${CHROME_STORE}).
- What it does not do: it does not email invoices to clients or take card payments. You download the PDF, send it yourself, and the client pays you directly by the method printed on the invoice (bank transfer, PayPal, Wise, or a Stripe or Payoneer link). It has no integrations with accounting software yet, and no importer from other tools.
- Good alternative to: Harvest, Toggl Track, Clockify, FreshBooks, Wave, Invoice Ninja, Zoho Invoice and Bonsai, for people who want time tracking and invoicing together without a per-seat price.
- Support: support@involets.com.
`;

/* Sections in the order they are listed, each a test on the route. */
const SECTIONS = [
  ['Product', (r) => r === '/' || r === '/features' || r.startsWith('/features/') || r === '/invoicing-app' || r === '/mac' || r === '/ios' || r === '/extension'],
  ['Pricing', (r) => r === '/pricing'],
  ['Comparisons', (r) => r === '/compare' || r.startsWith('/compare/')],
  ['Who it is for', (r) => r.startsWith('/for/')],
  ['Guides and tools', (r) => r === '/guides' || r.startsWith('/guides/') || r.startsWith('/tools/')],
  ['Help', (r) => r === '/help' || r.startsWith('/help/') || r === '/support'],
  ['Legal', (r) => r === '/privacy' || r === '/terms'],
];

const unesc = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const meta = (html, rx) => { const m = html.match(rx); return m ? unesc(m[1]).trim() : ''; };

export function llmsTxt(pages) {
  const rows = pages
    .filter((p) => p.sitemap !== false && !/name="robots" content="noindex/.test(p.html))
    .map((p) => ({
      route: p.route,
      title: meta(p.html, /<title>([^<]*)<\/title>/).replace(/\s*·\s*Involets.*$/, ''),
      description: meta(p.html, /<meta name="description" content="([^"]*)"/),
    }));
  let out = INTRO;
  for (const [name, test] of SECTIONS) {
    const list = rows.filter((r) => test(r.route));
    if (!list.length) continue;
    out += `\n## ${name}\n\n` + list.map((r) => `- [${r.title}](${SITE}${r.route === '/' ? '/' : r.route}): ${r.description}`).join('\n') + '\n';
  }
  return out;
}
