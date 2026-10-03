/* /guides: how-to articles for the questions freelancers search before
 * they look for software ("how to invoice as a freelancer", "what counts as
 * billable time"). Each answers the question on its own terms first, and
 * says how Involets does it in a short section at the end, so the page is
 * useful to somebody who never signs up.
 *
 * The same rule as the rest of the site: where a guide says what Involets
 * does, the desk does it today. General advice is general; nothing here is
 * tax or legal advice, and the invoicing guide says so.
 */
import { page, icon, arrow, closing, crumbs, crumbsLd, esc, SIGNUP, SITE } from './layout.mjs';

const UPDATED = '2026-10-03';
const UPDATED_TEXT = '3 October 2026';

const GUIDES = [
  {
    slug: 'how-to-invoice-as-a-freelancer',
    title: 'How to invoice as a freelancer',
    seo: 'How to invoice as a freelancer, step by step · Involets',
    description: 'What a freelance invoice must include, how to number it, when to send it and how to chase it, with a worked example. Plain advice, no jargon.',
    summary: 'What goes on an invoice, how to number it, and how to get it paid on time.',
    icon: 'file-text',
    tint: 'peach',
    body: `
<p>An invoice is a request for payment that also works as a record: for you, for your client’s accounts team, and for whoever does your tax. Getting it right is mostly a matter of including the same few things every time and sending it promptly.</p>

<h2>Agree the terms before you start</h2>
<p>Most late payments start before the work does. Before the first hour, agree in writing:</p>
<ul>
  <li>your rate, or the fixed price and how it is split into payments;</li>
  <li>how long the client has to pay (14 or 30 days are common);</li>
  <li>who the invoice goes to, which is often an accounts address and not the person you work with;</li>
  <li>whether the client needs a purchase order number on the invoice.</li>
</ul>
<p>A purchase order number left off an invoice is one of the most common reasons a large company sends it back unpaid.</p>

<h2>What to put on the invoice</h2>
<ul>
  <li><strong>The word “Invoice” and a number.</strong> Numbers run in order and are never reused.</li>
  <li><strong>Your name, business name and address,</strong> and your tax registration number if you have one.</li>
  <li><strong>The client’s name and address</strong>, as they want it written.</li>
  <li><strong>The date you issue it, and the date it is due.</strong> “Due 14 November” is clearer than “30 days”.</li>
  <li><strong>What you did.</strong> One line per task or per entry, with the date, the hours and the rate, or the fixed amount for that part of the work.</li>
  <li><strong>The subtotal, any tax, and the total</strong>, with the currency.</li>
  <li><strong>How to pay you:</strong> bank details, or a payment link.</li>
</ul>
<p>The rules differ by country: some require particular wording, a tax number, or tax shown in a set way. Check what applies where you work. This guide is general advice, not tax advice.</p>

<h2>Number invoices so they never collide</h2>
<p>Give every invoice a number one higher than the last. A short prefix helps when you search your email later: INV-0142, or a year, 2026-0142. Never reuse a number, even for an invoice you cancelled. If an invoice was wrong, issue a corrected one under a new number and keep the old one on file.</p>

<h2>Turn your hours into lines</h2>
<p>If you bill by the hour, the invoice should let the client check the time. A line per task, with its date and hours, answers most questions before they are asked. “Homepage copy, 3 Oct, 2.5h at $60” is easier to approve than “Website work, 40h”.</p>
<p>For fixed-price work, bill in agreed parts: a deposit before you start, then on milestones or on delivery. Each invoice names the part it covers, and how much of the total is left.</p>

<h2>Send it the day the work is done</h2>
<p>The longer an invoice waits, the later it is paid, because the payment clock only starts when it arrives. Send a PDF, so the layout survives every email app, from the address the client knows. Put the invoice number and the amount in the subject line: “Invoice INV-0142, $2,320.50, due 14 November”.</p>

<h2>Chase it politely, and on a schedule</h2>
<p>A friendly reminder on the due date gets most late invoices paid. If a week passes, write again and ask whether anything is holding it up, which often turns up a missing purchase order or a wrong address. Keep each message short and attach the invoice every time, so nobody has to search for it.</p>

<h2>Fixing a mistake</h2>
<p>Do not edit an invoice the client already has. Issue a corrected invoice, or a credit note for the difference, so both sets of records match. Your accountant will thank you.</p>

<h2>How Involets does it</h2>
<p>In Involets you tick the unbilled hours on a project and each becomes a line at the project’s rate, with its date. Your tax, payment terms, invoice numbering and payment details are filled in, and you download a PDF with your logo. Once you have sent it from your own email you mark it sent; Involets then watches the due date and flags the invoice when it is overdue. A wrong invoice can be rolled back, which returns its hours to unbilled so you can make a corrected one. Involets does not email invoices or take payments: the invoice comes from you, and the money goes straight to you.</p>
<p>See <a href="/features/invoicing">Invoicing</a>, or the help centre’s <a href="/help/create-an-invoice">Create an invoice</a> and <a href="/help/invoice-numbers-and-due-dates">Invoice numbers and due dates</a>.</p>`,
  },
  {
    slug: 'how-to-track-billable-hours',
    title: 'How to track billable hours',
    seo: 'How to track billable hours accurately · Involets',
    description: 'A practical routine for tracking billable hours: what to time, how to name entries, when to check them, and how to turn them into an invoice without guessing.',
    summary: 'A routine that catches every billable hour without turning your day into admin.',
    icon: 'timer',
    tint: 'sage',
    body: `
<p>Hours you do not record are hours you do not bill. Most freelancers who reconstruct their week from memory on a Friday undercount it, and the short tasks go first: the ten-minute call, the quick fix, the email that took half an hour. A simple routine fixes that.</p>

<h2>Agree what counts</h2>
<p>Settle with each client what you charge for before you start. Calls and meetings? Revisions beyond the first round? Travel? Research? Writing it down once saves arguing about it on every invoice. See <a href="/guides/billable-vs-non-billable-hours">Billable and non-billable hours</a> for the usual grey areas.</p>

<h2>Start a timer when you start the work</h2>
<p>A running timer is more accurate than any estimate made later. Start it when you open the task and stop it when you stop, including when you stop for lunch. If you forgot, add the time by hand as soon as you notice, on the day it happened, while you still remember it.</p>

<h2>One entry per task, named for the client</h2>
<p>Write a short note the client would recognise: “Homepage copy rewrite” rather than “writing”. A day of short, named entries is easy to check and easy to bill. One eight-hour entry called “client work” is neither.</p>

<h2>Mark each entry billable or not</h2>
<p>Track the non-billable time too, and mark it. It is the only way to know how much of your week is client work, which is what your rate depends on. The <a href="/tools/hourly-rate-calculator">hourly rate calculator</a> shows how much that share moves the number.</p>

<h2>Check the day before you close the laptop</h2>
<p>Five minutes at the end of the day catches a timer left running over lunch, an entry on the wrong project, or a call you never recorded. Five minutes on a Friday afternoon cannot do the same for a whole week.</p>

<h2>Decide on rounding, and say so</h2>
<p>If you round time, agree it with the client and apply it the same way every time. <a href="/guides/rounding-time-for-billing">Rounding time for billing</a> covers the common rules and what they cost each side.</p>

<h2>Invoice on a schedule</h2>
<p>Pick a rhythm, such as the last working day of the month or the end of each project stage, and invoice everything unbilled at that point. Unbilled hours that sit for months are harder to explain and slower to be paid.</p>

<h2>How Involets does it</h2>
<p>Involets has one timer, which you can start from the desk, from Chrome’s toolbar with the extension, or from the Mac menu bar. Time you add by hand lands on the day you choose. Each entry is billable or non-billable, new entries can default to either, and the timesheet’s day view shows how much of the day was non-billable. Rounding to 15 minutes is a setting. When you invoice, only billable, unbilled entries are offered, so nothing is billed twice.</p>
<p>See <a href="/features/time-tracking">Time tracking</a>, <a href="/help/start-and-stop-the-timer">Start and stop the timer</a> and <a href="/help/add-time-by-hand">Add time by hand</a>.</p>`,
  },
  {
    slug: 'billable-vs-non-billable-hours',
    title: 'Billable and non-billable hours',
    seo: 'Billable vs non-billable hours, explained · Involets',
    description: 'What counts as billable time, what does not, the grey areas to agree with clients, and how your billable share decides the rate you need to charge.',
    summary: 'What counts, what does not, and why the share between them decides your rate.',
    icon: 'circle-dollar-sign',
    tint: 'butter',
    body: `
<p>Billable hours are the hours a client pays for. Non-billable hours are everything else you do to keep the business running. Both are work, and you need both on your timesheet to price yourself properly.</p>

<h2>Usually billable</h2>
<ul>
  <li>Doing the work the client asked for.</li>
  <li>Meetings and calls about that work.</li>
  <li>Revisions within the rounds you agreed.</li>
  <li>Research the project needs, if you agreed to charge for it.</li>
</ul>

<h2>Usually not billable</h2>
<ul>
  <li>Finding clients: pitching, proposals, networking.</li>
  <li>Admin: invoicing, bookkeeping, email that is not about a project.</li>
  <li>Learning and practice.</li>
  <li>Fixing your own mistakes.</li>
</ul>

<h2>The grey areas</h2>
<p>Travel, onboarding calls, revision rounds beyond the agreed number, and time spent waiting on a client’s feedback are where disagreements start. None has a single right answer. Decide each one with the client before the project starts, and put it in the agreement.</p>

<h2>Why the non-billable hours matter</h2>
<p>Your rate has to pay for the whole week, including the hours no client pays for. Suppose you work 40 hours and 26 of them are billable: your billable share is 65%. If you need $6,900 a month and work 46 weeks a year, those 26 hours a week come to about 100 billable hours a month, so you need about $69 an hour. Price as if all 40 hours were billable and you would charge $45 and fall well short.</p>
<p>Try your own figures in the <a href="/tools/hourly-rate-calculator">hourly rate calculator</a>.</p>

<h2>Watch the share over time</h2>
<p>If your billable share drops, something is taking time away from client work: too much admin, a client who needs a lot of unpaid back-and-forth, or not enough work coming in. Tracking both kinds of time is how you see it early.</p>

<h2>How Involets does it</h2>
<p>Every entry in Involets is billable or non-billable, and you choose which new entries start as in Settings. The timesheet’s day view shows the day’s non-billable time on its own, and only billable entries are offered when you make an invoice. Reports put what you billed beside the hours you tracked. See <a href="/help/billable-time-and-rounding">Billable time and rounding</a>.</p>`,
  },
  {
    slug: 'rounding-time-for-billing',
    title: 'Rounding time for billing',
    seo: 'Rounding time for billing: 6 and 15 minute rules · Involets',
    description: 'How billing increments work, what 6-minute and 15-minute rounding cost over a week, minimum charges, and how to set a rounding rule clients accept.',
    summary: 'The 6- and 15-minute rules, what they add up to, and how to keep them fair.',
    icon: 'clock',
    tint: 'sky',
    body: `
<p>Rounding means recording time in fixed steps instead of to the minute. It makes invoices tidier and short tasks easier to price, but it moves money between you and your client, so it should be agreed and applied the same way every time.</p>

<h2>The common increments</h2>
<ul>
  <li><strong>Six minutes, or a tenth of an hour.</strong> Common in law and accounting. A 4-minute call is billed as 0.1 hours.</li>
  <li><strong>Fifteen minutes, or a quarter of an hour.</strong> Common for freelancers and agencies. A 4-minute call is billed as 0.25 hours.</li>
  <li><strong>To the minute.</strong> No rounding at all, which is the most exact and the hardest to read on an invoice.</li>
</ul>

<h2>Up, or to the nearest</h2>
<p>Rounding up always bills the full step: 16 minutes becomes 30 with 15-minute steps. Rounding to the nearest step bills 16 minutes as 15 and 23 minutes as 30. Rounding up favours you; rounding to the nearest evens out over many entries.</p>

<h2>What it adds up to</h2>
<p>Rounding up matters most when you have many short entries. Say a week has 20 short tasks averaging 7 minutes. To the minute that is 140 minutes. Rounded up to 15 minutes it is 300 minutes, so the client pays for an extra 2 hours and 40 minutes. At $60 an hour that is $160 a week. Over the same week, a few long entries barely change at all.</p>
<p>If your work is many small tasks, a smaller step or rounding to the nearest is fairer, and easier to defend when a client checks.</p>

<h2>Minimum charges</h2>
<p>Some freelancers charge a minimum for any piece of work, such as 15 minutes or an hour, because a five-minute fix still means stopping something else. A minimum charge is reasonable if the client knows about it in advance.</p>

<h2>Make it a written rule</h2>
<p>Put the increment and the direction in your agreement: “Time is recorded in 15-minute increments, rounded up per task.” Then apply it to every entry, the same way, so any invoice can be checked against it.</p>

<h2>How Involets does it</h2>
<p>Rounding is off unless you turn it on. With <em>Round entries to 15 minutes</em> on in Settings, the desk timer rounds when it stops, and a stopped timer always records at least 15 minutes. Time you type in yourself is never rounded, so you can always record an exact figure. See <a href="/help/billable-time-and-rounding">Billable time and rounding</a>.</p>`,
  },
  {
    slug: 'effective-hourly-rate',
    title: 'Your effective hourly rate',
    seo: 'Effective hourly rate: what you really earn · Involets',
    description: 'Your effective hourly rate is what you billed divided by the hours you worked. How to work it out, why fixed-price work hides it, and how to raise it.',
    summary: 'What you really earn per hour, and why it is usually less than your quoted rate.',
    icon: 'chart-column',
    tint: 'coral',
    body: `
<p>Your quoted rate is what you charge for an hour. Your effective hourly rate is what you actually earned for each hour you worked. The second is the one that pays the rent, and it is almost always lower.</p>

<h2>How to work it out</h2>
<p>Divide what you billed in a period by the hours you worked in it, billable or not. If you billed $5,400 in a month and worked 120 hours, your effective rate is $45 an hour, whatever your quoted rate says.</p>

<h2>Where the gap comes from</h2>
<p><strong>Fixed-price work that ran over.</strong> A $2,000 project quoted at 32 hours pays $62.50 an hour. If it took 50 hours, it paid $40.</p>
<p><strong>Hours you worked and did not bill.</strong> Unbilled revisions, calls you did not record, and admin all count as worked hours with nothing billed against them.</p>
<p><strong>Discounts and write-offs.</strong> Every hour you take off an invoice lowers the rate for the rest.</p>

<h2>Why it is worth knowing</h2>
<p>Comparing the effective rate of each client and each kind of project shows which work pays and which only looks as if it does. A client at $70 an hour who generates hours of unpaid back-and-forth can pay less than one at $55 who does not.</p>

<h2>How to raise it</h2>
<ul>
  <li>Quote fixed prices from your tracked history, not from memory.</li>
  <li>Bill the hours you work, including the short ones. A timer catches them.</li>
  <li>Put revision rounds and extras in the agreement, and charge for the ones beyond it.</li>
  <li>Raise your quoted rate when your effective rate says you are below the figure you need. The <a href="/tools/hourly-rate-calculator">hourly rate calculator</a> gives you that figure.</li>
</ul>

<h2>How Involets does it</h2>
<p>Involets’ Reports show what you billed, what is unbilled and the hours you tracked over the range you pick, and the effective rate: billed income for each tracked hour. Every project shows what is billed, unbilled and, for fixed-price work, what is left. See <a href="/features/reports">Reports</a> and <a href="/help/reports-explained">Reports, explained</a>.</p>`,
  },
];

function guidePage(g) {
  const route = '/guides/' + g.slug;
  const trail = [['/', 'Home'], ['/guides', 'Guides'], [route, g.title]];
  const others = GUIDES.filter((o) => o.slug !== g.slug).slice(0, 3);
  const body = `
<header class="page-head">
  <div class="wrap">
    ${crumbs(trail)}
    <div style="max-width:46rem">
      <span class="eyebrow eyebrow-accent" style="margin-top:var(--space-6)">${icon(g.icon, 'style="width:14px;height:14px"')} Guide</span>
      <h1 class="display">${esc(g.title)}</h1>
      <p class="lede">${esc(g.summary)}</p>
      <p class="muted small" style="margin-top:var(--space-4)">Updated ${UPDATED_TEXT}</p>
    </div>
  </div>
</header>
<section class="section-tight" style="padding-top:0">
  <div class="wrap">
    <article class="prose guide">${g.body}
    </article>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head"><span class="eyebrow">Keep reading</span><h2 class="h3">More guides</h2></div>
    <div class="cards">
      ${others.map((o) => `<a class="card" href="/guides/${o.slug}"><span class="icon-tile tint-${o.tint}">${icon(o.icon)}</span><h3>${esc(o.title)}</h3><p>${esc(o.summary)}</p><span class="go">Read it ${arrow()}</span></a>`).join('\n      ')}
    </div>
  </div>
</section>
${closing()}`;
  return {
    route,
    file: 'guides/' + g.slug + '.html',
    html: page({
      route, title: g.seo, description: g.description, type: 'article', modified: UPDATED,
      ld: [crumbsLd(trail), {
        '@type': 'Article', headline: g.title, description: g.description, url: SITE + route,
        datePublished: UPDATED, dateModified: UPDATED, inLanguage: 'en-GB',
        author: { '@id': SITE + '/#org' }, publisher: { '@id': SITE + '/#org' },
      }],
      body,
    }),
  };
}

function guidesIndex() {
  const route = '/guides';
  const trail = [['/', 'Home'], [route, 'Guides']];
  const body = `
<header class="page-head">
  <div class="wrap">
    ${crumbs(trail)}
    <div style="max-width:52rem">
      <span class="eyebrow eyebrow-accent" style="margin-top:var(--space-6)">${icon('book-open', 'style="width:14px;height:14px"')} Guides</span>
      <h1 class="display">Guides to billing your time</h1>
      <p class="lede">Plain answers to the questions every freelancer has about tracking hours, setting a rate and getting invoices paid. Useful whether or not you use Involets.</p>
    </div>
  </div>
</header>
<section class="section-tight" style="padding-top:0">
  <div class="wrap">
    <div class="cards">
      ${GUIDES.map((g) => `<a class="card" href="/guides/${g.slug}"><span class="icon-tile tint-${g.tint}">${icon(g.icon)}</span><h2 class="card-h">${esc(g.title)}</h2><p>${esc(g.summary)}</p><span class="go">Read it ${arrow()}</span></a>`).join('\n      ')}
      <a class="card" href="/tools/hourly-rate-calculator"><span class="icon-tile tint-lavender">${icon('calculator')}</span><h2 class="card-h">Hourly rate calculator</h2><p>The rate that covers your income, your costs and the hours you can really bill.</p><span class="go">Use it ${arrow()}</span></a>
    </div>
  </div>
</section>
${closing()}`;
  return {
    route,
    file: 'guides.html',
    html: page({
      route,
      title: 'Guides: invoicing, rates and billable hours · Involets',
      description: 'Practical guides for freelancers: how to invoice, track billable hours, round time, and work out the hourly rate you need. Free, plain and specific.',
      ld: [crumbsLd(trail)],
      body,
    }),
  };
}

export function guidePages() {
  return [guidesIndex(), ...GUIDES.map(guidePage)];
}
