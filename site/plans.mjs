/* The two plans, drawn once for the home page and /pricing, so the two can
 * never quote different prices or promise different things. Every row of the
 * comparison is something the desk does today (CLAUDE.md, "The marketing
 * site"); the prices come from PLANS in layout.mjs.
 */
import { icon, esc, PLANS, SIGNUP } from './layout.mjs';

const yes = () => `<span class="cmp-yes">${icon('check')}<span class="sr-only">Included</span></span>`;
const no = () => `<span class="cmp-no">${icon('minus')}<span class="sr-only">Not included</span></span>`;

/* Two cards. `compact` drops the longer lists, for the home page. The faces
   are the desk's own avatars (public/app/avatars), at the size drawn here,
   in public/site/avatars. */
export function planCards({ compact = false } = {}) {
  const t = PLANS.team;
  const personalList = [
    'The timer, the timesheet and manual time',
    'Unlimited projects, clients and invoices',
    'PDF invoices with your brand',
    'Reports on what you earned',
    'The Chrome extension and the Mac app',
    'All thirty App Store apps',
  ];
  const teamList = [
    'Everything in Personal',
    `Shared company spaces, each for up to ${t.max} people`,
    'Invite people by email; joining is free',
    'Each company’s own details, branding and payment methods',
    'Projects with an owner from the company',
    'Invoices from everyone’s time',
    'Roles: owner, admin and member',
  ];
  const li = (items) => items.slice(0, compact ? 4 : items.length).map((x) => `<li>${icon('check')}<span>${esc(x)}</span></li>`).join('');
  return `
<div class="plans">
  <article class="plan">
    <div class="plan-mark"><img class="plan-av" src="/site/avatars/av-01.png" alt="" width="44" height="44" loading="lazy"></div>
    <div class="plan-head">
      <h3 class="plan-name">Personal</h3>
      <p class="plan-blurb">${esc(PLANS.personal.blurb)}</p>
    </div>
    <div class="plan-price"><sup>$</sup><b>0</b><span>free, for as long as you use it</span></div>
    <a class="btn btn-paper" href="${SIGNUP}" data-auth="signup">Start free</a>
    <ul class="plan-list">${li(personalList)}</ul>
  </article>
  <article class="plan plan-team" data-bill>
    <div class="plan-mark">
      <span class="plan-faces">${['04', '07', '10', '13'].map((n) => `<img src="/site/avatars/av-${n}.png" alt="" width="44" height="44" loading="lazy">`).join('')}<span class="plan-more">up to ${t.max}</span></span>
    </div>
    <div class="plan-head">
      <h3 class="plan-name">Company <span class="plan-tag">One price, not per seat</span></h3>
      <p class="plan-blurb">${esc(t.blurb)}</p>
    </div>
    <div class="plan-price"><sup>$</sup><b data-bill-price data-month="${t.month}" data-year="${t.year}">${t.month}</b><span class="plan-cycle" role="group" aria-label="Pay monthly or yearly"><button type="button" class="on" data-bill-to="month" aria-pressed="true">Monthly</button><button type="button" data-bill-to="year" aria-pressed="false">Yearly <em>2 months free</em></button></span><span data-bill-note data-month="a month for every company you run, or $${t.year} a year" data-year="a year for every company you run, which is $${t.year / 12} a month">a month for every company you run, or $${t.year} a year</span></div>
    <a class="btn btn-primary" href="${SIGNUP}" data-auth="signup">Start, then add your company</a>
    <ul class="plan-list">${li(teamList)}</ul>
  </article>
</div>`;
}

/* Feature by feature. Groups of rows, each [label, personal, company, note?]. */
const ROWS = [
  ['Time and money', [
    ['Timer, timesheet and manual entries', true, true],
    ['Hourly and fixed-price projects', true, true],
    ['Recurring invoices, drafted for you', true, true],
    ['Unlimited clients, projects and invoices', true, true],
    ['Invoices from tracked time, as branded PDFs', true, true],
    ['Reports: billed, unbilled, tracked, effective rate', true, true],
  ]],
  ['Working together', [
    ['People in the space', 'Just you', 'Up to 30 in each company'],
    ['A shared space for clients, projects, time and invoices', false, true],
    ['More than one company on the same plan', false, true],
    ['Invite people by email; joining is free for them', false, true],
    ['Give each project an owner from the company', false, true],
    ['See who tracked which time', false, true],
    ['Each company’s own details, printed on its invoices', false, true],
    ['Each company’s own branding, payment methods and numbering', false, true],
    ['Roles: owner, admin and member', false, true],
    ['Your personal space alongside each company’s', true, true],
  ]],
  ['Everywhere else', [
    ['Chrome extension and Mac app timer', true, true, 'In your personal space or a company’s.'],
    ['All thirty App Store apps', true, true],
    ['Two-factor sign-in, device list and CSV export', true, true],
    ['Help from a person', true, true],
  ]],
];

export function compareTable() {
  const cell = (v) => (v === true ? yes() : v === false ? no() : `<span class="cmp-text">${esc(v)}</span>`);
  return `
<div class="compare-wrap">
  <table class="compare">
    <caption class="sr-only">Personal and Company, feature by feature</caption>
    <thead>
      <tr><th scope="col"><span class="sr-only">Feature</span></th><th scope="col">Personal<small>Free</small></th><th scope="col">Company<small>$${PLANS.team.month}/mo or $${PLANS.team.year}/yr</small></th></tr>
    </thead>
    <tbody>${ROWS.map(([group, rows]) => `
      <tr class="cmp-group"><th scope="rowgroup" colspan="3">${esc(group)}</th></tr>${rows.map(([label, a, b, note]) => `
      <tr><th scope="row">${esc(label)}${note ? `<small>${esc(note)}</small>` : ''}</th><td>${cell(a)}</td><td>${cell(b)}</td></tr>`).join('')}`).join('')}
    </tbody>
  </table>
</div>`;
}
