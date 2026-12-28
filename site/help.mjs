/* The help centre: /help and one page per article.
 *
 * Every step names a control by the words on it in the desk, so an article
 * can be followed with the desk open beside it. When the desk's wording
 * changes, change it here too. Things the desk does not do yet are left out
 * rather than described: no emailing invoices, no payments taken. The iPhone
 * and iPad app's App Store address is APP_STORE in layout.mjs.
 */
import { page, icon, arrow, crumbs, crumbsLd, esc, SITE, SIGNUP, CHROME_STORE, APP_STORE } from './layout.mjs';

export const TOPICS = [
  { id: 'start', name: 'Getting started', icon: 'sparkles', tint: 'sky', blurb: 'Your account, the desk and where to ask' },
  { id: 'time', name: 'Time tracking', icon: 'timer', tint: 'sage', blurb: 'The timer, the timesheet and billable time' },
  { id: 'projects', name: 'Projects and clients', icon: 'folder-open', tint: 'lavender', blurb: 'Setting them up, archiving and the Trash' },
  { id: 'invoices', name: 'Invoices', icon: 'file-text', tint: 'peach', blurb: 'Creating, sending, getting paid and branding' },
  { id: 'data', name: 'Reports and your data', icon: 'chart-column', tint: 'coral', blurb: 'Reading reports and exporting everything' },
  { id: 'apps', name: 'Apps and the extension', icon: 'store', tint: 'butter', blurb: 'The App Store, the iPhone, iPad and Mac apps, and the Chrome extension' },
  { id: 'account', name: 'Account and security', icon: 'shield-check', tint: 'cream', blurb: 'Two-factor, devices, email and password' },
  { id: 'companies', name: 'Companies and billing', icon: 'building-2', tint: 'sky', blurb: 'The Company plan, company details, inviting people and billing' },
];

const ui = (s) => `<span class="ui">${s}</span>`;
const path = (...parts) => parts.map(ui).join(' → ');

export const ARTICLES = [
  /* ---------------- getting started ---------------- */
  {
    seoTitle: 'Get started: account to first invoice', slug: 'getting-started', topic: 'start',
    title: 'Create your account and send your first invoice',
    summary: 'Sign up, confirm your email, and go from an empty desk to an invoice in three steps.',
    keywords: 'sign up register new account start begin first setup onboarding google apple',
    body: `
<p>Signing up takes five short steps. After that, the desk lists the three steps to your first invoice.</p>
<h2>Sign up</h2>
<ol>
  <li>Go to <a href="/app">involets.com/app</a> and press ${ui('Sign up')}.</li>
  <li>Enter your name, your email address and a password of at least eight characters. Or press ${ui('Continue with Apple')} or ${ui('Continue with Google')} and sign in there. We take your name and confirmed address from Apple or Google, and you go straight to choosing a picture.</li>
  <li>We email you an eight-digit code. Type it in within the hour; if it runs out, ask for a new one on the same screen.</li>
  <li>Pick a picture: one of sixteen drawn avatars, or a photo of your own.</li>
  <li>Choose the currency you invoice in, and the name and rate of your tax if you charge one. You can change both later in ${path('Settings', 'Invoicing')}.</li>
</ol>
<h2>From an empty desk to an invoice</h2>
<p>A new account opens on the Overview, which lists them:</p>
<ol>
  <li><strong>Create a project.</strong> Give it a client and decide whether it bills by the hour, at a fixed price or on a recurring schedule. See <a href="/help/create-a-project">Create a project</a>.</li>
  <li><strong>Track some time.</strong> Start the timer, or add hours you have already worked. See <a href="/help/start-and-stop-the-timer">Start and stop the timer</a>.</li>
  <li><strong>Send an invoice.</strong> Tick the hours to bill, review it and download the PDF. See <a href="/help/create-an-invoice">Create an invoice</a>.</li>
</ol>
<div class="note tint-sky"><b>Try it before you sign up</b>The live desk on the <a href="/#demo">home page</a> runs on sample data, on a computer or a tablet. Open any app from its dock; nothing you do there is saved.</div>`,
  },
  {
    slug: 'find-your-way-around-the-desk', topic: 'start',
    title: 'Find your way around the desk',
    summary: 'The menu bar, the dock, windows, widgets, search and the keyboard shortcuts.',
    keywords: 'desktop dock window widget wallpaper shortcut keyboard search spotlight cmd k ctrl k menu bar',
    body: `
<p>Involets is laid out like a computer's desktop. Everything opens in a window, and windows stay where you leave them.</p>
<h2>The dock</h2>
<p>The dock along the bottom holds the six core apps: ${ui('Overview')}, ${ui('Timesheet')}, ${ui('Projects')}, ${ui('Clients')}, ${ui('Invoices')} and ${ui('Reports')}. Apps you install from the App Store join them. Drag a tile to move it, and right-click a tile to close its window. ${ui('Trash')} sits at the end.</p>
<h2>Windows</h2>
<ul>
  <li>Drag a window by its title bar, and drag any edge to resize it.</li>
  <li>Double-click the title bar to put a window back to its usual size.</li>
  <li>Projects, clients and invoices each open in a window of their own, so you can keep two side by side. Middle-click a project to open it in a new window.</li>
</ul>
<h2>Search</h2>
<p>Press <kbd>⌘</kbd> <kbd>K</kbd> on a Mac, or <kbd>Ctrl</kbd> <kbd>K</kbd> elsewhere, to search projects, clients, invoices and apps from anywhere on the desk.</p>
<h2>Widgets and the desk</h2>
<p>Widgets sit on the desk itself: the running timer, today's total and what is unbilled, plus any that come with apps you install. Drag a project folder onto the desk to keep it there, and right-click the desk for its own menu. The wallpaper is in ${path('Settings', 'Wallpaper')}.</p>
<h2>Keyboard shortcuts</h2>
<p>Press <kbd>?</kbd> anywhere on the desk (except while typing) to see every shortcut, and <kbd>Esc</kbd> to close it.</p>`,
  },
  {
    slug: 'contact-support', topic: 'start',
    title: 'Get help from a person',
    summary: 'Open a ticket from the Support app on your desk and follow the reply by email.',
    keywords: 'support help contact ticket email question bug problem human',
    body: `
<p>A person answers your questions. The quickest way to reach us is from your own desk, where your ticket and every reply stay together.</p>
<h2>Open a ticket</h2>
<ol>
  <li>Open ${ui('Support')} on your desk. You can find it with <kbd>⌘</kbd> <kbd>K</kbd> or <kbd>Ctrl</kbd> <kbd>K</kbd>.</li>
  <li>On the ${ui('Tickets')} tab, start a new ticket, say what happened, and attach a screenshot if it helps.</li>
  <li>Send it. You get a ticket number straight away.</li>
</ol>
<h2>Follow the reply</h2>
<p>When we answer, we email you and the reply shows on the ticket on your desk. You can answer from either place. If you reply to the email, we file your answer in the same ticket.</p>
<p>Each ticket shows whose turn it is: with us, with you, or closed. If a closed problem comes back, reopen the ticket instead of starting a new one, so the history stays in one place.</p>
<h2>Can't get into your desk?</h2>
<p>Use the form on the <a href="/support">support page</a>. We open a ticket under the email address you give and reply to that address.</p>
<div class="note tint-butter"><b>Locked out?</b>Start with <a href="/help/reset-your-password">Reset your password</a>. If you have two-factor turned on and lost your phone, use one of your recovery codes; see <a href="/help/turn-on-two-factor">Turn on two-factor sign-in</a>.</div>`,
  },

  /* ---------------- time ---------------- */
  {
    slug: 'start-and-stop-the-timer', topic: 'time',
    title: 'Start and stop the timer',
    summary: 'Where the timer lives, what happens when you start a second one, and how resuming works.',
    keywords: 'timer start stop resume play pause running clock track',
    body: `
<p>One timer runs at a time across your whole account: on the desk, in the iPhone and iPad app, in the Chrome extension, in the Mac app and on any other browser you are signed in on. Starting a new one stops the one that was running and keeps its time.</p>
<h2>Start it</h2>
<ul>
  <li>Click the time in the menu bar at the top of the desk. Its panel lists the week's work: press play on a row to pick it up again, or start something new from the same panel.</li>
  <li>In the Timesheet, press ${ui('Add time')}, choose the project, write what you are working on, and leave the duration empty, which starts the clock.</li>
  <li>Press play on any entry in the Timesheet (see below).</li>
  <li>From any tab in Chrome, use the <a href="/help/use-the-chrome-extension">extension</a>.</li>
  <li>From your Mac's menu bar, use the <a href="/help/use-the-mac-app">Mac app</a>.</li>
  <li>From your iPhone or iPad, use the <a href="/help/use-the-iphone-and-ipad-app">Involets app</a>, or the timer on your lock screen while it runs.</li>
</ul>
<p>The timer counts against an hourly project. Fixed-price projects bill by amount, so the timer's list leaves them out. If you have no projects yet, the desk asks you to make one first.</p>
<h2>Stop it</h2>
<p>Press stop on the timer widget, in the menu bar's timer panel, in the extension, in the Mac app or in the iPhone and iPad app. The minutes are added to the entry, which stays under its project as unbilled time until you invoice it.</p>
<h2>Resume an entry</h2>
<p>Every entry in the Timesheet has a play button.</p>
<ul>
  <li>On an entry from <strong>today</strong>, play carries on with that same entry.</li>
  <li>On an entry from <strong>another day</strong>, play starts a new entry today with the same description and the same billable setting. Yesterday's entry stays on yesterday.</li>
</ul>
<div class="note tint-sage"><b>Closing the tab does not stop it</b>The timer runs on your account, so it keeps counting after you close the browser. Open the desk again and you'll find it still running.</div>`,
  },
  {
    slug: 'add-time-by-hand', topic: 'time',
    title: 'Add time you did not time',
    summary: 'Type in hours after the fact, in whichever format you think in.',
    keywords: 'manual entry add time forgot timer hours duration format past day backdate',
    body: `
<p>Forgot to start the timer? Add the time afterwards. It's filed just like time you tracked with the timer.</p>
<ol>
  <li>Open the ${ui('Timesheet')} and press ${ui('Add time')}.</li>
  <li>Choose the ${ui('Project')}.</li>
  <li>Under ${ui('What are you working on?')}, describe the work. This is the line your client reads on the invoice, so write it for them.</li>
  <li>Set the ${ui('Date')} to the day you did the work.</li>
  <li>Type the ${ui('Duration')} and choose whether it is billable.</li>
</ol>
<h2>Ways to write a duration</h2>
<ul>
  <li><code>1:30</code>, hours and minutes</li>
  <li><code>1h 30m</code></li>
  <li><code>1.5</code>, hours as a decimal</li>
</ul>
<p>A single entry can be up to 23 hours 59 minutes. Leave the duration empty and the same sheet starts the timer instead.</p>`,
  },
  {
    slug: 'edit-or-delete-time', topic: 'time',
    title: 'Edit or delete a time entry',
    summary: 'Change an entry from its menu in the Timesheet, or from the week grid.',
    keywords: 'edit change fix correct delete remove entry time wrong',
    body: `
<h2>From the day view</h2>
<p>In the Timesheet, open the ${ui('⋯')} menu beside an entry. It has three choices:</p>
<ul>
  <li>${ui('Edit entry')} opens the same sheet you add time with, filled in.</li>
  <li>${ui('Mark non-billable')} or ${ui('Mark billable')} flips the entry without opening it.</li>
  <li>${ui('Delete')} removes it, after asking you to confirm.</li>
</ul>
<h2>From the week grid</h2>
<p>In the Week view, click a cell to edit what is in it. If the cell holds more than one entry, choose the one you mean, or ${ui('Add another')}.</p>`,
  },
  {
    slug: 'billable-time-and-rounding', topic: 'time',
    title: 'Billable time and rounding',
    summary: 'Choose what new entries start as, and whether the timer rounds to 15 minutes.',
    keywords: 'billable non-billable rounding round 15 minutes default settings invoice',
    body: `
<p>Each entry is either billable or non-billable. Only billable entries are offered when you create an invoice, and the Timesheet's day view shows how much of each day was non-billable.</p>
<h2>Set the default</h2>
<p>In ${path('Settings', 'Time tracking')}, turn ${ui('New entries are billable by default')} on or off. You can still change any single entry from its menu.</p>
<h2>Round to 15 minutes</h2>
<p>Turn on ${ui('Round entries to 15 minutes')} in the same place. Rounding happens when the timer on the desk stops, and a stopped timer always records at least 15 minutes. Time you type in yourself is never rounded.</p>`,
  },
  {
    slug: 'timesheet-views', topic: 'time',
    title: 'Read the timesheet: day, week and month',
    summary: 'Three ways to look at your hours, and how to move between weeks and months.',
    keywords: 'timesheet day week month view calendar grid totals filter project',
    body: `
<p>The Timesheet has three views, switched at the top of the window. Weeks start on Monday. The arrows move a week or a month at a time, and ${ui('Return to today')} brings you back.</p>
<h2>Day</h2>
<p>The day's entries grouped by project, each group with its total time and what its billable time is worth. The day's non-billable time is shown on its own.</p>
<h2>Week</h2>
<p>A grid of projects down the side and days along the top, with totals at the end of every row and the foot of every column. Click a cell to edit what is in it.</p>
<h2>Month</h2>
<p>A calendar where each day is shaded by how much you worked, with the month's tracked time, billable time, its value and the number of days you worked.</p>
<h2>Filter by project</h2>
<p>Use the project menu above the entries to see one project at a time.</p>`,
  },

  /* ---------------- projects ---------------- */
  {
    slug: 'create-a-project', topic: 'projects',
    title: 'Create a project',
    summary: 'Hourly, fixed price or recurring, a client, a color, and what each choice means for invoices.',
    keywords: 'new project create hourly fixed price recurring retainer rate value client colour folder',
    body: `
<ol>
  <li>Open ${ui('Projects')} and press ${ui('New project')}.</li>
  <li>Give it a name and, if you know it, a client. A project can exist without one, but you will need one to invoice it.</li>
  <li>Pick one of the twenty colors for its folder.</li>
  <li>Choose how it bills.</li>
</ol>
<h2>Hourly, fixed price or recurring</h2>
<ul>
  <li><strong>Hourly</strong> bills tracked time at a rate. Set the hourly rate, track time against the project, and invoice the hours.</li>
  <li><strong>Fixed price</strong> bills against a total project value. You do not track time against it; you invoice amounts until the value is used up.</li>
  <li><strong>Recurring</strong> bills a set amount on a schedule (weekly, monthly or every few days) and drafts each invoice for you. You do not track time against it either. See <a href="/help/recurring-invoices">Set up recurring invoices</a>.</li>
</ul>
<p>A project's page shows what is unbilled on an hourly project, or what remains on a fixed-price one, with ${ui('Create invoice')} beside it.</p>
<h2>Start from an existing project</h2>
<p>For similar work, press ${ui('Duplicate')} on a project's page and change the copy.</p>`,
  },
  {
    slug: 'add-a-client', topic: 'projects',
    title: 'Add a client',
    summary: 'The details a client needs, and where they appear on your invoices.',
    keywords: 'client customer new add contact email address billing',
    body: `
<ol>
  <li>Open ${ui('Clients')} and press ${ui('New client')}. On a project without a client, ${ui('Add client')} does the same.</li>
  <li>Fill in the ${ui('Client name')}, a ${ui('Contact person')}, their ${ui('Email')} and the ${ui('Billing address')}.</li>
</ol>
<p>Every invoice you make for their projects prints the client's name, with the billing address under it.</p>
<h2>Projects without a client</h2>
<p>A project you make without a client goes to ${ui('No client')}, the last card in Clients, in every space. Give the project a client from its page and it moves to that client.</p>`,
  },
  {
    slug: 'archive-delete-and-restore', topic: 'projects',
    title: 'Archive, delete and restore',
    summary: 'Put finished work away, and get back something you deleted by mistake.',
    keywords: 'archive delete restore undo trash put back recover recently deleted empty client unarchive',
    body: `
<h2>Archive a finished project</h2>
<p>On the project's page, press ${ui('Archive')}. It moves to the ${ui('Archived')} tab in Projects with all its time and invoices, and ${ui('Restore')} brings it back.</p>
<h2>Archive a client</h2>
<p>On the client's page, press ${ui('Archive')}. Its projects and invoices are archived with it. They leave Clients, Projects and Invoices, and the timer stops offering its projects. Its earnings still count in Reports. Archived clients are under ${ui('Archived')} in Clients and their invoices under ${ui('Archived')} in Invoices; ${ui('Unarchive')} brings the client back with all of it. A project you had archived on its own stays archived.</p>
<h2>Delete something</h2>
<p>Deleted projects, clients and invoices go to the ${ui('Trash')} in the dock. Deleting a project takes its time entries and invoices with it, so they stop counting in your totals.</p>
<h2>Put it back</h2>
<p>Open the Trash and press ${ui('Put back')}. A project returns with everything that went with it. Projects you deleted also appear under ${ui('Recently deleted')} in Projects.</p>
<h2>Delete for good</h2>
<p>${ui('Delete forever')} removes one item for good, and ${ui('Empty trash')} removes everything in the Trash. Neither can be undone.</p>`,
  },

  /* ---------------- invoices ---------------- */
  {
    slug: 'recurring-invoices', topic: 'invoices',
    title: 'Set up recurring invoices',
    summary: 'Bill a retainer or a maintenance plan on a schedule, with each invoice drafted for you to review.',
    keywords: 'recurring invoice retainer subscription monthly weekly maintenance automatic draft schedule repeat',
    meta: 'Make a recurring project in Involets: a set amount every week, month or few days, each invoice drafted on the first day of its period for you to send.',
    body: `
<p>A recurring project bills a set amount on a schedule, which suits a retainer, a maintenance plan or a monthly fee. We draft each invoice for you and never send one. Each waits as a draft until you review it and send it yourself.</p>
<h2>Set one up</h2>
<ol>
  <li>Press ${ui('New project')} in Projects, name it and choose the client.</li>
  <li>Choose ${ui('Recurring')}, then the ${ui('Amount per invoice')} (before tax) and how often it repeats: weekly, monthly or every few days.</li>
  <li>Pick the date of the ${ui('First invoice')}. A monthly schedule keeps that day of the month, or uses the last day of a shorter month.</li>
  <li>Choose when it ends (never, after a number of invoices, or on a date), the payment terms, and the words on the invoice line. <code>{month}</code> becomes the month, for example October 2026, and <code>{period}</code> the dates it covers.</li>
  <li>Press ${ui('Create project')}.</li>
</ol>
<p>Each invoice is dated the first day of its period and numbered like any other. Your tax rate from Settings is added. If the first date is already past, the invoice for the period you are in now is drafted straight away.</p>
<h2>When a draft is ready</h2>
<p>You get an email and a notice on the desk, and Overview shows the drafts waiting. Open the draft from Invoices, check it, download the PDF and send it, then mark it sent. You can turn either one off in ${path('Settings', 'Notifications')}.</p>
<h2>Manage the schedule</h2>
<p>The project's page shows the schedule: the amount, the next invoice, how many have been drafted and when it ends.</p>
<ul>
  <li>${ui('Pause')} stops new drafts until you press ${ui('Resume')}.</li>
  <li>${ui('Skip next')} leaves the next period without an invoice.</li>
  <li>${ui('Create the next one now')} drafts the next period's invoice early, dated its own first day.</li>
  <li>${ui('Edit schedule')} changes the amount, the dates or the words. Drafts already made stay as they are.</li>
</ul>
<p>After a pause, only the period you are in is drafted. Periods with no invoice are listed on the project's page with ${ui('Create the ones I missed')}. A period is never invoiced twice.</p>
<p>Recurring projects do not track time, so they are not offered to the timer.</p>`,
  },
  {
    slug: 'create-an-invoice', topic: 'invoices',
    title: 'Create an invoice',
    summary: 'Bill tracked hours or part of a fixed price, add tax, and review.',
    keywords: 'new invoice create bill billing hours entries fixed price tax vat gst review draft',
    body: `
<p>An invoice bills one project. Start it from ${ui('Invoices')} with ${ui('New invoice')}, or from a project's page with ${ui('Create invoice')}.</p>
<ol>
  <li>Pick the project. The client comes from the project.</li>
  <li>Choose what to bill:
    <ul>
      <li>On an <strong>hourly</strong> project, tick the unbilled billable entries. Each becomes one line with its description, date, hours and amount.</li>
      <li>On a <strong>fixed-price</strong> project, type an amount, or press ${ui('Bill the rest')} or ${ui('Half')}. You cannot bill more than is left.</li>
    </ul>
  </li>
  <li>If you charge tax, switch on ${ui('Add VAT at 20%')}, which shows your own tax name and rate from Settings.</li>
  <li>Check the issue and due dates. The due date comes from your payment terms, and you can change either.</li>
  <li>Press ${ui('Review invoice')}.</li>
</ol>
<p>Reviewing saves the invoice as a draft, and the entries on it count as billed from then on, so they are not offered on the next invoice. If you change your mind, <a href="/help/roll-back-an-invoice">roll the invoice back</a> and the hours are unbilled again.</p>`,
  },
  {
    slug: 'invoice-numbers-and-due-dates', topic: 'invoices',
    title: 'Invoice numbers, due dates and tax',
    summary: 'Set your number prefix, the next number, payment terms, tax and footer.',
    keywords: 'invoice number prefix next number numbering due date payment terms tax rate vat footer settings',
    body: `
<p>All of these live in ${path('Settings', 'Invoicing')} and apply to invoices you create after changing them.</p>
<ul>
  <li>${ui('Number prefix')} and ${ui('Next number')} make the invoice number, such as INV-0142. A number is never used twice, even if you delete the invoice that had it.</li>
  <li>${ui('Currency')} is the one new invoices start in.</li>
  <li>${ui('Payment terms')} set the due date: on receipt, 14 days or 30 days after the issue date.</li>
  <li>${ui('Tax name')} and ${ui('Tax rate')} are what the tax switch on a new invoice adds.</li>
  <li>${ui('Payment instructions')} are printed in a tinted block near the bottom of every invoice, and ${ui('Footer message')} at the foot.</li>
</ul>
<p>For bank details, PayPal, Wise and the rest, see <a href="/help/payment-details">Tell clients how to pay you</a>.</p>`,
  },
  {
    slug: 'send-an-invoice-and-get-paid', topic: 'invoices',
    title: 'Send an invoice and mark it paid',
    summary: 'Download the PDF, send it yourself, and keep its status up to date.',
    keywords: 'send invoice pdf download email client mark sent paid overdue unpaid status',
    body: `
<p>We don't email invoices or take payments. You send the PDF from your own email and record here what happened.</p>
<h2>Download the PDF</h2>
<p>In ${ui('Invoices')}, open the ${ui('⋯')} menu on the invoice and choose ${ui('Download PDF')}, or press ${ui('Export PDF')} while you are looking at it. The file is named after the invoice number.</p>
<h2>Mark it sent</h2>
<p>Once it has gone to your client, choose ${ui('Mark as sent')}. From then on we watch the due date. Once a sent invoice passes it, the invoice shows as overdue with the number of days late, and Overview and Invoices both flag it.</p>
<h2>Mark it paid</h2>
<p>When the money arrives, choose ${ui('Mark as paid')}. A PDF downloaded after that says it was paid, and on which day.</p>
<h2>Made a mistake?</h2>
<ul>
  <li>${ui('Unmark sent')} turns a sent invoice back into a draft.</li>
  <li>${ui('Mark as unpaid')} undoes a payment.</li>
</ul>`,
  },
  {
    slug: 'roll-back-an-invoice', topic: 'invoices',
    title: 'Roll back or delete an invoice',
    summary: 'Undo the billing so the hours can be invoiced again, or remove just the document.',
    keywords: 'roll back rollback undo invoice delete unbill hours mistake wrong',
    body: `
<p>An invoice's ${ui('⋯')} menu has two ways to undo it, and they work differently.</p>
<h2>Roll back invoice</h2>
<p>${ui('Roll back invoice')} undoes the billing. The hours on it become unbilled again, and a fixed-price project gets back the amount the invoice billed, so you can make a corrected invoice from the same work.</p>
<h2>Delete invoice</h2>
<p>${ui('Delete invoice')} removes only the document, and leaves the hours counted as billed.</p>
<p>Both send the invoice to the Trash, where ${ui('Put back')} restores it.</p>`,
  },
  {
    slug: 'payment-details', topic: 'invoices',
    title: 'Tell clients how to pay you',
    summary: 'Add bank details, PayPal, Wise, Stripe, Payoneer or your own instructions.',
    keywords: 'payment details bank transfer iban swift sort code paypal wise stripe payoneer pay link instructions',
    body: `
<p>We don't process payments. Your invoice tells the client how to pay you, and the money goes straight to you. Save your methods once in ${path('Settings', 'Payment')}.</p>
<h2>The methods</h2>
<ul>
  <li><strong>Bank transfer</strong>: bank name, account holder, account number, IBAN, SWIFT or BIC, routing number, sort code and branch. Fill in only what your bank uses.</li>
  <li><strong>PayPal</strong>: a payment link or your PayPal email.</li>
  <li><strong>Wise</strong>: a link, or your Wise bank details.</li>
  <li><strong>Stripe</strong> and <strong>Payoneer</strong>: a payment link.</li>
  <li><strong>Other</strong>: anything else, in your own words.</li>
</ul>
<p>Each invoice keeps its own copy of the instructions it was made with, so changing your bank later does not change invoices you have already sent.</p>`,
  },
  {
    slug: 'brand-your-invoices', topic: 'invoices',
    title: 'Put your brand on your invoices',
    summary: 'Add your logo, pick an ink color and choose typefaces in Settings, Branding.',
    keywords: 'brand logo font typeface colour color design invoice look custom',
    body: `
<p>In your personal space, open ${path('Settings', 'Branding')}, or the ${ui('Brand')} app (find it with <kbd>⌘</kbd> <kbd>K</kbd> or <kbd>Ctrl</kbd> <kbd>K</kbd>), and switch from the Involets default to your own. A preview of an invoice changes as you go. ${path('Settings', 'Branding')} also holds the details printed at the top of your invoices: your business name, contact person, address, email, phone, website, tax ID and registration number. In a company's space, its logo, colors and type are under ${path('Settings', 'Branding')} and its details under ${path('Settings', 'Company')}.</p>
<ul>
  <li><strong>Logo</strong>: PNG, JPEG, SVG or WebP, up to 500 KB.</li>
  <li><strong>Ink color</strong>: one of seven, or any color by its hex code.</li>
  <li><strong>Heading typeface</strong>: Recoleta, Playfair Display, Lora, Spectral, Libre Baskerville, DM Serif Display, Instrument Serif or Bricolage Grotesque.</li>
  <li><strong>Body typeface</strong>: Public Sans, Work Sans, Manrope, Karla, Source Sans 3, IBM Plex Sans or Figtree.</li>
</ul>
<p>The fonts are built into every PDF you download, so the invoice looks the same on your client's computer as on yours. ${ui('Reset to Involets')} goes back to the default.</p>`,
  },

  /* ---------------- data ---------------- */
  {
    slug: 'reports-explained', topic: 'data',
    title: 'What the reports show',
    summary: 'Billed, unbilled, tracked, effective rate, and the charts underneath.',
    keywords: 'reports billed unbilled tracked effective rate income earnings month project overview dashboard',
    body: `
<p>Open ${ui('Reports')} and choose a range: ${ui('30 days')}, ${ui('6 months')}, ${ui('Year')} or ${ui('Custom')}.</p>
<h2>The four figures</h2>
<ul>
  <li><strong>Billed</strong>: what you invoiced in the range. Drafts are left out until they are sent.</li>
  <li><strong>Unbilled</strong>: work you have done and not invoiced yet.</li>
  <li><strong>Tracked</strong>: the hours you tracked, across all projects.</li>
  <li><strong>Effective rate</strong>: what you billed for each hour you tracked.</li>
</ul>
<h2>Underneath</h2>
<p>${ui('Billed by month')} charts the range month by month, with unbilled hourly time on the day it was tracked. ${ui('By project')} lists every project with its client, status, tracked time, billed and unbilled.</p>
<h2>The Overview</h2>
<p>For the day-to-day, the Overview shows time tracked today and this week (with a comparison to last week), what is ready to invoice, what is outstanding and how much of it is overdue.</p>`,
  },
  {
    slug: 'export-your-data', topic: 'data',
    title: 'Export your data',
    summary: 'Download your time, invoices, projects and clients as CSV files.',
    keywords: 'export download backup csv spreadsheet excel data leave move',
    body: `
<p>In your personal space the ${ui('Export')} card is in ${path('Settings', 'Account')}; in a company's space it is at the foot of ${path('Settings', 'Company')} and exports that company's work. It has three buttons:</p>
<ul>
  <li>${ui('Time entries')} downloads <code>involets-time-entries.csv</code>.</li>
  <li>${ui('Invoices')} downloads <code>involets-invoices.csv</code> and <code>involets-invoice-lines.csv</code>.</li>
  <li>${ui('Everything')} downloads all three, plus <code>involets-projects.csv</code> and <code>involets-clients.csv</code>.</li>
</ul>
<p>The files are UTF-8 CSV and open in Excel, Numbers and Google Sheets with names and accents intact.</p>`,
  },

  /* ---------------- companies and billing ---------------- */
  {
    meta: 'Personal is free with every feature. The Company plan is $6 a month or $60 a year per company, up to 30 people, not per seat. What each plan includes.', slug: 'plans-and-pricing', topic: 'companies',
    title: 'Personal and Company plans',
    summary: 'What is free, what the Company plan adds, and what it costs.',
    keywords: 'price pricing plan plans free paid company companies team cost how much subscription billing seats per seat personal upgrade',
    body: `
<p>Involets has two plans. Your plan is shown in ${path('Settings', 'Plan')}, in your personal space.</p>
<h2>Personal: free</h2>
<p>Personal is everything Involets does, for you on your own: the timer and timesheet, unlimited projects, clients and invoices, branded PDF invoices, reports, the iPhone and iPad app, the Mac app and the Chrome extension, and all thirty App Store apps. It costs nothing and never asks for a card.</p>
<h2>Company: $6 a month, or $60 a year</h2>
<p>The Company plan lets you run companies: shared spaces for up to 30 people each. A company's clients, projects, time and invoices live in its space, every project can have an owner from the company, and you can see who tracked which time. Each company has its own details, invoice branding, payment methods and numbering.</p>
<p>The price is not per seat, so a company of two pays the same as a company of thirty. If you start more than one company, the same plan covers them all. The person who starts a company holds the plan, and everybody they invite joins free. Paying yearly saves two months: $60 a year instead of $72.</p>
<p>Your personal space stays as it is. Each company's space sits beside it, and nothing is merged.</p>
<p>Payment is by card through Stripe, on Stripe's own page. See <a href="/help/start-a-company">Start a company</a> to begin, or the <a href="/pricing">pricing page</a> for the two plans side by side.</p>`,
  },
  {
    seoTitle: 'Start a company in Involets', meta: 'Take the Company plan from Settings, Plan, in your personal space, then create a company: a shared space with its own details, branding and invoice numbering.', slug: 'start-a-company', topic: 'companies',
    title: 'Start a company',
    summary: 'Take the Company plan, name your company, and the desk opens on its new space.',
    keywords: 'start create make new company team business upgrade subscribe buy company plan checkout stripe workspace',
    body: `
<ol>
  <li>In your personal space, open ${path('Settings', 'Plan')}.</li>
  <li>Press ${ui('Upgrade: $6 a month')}, or choose the yearly price to pay $60 a year.</li>
  <li>Stripe's checkout page opens. Enter your card there and confirm.</li>
  <li>You come back to the desk, on ${path('Settings', 'Plan')}. The plan switches on a moment later, when Stripe confirms it.</li>
  <li>Choose ${ui('New company…')} from the space menu at the top left of the desk, or open ${path('Settings', 'Companies')}. Type the company's name and press ${ui('Create company')}.</li>
</ol>
<p>The desk switches to the new company's space straight away. It starts empty, with its own details, invoice branding, payment methods and numbering. Fill them in under ${path('Settings', 'Company')} while you are in its space: see <a href="/help/company-details">Your company's details</a>.</p>
<div class="note tint-sky"><b>More than one company</b>One Company plan covers every company you start. To add another, choose ${ui('New company…')} from the space menu, or create another from ${path('Settings', 'Companies')} in your personal space, which lists every company you are in, each with a ${ui('Switch')} button. Being a member of someone else's company costs you nothing.</div>
<p>Next: <a href="/help/invite-people-to-your-company">invite your people</a>.</p>`,
  },
  {
    seoTitle: 'Company details, branding and payments', meta: 'Each Involets company has its own name, address, tax ID and registration number on its invoices, plus its own branding, payment methods and numbering.', slug: 'company-details', topic: 'companies',
    title: 'Your company’s details',
    summary: 'The name, address and numbers printed on its invoices, its branding, how clients pay it, and its numbering.',
    keywords: 'company details business name picture logo address contact person designation email phone website tax id vat registration number letterhead branding colours payment methods numbering defaults delete remove company',
    body: `
<p>Every company has its own details, kept apart from your personal ones and from any other company's. The owner and admins edit them; members see them read-only.</p>
<ol>
  <li>Switch to the company's space from the space menu at the top left of the desk.</li>
  <li>Open ${path('Settings', 'Company')}.</li>
</ol>
<p>You see a company's details only from its own space, so to change another company's, switch to it first.</p>
<h2>What is printed on its invoices</h2>
<p>Every invoice made in the company's space carries its name and picture, its address, its email, phone and website, its tax ID and its registration number.</p>
<h2>The contact person on each invoice</h2>
<p>A company has no single contact person. Each invoice names one of its people, an owner, admin or member, in the ${ui('Contact person')} card while you make it. It starts as the project's owner, or you if the project has none. Their name, designation, email and phone print under the company's name, read from their own personal space: the name and designation from Settings, Branding there (or what they do, under Profile), and the email they sign in with. The invoice keeps a copy, so changing your details later never changes an invoice already sent. While an invoice is a draft you can change its contact from its page; once it is sent, it is fixed.</p>
<h2>Branding</h2>
<p>Choose the logo, colors and type for the company's invoices under ${path('Settings', 'Branding')} in its space, the same way you choose your own. See <a href="/help/brand-your-invoices">Brand your invoices</a>.</p>
<h2>Payment methods</h2>
<p>Add the ways the company's clients can pay it. They print at the foot of its invoices. See <a href="/help/payment-details">payment details</a> for the kinds you can add.</p>
<h2>Numbering and defaults</h2>
<p>The company has its own invoice number prefix, tax, terms and due dates, and its numbering never mixes with yours or another company's. See <a href="/help/invoice-numbers-and-due-dates">invoice numbers and due dates</a>.</p>
<h2>Deleting the company</h2>
<p>Only its owner can delete a company; an admin cannot. In your personal space, open ${path('Settings', 'Companies')} and press ${ui('Delete')} beside it under Your companies. Type <code>delete</code> and press ${ui('Delete company')}. This deletes the company and everything in its space: its clients, projects, time, invoices, details and branding. Everyone else in it loses access at once, and we email them to say so. Your personal space and your other companies are not affected.</p>`,
  },
  {
    slug: 'invite-people-to-your-company', topic: 'companies',
    title: 'Invite people to your company',
    summary: 'Send an invitation by email, see who has not answered yet, and cancel one.',
    keywords: 'invite add member people colleague email invitation company team join seats limit 30 cancel invite',
    body: `
<p>The company's owner and its admins can invite people.</p>
<ol>
  <li>Switch to the company's space and open ${path('Settings', 'People')}.</li>
  <li>Under ${ui('People')}, type an email address under ${ui('Invite by email')}.</li>
  <li>Press ${ui('Send invite')}.</li>
</ol>
<p>We email the invitation, and it also waits on their desk under the space menu. If they do not have an account yet, they make a free one with that address and the invitation is there when they sign in.</p>
<h2>How many people</h2>
<p>A company can have up to 30 people, including you and any invitation still open. ${path('Settings', 'People')} shows how many places are left.</p>
<h2>Cancel an invitation</h2>
<p>Invitations still waiting are listed under the company's people with ${ui('Invited')} beside them. Press ${ui('Cancel invite')} to withdraw one.</p>`,
  },
  {
    slug: 'join-a-company', topic: 'companies',
    title: 'Join a company you were invited to',
    summary: 'Accept an invitation from the space menu, free.',
    keywords: 'join accept invitation invite company team member decline space red dot',
    body: `
<p>Joining a company is free. When an invitation is waiting for you, a red dot appears on the space name at the top left of the desk.</p>
<ol>
  <li>Click the space name (it says ${ui('Personal')} until you are in a company).</li>
  <li>Under ${ui('Invitations')}, point at ${ui('Join')} and the company's name.</li>
  <li>Choose ${ui('Accept and open')}. The desk opens on the company's space.</li>
</ol>
<p>${ui('Decline')}, in the same place, turns an invitation down; the company can send another later.</p>
<p>The invitation is for the address it was sent to. If you have an account with another address, sign in with the invited one, or ask for an invitation to the address you use.</p>`,
  },
  {
    seoTitle: 'Switch between personal and company spaces', meta: 'Move between your personal space and a company’s from the menu bar, and see what changes: the clients, projects, time, invoices and settings you see.', slug: 'switch-between-spaces', topic: 'companies',
    title: 'Switch between your personal space and a company',
    summary: 'The space menu, and what changes when you switch.',
    keywords: 'switch space personal company team change workspace menu top left separate',
    body: `
<p>The space menu is the name at the top left of the desk, beside the Involets logo. Click it and choose ${ui('Personal')} or a company.</p>
<h2>What changes with the space</h2>
<ul>
  <li>Clients, projects, time entries and invoices.</li>
  <li>The details, branding, payment methods and numbering printed on invoices. In a company's space, ${path('Settings', 'Company')} shows that company.</li>
  <li>Reports, which add up the space you are in.</li>
  <li>${path('Settings', 'Plan')}, which is only in your personal space.</li>
</ul>
<h2>What stays the same</h2>
<ul>
  <li>Your desk: windows, dock, widgets, wallpaper and installed apps.</li>
  <li>Your profile, your sign-in and your security settings.</li>
</ul>
<p>The desk remembers the space you were in and opens on it next time. The iPhone and iPad app, the Chrome extension and the Mac app have their own switcher: choose a company there to track time against its projects.</p>`,
  },
  {
    meta: 'Owner, admin and member: who can invite people, remove them, change roles and edit the details of an Involets company, and what every member can do.', slug: 'company-roles', topic: 'companies',
    title: 'Company roles: owner, admin and member',
    summary: 'Who can invite, remove and change what in a company.',
    keywords: 'roles role owner admin member permissions who can invite remove promote change company team',
    body: `
<p>Everyone in a company can see and change its clients, projects, time and invoices. The roles decide who manages the company itself.</p>
<ul>
  <li><strong>Owner.</strong> The person who started the company; the plan that covers it is theirs. Invites and removes anyone, edits the company's details, branding and payment methods, and decides who is an admin.</li>
  <li><strong>Admin.</strong> Invites people, removes members, and edits the company's details, branding and payment methods.</li>
  <li><strong>Member.</strong> Works in the company's space, sees its details read-only, and can leave it.</li>
</ul>
<h2>Change someone's role</h2>
<p>The owner opens ${path('Settings', 'People')} in the company's space and picks ${ui('Admin')} or ${ui('Member')} from the menu beside the person.</p>`,
  },
  {
    slug: 'give-a-project-an-owner', topic: 'companies',
    title: 'Give a project an owner',
    summary: 'Choose the company member a project belongs to, and see who tracked the time.',
    keywords: 'project owner assign assignee responsible member company team who tracked author',
    body: `
<p>In a company's space, every project can have an owner: the member it belongs to. It does not limit who can work on it; everyone in the company can still track time against it.</p>
<ol>
  <li>Press ${ui('New project')}, or choose ${ui('Edit project')} from a project's menu.</li>
  <li>Pick the member under ${ui('Owner')}. A new project starts as yours.</li>
  <li>Press ${ui('Create project')} or ${ui('Save changes')}.</li>
</ol>
<p>The owner's face and name show on the project's own page, beside its client.</p>
<h2>Who tracked the time</h2>
<p>In a company's timesheet, each entry carries the face of the person who tracked it. Point at it to see their name.</p>`,
  },
  {
    slug: 'manage-or-cancel-your-company-plan', topic: 'companies',
    title: 'Change or cancel the Company plan',
    summary: 'Switch between monthly and yearly, update your card, see receipts, or cancel.',
    keywords: 'cancel billing manage subscription card update yearly monthly switch receipt invoice refund stop downgrade read-only plan',
    body: `
<p>The plan is on the account of the person who holds it, not on a company. In your personal space, open ${path('Settings', 'Plan', 'Manage billing')}, which opens Stripe's billing page.</p>
<ul>
  <li>Switch between monthly and yearly.</li>
  <li>Update your card.</li>
  <li>See and download receipts.</li>
  <li>Cancel the plan.</li>
</ul>
<h2>If you cancel</h2>
<p>Your companies stay open until the end of the period you have paid for. After that their spaces become read-only: everybody can still open them, read everything in them and export it, but nothing can be added or changed. Nothing is deleted, and they open again as soon as the plan is renewed.</p>
<h2>If a payment fails</h2>
<p>${path('Settings', 'Plan')} says so, and Stripe tries again. Update your card in ${ui('Manage billing')} to keep your companies open.</p>`,
  },
  {
    meta: 'Leave a company yourself, or remove someone from yours: what happens to the time, projects and invoices they wrote, and who is allowed to remove whom.', slug: 'leave-or-remove-company-members', topic: 'companies',
    title: 'Leave a company, or remove someone from it',
    summary: 'What happens to their work, and who can remove whom.',
    keywords: 'leave company team remove member kick out delete member quit exit',
    body: `
<h2>Leave a company</h2>
<p>In your personal space, open ${path('Settings', 'Companies')} and press ${ui('Leave')} beside the company under Companies you have joined. Or switch to the company's space, open ${path('Settings', 'People')} and press ${ui('Leave company')}. Either way you are asked first: type <code>leave</code> and press ${ui('Leave company')}. The desk goes back to your personal space. The time you tracked there stays with the company. The owner cannot leave their own company.</p>
<h2>Remove someone</h2>
<p>In ${path('Settings', 'People')}, press ${ui('Remove')} beside the person. The owner can remove anyone; admins can remove members.</p>
<h2>What happens to their work</h2>
<p>Everything they tracked and wrote in the company's space stays with the company, so the company keeps the records it relies on. Their personal space is not touched.</p>`,
  },

  /* ---------------- apps ---------------- */
  {
    slug: 'install-apps', topic: 'apps',
    title: 'Install apps from the App Store',
    summary: 'Find, install, open and remove the add-on apps and their widgets.',
    keywords: 'app store install uninstall remove add-on apps widget expense mileage calculator games',
    body: `
<p>The App Store is in the dock. Browse ${ui('Home')}, ${ui('All apps')} or a category, or search for one by name.</p>
<ol>
  <li>Choose an app to read what it does.</li>
  <li>Press ${ui('Install')}. The app joins the dock, and ${ui('Open')} starts it in a window.</li>
  <li>If it has a widget, the widget is ready for the desk too.</li>
</ol>
<p>To remove an app, press the trash can beside it in the App Store. Currency Converter comes with every desk and stays.</p>
<p>Every app is included, in Personal and in Company. On a phone, the App Store is on the home screen, and an app you install joins the home screen instead of the dock.</p>`,
  },
  {
    slug: 'use-the-chrome-extension', topic: 'apps',
    title: 'Install and use the Chrome extension',
    summary: 'Put the timer in your toolbar, connect it to your desk, and start it with a shortcut.',
    keywords: 'chrome extension web store add to chrome browser toolbar install connect edge brave shortcut alt shift t badge',
    body: `
<p>The extension puts the same timer in your browser toolbar. It works in Chrome, Edge and Brave, and it never reads the pages you visit.</p>
<h2>Install it</h2>
<ol>
  <li>Open Involets on the <a href="${CHROME_STORE}">Chrome Web Store</a> and press ${ui('Add to Chrome')}. Edge and Brave install it from the same page.</li>
  <li>Pin Involets to the toolbar from the puzzle-piece menu.</li>
</ol>
<p>If you installed the earlier copy from a folder, remove it at <code>chrome://extensions</code>; the store copy updates itself.</p>
<h2>Connect it</h2>
<p>Open the extension and either sign in with your email and password, or press ${ui('Connect')} to use the desk you are already signed in to. Connecting opens a page on involets.com that hands the extension a one-time code, which works for five minutes.</p>
<h2>Use it</h2>
<ul>
  <li>Start, stop, resume, edit and add time from the popup.</li>
  <li>The toolbar icon shows the running time.</li>
  <li><kbd>Alt</kbd> + <kbd>Shift</kbd> + <kbd>T</kbd> starts or stops the timer from any tab.</li>
  <li>If you lose your connection, what you do is kept and sent when it returns.</li>
  <li>In a company, the switcher under the popup's header moves between Personal and the company's space, as the desk's does.</li>
</ul>`,
  },
  {
    slug: 'use-the-iphone-and-ipad-app', topic: 'apps',
    title: 'Install and use the iPhone and iPad app',
    summary: 'Get Involets from the App Store, sign in, and track time and send invoices from your phone or tablet.',
    keywords: 'iphone ipad ios ipados app store mobile phone tablet install timer live activity lock screen widget reminders offline',
    meta: 'Install Involets on your iPhone or iPad, sign in, and use the timer, the lock screen Live Activity, the home screen widget, invoices and reports.',
    body: `
<p>The iPhone and iPad app has the desk's main apps: Overview, Timesheet, Projects, Clients, Invoices, Reports, Trash and Account. It works on the same account and the same records as your desk. It runs on iOS 26 and iPadOS 26 or later.</p>
<h2>Install it</h2>
<ol>
  <li>Get Involets from the <a href="${APP_STORE}">App Store</a>, or from the <a href="/ios">iPhone and iPad app page</a> on your phone.</li>
  <li>Open it and sign in with your email and password, or press ${ui('Continue with Apple')} or ${ui('Continue with Google')}. On an account with two-factor, enter the code from your authenticator app.</li>
</ol>
<h2>The home screen</h2>
<p>The bar at the top holds the space switcher and your picture, which opens Account, Open the desk and Sign out. Under it are the timer card and the eight apps. Each app opens full screen, with ${ui('Back')} and ${ui('Home')} in its bar.</p>
<h2>Track time</h2>
<ul>
  <li>Press start on the timer card, or ${ui('Add time')} to file time you have already worked. Only hourly projects are offered, as on the desk.</li>
  <li>While the timer runs, a Live Activity shows it on the lock screen, with a stop button.</li>
  <li>Add the Involets widget to your home screen for today's total and one button to start or stop.</li>
  <li>Without a connection the timer keeps working. Starts and stops are kept and sent in order when you are back online; everything else shows what it last loaded.</li>
</ul>
<h2>Invoices and reports</h2>
<p>In ${ui('Invoices')}, make an invoice, mark it sent or paid, roll it back, and share its PDF. ${ui('Reports')} shows the week, month, quarter or year by project or by client. On an iPad, the list sits beside the invoice, day or project you open.</p>
<h2>Reminders</h2>
<p>In ${ui('Account')}, turn on a daily reminder to track your time, a note when the timer has run for a number of hours, and a reminder two days before a sent invoice is due. Reminders are kept on the device.</p>
<h2>What stays on the desk</h2>
<p>Search, Brand, Support, the App Store and the rest of Settings are on the desk. Account links to them, and they open in your browser.</p>
<h2>Personal or a company</h2>
<p>Switch spaces from the top of the home screen. In a company's space, Projects, Clients, Invoices and Reports share one member picker, as on the desk. A company whose plan has ended is read-only.</p>`,
  },
  {
    slug: 'use-the-mac-app', topic: 'apps',
    title: 'Install and use the Mac app',
    summary: 'Put the timer in your Mac menu bar, connect it to your desk, and keep it open while you work.',
    keywords: 'mac app macos menu bar install dmg applications connect sign in shortcut option shift t pin idle away settings macos 26 older mac',
    meta: 'Install the Involets Mac app, connect it to your desk without a password, and use the timer from your menu bar: start, stop, add time and see the week.',
    body: `
<p>The Mac app puts the same timer in your menu bar, with the running time beside your clock. It runs on macOS 26 or later, on Apple silicon and Intel Macs. On macOS 13 to 15, the previous version from the <a href="/mac">Mac app page</a> still works.</p>
<h2>Install it</h2>
<ol>
  <li>Download <strong>Involets.dmg</strong> from the <a href="/mac">Mac app page</a>, or from ${path('your picture', 'Download for Mac')} on the desk.</li>
  <li>Open it and drag Involets onto the Applications folder beside it.</li>
  <li>Open Involets from Applications. Its mark appears in the menu bar.</li>
</ol>
<h2>Sign in</h2>
<p>Click the mark and choose ${ui('Connect This Mac')}. Your browser opens your desk, which signs the Mac in without a password. You can also sign in with your email and password, or continue with Apple or Google. If you used an earlier Involets for Mac, the new one is already signed in.</p>
<h2>Use it</h2>
<ul>
  <li>Click the mark for the panel: the running clock with Stop, or today's total with Start on what you did last; then the day, the week and the day's entries, each with Start or Stop.</li>
  <li>Press ${ui('Add Time')} to start a timer or file time you have already worked. Leave the length empty to start the clock.</li>
  <li>Right-click the mark to start a project, switch to another or stop the clock.</li>
  <li>Drag the panel away from the menu bar to keep it open in a small window above your work.</li>
  <li>If your Mac sat idle, asleep or locked while the clock ran, the panel asks whether to keep that time or stop the clock when you left.</li>
  <li>Press <kbd>Option</kbd> + <kbd>Shift</kbd> + <kbd>T</kbd> in any app to stop the clock, or start again on what you did last.</li>
</ul>
<h2>Settings</h2>
<p>Choose ${ui('Settings')} from the ⋯ in the panel, or right-click the mark. You can open Involets at login, show it in the Dock, turn the <kbd>Option</kbd> + <kbd>Shift</kbd> + <kbd>T</kbd> shortcut on or off, choose whether the running time shows in the menu bar, and check for updates. ${ui('Sign Out of This Mac')} is under Account.</p>
<h2>Personal or a company</h2>
<p>If you are in a company, a switcher in the panel lets you choose Personal or a company, and the panel shows that space's projects and your time in it. A timer still running in another space says so there, and Stop still reaches it.</p>`,
  },

  {
    meta: 'Let another app read your Involets invoices, or create clients and draft invoices: how to connect it, what it can and can’t see, and how to remove it.', slug: 'connect-another-app', topic: 'apps',
    title: 'Connect another app to your invoices',
    summary: 'Let another app read your invoices, choose what it may do, and remove it when you like.',
    keywords: 'connect connection app integration api key allow permission crossway remove disconnect',
    body: `
<p>An app that works with Involets can read your invoices, and create clients and draft invoices if you let it. Each connection is for one space: your personal space or one company. In a company, only its owner and admins can connect apps.</p>
<h2>Connect an app</h2>
<ol>
  <li>In the other app, press its button to connect to Involets.</li>
  <li>Sign in to Involets if you are asked to. You come straight back.</li>
  <li>Choose the space it may use.</li>
  <li>Untick anything you don't want to allow. The app may have asked to see how clients pay you, or to create clients and invoices.</li>
  <li>Press ${ui('Allow')}. Only do this if you have just pressed connect in that app yourself.</li>
</ol>
<h2>If the app asks for a key</h2>
<ol>
  <li>Switch to the space the app should use and go to ${path('Settings', 'Connections')}.</li>
  <li>Type the app's name. Turn on ${ui('Let it create clients and invoices')} if it needs to, and ${ui('Let it see how clients pay you')} only if it shows clients how to pay.</li>
  <li>Press ${ui('Make a key')}, then ${ui('Copy key')}, and paste it into the app. You won't see the key again.</li>
</ol>
<p>Anyone who has the key can use it, so paste it only into that app.</p>
<h2>What it can see and do</h2>
<ul>
  <li>It sees the space's name and its invoices and clients, with each client's name and email. It sees the lines on each invoice: the work, dates, hours and rates. In a company it also sees whose project an invoice is for.</li>
  <li>If you allowed it to see how clients pay you, it sees the payment methods on each invoice: links, and bank details such as your account number.</li>
  <li>If you allowed it to create, it can add clients and draft invoices, mark invoices sent, paid or void, and undo sent or paid. Its drafts start with your default payment methods, like an invoice you make yourself.</li>
  <li>It can't see time you haven't invoiced or invoice notes, and it can't delete anything.</li>
</ul>
<p>If an app you connected earlier doesn't show invoice lines, connect it again. Older connections can't see them.</p>
<h2>Remove an app</h2>
<p>Go to ${path('Settings', 'Connections')}, press ${ui('Remove')} beside the app or key, and confirm. It stops working at once. What it already copied stays in that app.</p>`,
  },

  /* ---------------- account ---------------- */
  {
    slug: 'turn-on-two-factor', topic: 'account',
    title: 'Turn on two-factor sign-in',
    summary: 'Use an authenticator app, keep your recovery codes, and know when a code is asked for.',
    keywords: 'two-factor 2fa mfa authenticator totp google authenticator 1password recovery codes security lost phone',
    body: `
<p>Two-factor sign-in asks for a code from an authenticator app, such as 1Password, Google Authenticator or Authy, as well as your password.</p>
<h2>Set it up</h2>
<ol>
  <li>In your personal space, go to ${path('Settings', 'Account')} and find ${ui('Authenticator app')} under Security. Press ${ui('Set it up')}.</li>
  <li>Scan the QR code with your authenticator app. If you cannot scan, type the ${ui('Setup key')} into the app instead.</li>
  <li>Enter the six-digit code the app shows.</li>
  <li>Save your ten recovery codes. ${ui('Download')} keeps them as a text file. Then press ${ui('I have kept them')}.</li>
</ol>
<p>We email you whenever two-factor is turned on or off.</p>
<h2>When you are asked for a code</h2>
<ul>
  <li>Signing in on a device that has not passed a code in the last 30 days.</li>
  <li>Signing in from a country your account has not been used in for 90 days.</li>
  <li>Changing your password or email address.</li>
  <li>Deleting your account.</li>
</ul>
<h2>Lost your phone?</h2>
<p>Use a recovery code where the code from the app would go. Each one works once. Once you are in, ${ui('New codes')} makes a fresh set and retires the old ones.</p>
<h2>Turn it off</h2>
<p>Press ${ui('Turn it off')} in the same place and confirm.</p>`,
  },
  {
    meta: 'See every browser and app signed in to your Involets account, from the iPhone app to the Chrome extension and the Mac app, and sign any of them out.', slug: 'devices-and-signing-out', topic: 'account',
    title: 'See your devices and sign them out',
    summary: 'Check where you are signed in and end any of those sign-ins.',
    keywords: 'devices sessions signed in sign out log out everywhere browser lost stolen',
    body: `
<p>${path('Settings', 'Account')}, in your personal space, lists every browser and app signed in to your account under Security, with roughly where each one is. The one you are using is marked ${ui('This device')}.</p>
<ul>
  <li>Press ${ui('Sign out')} beside a device to end that sign-in.</li>
  <li>Press ${ui('Sign out everywhere else')} to end every sign-in except this one.</li>
</ul>
<p>A sign-in lasts up to a year, and ends by itself after 90 days without use.</p>`,
  },
  {
    slug: 'change-your-email-or-password', topic: 'account',
    title: 'Change your email address or password',
    summary: 'Both are in Settings, and a new email address is confirmed with a code.',
    keywords: 'change email address password update new login google set password',
    body: `
<p>Both are in ${path('Settings', 'Account')}, under Sign-in, in your personal space.</p>
<h2>Email address</h2>
<p>Type the new address and save. We send an eight-digit code to the new address. Nothing changes until you enter it, so a typo can't lock you out.</p>
<h2>Password</h2>
<p>Use the password form beside it to set a new one. It must be at least eight characters long.</p>
<p>If you signed up with ${ui('Continue with Apple')} or ${ui('Continue with Google')}, your account has no password until you choose one. The form says so and offers ${ui('Set password')}; after that you can sign in either way.</p>
<h2>Signing in with Google</h2>
<p>Press ${ui('Continue with Google')} on the sign-in screen. If your Google address is the one on your Involets account, that account opens, and your name and picture in Involets stay as you set them.</p>
<h2>Signing in with Apple</h2>
<p>Press ${ui('Continue with Apple')} where you sign in: on the desk, in the Mac app or in the iPhone and iPad app. The same Apple Account opens the same Involets account everywhere. If you choose Hide My Email, Apple gives us a private address that forwards to yours, and your account uses that private address.</p>
<p>If two-factor is on, both changes ask for a code from your authenticator app first, unless this sign-in has just passed one.</p>`,
  },
  {
    meta: 'Delete your Involets account from Settings: what is removed, why we ask you to type your address, and why to export your data first. It cannot be undone.', slug: 'delete-your-account', topic: 'account',
    title: 'Delete your account',
    summary: 'Remove your account and everything in it, for good.',
    keywords: 'delete close remove account cancel leave erase data gdpr',
    body: `
<p>Deleting your account removes it and everything in it: projects, clients, time entries, invoices, the trash, your settings and brand, installed apps, and your support tickets. It cannot be undone, so <a href="/help/export-your-data">export your data</a> first if you want a copy.</p>
<ol>
  <li>In your personal space, go to ${path('Settings', 'Account')} and press ${ui('Delete')} under Delete account.</li>
  <li>Type your email address to confirm.</li>
  <li>If two-factor is on, enter a code from your authenticator app.</li>
  <li>Press ${ui('Delete my account')}.</li>
</ol>
<p>Every sign-in ends straight away, including the iPhone and iPad app, the Chrome extension and the Mac app, and we send one last email to confirm it's done.</p>`,
  },
  {
    meta: 'Forgot your Involets password? Ask for an 8-digit code by email on the sign-in screen, type it in, and choose a new password. It takes about a minute.', slug: 'reset-your-password', topic: 'account',
    title: 'Reset a forgotten password',
    summary: 'Get a code by email and choose a new password.',
    keywords: 'forgot password reset lost cannot sign in log in',
    body: `
<ol>
  <li>Open <a href="/app">involets.com/app</a>, press ${ui('Log in')}, then ${ui('Forgot password?')}.</li>
  <li>Enter your email address, and we email you an eight-digit code.</li>
  <li>Enter the code, then choose a new password of at least eight characters.</li>
</ol>
<p>No email? Check your spam folder, and that you used the address you signed up with.</p>`,
  },
];

const BY_SLUG = new Map(ARTICLES.map((a) => [a.slug, a]));
export function articleBySlug(slug) {
  const a = BY_SLUG.get(slug);
  if (!a) return null;
  return { ...a, topicName: TOPICS.find((t) => t.id === a.topic).name };
}

function searchIndex() {
  const data = ARTICLES.map((a) => ({ url: '/help/' + a.slug, title: a.title, summary: a.summary, keywords: a.keywords, topic: TOPICS.find((t) => t.id === a.topic).name }));
  return `<script type="application/json" id="help-index">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

function searchBox(placeholder) {
  return `
<div class="search" role="search">
  ${icon('search')}
  <input type="search" placeholder="${esc(placeholder)}" aria-label="Search the help center" data-help-search autocomplete="off">
</div>
<ul class="search-results" data-help-results aria-live="polite"></ul>
${searchIndex()}`;
}

function index() {
  const route = '/help';
  const trail = [['/', 'Home'], [route, 'Help center']];
  const popular = ['getting-started', 'create-an-invoice', 'start-and-stop-the-timer', 'plans-and-pricing', 'start-a-company', 'use-the-mac-app'].map(articleBySlug);
  const body = `
<header class="page-head center">
  <div class="wrap">
    <div style="display:flex;justify-content:center">${crumbs(trail)}</div>
    <h1 class="display">How can we help?</h1>
    <p class="lede">Step-by-step answers for everything on the desk. Each step names the button or menu you press.</p>
    ${searchBox('Search for "invoice", "timer" or "two-factor"')}
  </div>
</header>
<section class="section-tight" style="padding-top:0">
  <div class="wrap">
    <div class="cards">
      ${TOPICS.map((t) => {
        const list = ARTICLES.filter((a) => a.topic === t.id);
        return `<div class="card topic"><h2><span class="icon-tile tint-${t.tint}">${icon(t.icon)}</span>${esc(t.name)}</h2><ul>${list.map((a) => `<li><a href="/help/${a.slug}">${esc(a.title)}${icon('chevron-right')}</a></li>`).join('')}</ul></div>`;
      }).join('\n      ')}
      <div class="card tint-lavender" style="border:0"><h2 class="serif-title" style="font-family:var(--font-serif);font-size:var(--fs-title-md);color:var(--ink-lavender)">Still stuck?</h2><p style="color:var(--ink-lavender)">A person answers support tickets, usually within a working day.</p><a class="btn btn-paper btn-sm" style="margin-top:var(--space-5)" href="/help/contact-support">Get help from a person ${arrow()}</a></div>
    </div>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head"><h2 class="h3">Start with these</h2></div>
    <div class="cards">
      ${popular.map((a) => `<a class="card" href="/help/${a.slug}"><h3 style="margin-top:8px">${esc(a.title)}</h3><p>${esc(a.summary)}</p><span class="go">Read it ${arrow()}</span></a>`).join('\n      ')}
    </div>
  </div>
</section>`;
  return {
    route,
    file: 'help.html',
    html: page({
      route,
      title: 'Help center: time tracking and invoicing · Involets',
      description: 'Step-by-step help for Involets: time, invoices, projects, clients, reports, companies and billing, the iPhone, iPad, Mac and Chrome apps, and two-factor.',
      ld: [crumbsLd(trail)],
      body,
    }),
  };
}

function article(a) {
  const t = TOPICS.find((x) => x.id === a.topic);
  const route = '/help/' + a.slug;
  const trail = [['/', 'Home'], ['/help', 'Help center'], [route, a.title]];
  const siblings = ARTICLES.filter((x) => x.topic === a.topic && x.slug !== a.slug);
  const i = ARTICLES.indexOf(a);
  const next = ARTICLES[(i + 1) % ARTICLES.length];
  const body = `
<header class="page-head" style="padding-bottom:var(--space-8)">
  <div class="wrap">
    ${crumbs(trail)}
    <div style="max-width:46rem">
      <span class="eyebrow eyebrow-accent" style="margin-top:var(--space-6)">${icon(t.icon, 'style="width:14px;height:14px"')} ${esc(t.name)}</span>
      <h1 class="display">${esc(a.title)}</h1>
      <p class="lede">${esc(a.summary)}</p>
    </div>
  </div>
</header>
<section style="padding-bottom:var(--space-11)">
  <div class="wrap">
    <div class="article-grid">
      <nav class="toc" aria-label="Help topics">
        <div class="group"><p class="toc-h">${esc(t.name)}</p><ul>${ARTICLES.filter((x) => x.topic === a.topic).map((x) => `<li><a href="/help/${x.slug}"${x.slug === a.slug ? ' aria-current="page"' : ''}>${esc(x.title)}</a></li>`).join('')}</ul></div>
        <div class="group others"><p class="toc-h">Other topics</p><ul>${TOPICS.filter((tp) => tp.id !== a.topic).map((tp) => `<li><a href="/help/${ARTICLES.find((x) => x.topic === tp.id).slug}">${esc(tp.name)}</a></li>`).join('')}<li><a href="/help">All of the help center</a></li></ul></div>
      </nav>
      <article>
        <div class="prose">${a.body}</div>
        <div class="article-foot">
          ${siblings.length ? `<h2 class="foot-h">More in ${esc(t.name.toLowerCase())}</h2>
          <div class="cards two">${siblings.slice(0, 2).map((s) => `<a class="card" href="/help/${s.slug}"><h3>${esc(s.title)}</h3><p>${esc(s.summary)}</p></a>`).join('')}</div>` : ''}
          <div class="note tint-cream" style="margin-top:var(--space-7);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--space-4)">
            <span><b>Didn't find your answer?</b>A person answers support tickets, usually within a working day.</span>
            <a class="btn btn-paper btn-sm" href="/help/contact-support">Ask a person ${arrow()}</a>
          </div>
          <p class="small muted" style="margin-top:var(--space-6)">Next: <a href="/help/${next.slug}">${esc(next.title)}</a></p>
        </div>
      </article>
    </div>
  </div>
</section>`;
  return {
    route,
    file: 'help/' + a.slug + '.html',
    html: page({
      route,
      title: `${a.seoTitle || a.title} · Involets help`,
      description: a.meta || (a.summary.length < 110 ? `${a.summary} Step-by-step help from the Involets help center.` : a.summary),
      type: 'article',
      ld: [crumbsLd(trail), {
        '@type': 'TechArticle',
        headline: a.title,
        description: a.summary,
        url: SITE + route,
        inLanguage: 'en-US',
        publisher: { '@id': SITE + '/#org' },
        about: { '@id': SITE + '/#app' },
      }],
      body,
    }),
  };
}

export function helpPages() {
  return [index(), ...ARTICLES.map(article)];
}
