/* /pricing. Two plans, stated so they cannot be misread: Personal is free and
   is everything Involets does for one person; Company is $6 a month or $60 a
   year for every company the person runs, each of up to 30 people, not per
   person. Kept true to the terms (involets-pages.8.jsx) and to the desk
   (Settings → Plan, in the personal space; Settings → Company). */
import { page, icon, arrow, closing, faq, faqLd, crumbs, crumbsLd, PLANS, APP_LD } from './layout.mjs';
import { planCards, compareTable } from './plans.mjs';

const T = PLANS.team;

export const PRICING_FAQ = [
  { q: 'Is Personal really free?', a: '<p>Yes. Personal has every feature Involets has for one person, with no limit on projects, clients or invoices, and you never enter a card.</p>' },
  { q: 'Can I run more than one company?', a: `<p>Yes. One Company plan covers every company you create. Each has its own space, people, details, invoice branding, payment methods and numbering, and each holds up to ${T.max} people.</p>` },
  { q: 'Is the Company plan priced per person?', a: `<p>No. $${T.month} a month, or $${T.year} a year, covers everyone in your companies, whether a company is two people or ${T.max}. The people you invite join free.</p>` },
  { q: 'Who pays for a company?', a: '<p>The person who starts it. They are the company&rsquo;s owner, and the plan is on their account. Everybody they invite joins without paying anything.</p>' },
  { q: 'What happens to my personal work when I join a company?', a: '<p>Nothing. Your personal space stays exactly as it is and stays yours alone. A company has its own space, and you switch between them from the top of your desk.</p>' },
  { q: 'Can I pay yearly?', a: `<p>Yes. $${T.year} a year is the same plan for two months less than paying monthly. You can switch between monthly and yearly from billing.</p>` },
  { q: 'How do I cancel?', a: '<p>In your personal space, open Settings, Plan, Manage billing. Your companies stay open until the end of the period you paid for. After that their spaces become read-only: nothing is deleted, and they open again if you renew.</p>' },
  { q: 'How do I pay?', a: '<p>By card, through Stripe, on Stripe&rsquo;s own checkout page. Involets never sees your card number.</p>' },
  { q: 'How does this compare with Harvest?', a: `<p>Harvest charges $9 a person each month on its Teams plan and limits its free plan to one person and two projects. Involets is free for one person with no limits, and $${T.month} a month for a whole company of up to ${T.max}. Harvest emails invoices and takes card payments, which Involets does not. See <a href="/compare/harvest">Involets vs Harvest</a>.</p>` },
  { q: 'Are the App Store apps extra?', a: '<p>No. All thirty are included in Personal and in Company.</p>' },
  { q: 'Do you show ads or sell my data?', a: '<p>No. There is no advertising in Involets and your data is not sold. The <a href="/privacy">privacy policy</a> says what is stored and why.</p>' },
];

export function pricing() {
  const route = '/pricing';
  const trail = [['/', 'Home'], [route, 'Pricing']];
  const body = `
<header class="page-head center">
  <div class="wrap">
    <div style="display:flex;justify-content:center">${crumbs(trail)}</div>
    <span class="eyebrow" style="margin-top:var(--space-6)">Pricing</span>
    <h1 class="display">Free for you. $${T.month} for your company.</h1>
    <p class="lede">Personal is everything Involets does, free, for as long as you use it. Company adds shared spaces where up to ${T.max} people track time and invoice together, for one price.</p>
  </div>
</header>
<section style="padding-bottom:var(--space-10)">
  <div class="wrap">
    <h2 class="sr-only">The plans</h2>
    ${planCards()}
  </div>
</section>
<section class="section-tight" id="compare">
  <div class="wrap">
    <div class="section-head center" style="margin-bottom:0">
      <span class="eyebrow">Compare</span>
      <h2 class="h2">Personal and Company, feature by feature</h2>
      <p class="lede">Company is Personal with shared spaces added. Nothing in Personal is held back to make you upgrade.</p>
    </div>
    ${compareTable()}
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="cards three">
      <a class="card card-link" href="/features/companies"><span class="icon-tile tint-sky">${icon('building-2')}</span><h3>How companies work</h3><p>The shared space, company details, owners on projects, roles and invitations.</p></a>
      <a class="card card-link" href="/help/plans-and-pricing"><span class="icon-tile tint-sage">${icon('life-buoy')}</span><h3>Plans and billing help</h3><p>Starting, changing and canceling the Company plan.</p></a>
      <a class="card card-link" href="/features"><span class="icon-tile tint-butter">${icon('layout-grid')}</span><h3>Everything in Involets</h3><p>Time tracking, invoicing, reports and the desk.</p></a>
    </div>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="card cmp-band">
      <div>
        <span class="eyebrow">Coming from Harvest?</span>
        <h2 class="h3" style="margin-top:var(--space-3)">Ten people pay Harvest $90 a month. They pay Involets $${T.month}.</h2>
        <p style="margin-top:var(--space-3)">See how Involets compares on features as well as price, including what the others do that Involets does not.</p>
      </div>
      <div class="btn-row" style="margin-top:0">
        <a class="btn btn-primary" href="/compare/harvest">Involets vs Harvest ${arrow()}</a>
        <a class="btn btn-paper" href="/compare/freshbooks">vs FreshBooks</a>
        <a class="btn btn-paper" href="/compare/toggl">vs Toggl Track</a>
        <a class="btn btn-paper" href="/compare/clockify">vs Clockify</a>
        <a class="btn btn-paper" href="/compare">All comparisons</a>
      </div>
    </div>
  </div>
</section>
<section class="section paper-band">
  <div class="wrap">
    <div class="section-head center"><span class="eyebrow">Questions</span><h2 class="h2">About the plans</h2></div>
    ${faq(PRICING_FAQ)}
  </div>
</section>
${closing({ title: 'Start on your own. Bring your company when you are ready.', lede: 'Make an account and start the timer. Personal is free; the Company plan is one click away in Settings when you need it.' })}`;

  return {
    route,
    file: 'pricing.html',
    html: page({
      route,
      title: 'Pricing: free for you, $6 a month for your company · Involets',
      description: `Involets is free for personal use, with every feature. The Company plan is $${T.month} a month or $${T.year} a year, with up to ${T.max} people in each company, not per seat.`,
      ld: [
        crumbsLd(trail),
        faqLd(PRICING_FAQ),
        {
          '@type': 'Product',
          name: 'Involets',
          description: 'Time tracking and invoicing for freelancers and small companies.',
          brand: { '@type': 'Brand', name: 'Involets' },
          image: 'https://www.involets.com/icons/og.jpg?v=2',
          offers: APP_LD.offers,
        },
      ],
      body,
    }),
  };
}
