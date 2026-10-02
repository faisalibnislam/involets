/* /for/<who>: the people Involets is for, one page each.
 *
 * Written for the search somebody actually types ("time tracking for small
 * agencies", "invoicing for consultants") and answered with what the desk
 * does today, the same rule as every other page here. Each links into the
 * feature pages and the help centre, so a reader who lands here from a
 * search has somewhere specific to go next.
 */
import { page, icon, arrow, tick, closing, faq, faqLd, crumbs, crumbsLd, esc, FOR_NAV, SIGNUP, PLANS } from './layout.mjs';

const T = PLANS.team;

const PAGES = {
  freelancers: {
    title: 'Free time tracking and invoicing for freelancers · Involets',
    description: 'Track your hours, bill them on branded PDF invoices and see what you really earn per hour. Free for freelancers, with no card and no limits.',
    eyebrow: 'For freelancers',
    h1: 'Time tracking and invoicing for freelancers, free',
    lede: 'Start a timer when you begin, stop it when you finish, and turn the hours into an invoice your client can pay. Personal is free, with every feature and no card.',
    plan: 'personal',
    points: [
      ['timer', 'Track the hours as you work', 'One timer, started from the desk, the Chrome toolbar or your Mac’s menu bar. Forgot to start it? Type the time in afterwards and it lands on the right day.'],
      ['file-text', 'Invoice what you tracked', 'Tick the unbilled hours and each becomes a line at the project’s rate. Add your tax, your terms and how to pay you, and download a PDF with your logo.'],
      ['folder-open', 'Hourly and fixed price', 'Bill a retainer by the hour and a website at a fixed price, side by side. Every project shows what is billed, unbilled and left.'],
      ['chart-column', 'Know your real rate', 'Reports put what you billed next to the hours you worked, so you see your effective hourly rate, not just your quoted one.'],
    ],
    sections: [
      ['Built for one person, not a company with parts switched off', 'Most invoicing software is made for an accounts department and sold to freelancers with half of it hidden. Involets starts from one person billing their own time: a timer, a timesheet, clients, projects, invoices and reports, laid out as a desk you arrange yourself. There is nothing to configure before the first hour is tracked.'],
      ['Your client pays you, not us', 'Involets does not take payments or sit between you and your money. Your invoice carries your bank details or your own payment link, and you mark it paid when the money arrives. Overdue invoices flag themselves.'],
      ['When you start working with others', `If you take on a collaborator or grow into a small studio, the Team plan adds a shared space for up to ${T.max} people for $${T.month} a month, for the whole team. Your personal space stays exactly as it is.`],
    ],
    links: [['/features/time-tracking', 'Time tracking'], ['/features/invoicing', 'Invoicing'], ['/features/reports', 'Reports'], ['/help/getting-started', 'Getting started']],
    faq: [
      { q: 'Is Involets free for freelancers?', a: '<p>Yes. The Personal plan is free, with every feature: unlimited projects, clients and invoices, reports, the Chrome extension and all thirty App Store apps. You never enter a card.</p>' },
      { q: 'Can I put my own logo on invoices?', a: '<p>Yes. Your logo, colours and typeface go on every PDF. See <a href="/help/brand-your-invoices">Put your brand on your invoices</a>.</p>' },
      { q: 'Does Involets send my invoices?', a: '<p>No. You download the PDF and send it from your own email, then mark it sent. That keeps the invoice coming from you.</p>' },
    ],
  },

  agencies: {
    title: 'Time tracking and invoicing for small agencies and studios · Involets',
    description: `A shared team space for small agencies: track time together, give every project an owner and invoice from the whole team’s hours. $${T.month} a month for up to ${T.max}.`,
    eyebrow: 'For small agencies and studios',
    h1: 'One desk for a small studio',
    lede: `Put the studio’s clients, projects, time and invoices in one shared space. Everyone tracks against the same projects, every project has an owner, and $${T.month} a month covers up to ${T.max} people.`,
    plan: 'team',
    points: [
      ['users', 'A shared team space', 'The studio’s work lives in one space everybody sees. No more collecting timesheets at the end of the month.'],
      ['crown', 'An owner on every project', 'Pick the person a project belongs to. Everyone can still track time on it, and the owner’s name is on the project page.'],
      ['clock', 'See who tracked what', 'Each entry in the team’s timesheet carries the face of the person who tracked it, so the week reads at a glance.'],
      ['file-text', 'Invoice the whole team’s hours', 'Make an invoice from everybody’s tracked time on the studio’s own letterhead and invoice numbering.'],
    ],
    sections: [
      ['Priced for a studio, not per seat', `The Team plan is $${T.month} a month, or $${T.year} a year, for the whole team. Two people or ${T.max} pay the same, so adding a freelancer for a busy month costs nothing. The people you invite join free with their own accounts.`],
      ['Simple roles', 'The owner holds the plan and decides who are admins. Admins invite and remove people. Members do the work. There are no approval chains to set up and no permissions matrix to maintain.'],
      ['Everyone keeps their own space', 'Each person keeps a personal space beside the studio’s, for their own side work. Nobody in the studio can see it, and nothing moves between the two unless they put it there.'],
    ],
    links: [['/features/teams', 'Teams'], ['/pricing', 'Pricing'], ['/help/start-a-team', 'Start a team'], ['/help/invite-people-to-your-team', 'Invite people']],
    faq: [
      { q: 'How much does it cost for a team of ten?', a: `<p>$${T.month} a month, or $${T.year} a year. The price is for the whole team up to ${T.max} people, not per person.</p>` },
      { q: 'Can a team member see everything?', a: '<p>Everyone in the team sees and can change the team’s clients, projects, time and invoices. The owner and admins manage who is in the team.</p>' },
      { q: 'What happens if someone leaves?', a: '<p>What they tracked and wrote stays with the team. See <a href="/help/leave-or-remove-team-members">Leave a team, or remove someone</a>.</p>' },
    ],
  },

  consultants: {
    title: 'Time tracking and invoicing for consultants · Involets',
    description: 'Track billable hours across clients, bill hourly or fixed fees, and send branded PDF invoices with your tax and terms. Free for independent consultants.',
    eyebrow: 'For consultants',
    h1: 'Bill every hour you consult',
    lede: 'Track billable and non-billable time across clients, bill by the hour or a fixed fee, and send invoices with your tax, terms and payment details. Free for independents; $6 a month when you work as a team.',
    plan: 'personal',
    points: [
      ['circle-dollar-sign', 'Billable and non-billable', 'Mark each entry billable or not. Only billable hours reach an invoice, and the day shows both.'],
      ['folder-open', 'Rates per project', 'Each project carries its own hourly rate or fixed fee, so a day rate client and a retainer sit side by side.'],
      ['receipt-text', 'Tax, terms and numbering', 'Your tax name and rate, payment terms and invoice prefix, applied to every invoice. Due dates and overdue invoices take care of themselves.'],
      ['download', 'Your records, exportable', 'Export time entries, invoices, projects and clients as CSV whenever your accountant asks for them.'],
    ],
    sections: [
      ['Time on the right day, always', 'Every entry has a date. Hours added on Thursday for Tuesday stay on Tuesday, in the timesheet, the weekly totals and on the invoice line, which matters when a client checks the dates.'],
      ['Roll back a mistake', 'An invoice issued too early can be rolled back: its hours return to unbilled and you make a corrected one from them, without editing a sent document.'],
      ['When you work with associates', `Consulting with associates? The Team plan gives you a shared space for up to ${T.max} people, owners on every engagement and invoices from the whole team’s hours, for $${T.month} a month in all.`],
    ],
    links: [['/features/invoicing', 'Invoicing'], ['/features/clients-and-projects', 'Clients and projects'], ['/help/billable-time-and-rounding', 'Billable time'], ['/help/invoice-numbers-and-due-dates', 'Numbers and due dates']],
    faq: [
      { q: 'Can I bill a fixed fee instead of hours?', a: '<p>Yes. Make the project fixed price and invoice it in parts; the project keeps track of what is left. See <a href="/help/create-a-project">Create a project</a>.</p>' },
      { q: 'Can I round time to 15 minutes?', a: '<p>Yes, optionally, when the desk timer stops. Time you type yourself is never rounded. See <a href="/help/billable-time-and-rounding">Billable time and rounding</a>.</p>' },
      { q: 'Is my client data private?', a: '<p>Yes. Involets shows no ads and sells nothing, and staff cannot read your work. Two-factor sign-in is one switch in Settings. See <a href="/features/security">Security and privacy</a>.</p>' },
    ],
  },
};

function forPage(slug) {
  const p = PAGES[slug];
  const nav = FOR_NAV.find((f) => f.slug === slug);
  const route = '/for/' + slug;
  const trail = [['/', 'Home'], [route, nav.name]];
  const others = FOR_NAV.filter((f) => f.slug !== slug);
  const team = p.plan === 'team';
  const body = `
<header class="page-head">
  <div class="wrap">
    ${crumbs(trail)}
    <div style="max-width:52rem">
      <span class="eyebrow eyebrow-accent" style="margin-top:var(--space-6)">${icon(team ? 'users' : 'user', 'style="width:14px;height:14px"')} ${esc(p.eyebrow)}</span>
      <h1 class="display">${esc(p.h1)}</h1>
      <p class="lede">${esc(p.lede)}</p>
      <div class="btn-row">
        <a class="btn btn-primary btn-lg" href="${SIGNUP}" data-auth="signup">${team ? 'Start, then add your team' : 'Start free'} ${arrow()}</a>
        <a class="btn btn-paper btn-lg" href="${team ? '/features/teams' : '/#demo'}">${team ? 'How teams work' : 'Try the live desk'}</a>
      </div>
    </div>
  </div>
</header>
<section class="section-tight" style="padding-top:0">
  <div class="wrap">
    <div class="cards four">
      ${p.points.map(([ic, h, d], i) => `<div class="card"><span class="icon-tile tint-${['sky', 'sage', 'butter', 'peach'][i % 4]}">${icon(ic)}</span><h2 class="card-h">${esc(h)}</h2><p>${esc(d)}</p></div>`).join('\n      ')}
    </div>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="feature" style="align-items:start">
      <div class="prose">
        ${p.sections.map(([h, t]) => `<h2>${esc(h)}</h2>\n        <p>${esc(t)}</p>`).join('\n        ')}
      </div>
      <div class="card" style="padding:var(--space-7)">
        <span class="eyebrow">${team ? 'The Team plan' : 'The Personal plan'}</span>
        <div class="plan-price" style="margin-top:var(--space-4)"><sup>$</sup><b>${team ? T.month : 0}</b><span>${team ? `a month for the whole team, or $${T.year} a year` : 'free, with every feature'}</span></div>
        <ul class="ticks" style="margin-top:var(--space-5)">${(team
          ? [`Up to ${T.max} people, one price`, 'Invite by email; joining is free', 'Owners on projects', 'Your own personal space too']
          : ['Unlimited projects and invoices', 'Branded PDF invoices', 'Chrome extension and Mac app', 'All thirty App Store apps']).map((t) => `<li>${tick()}<span>${esc(t)}</span></li>`).join('')}</ul>
        <a class="btn btn-paper btn-sm" style="margin-top:var(--space-5)" href="/pricing">Compare plans ${arrow()}</a>
      </div>
    </div>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head"><span class="eyebrow">Read next</span><h2 class="h3">Where to go from here</h2></div>
    <div class="cards four">
      ${p.links.map(([href, label]) => `<a class="card" href="${href}"><h3>${esc(label)}</h3><span class="go">Read ${arrow()}</span></a>`).join('\n      ')}
    </div>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head center"><span class="eyebrow">Questions</span><h2 class="h3">${esc(p.eyebrow)}: what people ask</h2></div>
    ${faq(p.faq)}
    <p class="center muted" style="margin-top:var(--space-7)">Also for ${others.map((o) => `<a href="/for/${o.slug}">${esc(o.name.toLowerCase())}</a>`).join(' and ')}.</p>
  </div>
</section>
${closing()}`;
  return {
    route,
    file: 'for/' + slug + '.html',
    html: page({ route, title: p.title, description: p.description, ld: [crumbsLd(trail), faqLd(p.faq)], body }),
  };
}

export function useCasePages() {
  return FOR_NAV.map((f) => forPage(f.slug));
}
