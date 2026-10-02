/* /pricing. The whole page is one fact, stated so it cannot be misread: there
   is nothing to pay. Kept true to the terms (involets-pages.8.jsx). */
import { page, icon, arrow, tick, closing, faq, faqLd, crumbs, crumbsLd, SIGNUP } from './layout.mjs';

const PRICING_FAQ = [
  { q: 'Is there a limit on projects, clients or invoices?', a: '<p>No. The free account has every feature with no limits on how much you use them.</p>' },
  { q: 'Are the apps in the App Store free?', a: '<p>Yes, every one of them.</p>' },
  { q: 'Do you show ads or sell my data?', a: '<p>No. There is no advertising in Involets and your data is not sold. The <a href="/privacy">privacy policy</a> says what is stored and why.</p>' },
  { q: 'What happens to my records if Involets ever closes?', a: '<p>The <a href="/terms">terms</a> promise at least 90 days\' notice and a working export, so your time, invoices and clients leave with you.</p>' },
  { q: 'Do I need a card to sign up?', a: '<p>No. You need an email address and a password, and that is all.</p>' },
];

export function pricing() {
  const route = '/pricing';
  const trail = [['/', 'Home'], [route, 'Pricing']];
  const body = `
<header class="page-head center">
  <div class="wrap">
    <div style="display:flex;justify-content:center">${crumbs(trail)}</div>
    <span class="eyebrow" style="margin-top:var(--space-6)">Pricing</span>
    <h1 class="display">Involets is free</h1>
    <p class="lede">Every feature, for as long as you use it. There is no paid plan to upgrade to, no trial that runs out and no card to enter.</p>
  </div>
</header>
<section style="padding-bottom:var(--space-11)">
  <div class="wrap">
    <div class="price-card">
      <div class="price-top">
        <div>
          <span class="eyebrow">The only plan</span>
          <div class="price" style="margin-top:var(--space-3)"><sup>$</sup><b>0</b></div>
          <p class="price-for">a month, a year and forever. For one person and their business.</p>
        </div>
        <div class="btn-row"><a class="btn btn-primary btn-lg" href="${SIGNUP}" data-auth="signup">Start free ${arrow()}</a></div>
      </div>
      <ul class="price-list">
        <li>${tick()}<span>Unlimited projects, clients and invoices</span></li>
        <li>${tick()}<span>The timer, timesheet and manual time</span></li>
        <li>${tick()}<span>Hourly and fixed-price billing</span></li>
        <li>${tick()}<span>PDF invoices with your logo and typefaces</span></li>
        <li>${tick()}<span>Tax, payment terms and overdue tracking</span></li>
        <li>${tick()}<span>Reports and the Overview</span></li>
        <li>${tick()}<span>The Chrome extension</span></li>
        <li>${tick()}<span>Thirty apps in the App Store</span></li>
        <li>${tick()}<span>Two-factor sign-in</span></li>
        <li>${tick()}<span>CSV export of everything</span></li>
        <li>${tick()}<span>Support from a person</span></li>
        <li>${tick()}<span>The phone layout</span></li>
      </ul>
    </div>
    <ul class="nots" aria-label="What Involets does not have">
      <li><b>Paid plans</b>Nothing is held back for a higher tier.</li>
      <li><b>Card on file</b>You never enter one.</li>
      <li><b>Trial</b>Nothing runs out after 14 days.</li>
      <li><b>Per-seat pricing</b>It is built for one person.</li>
    </ul>
  </div>
</section>
<section class="section paper-band">
  <div class="wrap">
    <div class="section-head center"><span class="eyebrow">Questions</span><h2 class="h2">About it being free</h2></div>
    ${faq(PRICING_FAQ)}
  </div>
</section>
${closing({ title: 'Nothing to pay, so nothing to decide', lede: 'Make an account and start the timer. If Involets is not for you, export your data and go; there is no plan to cancel.' })}`;

  return {
    route,
    file: 'pricing.html',
    html: page({
      route,
      title: 'Pricing: free, with no paid plan · Involets',
      description: 'Involets is free: time tracking, invoicing, reports, the Chrome extension and every app in the App Store. No paid plan, no trial and no card.',
      ld: [crumbsLd(trail), faqLd(PRICING_FAQ)],
      body,
    }),
  };
}
