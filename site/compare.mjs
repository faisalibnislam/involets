/* /compare/<product>: Involets beside the tools people weigh it against.
 *
 * Harvest first: it is the closest match (time tracking with invoicing, for
 * freelancers and small teams) and the one most often named. Each page is
 * written to be fair, because a comparison that hides the other side's
 * strengths is not believed: it says what the other product does that
 * Involets does not, and when to choose it.
 *
 * Every price here was read off the product's own pricing page on CHECKED,
 * and the page says so. When a price changes, change it here and the date
 * with it. Involets' side follows the rule every page on this site keeps:
 * only what the desk does today.
 */
import { page, icon, arrow, closing, faq, faqLd, crumbs, crumbsLd, esc, SIGNUP, PLANS, COMPARE_NAV } from './layout.mjs';

const T = PLANS.team;
const CHECKED = '3 October 2026';
const CHECKED_ISO = '2026-10-03';

const yes = () => `<span class="cmp-yes">${icon('check')}<span class="sr-only">Yes</span></span>`;
const no = () => `<span class="cmp-no">${icon('minus')}<span class="sr-only">No</span></span>`;
const cell = (v) => (v === true ? yes() : v === false ? no() : `<span class="cmp-text">${esc(v)}</span>`);

/* What Involets is, once, for every table. */
const US = {
  free: 'Every feature, unlimited projects, clients and invoices',
  team: `$${T.month} a month or $${T.year} a year for up to ${T.max} people`,
  apps: 'Web desk, Chrome extension, Mac menu bar app',
};

const PRODUCTS = {
  harvest: {
    name: 'Harvest',
    site: 'https://www.getharvest.com/pricing',
    title: 'Harvest alternative: one price for the whole team · Involets',
    description: `Involets vs Harvest: time tracking and invoicing for freelancers and small teams. Free for one person with no project limit, and $${T.month} a month for up to ${T.max} people.`,
    h1: 'A Harvest alternative with one price for the whole team',
    lede: `Harvest charges $9 a person each month and limits its free plan to two projects. Involets is free for one person with no limits, and $${T.month} a month for a whole team of up to ${T.max}. Here is how the two compare, including what Harvest does that Involets does not.`,
    perSeat: 9,
    perSeatYear: 108,
    seatNote: 'Teams plan. Harvest also bills some invoices, projects, clients and tasks by usage.',
    rows: [
      ['Price', [
        ['Free plan', US.free, '1 person, 2 projects'],
        ['Team price', US.team, '$9 a person a month ($108 a year)'],
        ['Price grows with each person', false, true],
      ]],
      ['Tracking and billing', [
        ['Timer and timesheet', true, true],
        ['Hourly and fixed-price projects', true, true],
        ['Invoices from tracked time', true, true],
        ['Your logo and typefaces on invoices', true, 'Logo'],
        ['Emails invoices to clients', false, true],
        ['Takes card payments', false, 'Through Stripe'],
        ['Expense tracking on invoices', false, true],
        ['Profitability in reports', 'Effective hourly rate', 'Enterprise plan'],
      ]],
      ['Teams', [
        ['Shared team space', true, true],
        ['Roles', 'Owner, admin, member', true],
        ['Timesheet approvals', false, 'Enterprise plan'],
      ]],
      ['Where you use it', [
        ['Apps', US.apps, 'Web, Mac, Windows, iPhone, Android'],
        ['Browser extension', 'Chrome, Edge, Brave', 'Chrome, Firefox, Edge'],
        ['Integrations', false, 'Asana, Slack, QuickBooks, Xero and more'],
      ]],
      ['Your data', [
        ['CSV export', true, true],
        ['Two-factor sign-in', true, true],
      ]],
    ],
    ahead: [
      ['Sending and getting paid', 'Harvest emails an invoice to your client and can take the payment by card through Stripe. Involets makes the PDF; you send it from your own email and mark it paid when the money arrives.'],
      ['Phones and Windows', 'Harvest has apps for iPhone, Android and Windows. Involets runs in the browser, in Chrome’s toolbar and in the Mac menu bar, and has no phone app yet.'],
      ['Integrations and expenses', 'Harvest connects to Asana, Slack, QuickBooks, Xero and others, and puts expenses on invoices. Involets has no integrations and keeps expenses in a separate app that does not bill them.'],
    ],
    different: [
      ['One price, not one per person', `A team of ten pays Harvest $90 a month. It pays Involets $${T.month}. Adding a freelancer for a busy month costs nothing, and the people you invite join free.`],
      ['A free plan you can run a business on', 'Harvest’s free plan stops at two projects. Personal in Involets has no limit on projects, clients or invoices, and no feature is held back for the paid plan.'],
      ['Your real hourly rate, on every plan', 'Reports put what you billed beside the hours you worked, so fixed-price work and unbilled time show what they really paid. Harvest keeps profitability reporting for its Enterprise plan.'],
    ],
    choose: `Choose Harvest if you need invoices emailed and paid by card from inside the app, a phone or Windows app, or an integration with your accounting software. Choose Involets if you want the tracking and invoicing without a per-person bill, or a free plan without a project limit.`,
    faq: [
      { q: 'Is Involets a good alternative to Harvest?', a: `<p>For freelancers and small teams who track time and invoice from it, yes: the timer, timesheet, hourly and fixed-price projects, branded PDF invoices and reports are all there. It costs nothing for one person and $${T.month} a month for up to ${T.max}. If you rely on Harvest emailing invoices, taking card payments or its integrations, Involets does not do those yet.</p>` },
      { q: 'How much would my team save?', a: `<p>Harvest’s Teams plan is $9 a person a month, so five people pay $45 and twenty pay $180. Involets is $${T.month} a month for the whole team at either size, or $${T.year} a year.</p>` },
      { q: 'Can I move my data from Harvest to Involets?', a: '<p>There is no importer for Harvest’s time entries. Most people start Involets with their current clients and projects, and keep Harvest’s CSV export as the record of past work. Your Involets data exports as CSV whenever you want it.</p>' },
      { q: 'Does Involets send invoices and take payments like Harvest?', a: '<p>No. You download the PDF and send it yourself, and your invoice tells the client how to pay you: bank details, PayPal, Wise, or a Stripe or Payoneer link. The money goes straight to you. See <a href="/help/send-an-invoice-and-get-paid">Send an invoice and mark it paid</a>.</p>' },
      { q: 'Does Involets have a free plan like Harvest?', a: '<p>Yes, and with no project limit. Personal includes every feature, unlimited projects, clients and invoices, the Chrome extension and all thirty App Store apps, with no card.</p>' },
    ],
  },

  toggl: {
    name: 'Toggl Track',
    site: 'https://toggl.com/track/pricing/',
    title: 'Toggl Track alternative with invoicing included · Involets',
    description: `Involets vs Toggl Track: a timer that turns into branded PDF invoices, free for one person, and $${T.month} a month for up to ${T.max} people instead of a price per user.`,
    h1: 'A Toggl Track alternative with invoices built in',
    lede: `Toggl Track has one of the best timers there is, and charges from $9 a user each month for its paid plans. Involets has a timer too, makes invoices from it on the free plan, and costs $${T.month} a month for a whole team of up to ${T.max}.`,
    perSeat: 9,
    seatNote: 'Starter plan. Premium is $16 a user a month.',
    rows: [
      ['Price', [
        ['Free plan', US.free, 'For a limited number of users'],
        ['Team price', US.team, 'From $9 a user a month'],
        ['Price grows with each person', false, true],
      ]],
      ['Tracking and billing', [
        ['Timer and timesheet', true, true],
        ['Invoices on the free plan', true, false],
        ['Billable rates', true, 'Paid plans'],
        ['Profitability in reports', 'Effective hourly rate', 'Premium plan'],
      ]],
      ['Where you use it', [
        ['Apps', US.apps, 'Web, desktop and phone apps'],
        ['Browser extension', 'Chrome, Edge, Brave', 'Works inside 100+ tools'],
        ['Integrations', false, true],
      ]],
    ],
    ahead: [
      ['Tracking everywhere', 'Toggl Track has desktop and phone apps and a browser extension that adds a timer inside many other tools, from project boards to email. Involets has the web desk, a Chrome extension and a Mac menu bar app.'],
      ['Integrations and planning', 'Toggl connects to calendars and a long list of other tools, and adds planning features. Involets has none of those integrations.'],
    ],
    different: [
      ['Invoices without upgrading', 'In Involets the hours you track become invoice lines on the free plan, with your tax, terms and payment details, and a PDF with your logo. Toggl Track’s free plan does not make invoices.'],
      ['One price for the team', `Toggl’s paid plans are priced per user. Involets’ Team plan is $${T.month} a month for up to ${T.max} people, so ten people pay $${T.month}, not $90 or more.`],
    ],
    choose: 'Choose Toggl Track if the timer has to live inside your other tools, on your phone or on Windows and Linux. Choose Involets if you want the time and the invoice in one place on the free plan, and one price for your team.',
    faq: [
      { q: 'Is Involets a good Toggl Track alternative?', a: '<p>If you track time to bill it, yes. Involets keeps the timer simple and puts invoicing, clients, fixed-price projects and reports beside it, free for one person. If you mainly need a timer inside other tools, Toggl Track does more of that.</p>' },
      { q: 'Does Involets have a free plan with invoicing?', a: '<p>Yes. Personal is free and includes invoicing: branded PDF invoices made from your tracked hours, with your tax and payment details.</p>' },
      { q: 'Can I import my Toggl Track time?', a: '<p>Not yet. Start with your current clients and projects in Involets, and keep Toggl’s export for past work.</p>' },
    ],
  },

  clockify: {
    name: 'Clockify',
    site: 'https://clockify.me/pricing',
    title: 'Clockify alternative with free invoicing · Involets',
    description: `Involets vs Clockify: free time tracking with invoicing included, and $${T.month} a month for up to ${T.max} people instead of a price per seat for invoices.`,
    h1: 'A Clockify alternative with invoicing on the free plan',
    lede: `Clockify is generous with free tracking and puts invoicing on its Standard plan, priced per seat. Involets includes invoicing for free, and the Team plan is $${T.month} a month for up to ${T.max} people.`,
    perSeat: 6.99,
    seatNote: 'Standard plan, the first with invoicing. $5.49 a seat billed yearly.',
    rows: [
      ['Price', [
        ['Free plan', US.free, 'Tracking for up to 5 users'],
        ['Invoicing', 'Free', 'Standard plan, $6.99 a seat a month'],
        ['Price grows with each person', false, true],
      ]],
      ['Tracking and billing', [
        ['Timer and timesheet', true, true],
        ['Invoices from tracked time', true, 'Standard plan'],
        ['Recurring invoices', false, 'Standard plan'],
        ['Expenses', 'Separate app', 'Pro plan'],
      ]],
      ['Where you use it', [
        ['Apps', US.apps, 'Web, desktop and phone apps'],
        ['Integrations', false, true],
      ]],
    ],
    ahead: [
      ['More apps, more features', 'Clockify has desktop and phone apps, an auto tracker, kiosks, GPS and scheduling on its higher plans. Involets is a smaller product: the desk, a Chrome extension and a Mac menu bar app.'],
      ['Recurring invoices', 'Clockify can repeat an invoice on a schedule. In Involets you make each invoice from the hours or the fixed price you are billing.'],
    ],
    different: [
      ['Invoicing without a per-seat plan', `Clockify’s invoicing starts on its Standard plan at $6.99 a seat a month. Involets includes invoicing for free, and a team of up to ${T.max} pays $${T.month} a month in all.`],
      ['Made for billing, not monitoring', 'Involets has no activity monitoring, screenshots or GPS. It is a timer, a timesheet and the invoices that come from them, for people who bill their own time.'],
    ],
    choose: 'Choose Clockify if you need kiosks, GPS, scheduling or tracking on a phone. Choose Involets if you want invoicing without paying for it per seat, in a tool built around billing your time.',
    faq: [
      { q: 'Is Involets a good Clockify alternative?', a: '<p>For freelancers and small teams who track time to invoice it, yes, and invoicing is included free. For workforce features like kiosks, GPS and scheduling, Clockify does more.</p>' },
      { q: 'How much does invoicing cost in Involets?', a: `<p>Nothing on Personal. On the Team plan it is part of the $${T.month} a month for the whole team.</p>` },
      { q: 'Can I import from Clockify?', a: '<p>Not yet. Start with your current clients and projects, and keep Clockify’s export for past work.</p>' },
    ],
  },
};

/* What a team pays each month, at six sizes. One person is the free plan
   in Involets; on the other side it is the paid per-seat price, since a
   free plan with a project or feature limit is not the same thing. */
function costTable(p) {
  const sizes = [1, 2, 5, 10, 20, 30];
  const fmt = (n) => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
  return `
<div class="compare-wrap" style="margin-top:var(--space-7)">
  <table class="compare">
    <caption class="sr-only">What a team pays each month, Involets and ${esc(p.name)}</caption>
    <thead><tr><th scope="col">People</th><th scope="col">Involets<small>a month</small></th><th scope="col">${esc(p.name)}<small>a month</small></th></tr></thead>
    <tbody>${sizes.map((n) => `
      <tr><th scope="row">${n} ${n === 1 ? 'person' : 'people'}</th><td><span class="cmp-text"><b>${n === 1 ? '$0' : '$' + T.month}</b></span></td><td><span class="cmp-text">${fmt(Math.round(p.perSeat * n * 100) / 100)}</span></td></tr>`).join('')}
    </tbody>
  </table>
</div>
<p class="muted small center" style="margin-top:var(--space-4)">${esc(p.name)}: ${esc(p.seatNote)} Prices from <a href="${p.site}" rel="nofollow noopener">${esc(p.name)}’s pricing page</a>, checked ${CHECKED}.</p>`;
}

function featureTable(p) {
  return `
<div class="compare-wrap">
  <table class="compare">
    <caption class="sr-only">Involets and ${esc(p.name)}, feature by feature</caption>
    <thead><tr><th scope="col"><span class="sr-only">Feature</span></th><th scope="col">Involets</th><th scope="col">${esc(p.name)}</th></tr></thead>
    <tbody>${p.rows.map(([group, rows]) => `
      <tr class="cmp-group"><th scope="rowgroup" colspan="3">${esc(group)}</th></tr>${rows.map(([label, a, b]) => `
      <tr><th scope="row">${esc(label)}</th><td>${cell(a)}</td><td>${cell(b)}</td></tr>`).join('')}`).join('')}
    </tbody>
  </table>
</div>`;
}

function comparePage(slug) {
  const p = PRODUCTS[slug];
  const route = '/compare/' + slug;
  const trail = [['/', 'Home'], ['/pricing', 'Pricing'], [route, 'Involets vs ' + p.name]];
  const others = COMPARE_NAV.filter((c) => c.slug !== slug);
  const body = `
<header class="page-head">
  <div class="wrap">
    ${crumbs(trail)}
    <div style="max-width:52rem">
      <span class="eyebrow eyebrow-accent" style="margin-top:var(--space-6)">${icon('scale', 'style="width:14px;height:14px"')} Involets vs ${esc(p.name)}</span>
      <h1 class="display">${esc(p.h1)}</h1>
      <p class="lede">${esc(p.lede)}</p>
      <div class="btn-row">
        <a class="btn btn-primary btn-lg" href="${SIGNUP}" data-auth="signup">Start free ${arrow()}</a>
        <a class="btn btn-paper btn-lg" href="/#demo">Try the live desk</a>
      </div>
      <p class="muted small" style="margin-top:var(--space-5)">${esc(p.name)}’s prices checked on ${CHECKED}.</p>
    </div>
  </div>
</header>
<section class="section-tight" style="padding-top:0">
  <div class="wrap">
    <div class="section-head center"><span class="eyebrow">Side by side</span><h2 class="h3">Involets and ${esc(p.name)}, feature by feature</h2></div>
    ${featureTable(p)}
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head center"><span class="eyebrow">What a team pays</span><h2 class="h3">One price, against a price per person</h2></div>
    ${costTable(p)}
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="feature" style="align-items:start">
      <div class="prose">
        <h2>Where ${esc(p.name)} is ahead</h2>
        ${p.ahead.map(([h, t]) => `<h3>${esc(h)}</h3>\n        <p>${esc(t)}</p>`).join('\n        ')}
      </div>
      <div class="prose">
        <h2>Where Involets is different</h2>
        ${p.different.map(([h, t]) => `<h3>${esc(h)}</h3>\n        <p>${esc(t)}</p>`).join('\n        ')}
      </div>
    </div>
    <div class="card" style="margin-top:var(--space-8);padding:var(--space-7)">
      <span class="eyebrow">Which to choose</span>
      <p style="margin-top:var(--space-3)">${esc(p.choose)}</p>
    </div>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head center"><span class="eyebrow">Questions</span><h2 class="h3">Involets and ${esc(p.name)}: what people ask</h2></div>
    ${faq(p.faq)}
    <p class="center muted" style="margin-top:var(--space-7)">Also compared: ${others.map((o) => `<a href="/compare/${o.slug}">Involets vs ${esc(o.name)}</a>`).join(' and ')}.</p>
  </div>
</section>
${closing()}`;
  return {
    route,
    file: 'compare/' + slug + '.html',
    html: page({
      route, title: p.title, description: p.description, modified: CHECKED_ISO,
      ld: [crumbsLd(trail), faqLd(p.faq)], body,
    }),
  };
}

export function comparePages() {
  return COMPARE_NAV.map((c) => comparePage(c.slug));
}
