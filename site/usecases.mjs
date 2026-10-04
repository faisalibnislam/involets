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
      ['When you start working with others', `If you take on a collaborator or grow into a small studio, the Company plan adds a shared company space for up to ${T.max} people for $${T.month} a month, not per person. Your personal space stays exactly as it is.`],
    ],
    links: [['/features/time-tracking', 'Time tracking'], ['/features/invoicing', 'Invoicing'], ['/features/reports', 'Reports'], ['/help/getting-started', 'Getting started']],
    faq: [
      { q: 'Is Involets free for freelancers?', a: '<p>Yes. The Personal plan is free, with every feature: unlimited projects, clients and invoices, reports, the Chrome extension and all thirty App Store apps. You never enter a card.</p>' },
      { q: 'Can I put my own logo on invoices?', a: '<p>Yes. Your logo, colours and typeface go on every PDF. See <a href="/help/brand-your-invoices">Put your brand on your invoices</a>.</p>' },
      { q: 'Does Involets send my invoices?', a: '<p>No. You download the PDF and send it from your own email, then mark it sent. That keeps the invoice coming from you.</p>' },
    ],
  },

  agencies: {
    title: 'Time tracking and invoicing for small agencies · Involets',
    description: `A shared company space for small agencies: track time together, give every project an owner and invoice from everyone’s hours on the studio’s own letterhead. $${T.month} a month for up to ${T.max}.`,
    eyebrow: 'For small agencies and studios',
    h1: 'One desk for a small studio',
    lede: `Put the studio’s clients, projects, time and invoices in one shared space. Everyone tracks against the same projects, every project has an owner, and $${T.month} a month covers up to ${T.max} people.`,
    plan: 'team',
    points: [
      ['users', 'A shared company space', 'The studio’s work lives in one space everybody sees. No more collecting timesheets at the end of the month.'],
      ['crown', 'An owner on every project', 'Pick the person a project belongs to. Everyone can still track time on it, and the owner’s name is on the project page.'],
      ['clock', 'See who tracked what', 'Each entry in the studio’s timesheet carries the face of the person who tracked it, so the week reads at a glance.'],
      ['file-text', 'Invoice everyone’s hours', 'Make an invoice from everybody’s tracked time with the studio’s own details, branding, payment methods and numbering.'],
    ],
    sections: [
      ['Priced for a studio, not per seat', `The Company plan is $${T.month} a month, or $${T.year} a year, for the whole studio. Two people or ${T.max} pay the same, so adding a freelancer for a busy month costs nothing. The people you invite join free with their own accounts.`],
      ['Simple roles', 'The owner starts the studio’s company and decides who are admins. The owner and admins invite and remove people and keep the studio’s details up to date. Members do the work. There are no approval chains to set up and no permissions matrix to maintain.'],
      ['Everyone keeps their own space', 'Each person keeps a personal space beside the studio’s, for their own side work. Nobody in the studio can see it, and nothing moves between the two unless they put it there.'],
    ],
    links: [['/features/companies', 'Companies'], ['/pricing', 'Pricing'], ['/help/start-a-company', 'Start a company'], ['/help/invite-people-to-your-company', 'Invite people']],
    faq: [
      { q: 'How much does it cost for a studio of ten?', a: `<p>$${T.month} a month, or $${T.year} a year. The price covers up to ${T.max} people in the company, not per person.</p>` },
      { q: 'Can everyone in the company see everything?', a: '<p>Everyone in the company sees and can change its clients, projects, time and invoices. The owner and admins manage who is in it and edit the company’s details; members see those read-only.</p>' },
      { q: 'What happens if someone leaves?', a: '<p>What they tracked and wrote stays with the company. See <a href="/help/leave-or-remove-company-members">Leave a company, or remove someone</a>.</p>' },
    ],
  },

  consultants: {
    title: 'Time tracking and invoicing for consultants · Involets',
    description: 'Track billable hours across clients, bill hourly or fixed fees, and send branded PDF invoices with your tax and terms. Free for independent consultants.',
    eyebrow: 'For consultants',
    h1: 'Bill every hour you consult',
    lede: 'Track billable and non-billable time across clients, bill by the hour or a fixed fee, and send invoices with your tax, terms and payment details. Free for independents; $6 a month when you work as a company.',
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
      ['When you work with associates', `Consulting with associates? The Company plan gives you a shared space for up to ${T.max} people, owners on every engagement and invoices from everyone’s hours, for $${T.month} a month in all.`],
    ],
    links: [['/features/invoicing', 'Invoicing'], ['/features/clients-and-projects', 'Clients and projects'], ['/help/billable-time-and-rounding', 'Billable time'], ['/help/invoice-numbers-and-due-dates', 'Numbers and due dates']],
    faq: [
      { q: 'Can I bill a fixed fee instead of hours?', a: '<p>Yes. Make the project fixed price and invoice it in parts; the project keeps track of what is left. See <a href="/help/create-a-project">Create a project</a>.</p>' },
      { q: 'Can I round time to 15 minutes?', a: '<p>Yes, optionally, when the desk timer stops. Time you type yourself is never rounded. See <a href="/help/billable-time-and-rounding">Billable time and rounding</a>.</p>' },
      { q: 'Is my client data private?', a: '<p>Yes. Involets shows no ads and sells nothing, and staff cannot read your work. Two-factor sign-in is one switch in Settings. See <a href="/features/security">Security and privacy</a>.</p>' },
    ],
  },

  designers: {
    title: 'Time tracking and invoicing for designers · Involets',
    description: 'Track design hours and revision rounds, bill fixed-price projects in parts, and send invoices with your own logo and typefaces. Free for freelance designers.',
    eyebrow: 'For designers',
    h1: 'Time tracking and invoicing for designers',
    lede: 'Price projects from the hours they really took, bill a deposit and the rest on delivery, and send invoices that look like your own work. Free for one person.',
    plan: 'personal',
    points: [
      ['palette', 'Invoices in your own type', 'Your logo, an ink colour and a choice of heading and body typefaces on every PDF. The invoice is the last thing a client sees from you.'],
      ['folder-open', 'Fixed prices, billed in parts', 'Make a project fixed price and invoice it in parts: a deposit, a milestone, the balance. The project shows what is left to bill.'],
      ['timer', 'Revision rounds on the clock', 'Track each round as its own entry, so you can see when a project went past the rounds you quoted and bill the extra.'],
      ['chart-column', 'Learn what projects really take', 'Reports show the hours behind every fixed price, so the next quote starts from your own history.'],
    ],
    sections: [
      ['Quote from evidence', 'Most fixed prices are set from memory, and memory forgets the revisions. With every hour tracked against the project, you can see that the last three identity projects took 38, 52 and 44 hours, and quote the next one from that.'],
      ['A timer that stays out of the way', 'Start the timer from the desk, from Chrome’s toolbar while you work in a browser tool, or from your Mac’s menu bar, and get back to the work. Alt+Shift+T starts and stops it from any tab.'],
      ['Clients pay you directly', 'Involets does not take payments. Your invoice carries your bank details or your own payment link, and you mark it paid when the money arrives.'],
    ],
    links: [['/features/invoicing', 'Invoicing'], ['/help/brand-your-invoices', 'Brand your invoices'], ['/features/clients-and-projects', 'Clients and projects'], ['/guides/effective-hourly-rate', 'Your effective hourly rate']],
    faq: [
      { q: 'Can I use my own fonts on invoices?', a: '<p>You choose from a set of heading and body typefaces, add your logo and pick an ink colour, and every PDF follows. See <a href="/help/brand-your-invoices">Put your brand on your invoices</a>.</p>' },
      { q: 'How do I bill a deposit?', a: '<p>Make the project fixed price, then invoice the deposit as the first part. Later invoices bill the rest, and the project keeps track of what is left.</p>' },
      { q: 'Is it free for freelance designers?', a: '<p>Yes. Personal is free with every feature and no card. The Company plan is for studios, at $6 a month for up to 30 people.</p>' },
    ],
  },

  developers: {
    title: 'Time tracking and invoicing for developers · Involets',
    description: 'A keyboard-friendly timer in your Chrome toolbar and Mac menu bar, invoices from tracked hours, and the real rate behind fixed bids. Free for developers.',
    eyebrow: 'For developers',
    h1: 'Time tracking and invoicing for developers',
    lede: 'Start the timer with a keyboard shortcut, track hours per task, and turn them into an invoice when the sprint ends. Free for one person; $6 a month when you work as a company.',
    plan: 'personal',
    points: [
      ['keyboard', 'A shortcut, not a hunt', 'Alt+Shift+T opens the Chrome extension with the field focused, and the same keys stop a running timer.'],
      ['monitor', 'In the menu bar', 'The Mac menu bar app shows the running time next to your clock, with the week’s entries a click away.'],
      ['file-text', 'Invoices from the sprint', 'Tick the hours for the period and each becomes a line at the project’s rate, with its date and note.'],
      ['download', 'Your data, as CSV', 'Export time entries, invoices, projects and clients whenever you want them. Nothing is locked in.'],
    ],
    sections: [
      ['Fixed bids, measured', 'A fixed bid that ran long is a pay cut nobody announced. Track the hours against the project and Reports show what the bid really paid per hour, so the next estimate is better than the last.'],
      ['Offline is normal', 'The extension’s clock keeps going without a connection, and an entry made offline reaches the desk when you are back online.'],
      ['Secure by default', 'Two-factor sign-in with any authenticator app, a list of every device signed in, and sign-ins that end after 90 days unused.'],
    ],
    links: [['/extension', 'Chrome extension'], ['/features/time-tracking', 'Time tracking'], ['/features/security', 'Security'], ['/guides/how-to-track-billable-hours', 'Tracking billable hours']],
    faq: [
      { q: 'Is there a keyboard shortcut for the timer?', a: '<p>Yes. In Chrome, Alt+Shift+T opens the Involets extension with the field focused, and stops a running timer.</p>' },
      { q: 'Does Involets integrate with GitHub or Jira?', a: '<p>No. Involets has no integrations; you track time against your own projects, and export everything as CSV.</p>' },
      { q: 'Can I bill hourly and fixed-price work together?', a: '<p>Yes. Each project is hourly or fixed price, and they sit side by side with their own rates and totals.</p>' },
    ],
  },

  writers: {
    title: 'Time tracking and invoicing for writers · Involets',
    description: 'Track writing and editing time per client, bill by the hour or a fixed fee per piece, and send branded PDF invoices. Free for freelance writers and editors.',
    eyebrow: 'For writers and editors',
    h1: 'Time tracking and invoicing for writers and editors',
    lede: 'Keep every commission, edit and rewrite on the clock, bill a fixed fee or an hourly rate, and send a clean invoice when the piece is filed. Free for one person.',
    plan: 'personal',
    points: [
      ['pencil-line', 'Every piece, its own project', 'An article, a manuscript or a monthly retainer: each is a project with its own rate or fee.'],
      ['circle-dollar-sign', 'Fixed fee or hourly', 'Bill a commissioned piece at a fixed fee and an editing job by the hour, from the same desk.'],
      ['clock', 'Short tasks count', 'A ten-minute fact check or a quick round of edits is worth recording. Round to 15 minutes if you have agreed it with the client.'],
      ['file-text', 'Invoices that get paid', 'Your tax, terms and payment details on every invoice, and overdue ones flag themselves.'],
    ],
    sections: [
      ['See what a word rate really pays', 'If you quote per word, put the total on a fixed-price project and track the hours. Reports then show what the piece paid per hour, which is how you know whether that rate is worth taking again.'],
      ['Clients in other countries', 'Each invoice can be in its own currency, chosen from every ISO 4217 code, and Reports state mixed currencies in the one you pick.'],
      ['Nothing between you and your editor', 'Involets does not email invoices or take payments. The invoice comes from you, and the money goes straight to you.'],
    ],
    links: [['/features/invoicing', 'Invoicing'], ['/guides/rounding-time-for-billing', 'Rounding time'], ['/guides/how-to-invoice-as-a-freelancer', 'How to invoice'], ['/tools/hourly-rate-calculator', 'Rate calculator']],
    faq: [
      { q: 'Can I bill per word?', a: '<p>Not as a unit. Put the agreed total on a fixed-price project and invoice it; tracking your hours alongside shows what the piece paid per hour.</p>' },
      { q: 'Can I invoice in another currency?', a: '<p>Yes. Each invoice has its own currency, from every ISO 4217 code.</p>' },
      { q: 'Is it free?', a: '<p>Yes. Personal is free with every feature and no card.</p>' },
    ],
  },

  translators: {
    title: 'Time tracking and invoicing for translators · Involets',
    description: 'Track translation and proofreading time per client, bill hourly or a fixed price per job, and invoice in your client’s currency. Free for freelance translators.',
    eyebrow: 'For translators',
    h1: 'Time tracking and invoicing for translators',
    lede: 'Keep each job, proofread and glossary check on the clock, bill a fixed price or an hourly rate, and invoice agencies and direct clients in their own currency. Free for one person.',
    plan: 'personal',
    points: [
      ['languages', 'Every job, its own project', 'A brochure, a localisation retainer, an agency job: each is a project under its client, with its own rate or price.'],
      ['coins', 'Invoice in their currency', 'Each invoice can be in its own currency, from every ISO 4217 code. Reports bring mixed currencies together in the one you pick.'],
      ['circle-dollar-sign', 'Fixed price or hourly', 'Bill a translation at its agreed total and a proofreading job by the hour, from the same desk.'],
      ['file-text', 'Agency-ready invoices', 'Invoice numbers that never repeat, due dates, your tax details and how to pay you, on a branded PDF.'],
    ],
    sections: [
      ['Know what a job really paid', 'If you quote per word or per page, put the job’s total on a fixed-price project and track the time alongside. Reports show what each job paid per hour, so you can see which clients and which kinds of text are worth the most.'],
      ['Many clients, many terms', 'Agencies often want 30 or 60 days; direct clients may pay faster. Every invoice carries its own due date, and sent invoices flag themselves when they pass it.'],
      ['Your records, exportable', 'Export time entries, invoices, projects and clients as CSV for your accountant, in whatever country they work.'],
    ],
    links: [['/features/invoicing', 'Invoicing'], ['/help/invoice-numbers-and-due-dates', 'Numbers and due dates'], ['/help/payment-details', 'Payment details'], ['/guides/effective-hourly-rate', 'Effective hourly rate']],
    faq: [
      { q: 'Can I invoice an agency abroad in euros?', a: '<p>Yes. Each invoice has its own currency, from every ISO 4217 code, and your payment details can include IBAN and SWIFT. See <a href="/help/payment-details">Tell clients how to pay you</a>.</p>' },
      { q: 'Can I bill per word?', a: '<p>Not as a unit. Put the job’s agreed total on a fixed-price project; tracking your hours alongside shows what it paid per hour.</p>' },
      { q: 'Is it free for translators?', a: '<p>Yes. Personal is free with every feature and no card.</p>' },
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
      <span class="eyebrow eyebrow-accent" style="margin-top:var(--space-6)">${icon(team ? 'building-2' : 'user', 'style="width:14px;height:14px"')} ${esc(p.eyebrow)}</span>
      <h1 class="display">${esc(p.h1)}</h1>
      <p class="lede">${esc(p.lede)}</p>
      <div class="btn-row">
        <a class="btn btn-primary btn-lg" href="${SIGNUP}" data-auth="signup">${team ? 'Start, then add your company' : 'Start free'} ${arrow()}</a>
        <a class="btn btn-paper btn-lg" href="${team ? '/features/companies' : '/#demo'}">${team ? 'How companies work' : 'Try the live desk'}</a>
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
        <span class="eyebrow">${team ? 'The Company plan' : 'The Personal plan'}</span>
        <div class="plan-price" style="margin-top:var(--space-4)"><sup>$</sup><b>${team ? T.month : 0}</b><span>${team ? `a month, not per person, or $${T.year} a year` : 'free, with every feature'}</span></div>
        <ul class="ticks" style="margin-top:var(--space-5)">${(team
          ? [`Up to ${T.max} people, one price`, 'Invite by email; joining is free', 'The company’s own details and branding', 'Owners on projects', 'Your own personal space too']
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
    <p class="center muted" style="margin-top:var(--space-7)">Also for ${others.map((o) => `<a href="/for/${o.slug}">${esc(o.name.toLowerCase())}</a>`).join(', ').replace(/, ([^,]*)$/, ' and $1')}.</p>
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
