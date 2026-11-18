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
    description: 'What a freelance invoice must include, how to number it, when to send it and how to chase it, with a worked example in plain language.',
    summary: 'What goes on an invoice, how to number it, and how to get it paid on time.',
    icon: 'file-text',
    tint: 'peach',
    body: `
<p>An invoice is a request for payment that also works as a record: for you, for your client’s accounts team, and for whoever does your tax. Getting it right is mostly a matter of including the same few things every time and sending it promptly.</p>

<h2>Agree the terms before you start</h2>
<p>Most late payments start before the work does, so agree these in writing before the first hour:</p>
<ul>
  <li>your rate, or the fixed price and how it’s split into payments;</li>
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
  <li><strong>The date you issue it, and the date it’s due.</strong> “Due 14 November” is clearer than “30 days”.</li>
  <li><strong>What you did.</strong> One line per task or per entry, with the date, the hours and the rate, or the fixed amount for that part of the work.</li>
  <li><strong>The subtotal, any tax, and the total</strong>, with the currency.</li>
  <li><strong>How to pay you:</strong> bank details, or a payment link.</li>
</ul>
<p>The rules differ by country: some require particular wording, a tax number, or tax shown in a set way. Check what applies where you work. This guide is general advice, not tax advice.</p>

<h2>Number invoices so they never collide</h2>
<p>Give every invoice a number one higher than the last. A short prefix helps when you search your email later: INV-0142, or a year, 2026-0142. Never reuse a number, even for an invoice you canceled. If an invoice was wrong, issue a corrected one under a new number and keep the old one on file.</p>

<h2>Turn your hours into lines</h2>
<p>If you bill by the hour, the invoice should let the client check the time. A line per task, with its date and hours, answers most questions before they’re asked. “Homepage copy, 3 Oct, 2.5h at $60” is easier to approve than “Website work, 40h”.</p>
<p>For fixed-price work, bill in agreed parts: a deposit before you start, then on milestones or on delivery. Each invoice names the part it covers, and how much of the total is left.</p>

<h2>Send it the day the work is done</h2>
<p>The longer an invoice waits, the later it’s paid, because the payment clock only starts when it arrives. Send a PDF, so the layout survives every email app, from the address the client knows. Put the invoice number and the amount in the subject line: “Invoice INV-0142, $2,320.50, due 14 November”.</p>

<h2>Chase it politely, and on a schedule</h2>
<p>A friendly reminder on the due date gets most late invoices paid. If a week passes, write again and ask whether anything is holding it up, which often turns up a missing purchase order or a wrong address. Keep each message short and attach the invoice every time, so nobody has to search for it. See <a href="/guides/how-to-follow-up-on-an-unpaid-invoice">How to follow up on an unpaid invoice</a> for a schedule and three emails you can copy.</p>

<h2>Fixing a mistake</h2>
<p>Don’t edit an invoice the client already has. Issue a corrected invoice, or a credit note for the difference, so both sets of records match. Your accountant will thank you.</p>

<h2>How Involets does it</h2>
<p>In Involets you tick the unbilled hours on a project and each becomes a line at the project’s rate, with its date. Your tax, payment terms, invoice numbering and payment details are filled in, and you download a PDF with your logo. Once you’ve sent it from your own email, you mark it sent, and Involets watches the due date and flags the invoice when it is overdue. A wrong invoice can be rolled back, which returns its hours to unbilled so you can make a corrected one. Involets doesn’t email invoices or take payments: the invoice comes from you, and the money goes straight to you.</p>
<p>See <a href="/features/invoicing">Invoicing</a>, or the help center’s <a href="/help/create-an-invoice">Create an invoice</a> and <a href="/help/invoice-numbers-and-due-dates">Invoice numbers and due dates</a>.</p>`,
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
<p>Hours you don’t record are hours you don’t bill. Most freelancers who reconstruct their week from memory on a Friday undercount it, and the short tasks go first: the ten-minute call, the quick fix, the email that took half an hour. A simple routine fixes that.</p>

<h2>Agree what counts</h2>
<p>Before you start, settle with each client what you charge for: calls and meetings, revisions beyond the first round, travel, research. Write it down once and you won’t have to argue about it on every invoice. See <a href="/guides/billable-vs-non-billable-hours">Billable and non-billable hours</a> for the usual gray areas.</p>

<h2>Start a timer when you start the work</h2>
<p>A running timer is more accurate than any estimate made later. Start it when you open the task and stop it when you stop, including when you stop for lunch. If you forget, add the time by hand as soon as you notice, on the day it happened, while you still remember it.</p>

<h2>One entry per task, named for the client</h2>
<p>Write a short note the client would recognize: “Homepage copy rewrite” rather than “writing”. A day of short, named entries is easy to check and easy to bill. One eight-hour entry called “client work” is neither.</p>

<h2>Mark each entry billable or not</h2>
<p>Track the non-billable time too, and mark it. It’s the only way to know how much of your week is client work, which is what your rate depends on. The <a href="/tools/hourly-rate-calculator">hourly rate calculator</a> shows how much that share moves the number.</p>

<h2>Check the day before you close the laptop</h2>
<p>Five minutes at the end of the day catches a timer left running over lunch, an entry on the wrong project, or a call you never recorded. Five minutes on a Friday afternoon can’t do the same for a whole week.</p>

<h2>Decide on rounding, and say so</h2>
<p>If you round time, agree it with the client and apply it the same way every time. <a href="/guides/rounding-time-for-billing">Rounding time for billing</a> covers the common rules and what they cost each side.</p>

<h2>Invoice on a schedule</h2>
<p>Pick a rhythm, such as the last working day of the month or the end of each project stage, and invoice everything unbilled at that point. Unbilled hours that sit for months are harder to explain and slower to be paid.</p>

<h2>How Involets does it</h2>
<p>Involets has one timer, which you can start from the desk, from your iPhone or iPad, from Chrome’s toolbar with the extension, or from the Mac menu bar. Time you add by hand lands on the day you choose. Each entry is billable or non-billable, new entries can default to either, and the timesheet’s day view shows how much of the day was non-billable. Rounding to 15 minutes is a setting. When you invoice, only billable, unbilled entries are offered, so nothing is billed twice.</p>
<p>See <a href="/features/time-tracking">Time tracking</a>, <a href="/help/start-and-stop-the-timer">Start and stop the timer</a> and <a href="/help/add-time-by-hand">Add time by hand</a>.</p>`,
  },
  {
    slug: 'billable-vs-non-billable-hours',
    title: 'Billable and non-billable hours',
    seo: 'Billable vs non-billable hours, explained · Involets',
    description: 'What counts as billable time, what doesn’t, the gray areas to agree with clients, and how your billable share decides the rate you need to charge.',
    summary: 'What counts, what doesn’t, and why the share between them decides your rate.',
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
  <li>Admin: invoicing, bookkeeping, email that isn’t about a project.</li>
  <li>Learning and practice.</li>
  <li>Fixing your own mistakes.</li>
</ul>

<h2>The gray areas</h2>
<p>Travel, onboarding calls, revision rounds beyond the agreed number, and time spent waiting on a client’s feedback are where disagreements start. None has a single right answer. Decide each one with the client before the project starts, and put it in the agreement.</p>

<h2>Why the non-billable hours matter</h2>
<p>Your rate has to pay for the whole week, including the hours no client pays for. Suppose you work 40 hours and 26 of them are billable: your billable share is 65%. If you need $6,900 a month and work 46 weeks a year, those 26 hours a week come to about 100 billable hours a month, so you need about $69 an hour. Price as if all 40 hours were billable and you’d charge $45 and fall well short.</p>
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
<p>Rounding means recording time in fixed steps instead of to the minute. It makes invoices tidier and short tasks easier to price, but it moves money between you and your client, so agree it with them and apply it the same way every time.</p>

<h2>The common increments</h2>
<ul>
  <li><strong>Six minutes, or a tenth of an hour.</strong> Common in law and accounting. A 4-minute call is billed as 0.1 hours.</li>
  <li><strong>Fifteen minutes, or a quarter of an hour.</strong> Common for freelancers and agencies. A 4-minute call is billed as 0.25 hours.</li>
  <li><strong>To the minute.</strong> No rounding at all, which is the most exact and the hardest to read on an invoice.</li>
</ul>

<h2>Up, or to the nearest</h2>
<p>Rounding up always bills the full step: 16 minutes becomes 30 with 15-minute steps. Rounding to the nearest step bills 16 minutes as 15 and 23 minutes as 30. Rounding up favors you; rounding to the nearest evens out over many entries.</p>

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
    summary: 'What you really earn per hour, and why it’s usually less than your quoted rate.',
    icon: 'chart-column',
    tint: 'coral',
    body: `
<p>Your quoted rate is what you charge for an hour. Your effective hourly rate is what you actually earned for each hour you worked. The second is the one that pays the rent, and it’s almost always lower.</p>

<h2>How to work it out</h2>
<p>Divide what you billed in a period by the hours you worked in it, billable or not. If you billed $5,400 in a month and worked 120 hours, your effective rate is $45 an hour, whatever your quoted rate says.</p>

<h2>Where the gap comes from</h2>
<p><strong>Fixed-price work that ran over.</strong> A $2,000 project quoted at 32 hours pays $62.50 an hour. If it took 50 hours, it paid $40.</p>
<p><strong>Hours you worked and did not bill.</strong> Unbilled revisions, calls you did not record, and admin all count as worked hours with nothing billed against them.</p>
<p><strong>Discounts and write-offs.</strong> Every hour you take off an invoice lowers the rate for the rest.</p>

<h2>Why it’s worth knowing</h2>
<p>Comparing the effective rate of each client and each kind of project shows which work pays and which only looks as if it does. A client at $70 an hour who generates hours of unpaid back-and-forth can pay less than one at $55 who doesn’t.</p>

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
  {
    slug: 'invoice-payment-terms',
    updated: ['2026-10-27', '27 October 2026'],
    title: 'Invoice payment terms, explained',
    seo: 'Invoice payment terms: Net 30, due on receipt and more · Involets',
    description: 'What Net 30, Net 15 and due on receipt mean, which payment terms to choose as a freelancer, how to word them on an invoice, and how to get paid sooner.',
    summary: 'Net 30, Net 15, due on receipt: what they mean and which to use.',
    icon: 'calendar-clock',
    tint: 'butter',
    body: `
<p>Payment terms tell your client when an invoice must be paid. They’re short, but they decide how long you wait for your money, so it’s worth choosing them on purpose rather than copying the last invoice you saw.</p>

<h2>The common terms</h2>
<ul>
  <li><strong>Due on receipt.</strong> Payment is expected as soon as the invoice arrives. In practice clients take a few days, but it sets the expectation that you are owed now.</li>
  <li><strong>Net 7, Net 14, Net 15.</strong> Payment within that many days of the invoice date. Common for freelancers billing individuals and small businesses.</li>
  <li><strong>Net 30.</strong> Payment within 30 days. The default for many companies, and what a larger client’s accounts team will often ask for.</li>
  <li><strong>Net 45, Net 60 and longer.</strong> Some large companies pay on these schedules. Agree them before the work starts and price them in, because you are lending the client money for that long.</li>
  <li><strong>2/10 Net 30.</strong> A 2% discount if the client pays within 10 days, otherwise the full amount within 30. It can speed up payment, at a cost.</li>
</ul>

<h2>Which terms to choose</h2>
<p>Shorter terms get you paid sooner, but only if the client can work with them. A small business or an individual can usually pay in 7 or 14 days. A large company pays on its own cycle, and asking for Net 7 there just means the invoice waits in a queue and then counts as late.</p>
<p>A good rule: use the shortest terms the client agreed to in writing before you started. If you have no agreement, Net 14 is a fair default for freelance work.</p>

<h2>How to write them on an invoice</h2>
<p>Write the due date as a date, not only as a term. “Due 14 November 2026 (Net 14)” leaves no room for doubt about when the clock started. Put it near the total, where the person paying will look, and add how to pay you right below it.</p>

<h2>Deposits and milestones</h2>
<p>For a large fixed-price project, terms alone aren’t enough. Ask for a deposit before you start, often 25 to 50%, and invoice the rest on agreed milestones or on delivery. Each of those invoices has its own terms.</p>

<h2>Late fees</h2>
<p>Some freelancers add a late fee, such as a percentage each month an invoice is overdue. Whether you can charge one, and how much, depends on where you and your client are, and it should be in your agreement before it appears on an invoice. This guide is general advice, not legal advice.</p>

<h2>How to get paid sooner, whatever the terms</h2>
<ul>
  <li>Send the invoice the day the work is done. Terms count from the invoice date, so every day you wait adds a day.</li>
  <li>Send it to the person who pays, usually an accounts address, with any purchase order number they need.</li>
  <li>Make paying easy: bank details or a payment link on the invoice itself.</li>
  <li>Follow up on the due date, not a month after it. See <a href="/guides/how-to-follow-up-on-an-unpaid-invoice">How to follow up on an unpaid invoice</a>.</li>
</ul>

<h2>How Involets does it</h2>
<p>Set your payment terms once in Settings, Invoicing: on receipt, 14 days or 30 days after the issue date. Every new invoice gets its due date from them, printed on the PDF beside your payment details. Once you mark an invoice sent, Involets watches the due date and shows it as overdue, with the days late, when it passes. See <a href="/help/invoice-numbers-and-due-dates">Invoice numbers, due dates and tax</a>.</p>`,
  },
  {
    slug: 'how-to-follow-up-on-an-unpaid-invoice',
    updated: ['2026-10-27', '27 October 2026'],
    title: 'How to follow up on an unpaid invoice',
    seo: 'How to follow up on an unpaid invoice, with templates · Involets',
    description: 'When to chase a late invoice, what to say at each stage, three short email templates, polite but firm, and what to do when a client still doesn’t pay.',
    summary: 'When to chase, what to say, and three emails you can copy.',
    icon: 'mail',
    tint: 'coral',
    body: `
<p>Clients rarely refuse to pay. Most late invoices have been forgotten, lost in an inbox, or left waiting for someone to approve them. A calm follow-up on a schedule gets most of them paid without anyone falling out.</p>

<h2>Before it is late</h2>
<p>Check the invoice went to the right person, with everything they asked for: the right company name, a purchase order number if they use them, and your payment details. A short note a few days before the due date (“Just checking this reached the right place”) catches most problems while there is still time.</p>

<h2>A schedule that works</h2>
<ul>
  <li><strong>On the due date, or a day or two after:</strong> a friendly reminder.</li>
  <li><strong>About a week late:</strong> a plainer reminder that asks when it will be paid.</li>
  <li><strong>Two to four weeks late:</strong> a firm message that says what happens next.</li>
</ul>
<p>Keep each message short, attach the invoice again every time, and always include the invoice number, the amount and the due date. The person reading may not be the person who received the first email.</p>

<h2>Three emails you can copy</h2>
<h3>1. The friendly reminder</h3>
<p><em>Subject: Invoice INV-0142, $1,200, due 14 November</em></p>
<p>Hi Sam, a quick reminder that invoice INV-0142 for $1,200 was due on 14 November. I’ve attached it again in case it went astray. Payment details are on the invoice. Thanks!</p>
<h3>2. The plain reminder</h3>
<p><em>Subject: Invoice INV-0142 is now a week overdue</em></p>
<p>Hi Sam, invoice INV-0142 for $1,200 is now a week past its due date of 14 November. Could you let me know when it will be paid, or whether anything is holding it up? The invoice is attached again.</p>
<h3>3. The firm message</h3>
<p><em>Subject: Overdue: invoice INV-0142, $1,200</em></p>
<p>Hi Sam, invoice INV-0142 for $1,200 is now four weeks overdue. Please arrange payment by 19 December. If there is a problem with the invoice, tell me and I’ll help fix it. Until it’s settled, I’ll need to pause further work on the project.</p>

<h2>Pick up the phone</h2>
<p>If two emails have gone unanswered, call. A two-minute conversation often finds the real reason: the invoice is stuck with someone who left, or it needs a different format for their system.</p>

<h2>If they still don’t pay</h2>
<p>Pausing work is usually the most effective step you control. After that, the options depend on where you and your client are: a formal letter of demand, a collection agency, or a small claims court. Keep every invoice, email and agreement; you will need them. This guide is general advice, not legal advice.</p>

<h2>Make the next one easier</h2>
<ul>
  <li>Ask for a deposit on new projects, especially with a client who paid late before.</li>
  <li>Use shorter <a href="/guides/invoice-payment-terms">payment terms</a> and invoice the day the work is done.</li>
  <li>Bill large projects in parts, so less is ever outstanding at once.</li>
</ul>

<h2>How Involets does it</h2>
<p>Once you mark an invoice sent, Involets shows it as overdue when its due date passes, with the number of days late, and Overview and Invoices show what is overdue in total. The free Payment Reminders app in the desk’s App Store reads your unpaid invoices and offers wording pitched at how late each one is: gentle at three days, plainer at two weeks, firm at a month. You send the message yourself, from your own email. See <a href="/help/send-an-invoice-and-get-paid">Send an invoice and mark it paid</a>.</p>`,
  },
  {
    slug: 'hourly-vs-fixed-price',
    updated: ['2026-10-27', '27 October 2026'],
    title: 'Hourly or fixed price: how to choose',
    seo: 'Hourly vs fixed price: how freelancers should charge · Involets',
    description: 'When to charge by the hour and when to quote a fixed price, the risks of each, how to price a fixed bid from your tracked hours, and when a retainer fits better.',
    summary: 'The trade-offs of each, and how to quote a fixed price you won’t regret.',
    icon: 'scale',
    tint: 'lavender',
    body: `
<p>Charging by the hour and charging a fixed price are both fair ways to bill. They differ in who carries the risk when the work takes longer than expected: by the hour, the client does; at a fixed price, you do.</p>

<h2>When hourly works best</h2>
<ul>
  <li>The scope is unclear or likely to change, such as ongoing support, research or consulting.</li>
  <li>The client wants to direct the work as it goes.</li>
  <li>You’re new to this kind of work and don’t yet know how long it takes.</li>
</ul>
<p>The downside: the client sees every hour, may question them, and you earn more only by working more.</p>

<h2>When a fixed price works best</h2>
<ul>
  <li>The deliverable and the number of revisions can be written down.</li>
  <li>You have done similar work before and know how long it takes.</li>
  <li>The client needs a budget they can approve once.</li>
</ul>
<p>The upside: if you work efficiently, your effective rate goes up. The risk: if the job runs over, it goes down, sometimes a long way.</p>

<h2>How to quote a fixed price</h2>
<ol>
  <li>Look up how many hours similar projects really took. Tracked hours are far more reliable than memory.</li>
  <li>Multiply by the hourly rate you need. The <a href="/tools/hourly-rate-calculator">hourly rate calculator</a> gives you that figure.</li>
  <li>Add a margin for the unknown, often 15 to 30%, depending on how new the work is.</li>
  <li>Write down what is included: the deliverables, the number of revision rounds, and what counts as extra.</li>
  <li>Agree how it will be paid: a deposit, then milestones or delivery.</li>
</ol>

<h2>Retainers: a third option</h2>
<p>A retainer is a set amount each week or month for an agreed amount of work or availability. It suits ongoing relationships, such as maintenance or a monthly content plan, and it makes your income predictable. Say what happens to unused hours and what it costs to go over.</p>

<h2>Keep tracking time on fixed-price work</h2>
<p>Even when you don’t bill the hours, track them. It’s the only way to know what a fixed price really paid, and the record you need to quote the next one well. See <a href="/guides/effective-hourly-rate">Your effective hourly rate</a>.</p>

<h2>How Involets does it</h2>
<p>A project in Involets is hourly, fixed price or recurring. Hourly projects bill the time you tick. Fixed-price projects bill in parts and show what is left, and Involets won’t let you bill more than the price. Recurring projects draft an invoice each week, month or few days. Only hourly projects take time: the timer and Add time leave fixed-price and recurring projects out, because they bill by amount. Reports show your effective rate across everything you bill, which is billed income for each tracked hour. See <a href="/features/clients-and-projects">Clients and projects</a>.</p>`,
  },
];

function guidePage(g) {
  const route = '/guides/' + g.slug;
  const trail = [['/', 'Home'], ['/guides', 'Guides'], [route, g.title]];
  /* The next three guides after this one, wrapping round, so every guide is
     linked from three others rather than the first three from all. */
  const at = GUIDES.indexOf(g);
  const others = [1, 2, 3].map((k) => GUIDES[(at + k) % GUIDES.length]);
  const body = `
<header class="page-head">
  <div class="wrap">
    ${crumbs(trail)}
    <div style="max-width:46rem">
      <span class="eyebrow eyebrow-accent" style="margin-top:var(--space-6)">${icon(g.icon, 'style="width:14px;height:14px"')} Guide</span>
      <h1 class="display">${esc(g.title)}</h1>
      <p class="lede">${esc(g.summary)}</p>
      <p class="muted small" style="margin-top:var(--space-4)">Updated ${(g.updated || [UPDATED, UPDATED_TEXT])[1]}</p>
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
    <div class="section-head"><h2 class="h3">More guides</h2></div>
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
      route, title: g.seo, description: g.description, type: 'article', modified: (g.updated || [UPDATED])[0],
      ld: [crumbsLd(trail), {
        '@type': 'Article', headline: g.title, description: g.description, url: SITE + route,
        datePublished: (g.updated || [UPDATED])[0], dateModified: (g.updated || [UPDATED])[0], inLanguage: 'en-US',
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
      <p class="lede">Plain answers to the questions every freelancer has about tracking hours, setting a rate and getting invoices paid. They’re useful whether or not you use Involets.</p>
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
      description: 'Practical guides for freelancers: how to invoice, payment terms, chasing late invoices, hourly or fixed price, billable hours and the rate you need.',
      ld: [crumbsLd(trail)],
      body,
    }),
  };
}

export function guidePages() {
  return [guidesIndex(), ...GUIDES.map(guidePage)];
}
