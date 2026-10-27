/* /invoicing-app: the page for the words people type when they are looking
 * for software rather than for one feature ("free invoicing app", "invoice
 * software for small business"). /features/invoicing explains how invoicing
 * works in the desk; this page answers "is this the app I want?", including
 * a plain list of what Involets does not do, because a reader (and an AI
 * assistant summarising the page) should not have to find that out later.
 *
 * Same rule as every page: only what the desk does today.
 */
import { page, icon, arrow, tick, closing, faq, faqLd, crumbs, crumbsLd, esc, SIGNUP, PLANS, APP_LD } from './layout.mjs';
import { mockShot } from './mocks.mjs';

const T = PLANS.team;

const STEPS = [
  ['Add a client and a project', 'Give the project an hourly rate, a fixed price or a recurring amount.'],
  ['Track the work', 'Run the timer from the desk, the Chrome toolbar or your Mac’s menu bar, or type the hours in afterwards.'],
  ['Make the invoice', 'Tick the hours to bill, or bill part of a fixed price. Each becomes a line with your rate, and your tax is added with one switch.'],
  ['Download and send it', 'Download a PDF with your logo and your payment details, send it from your own email, and mark it sent.'],
  ['Mark it paid', 'When the money arrives, mark it paid. An unpaid invoice past its due date is flagged as overdue.'],
];

const POINTS = [
  ['file-text', 'Invoices from your hours', 'Every billable entry you tick becomes a line: what you did, the date, the hours and the amount.'],
  ['circle-dollar-sign', 'Fixed prices and retainers', 'Bill a fixed price in parts, and let recurring projects draft their invoice each week or month.'],
  ['globe', 'Any currency', 'Each invoice has its own currency, from every ISO 4217 code, with your tax named and rated your way.'],
  ['palette', 'A branded PDF', 'Your logo, an ink color and your choice of 15 typefaces, on a PDF with the fonts built in.'],
];

/* What people weigh an invoicing app on, with Involets' honest answer. */
const CHECKLIST = [
  ['Invoices made from tracked time', true],
  ['Hourly, fixed-price and recurring billing', true],
  ['Any currency, your own tax', true],
  ['Your logo and typefaces on the PDF', true],
  ['Numbering, due dates and overdue invoices', true],
  ['Free for one person with no client or invoice limit', true],
  [`One price for a team of up to ${T.max}`, true],
  ['Emails invoices and sends reminders', false],
  ['Takes card or bank payments', false],
  ['Estimates, quotes and proposals', false],
  ['Accounting and bookkeeping', false],
  ['Integrations with other software', false],
];

const FAQ = [
  { q: 'Is Involets really free?', a: '<p>Yes, for one person. Personal includes every feature, with no limit on clients, projects or invoices, and you never enter a card. The Company plan, for shared spaces of up to 30 people, is $6 a month or $60 a year.</p>' },
  { q: 'Can I send invoices from Involets?', a: '<p>You download the PDF and send it from your own email, then mark it sent. Involets does not email invoices for you, so every invoice comes from your own address.</p>' },
  { q: 'How do clients pay?', a: '<p>Directly to you, by whatever you print on the invoice: bank details, PayPal, Wise, or a Stripe or Payoneer link. Involets never handles the money and takes no fee. See <a href="/help/payment-details">Tell clients how to pay you</a>.</p>' },
  { q: 'Can I invoice in euros, pounds or any other currency?', a: '<p>Yes. Each invoice has its own currency, from every ISO 4217 code, and your tax can be called VAT, GST or sales tax.</p>' },
  { q: 'Does it work on my phone?', a: '<p>Yes, in your phone’s browser: you can add time, make invoices and mark them paid. There is no app in the phone app stores yet.</p>' },
  { q: 'Is it good for a small business with a few people?', a: `<p>Yes. The Company plan gives up to ${T.max} people one shared space for clients, projects, time and invoices, with the company’s own details and branding on every invoice, for $${T.month} a month in all, not per person.</p>` },
];

export function invoicingApp() {
  const route = '/invoicing-app';
  const trail = [['/', 'Home'], [route, 'Invoicing app']];
  const body = `
<header class="page-head">
  <div class="wrap">
    ${crumbs(trail)}
    <div style="max-width:52rem">
      <span class="eyebrow eyebrow-accent" style="margin-top:var(--space-6)">${icon('file-text', 'style="width:14px;height:14px"')} Invoicing app</span>
      <h1 class="display">A free invoicing app for freelancers and small businesses</h1>
      <p class="lede">Involets turns the hours you track and the prices you agree into invoices your clients can pay. It is free for one person, with no limit on clients or invoices, and $${T.month} a month for a company of up to ${T.max}.</p>
      <div class="btn-row">
        <a class="btn btn-primary btn-lg" href="${SIGNUP}" data-auth="signup">Start free ${arrow()}</a>
        <a class="btn btn-paper btn-lg" href="/#demo">Try the live desk</a>
      </div>
    </div>
  </div>
</header>
<section class="section-tight" style="padding-top:0">
  <div class="wrap">
    <div class="cards four">
      ${POINTS.map(([ic, h, d], i) => `<div class="card"><span class="icon-tile tint-${['peach', 'sage', 'sky', 'lavender'][i]}">${icon(ic)}</span><h2 class="card-h">${esc(h)}</h2><p>${esc(d)}</p></div>`).join('\n      ')}
    </div>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="feature" style="align-items:start">
      <div class="prose">
        <h2>How invoicing works in Involets</h2>
        <ol>
          ${STEPS.map(([h, t]) => `<li><strong>${esc(h)}.</strong> ${esc(t)}</li>`).join('\n          ')}
        </ol>
        <p>Every invoice has a number from your own prefix that is never reused, an issue date and a due date. A wrong invoice can be rolled back, which makes its hours unbilled again so you can make a corrected one. See <a href="/help/create-an-invoice">Create an invoice</a> for every step.</p>
      </div>
      <div class="feature-art tint-peach grain">${mockShot('invoices', 'The Invoices window with outstanding, overdue and paid totals and a list of invoices', 560)}</div>
    </div>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head center"><span class="eyebrow">Before you choose</span><h2 class="h3">What Involets does, and what it does not</h2></div>
    <div class="compare-wrap">
      <table class="compare">
        <caption class="sr-only">What Involets does as an invoicing app</caption>
        <thead><tr><th scope="col">What you might need</th><th scope="col">Involets</th></tr></thead>
        <tbody>${CHECKLIST.map(([label, v]) => `
          <tr><th scope="row">${esc(label)}</th><td>${v ? `<span class="cmp-yes">${icon('check')}<span class="sr-only">Yes</span></span>` : `<span class="cmp-no">${icon('minus')}<span class="sr-only">No</span></span>`}</td></tr>`).join('')}
        </tbody>
      </table>
    </div>
    <p class="center muted" style="margin-top:var(--space-6)">Need the things Involets does not do? <a href="/compare">See how it compares</a> with Harvest, FreshBooks, Wave and others, including when to choose them.</p>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="feature" style="align-items:start">
      <div class="prose">
        <h2>Made for people who bill their time</h2>
        <p>Most invoicing software starts from accounting and adds a timer later. Involets starts from the hours: a timer, a timesheet by day, week and month, and projects that know what is billed, unbilled and left. The invoice is the last step of work you already recorded, so nothing is retyped and no hour is forgotten.</p>
        <p>Reports then put what you billed beside the hours you worked, so you see your effective hourly rate, not only your quoted one.</p>
        <p>Read more: <a href="/features/invoicing">Invoicing</a>, <a href="/features/time-tracking">Time tracking</a>, <a href="/guides/how-to-invoice-as-a-freelancer">How to invoice as a freelancer</a>.</p>
      </div>
      <div class="card" style="padding:var(--space-7)">
        <span class="eyebrow">The Personal plan</span>
        <div class="plan-price" style="margin-top:var(--space-4)"><sup>$</sup><b>0</b><span>free, with every feature</span></div>
        <ul class="ticks" style="margin-top:var(--space-5)">${['Unlimited clients, projects and invoices', 'Branded PDF invoices in any currency', 'Recurring invoices', 'Chrome extension and Mac app'].map((t) => `<li>${tick()}<span>${esc(t)}</span></li>`).join('')}</ul>
        <a class="btn btn-paper btn-sm" style="margin-top:var(--space-5)" href="/pricing">See pricing ${arrow()}</a>
      </div>
    </div>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head center"><span class="eyebrow">Questions</span><h2 class="h3">About Involets as an invoicing app</h2></div>
    ${faq(FAQ)}
  </div>
</section>
${closing()}`;
  return {
    route,
    file: 'invoicing-app.html',
    html: page({
      route,
      title: 'Free invoicing app for freelancers and small businesses · Involets',
      description: 'A free invoicing app: invoices from tracked hours, fixed prices and retainers, in any currency, as a branded PDF. No client limit; $6 a month for a team of up to 30.',
      ld: [crumbsLd(trail), faqLd(FAQ), { '@type': 'WebPage', '@id': 'https://www.involets.com/invoicing-app', about: { '@id': APP_LD['@id'] } }],
      body,
    }),
  };
}
