/* /tools/*: free tools anyone can use without an account.
 *
 * The hourly rate calculator is the desk's Rate Calculator app
 * (involets-addons.jsx, RateCalculator) on a public page: the same five
 * inputs and the same sum, so the page and the app never give two answers.
 * The first result is worked out here and written into the HTML, so the
 * page is complete before site.js runs; site.js recalculates as you type
 * ([data-rate-calc]).
 */
import { page, icon, arrow, closing, faq, faqLd, crumbs, crumbsLd, esc, SIGNUP } from './layout.mjs';

/* The app's defaults, and its arithmetic. */
const DEFAULTS = { income: 6000, expenses: 900, weeks: 46, hours: 32, billable: 65 };
export function rateFor(v) {
  const billableHours = v.hours * (v.billable / 100) * (v.weeks / 12);
  const target = billableHours > 0 ? (v.income + v.expenses) / billableHours : 0;
  return { billableHours, target, rounded: Math.ceil(target / 5) * 5, yearly: (v.income + v.expenses) * 12 };
}

const FAQ = [
  { q: 'How do I work out my freelance hourly rate?', a: '<p>Add the income you want each month to your business costs, then divide by the hours you can actually bill in a month. Billable hours are your working hours, times the share of them that is client work, times the weeks you work in a year, divided by twelve. Round the answer up.</p>' },
  { q: 'What share of my hours can I bill?', a: '<p>Fewer than you think. Admin, pitching, email, invoicing and learning are work, but no client pays for them. Many freelancers bill between half and three quarters of their working week. Track a fortnight honestly, mark each entry billable or not, and use your own number.</p>' },
  { q: 'Should the income figure be before or after tax?', a: '<p>Before tax and after business costs: the money you want to pay yourself. Business costs go in their own box, so software, equipment, insurance and accounting fees are covered by the rate too.</p>' },
  { q: 'Why round up to the nearest five?', a: '<p>A rate of $57.43 looks worked out to the cent, and it is. Clients read $60 as a price. Rounding up also leaves a small margin for the weeks that go worse than planned.</p>' },
  { q: 'How do I check what I actually earn per hour?', a: '<p>Track your time and compare it with what you billed. In Involets, Reports shows your effective hourly rate: billed income divided by tracked hours, so fixed-price work and unbilled time show what they really paid. See <a href="/help/reports-explained">Reports, explained</a>.</p>' },
];

function field(id, label, hint, value, attrs, unit) {
  return `<label class="calc-field" for="${id}">
          <span class="calc-label">${esc(label)}</span>
          <span class="calc-input">${unit === '$' ? '<span class="calc-unit">$</span>' : ''}<input id="${id}" name="${id}" inputmode="decimal" value="${value}" ${attrs}>${unit && unit !== '$' ? `<span class="calc-unit after">${unit}</span>` : ''}</span>
          ${hint ? `<small>${esc(hint)}</small>` : ''}
        </label>`;
}

function rateCalculator() {
  const route = '/tools/hourly-rate-calculator';
  const trail = [['/', 'Home'], ['/guides', 'Guides'], [route, 'Hourly rate calculator']];
  const r = rateFor(DEFAULTS);
  const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
  const body = `
<header class="page-head">
  <div class="wrap">
    ${crumbs(trail)}
    <div style="max-width:52rem">
      <span class="eyebrow eyebrow-accent" style="margin-top:var(--space-6)">${icon('calculator', 'style="width:14px;height:14px"')} Free tool</span>
      <h1 class="display">Freelance hourly rate calculator</h1>
      <p class="lede">Put in the income you want, your costs and the hours you can really bill, and see the rate that pays for all three. No account, nothing saved.</p>
    </div>
  </div>
</header>
<section class="section-tight" style="padding-top:0">
  <div class="wrap">
    <form class="calc" data-rate-calc onsubmit="return false">
      <div class="calc-inputs card">
        ${field('income', 'Income you want each month', 'After business costs, before tax', DEFAULTS.income, 'type="number" min="0" step="100"', '$')}
        ${field('expenses', 'Business costs each month', 'Software, equipment, insurance, your accountant', DEFAULTS.expenses, 'type="number" min="0" step="50"', '$')}
        ${field('weeks', 'Weeks you work each year', '52 minus holidays, sick days and slow weeks', DEFAULTS.weeks, 'type="number" min="1" max="52" step="1"', 'weeks')}
        ${field('hours', 'Hours in a working week', '', DEFAULTS.hours, 'type="number" min="1" max="80" step="1"', 'hours')}
        <label class="calc-field" for="billable">
          <span class="calc-label">Share of those hours you can bill <output class="calc-pct" data-out="billable">${DEFAULTS.billable}%</output></span>
          <input id="billable" name="billable" type="range" min="20" max="100" step="5" value="${DEFAULTS.billable}">
          <small>Admin, pitching and email are work no client pays for</small>
        </label>
      </div>
      <div class="calc-result">
        <div class="card calc-answer" aria-live="polite">
          <span class="eyebrow">Charge at least</span>
          <p class="calc-rate"><b data-out="rounded">$${r.rounded}</b><span>per hour</span></p>
          <p class="small">Exactly <span data-out="target">$${r.target.toFixed(2)}</span>, rounded up to the nearest five.</p>
        </div>
        <div class="card calc-sums">
          <span class="eyebrow">How that adds up</span>
          <dl>
            <div><dt>Billable hours a month</dt><dd data-out="hours">${r.billableHours.toFixed(1)}h</dd></div>
            <div><dt>You need to cover each month</dt><dd data-out="cover">${money(DEFAULTS.income + DEFAULTS.expenses)}</dd></div>
            <div><dt>Over a year</dt><dd data-out="yearly">${money(r.yearly)}</dd></div>
          </dl>
        </div>
      </div>
    </form>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="feature" style="align-items:start">
      <div class="prose">
        <h2>How the rate is worked out</h2>
        <p>The calculator divides what you need each month by the hours you can bill each month.</p>
        <p><strong>What you need</strong> is the income you want to pay yourself plus your business costs.</p>
        <p><strong>Billable hours a month</strong> are your working hours each week, times the share you can bill, times the weeks you work in a year, divided by twelve. With the figures above that is 32 hours, times 65%, times 46 weeks, divided by 12: about ${r.billableHours.toFixed(0)} hours a month.</p>
        <p>$${(DEFAULTS.income + DEFAULTS.expenses).toLocaleString('en-US')} divided by ${r.billableHours.toFixed(1)} hours is $${r.target.toFixed(2)}, which rounds up to $${r.rounded}.</p>
        <h2>The number most people get wrong</h2>
        <p>It is the share of hours you can bill. A 40-hour week with 15 hours of admin and pitching is a 25-hour week to a client, and pricing as if it were 40 leaves a gap that no amount of work closes. The quickest way to find your real share is to track a couple of weeks and mark each entry billable or not.</p>
        <p>Read more in <a href="/guides/how-to-track-billable-hours">How to track billable hours</a> and <a href="/guides/billable-vs-non-billable-hours">Billable and non-billable hours</a>.</p>
      </div>
      <div class="card" style="padding:var(--space-7)">
        <span class="eyebrow">Then check it against reality</span>
        <h2 class="h3" style="margin-top:var(--space-3)">See what you really earn per hour</h2>
        <p style="margin-top:var(--space-3)">Involets tracks your time, turns it into invoices, and shows your effective hourly rate: what you billed divided by the hours you worked. The same calculator is in its App Store, next to your real projects. Free for one person.</p>
        <div class="btn-row" style="margin-top:var(--space-5)">
          <a class="btn btn-primary" href="${SIGNUP}" data-auth="signup">Start free ${arrow()}</a>
          <a class="btn btn-paper" href="/features/reports">Reports</a>
        </div>
      </div>
    </div>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head center"><span class="eyebrow">Questions</span><h2 class="h3">Setting an hourly rate</h2></div>
    ${faq(FAQ)}
  </div>
</section>
${closing()}`;
  return {
    route,
    file: 'tools/hourly-rate-calculator.html',
    html: page({
      route,
      title: 'Freelance hourly rate calculator (free) · Involets',
      description: 'Work out the hourly rate you need from the income you want, your business costs and the hours you can really bill. Free, no sign-up.',
      ld: [crumbsLd(trail), faqLd(FAQ), {
        '@type': 'WebApplication', name: 'Freelance hourly rate calculator', url: 'https://www.involets.com' + route,
        applicationCategory: 'FinanceApplication', operatingSystem: 'Web browser',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@id': 'https://www.involets.com/#org' },
      }],
      body,
    }),
  };
}

export function toolPages() {
  return [rateCalculator()];
}
