/* /features and one page per feature. The order and the short names come from
   FEATURE_NAV in layout.mjs; the pages themselves are below. Claims are held
   to what the desk does today — no budgets, no emailing invoices, no payments
   taken. The Mac app is a download (/mac), and is described as one. */
import { page, icon, arrow, tick, closing, faq, faqLd, crumbs, crumbsLd, esc, FEATURE_NAV, SIGNUP, CHROME_STORE } from './layout.mjs';
import { articleBySlug } from './help.mjs';
import { extensionMock, macMock, teamMock, mockShot } from './mocks.mjs';

const FEATURES = {
  'time-tracking': {
    title: 'Free time tracker for freelancers · Involets',
    description: 'Track hours with a one-click timer or type them in afterwards. See every day, week and month, mark time billable, and bill it on an invoice. Free.',
    h1: 'A time tracker that turns into invoices',
    lede: 'Start the timer when you begin and stop it when you finish. The hours wait under the right project until you bill them, and there’s nothing to set up first.',
    shot: ['timesheet', 'The Timesheet window showing a week, with the day grouped by project'],
    blocks: [
      ['timer', 'One timer, one click', 'Start it from the desk, the timer widget, your iPhone or the Chrome extension. Starting a new task stops the one that was running, so no hour is counted twice.'],
      ['play', 'Pick up where you were', 'Press play on an entry from today and it carries on. Press play on one from another day and a fresh entry starts today with the same description.'],
      ['pencil-line', 'Add time by hand', 'Forgot the timer? Type the length as 1:30, 1h 30m or 1.5, choose the date and project, and it’s filed as a finished entry.'],
      ['calendar-days', 'Day, week and month', 'The day view groups your time by project. The week is a grid with totals along both edges, and the month is a calendar of the days you worked.'],
      ['circle-dollar-sign', 'Billable or not', 'Each entry is billable or non-billable, and the day shows both. Choose in Settings which one new entries start as.'],
      ['clock-arrow-up', 'Rounding, if you want it', 'Turn on rounding and the desk timer rounds to 15 minutes when it stops. Time you type yourself is never rounded.'],
    ],
    detail: [
      ['Time stays on the day you did the work', 'Every entry has a date. Add Tuesday\'s hours on Thursday and they stay on Tuesday: in the timesheet, in the week\'s totals and on the invoice line.'],
      ['Built around hourly billing', 'The timer tracks against hourly projects, because those are the ones billed by the hour. A fixed-price project is invoiced by amount, so it stays out of the timer\'s list and never collects hours it can’t bill.'],
      ['Always in view', 'The timer widget sits on the desk with the running clock and a stop button. The Overview shows today and this week, and how this week compares with the last one up to the same day. In Chrome the toolbar icon shows the running time, on a Mac the menu bar does, and on an iPhone the lock screen does.'],
    ],
    help: ['start-and-stop-the-timer', 'add-time-by-hand', 'edit-or-delete-time', 'billable-time-and-rounding', 'timesheet-views'],
    faq: [
      { q: 'Can I run two timers at once?', a: '<p>No. One timer runs at a time across your account. Starting a new one stops the old one and keeps its time.</p>' },
      { q: 'What if I forget to start the timer?', a: '<p>Add the time afterwards. Open <span class="ui">Add time</span>, type how long you worked, pick the date and the project, and the entry is filed as if you had timed it.</p>' },
      { q: 'Can I track time without opening the desk?', a: '<p>Yes. The <a href="/ios">iPhone and iPad app</a> runs the same timer in your pocket, the <a href="/extension">Chrome extension</a> from your toolbar, and the <a href="/mac">Mac app</a> from your menu bar.</p>' },
    ],
  },

  invoicing: {
    title: 'Free invoice software for freelancers · Involets',
    description: 'Free invoice software: make invoices from tracked hours or a fixed price, add your tax and download a branded PDF. Numbering, due dates and overdue handled.',
    h1: 'Free invoicing for freelancers, made from the hours you tracked',
    lede: 'Pick a project, tick the hours you want to bill and review. Involets numbers the invoice, dates it, works out the tax and gives you a PDF to send.',
    shot: ['invoices', 'The Invoices window with outstanding, overdue and paid totals and a list of invoices'],
    blocks: [
      ['list-checks', 'Lines from tracked time', 'Each billable entry you tick becomes one line: what you did, the date, the hours and the amount at the project\'s rate.'],
      ['circle-dollar-sign', 'Fixed prices, in parts', 'On a fixed-price project, type an amount or press Bill the rest or Half. Involets won’t let you bill more than is left.'],
      ['repeat', 'Recurring invoices', 'Set the amount for a retainer or a maintenance plan and how often to bill it: weekly, monthly or every few days. Each invoice is drafted for you to review and send.'],
      ['percent', 'Your tax', 'Name it VAT, GST or sales tax, set the rate once in Settings, and add it to an invoice with one switch.'],
      ['hash', 'Numbers that never repeat', 'Your own prefix and a running number. A number is never used twice, even after an invoice is deleted.'],
      ['calendar-clock', 'Due dates and overdue', 'Your payment terms (on receipt, 14 days or 30 days) set the due date. When a sent invoice passes it, it shows as overdue, with the number of days late.'],
      ['file-down', 'A PDF with your brand', 'A vector PDF with the fonts built in, your logo, your ink color and your choice of 15 typefaces.'],
      ['landmark', 'How to pay you', 'Bank transfer, PayPal, Wise, Stripe, Payoneer or your own instructions, printed near the bottom of every invoice.'],
      ['undo-2', 'Every step can be undone', 'Unmark an invoice as sent, mark a paid one unpaid, or roll it back so its hours can be billed again.'],
    ],
    detail: [
      ['Draft, sent, paid', 'An invoice starts as a draft. Mark it sent when it goes out, and paid when the money arrives. In between, Involets watches the due date and moves it to overdue on its own, so the Invoices window always shows what’s outstanding, what’s late and what you’ve been paid.'],
      ['You send it, in your own words', 'Involets doesn’t email invoices and never handles money. Download the PDF, send it the way you already write to that client, and mark it sent. The money goes straight from your client to you.'],
      ['Roll back or delete', 'Rolling back undoes the billing: the hours go back to unbilled and a fixed-price project gets its value back, ready to invoice again. Deleting removes only the document. Both go to the Trash, and both can be put back.'],
    ],
    help: ['create-an-invoice', 'recurring-invoices', 'invoice-numbers-and-due-dates', 'send-an-invoice-and-get-paid', 'roll-back-an-invoice', 'payment-details', 'brand-your-invoices'],
    faq: [
      { q: 'Does Involets send the invoice to my client?', a: '<p>No. You download the PDF and send it yourself, then mark the invoice as sent. That way it comes from your address, in your words.</p>' },
      { q: 'Can Involets make recurring invoices?', a: '<p>Yes. Make a recurring project with an amount and a schedule, weekly, monthly or every few days, and Involets drafts each invoice on the first day of its period. It stays a draft until you review it and send it yourself, and you’re told by email and on the desk when one is ready.</p>' },
      { q: 'Can one invoice cover several projects?', a: '<p>No. An invoice bills one project, so your client can see exactly what it is for. Make one invoice per project.</p>' },
      { q: 'Can I put my logo on invoices?', a: '<p>Yes. The Brand app takes a PNG, JPEG, SVG or WebP logo up to 500 KB, an ink color and a heading and body typeface, and shows a live preview of the invoice as you change them.</p>' },
    ],
  },

  'clients-and-projects': {
    title: 'Client and project tracking for freelancers · Involets',
    description: 'Every client and project in one place: hourly rates or fixed prices, billed and unbilled, archive and trash. Free project tracking for freelancers.',
    h1: 'Clients and projects, with the money attached',
    lede: 'Each project knows its client, how it bills and how much of it you’ve invoiced, and each client holds the details an invoice needs.',
    shot: ['projects', 'The Projects window with folders grouped by client'],
    blocks: [
      ['clock', 'Hourly projects', 'Set a rate. Tracked billable time is worth that rate, and the project shows how much of it is still unbilled.'],
      ['circle-dollar-sign', 'Fixed-price projects', 'Set a total value and invoice it in as many parts as you like. The project shows what’s left to bill.'],
      ['folder-open', 'Folders in twenty colors', 'See projects as folders or as a table, grouped by client, and filter them by unbilled, partly billed or fully billed.'],
      ['building-2', 'Client details', 'A contact person, an email address and a billing address, kept with the client and used on its invoices.'],
      ['archive', 'Archive', 'Move finished projects out of the way. Their time and invoices stay with them, and you can restore them whenever you like.'],
      ['trash-2', 'A Trash that gives things back', 'A deleted project takes its time and invoices with it to the Trash. Put it back and everything returns together.'],
    ],
    detail: [
      ['One page per project', 'Open a project and its window has three tabs: the time tracked on it, its invoices and its details. A card at the top shows what’s unbilled on an hourly project, or what remains on a fixed-price one, with a button to create the invoice.'],
      ['Duplicate the ones you repeat', 'Doing the same kind of job for a new client? Duplicate a project and change what differs, instead of setting it up again.'],
    ],
    shot2: ['clients', 'The Clients window listing clients with their projects and amounts'],
    help: ['create-a-project', 'add-a-client', 'archive-delete-and-restore'],
    faq: [
      { q: 'Does a project need a client?', a: '<p>Not to track time. You need one before you invoice, because an invoice is addressed to the project\'s client.</p>' },
      { q: 'What happens to time when I delete a project?', a: '<p>It goes to the Trash with the project and its invoices, and leaves your figures until you put it back. Nothing is lost unless you delete it forever from the Trash.</p>' },
    ],
  },

  reports: {
    title: 'Freelance income and time reports · Involets',
    description: 'See what you billed, what is unbilled, the hours you tracked and your effective hourly rate, for any dates. Free income and time reports.',
    h1: 'Income and time reports: what you earned and where the hours went',
    lede: 'Reports puts the business on one screen: what you billed, what is still waiting to be billed, the hours behind it and what each hour earned you.',
    shot: ['reports', 'The Reports window showing billed, unbilled, tracked time and effective rate'],
    blocks: [
      ['calendar-range', 'Any range', 'The last 30 days, six months, a year, or dates you pick.'],
      ['receipt', 'Billed', 'What you invoiced in the range. Drafts are left out until they go out.'],
      ['hourglass', 'Unbilled', 'Work you’ve done but haven’t invoiced yet.'],
      ['clock', 'Tracked', 'Every hour you tracked, across all projects.'],
      ['trending-up', 'Effective rate', 'What you billed for each hour you tracked, with the hours no client paid for counted in.'],
      ['table', 'By project', 'A table of every project with its client, status, tracked time, billed and unbilled.'],
    ],
    detail: [
      ['Billed, month by month', 'A chart shows billing month by month across the range. Unbilled hourly time is placed on the day it was tracked, so a busy month shows up as busy even before it’s invoiced.'],
      ['The overview, every morning', 'The Overview window answers the daily questions: time tracked today and this week, how much is ready to invoice, what is outstanding and which invoices need attention.'],
    ],
    shot2: ['overview', 'The Overview window with today, this week, unbilled and outstanding'],
    help: ['reports-explained', 'export-your-data'],
    faq: [
      { q: 'Can I get the numbers into a spreadsheet?', a: '<p>Yes. Settings, then Account, then Export downloads your time entries, invoices, projects and clients as CSV files.</p>' },
    ],
  },

  desktop: {
    title: 'A desktop for your freelance business · Involets',
    description: 'Involets is drawn as a desktop: windows you drag and keep side by side, a dock, widgets and ⌘K search. Time tracking and invoicing in your browser.',
    h1: 'Your business, laid out like a desktop',
    lede: 'Involets has windows, a dock and widgets, and works the way your computer already does. Open the timesheet beside an invoice and leave them there. The desk remembers where you put things.',
    shot: ['desk', 'The Involets desk with widgets, a window and the dock'],
    blocks: [
      ['app-window', 'Windows', 'Every app and every record opens in a window you can drag, resize and maximise. Open two invoices side by side.'],
      ['panel-bottom', 'A dock', 'The six core apps live in the dock with the ones you install. Drag tiles to reorder them.'],
      ['layout-grid', 'Widgets', 'Keep a timer, today\'s total and what’s unbilled on the desk. Apps from the App Store bring widgets of their own.'],
      ['search', 'Search everything', 'Press ⌘K to find a project, a client, an invoice or an app and open it.'],
      ['image', 'A meadow under a wide sky', 'The desk sits on a photograph of rolling hills, with the sky left clear where your windows go.'],
      ['keyboard', 'Shortcuts', 'Press ? for the list: search, close, reset a window\'s size, open a project in a new window.'],
    ],
    detail: [
      ['Why a desktop', 'A freelancer\'s day moves between a timer, a client\'s details and an invoice. Windows let all three stay open at once, where pages would make you pick one. Folders for your projects can sit on the desk itself, and a right-click on the desk opens its own menu.'],
      ['On your phone', 'A phone has no room for windows, so in a phone’s browser the same account opens as a home screen of tiles: time, projects, clients, invoices and reports, one tap away. On an iPhone or iPad, the <a href="/ios">Involets app</a> does the same natively.'],
    ],
    help: ['find-your-way-around-the-desk', 'install-apps'],
    faq: [
      { q: 'Does it need installing?', a: '<p>No. Involets runs in your browser. If you’d like it in your dock, Chrome and Edge can install it as an app from the address bar.</p>' },
    ],
  },

  'app-store': {
    title: 'Free add-on apps for freelancers · Involets App Store',
    description: 'Thirty apps for the Involets desk, all included: expenses, rate calculator, mileage log, payment reminders, tax set-aside, focus timer and more.',
    h1: 'Thirty small apps for freelancers and small companies',
    lede: 'The core of Involets stays small. The App Store holds the rest. Install the ones you’d use and leave the others on the shelf. Every app is included, in Personal and in Company.',
    shot: ['appstore', 'The App Store window with featured apps'],
    catalog: [
      ['Finance', [
        ['Expense Tracker', 'Every cost, in one column'], ['Rate Calculator', 'What you should be charging'], ['Client Revenue Ranking', 'Who actually pays the bills'],
        ['Mileage Log', 'Every journey, priced'], ['Tax Set-aside', 'Put it by as it lands'], ['Late Fee Calculator', 'What the delay is costing'],
        ['Income Goal', 'A target, and what is left of it'], ['Tax Calculator', 'A rough number to plan with'],
      ]],
      ['Clients', [
        ['Client Directory', 'Everyone you work with'], ['Payment Reminders', 'Chasing, worded for you'], ['Time Zone Converter', 'What time is it for them'],
        ['Currency Converter', 'What it comes to over there'],
      ]],
      ['Time', [
        ['Focus Timer', 'One stretch at a time'], ['Desktop Clock', 'Three ways to tell the time'], ['Stopwatch', 'Start, lap, reset'], ['World Clock', 'Everywhere you work, now'],
      ]],
      ['Productivity', [
        ['Calendar', 'A month, and what is on it'], ['Sticky Notes', 'Paper squares for the desk'], ['Notes', 'Somewhere to write properly'],
        ['Reminder', 'Small things, at the right time'], ['Checklist', 'The same five things, every time'],
      ]],
      ['Projects', [['Project Estimator', 'Price a project before you quote it']]],
      ['Utilities', [['Calculator', 'Sums, with a tape'], ['Bookmarks', 'The pages you keep going back to'], ['Unit Converter', 'Six kinds, one box'], ['Weather', 'Whether to leave the desk']]],
      ['Fun and games', [['Quotes', 'One line, once a day'], ['Terminal', 'Your invoices, on a command line'], ['Solitaire', 'Klondike, one card turned'], ['Minesweeper', 'Ten mines, nine by nine']]],
    ],
    detail: [
      ['Installed in a click, removed in one', 'Open the App Store from the dock, pick an app and install it. It lands in the dock and opens in a window like the core apps. Uninstall it the same way when you’re done with it.'],
      ['Widgets come with them', 'Many apps bring a widget for the desk: the month\'s expenses, the next reminder, a world clock, a game of Solitaire for the end of the day.'],
    ],
    help: ['install-apps'],
    faq: [
      { q: 'Do the apps cost anything?', a: '<p>No. Every app in the store is included in Personal and in Company.</p>' },
      { q: 'Can I install apps on my phone?', a: '<p>Yes, in your phone’s browser. Open the App Store from the home screen, and an app you install joins the home screen. The iPhone and iPad app keeps to the core eight apps, so add-ons stay on the desk.</p>' },
    ],
  },

  companies: {
    title: 'Company time tracking and invoicing for small businesses · Involets',
    description: 'A shared space for up to 30 people to track time, run projects and invoice together, with the company\'s own details, branding and payment methods on every invoice. $6 a month, not per person.',
    h1: 'Companies: one desk for everyone you work with',
    lede: 'A company is a shared space for its clients, projects, time and invoices, with its own details on every invoice. Everyone in it works from the same record, every project has an owner, and $6 a month covers up to 30 people.',
    art: 'team',
    blocks: [
      ['users', 'A shared space', 'The company\'s clients, projects, time entries and invoices live in their own space. Everyone in the company sees the same work, live.'],
      ['building-2', 'Its own details', 'Name, picture, address, contact person, email, phone, website, tax ID and registration number, printed on the company\'s invoices. The owner and admins edit them in Settings, Company.'],
      ['palette', 'Its own invoices', 'Each company has its own invoice branding, payment methods, numbering and defaults, kept apart from your personal ones.'],
      ['user-plus', 'Invite by email', 'Type an address and Involets sends the invitation. People join free with their own account, and the company shows up at the top of their desk.'],
      ['crown', 'An owner on every project', 'Pick the member a project belongs to when you make it, and change it whenever you need to. Everyone can still track time on it.'],
      ['clock', 'Who tracked what', 'Every entry in the company\'s timesheet carries the face of the person who tracked it, so you can read a week\'s hours at a glance.'],
      ['file-text', 'Invoices from everyone\'s time', 'Make an invoice from the company\'s tracked hours, on its own letterhead and numbering, and download the PDF.'],
      ['shield-check', 'Owner, admin and member', 'The owner starts the company and decides who are admins. The owner and admins edit its details and invite and remove people. Members do the work and see the details read-only.'],
    ],
    detail: [
      ['Your own space stays yours', 'Joining a company doesn’t touch your personal space. The two sit side by side, and you switch between them from the top of the desk. Nobody in a company sees your personal work, and nothing moves between them unless you put it there.'],
      ['Run more than one company', 'One Company plan covers every company you start, each with its own people, details and invoices. Switch between them, and your personal space, from the menu bar.'],
      ['One price, not per seat', 'The Company plan is $6 a month, or $60 a year. A company of two or of thirty pays the same, and the people you invite join free.'],
      ['If the plan ends, nothing is lost', 'Cancel and your companies stay open until the end of the period paid for. Then their spaces become read-only: everything in them can still be read and exported, and they open again when the plan is renewed.'],
    ],
    help: ['plans-and-pricing', 'start-a-company', 'company-details', 'invite-people-to-your-company', 'company-roles', 'switch-between-spaces'],
    faq: [
      { q: 'Is it priced per person?', a: '<p>No. $6 a month or $60 a year covers everyone, up to 30 people in each company. The people you invite join free.</p>' },
      { q: 'Can people in my company see my personal projects?', a: '<p>No. Your personal space is yours alone. A company only sees what’s in the company\'s space.</p>' },
      { q: 'Can I be in more than one company?', a: '<p>Yes. You can be a member of every company that invites you, and with the Company plan you can run more than one of your own. One plan covers every company you run.</p>' },
      { q: 'Where do I change the plan?', a: '<p>In your personal space, under Settings, Plan. A company\'s own settings are about the company: its details, branding, people and invitations.</p>' },
      { q: 'Does the Chrome extension track a company\'s time?', a: '<p>Yes. The extension, the Mac app and the iPhone and iPad app have the same switcher as the desk: choose a company and the timer tracks against its projects, or Personal for your own.</p>' },
      { q: 'What happens to my work if I leave a company?', a: '<p>What you tracked and wrote in the company\'s space stays with the company. Your personal space isn’t affected.</p>' },
    ],
  },

  security: {
    title: 'Security and privacy · Involets',
    description: 'Two-factor sign-in with recovery codes, every signed-in device listed, verified email changes and CSV export. How Involets protects your data.',
    h1: 'Security you can see and switch on',
    lede: 'Your account holds your clients, your rates and what you earn. You can protect it with two-factor sign-in, and see every device that’s signed in to it.',
    blocks: [
      ['key-round', 'Two-factor sign-in', 'Scan a QR code with any authenticator app, or type the setup key. You get ten single-use recovery codes to download and keep.'],
      ['map-pin', 'Unusual sign-ins', 'With two-factor on, Involets asks for a code when a device hasn’t passed one in 30 days, or when you sign in from a country it hasn’t seen in 90.'],
      ['monitor-smartphone', 'Every device, listed', 'Settings lists each browser and app you’re signed in on, and where it is. Sign one out, or all of them except this one.'],
      ['mail-check', 'Confirmed by code', 'A new account is confirmed with an eight-digit code. A new email address must be confirmed from that address before anything changes.'],
      ['lock', 'Password changes', 'Passwords are at least eight characters. On an account with two-factor, changing the password or email needs a session that has passed a code.'],
      ['download', 'Your data, any time', 'Export your time entries, invoices, projects and clients as CSV from Settings, whenever you like.'],
    ],
    detail: [
      ['No advertising, nothing sold', 'Involets shows no ads and doesn’t sell your data. The <a href="/privacy">privacy policy</a> says what is stored and why.'],
      ['You hear about changes', 'Turning two-factor on or off sends an email to your address, so you’ll notice a change you didn’t make.'],
      ['Signed in for as long as you use it', 'A sign-in lasts up to a year and ends after 90 days without use, so the desk, the extension and your phone don’t ask for your password every week.'],
    ],
    help: ['turn-on-two-factor', 'devices-and-signing-out', 'change-your-email-or-password', 'export-your-data', 'delete-your-account', 'reset-your-password'],
    faq: [
      { q: 'What if I lose my phone?', a: '<p>Sign in with one of your ten recovery codes instead of a code from the app. Each works once. Make a new set in Settings once you’re back in.</p>' },
      { q: 'Does Involets ask for a code every time I sign in?', a: '<p>No. With two-factor on, it asks when a device hasn’t passed a code in 30 days or the sign-in comes from a new country, and when you change your password or email.</p>' },
    ],
  },
};

function featurePage(slug) {
  const nav = FEATURE_NAV.find((f) => f.slug === slug);
  const f = FEATURES[slug];
  const route = '/features/' + slug;
  const trail = [['/', 'Home'], ['/features', 'Features'], [route, nav.name]];
  const helpCards = f.help.map((s) => articleBySlug(s)).filter(Boolean);
  const others = FEATURE_NAV.filter((o) => o.slug !== slug).slice(0, 3);

  const blocks = !f.blocks ? '' : `
<section class="section-tight">
  <div class="wrap">
    <div class="cards${f.blocks.length === 4 || f.blocks.length === 8 ? ' four' : ''}">
      ${f.blocks.map(([ic, h, p], i) => `<div class="card"><span class="icon-tile tint-${['sage', 'peach', 'sky', 'lavender', 'butter', 'coral', 'cream', 'sage'][i % 8]}">${icon(ic)}</span><h2 class="card-h">${esc(h)}</h2><p>${esc(p)}</p></div>`).join('\n      ')}
    </div>
  </div>
</section>`;

  const catalog = f.catalog ? `
<section class="section-tight">
  <div class="wrap">
    <div class="section-head"><h2 class="h3">Every app in the store</h2></div>
    <div class="cards">
      ${f.catalog.map(([cat, apps]) => `<div class="card topic"><h2>${esc(cat)}</h2><ul>${apps.map(([n, t]) => `<li><span style="display:block;padding:10px 0;border-top:1px solid var(--border-hairline);font-size:var(--fs-body-md)"><b style="color:var(--text-title);font-weight:var(--fw-semibold)">${esc(n)}</b><br><span class="muted small">${esc(t)}</span></span></li>`).join('')}</ul></div>`).join('\n      ')}
    </div>
  </div>
</section>` : '';

  /* Time tracking reaches past the browser tab: the extension and the Mac
     app run the same timer as the desk. */
  const beyond = slug !== 'time-tracking' ? '' : `
<section class="section-tight" id="mac">
  <div class="wrap">
    <div class="section-head"><h2 class="h3">The same timer on your iPhone, in Chrome and on your Mac</h2><p class="muted" style="margin-top:var(--space-2)">On an iPhone or iPad it runs in the <a href="/ios">Involets app</a>, and shows on your lock screen while it runs.</p></div>
    <div class="duo">
      <div class="tint-butter grain">
        <h3 class="h3">In your toolbar</h3>
        <p>Start, stop and add time from any tab. The icon shows the running time, and <kbd class="kbd">Alt</kbd> + <kbd class="kbd">Shift</kbd> + <kbd class="kbd">T</kbd> toggles the timer. It works in Chrome, Edge and Brave.</p>
        ${extensionMock()}
        <div class="btn-row"><a class="btn btn-paper" href="${CHROME_STORE}">Add to Chrome ${arrow()}</a></div>
      </div>
      <div class="tint-lavender grain">
        <h3 class="h3">In your menu bar</h3>
        <p>The running time sits next to your clock. Click it for the week, start or stop, and add time. Right-click lists today's projects. It connects from your desk with one click, no password.</p>
        ${macMock()}
        <div class="btn-row"><a class="btn btn-paper" href="/mac">Get the Mac app ${arrow()}</a></div>
      </div>
    </div>
  </div>
</section>`;

  const detail = `
<section class="section-tight">
  <div class="wrap">
    <div class="feature" style="align-items:start">
      <div class="prose">
        ${f.detail.map(([h, p]) => `<h2>${esc(h)}</h2>\n        <p>${p.includes('<a ') ? p : esc(p)}</p>`).join('\n        ')}
      </div>
      <div>${f.shot2 ? `<div class="feature-art tint-${nav.tint} grain">${mockShot(f.shot2[0], f.shot2[1], 560)}</div>` : `
        <div class="card" style="padding:var(--space-7)">
          <span class="eyebrow">In the help center</span>
          <ul class="topic" style="list-style:none;margin-top:var(--space-4)">${helpCards.map((a) => `<li><a href="/help/${a.slug}" style="display:flex;justify-content:space-between;gap:12px;padding:11px 0;border-top:1px solid var(--border-hairline);color:var(--text-body)">${esc(a.title)} ${icon('chevron-right', 'style="width:15px;height:15px;flex:0 0 auto;color:var(--text-faint)"')}</a></li>`).join('')}</ul>
        </div>`}</div>
    </div>
  </div>
</section>`;

  const help = f.shot2 ? `
<section class="section-tight">
  <div class="wrap">
    <div class="section-head"><h2 class="h3">How to do it</h2></div>
    <div class="cards">
      ${helpCards.map((a) => `<a class="card" href="/help/${a.slug}"><h3 style="margin-top:8px">${esc(a.title)}</h3><p>${esc(a.summary)}</p><span class="go">Read it ${arrow()}</span></a>`).join('\n      ')}
    </div>
  </div>
</section>` : '';

  const body = `
<header class="page-head">
  <div class="wrap">
    ${crumbs(trail)}
    <div style="max-width:52rem">
      <span class="eyebrow eyebrow-accent" style="margin-top:var(--space-6)">${icon(nav.icon, 'style="width:14px;height:14px"')} ${esc(nav.name)}</span>
      <h1 class="display">${esc(f.h1)}</h1>
      <p class="lede">${esc(f.lede)}</p>
      <div class="btn-row">
        <a class="btn btn-primary btn-lg" href="${SIGNUP}" data-auth="signup">Start free ${arrow()}</a>
        <a class="btn btn-paper btn-lg" href="/#demo">Try the live desk</a>
      </div>
    </div>
    ${f.shot ? `<div class="hero-shot tint-${nav.tint} grain">${mockShot(f.shot[0], f.shot[1])}</div>` : ''}
    ${f.art === 'team' ? `<div class="hero-shot tint-${nav.tint} grain team-hero">${teamMock()}</div>` : ''}
  </div>
</header>
${blocks}
${beyond}
${catalog}
${detail}
${help}
<section class="section-tight">
  <div class="wrap">
    <div class="section-head center"><h2 class="h3">About ${esc(nav.name.toLowerCase())}</h2></div>
    ${faq(f.faq)}
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head"><h2 class="h3">More of Involets</h2></div>
    <div class="cards">
      ${others.map((o) => `<a class="card" href="/features/${o.slug}"><span class="icon-tile tint-${o.tint}">${icon(o.icon)}</span><h3>${esc(o.name)}</h3><p>${esc(o.blurb)}</p><span class="go">See ${esc(o.name.toLowerCase())} ${arrow()}</span></a>`).join('\n      ')}
    </div>
  </div>
</section>
${closing()}`;

  return {
    route,
    file: 'features/' + slug + '.html',
    html: page({ route, title: f.title, description: f.description, ld: [crumbsLd(trail), faqLd(f.faq)], body }),
  };
}

/* Everything, in one list: the page a comparison shopper reads top to bottom. */
const EVERYTHING = [
  ['time-tracking', ['One-click timer, one running at a time', 'Resume an entry, or start it fresh today', 'Add time by hand as 1:30, 1h 30m or 1.5', 'Day, week and month timesheet views', 'Filter the timesheet by project', 'Billable and non-billable time', 'Optional rounding to 15 minutes', 'Timer widget on the desk', 'iPhone and iPad app, with the timer on the lock screen', 'Chrome extension timer', 'Mac menu bar app']],
  ['invoicing', ['Invoices from tracked entries, one line each', 'Fixed-price invoices in parts', 'Your tax name and rate', 'Your own number prefix, never reused', 'Payment terms and due dates', 'Overdue invoices flagged by themselves', 'Draft, sent and paid, each undoable', 'Roll back an invoice to unbill its hours', 'Vector PDF with your logo and typefaces', 'Six kinds of payment instructions']],
  ['clients-and-projects', ['Hourly and fixed-price projects', 'Billed, unbilled and remaining on every project', 'Twenty folder colors', 'Grid or table, grouped by client', 'Client contact, email and billing address', 'Archive and restore', 'Duplicate a project', 'Trash with put back']],
  ['reports', ['Billed, unbilled, tracked and effective rate', '30 days, 6 months, a year or custom dates', 'Billing by month', 'A table of every project', 'Overview of today, this week and what is outstanding']],
  ['companies', ['A shared space for up to 30 people', 'More than one company on one plan', 'Invite by email; joining is free', 'Owner, admin and member roles', 'An owner on every project', 'Who tracked which time', 'The company\'s own details on its invoices', 'Its own branding, payment methods and numbering', 'Your personal space kept separate', 'One price: $6 a month or $60 a year']],
  ['desktop', ['Draggable, resizable windows', 'A dock you can reorder', 'Widgets', '⌘K search', 'A photo wallpaper', 'Sixteen avatars, or your photo', 'Keyboard shortcuts', 'A phone layout of tiles']],
  ['security', ['Two-factor sign-in with recovery codes', 'A code for unusual sign-ins', 'Signed-in devices, with sign out', 'Email changes confirmed by code', 'CSV export of your data', 'Delete your account from Settings', 'No advertising']],
];

function overview() {
  const route = '/features';
  const trail = [['/', 'Home'], [route, 'Features']];
  const body = `
<header class="page-head">
  <div class="wrap">
    ${crumbs(trail)}
    <div style="max-width:52rem">
      <span class="eyebrow" style="margin-top:var(--space-6)">Features</span>
      <h1 class="display">Everything a freelancer or a small company bills with</h1>
      <p class="lede">Track the time, keep the clients and projects straight, invoice them and see how it adds up. It’s all free for personal use, and the Company plan adds shared spaces for up to 30 people each.</p>
      <div class="btn-row">
        <a class="btn btn-primary btn-lg" href="${SIGNUP}" data-auth="signup">Start free ${arrow()}</a>
        <a class="btn btn-paper btn-lg" href="/#demo">Try the live desk</a>
      </div>
    </div>
  </div>
</header>
<section class="section-tight" style="padding-top:0">
  <div class="wrap">
    <div class="cards">
      ${FEATURE_NAV.map((o) => `<a class="card" href="/features/${o.slug}"><span class="icon-tile tint-${o.tint}">${icon(o.icon)}</span><h2 class="serif-title">${esc(o.name)}</h2><p>${esc(o.blurb)}.</p><span class="go">See ${esc(o.name.toLowerCase())} ${arrow()}</span></a>`).join('\n      ')}
      <a class="card" href="/ios"><span class="icon-tile tint-butter">${icon('smartphone')}</span><h2 class="serif-title">iPhone and iPad app</h2><p>The timer on your lock screen, and your invoices in your pocket.</p><span class="go">See the app ${arrow()}</span></a>
      <a class="card" href="/extension"><span class="icon-tile tint-coral">${icon('chrome')}</span><h2 class="serif-title">Chrome extension</h2><p>The timer in your toolbar, one click from any tab.</p><span class="go">Get the extension ${arrow()}</span></a>
      <a class="card" href="/mac"><span class="icon-tile tint-lavender">${icon('laptop')}</span><h2 class="serif-title">Mac app</h2><p>The timer in your menu bar, next to the clock.</p><span class="go">See the Mac app ${arrow()}</span></a>
      <a class="card" href="/pricing"><span class="icon-tile tint-sage">${icon('gift')}</span><h2 class="serif-title">Pricing</h2><p>Free for personal use. $6 a month for your company.</p><span class="go">See pricing ${arrow()}</span></a>
    </div>
  </div>
</section>
<section class="section paper-band">
  <div class="wrap">
    <div class="section-head center"><h2 class="h2">Everything in Involets</h2></div>
    <div class="cards">
      ${EVERYTHING.map(([slug, items]) => { const n = FEATURE_NAV.find((o) => o.slug === slug); return `<div class="card"><h3 style="display:flex;align-items:center;gap:10px"><span class="icon-tile tint-${n.tint}" style="width:34px;height:34px;margin:0;border-radius:10px">${icon(n.icon, 'style="width:17px;height:17px"')}</span><a href="/features/${slug}" style="color:var(--text-title)">${esc(n.name)}</a></h3><ul class="ticks" style="margin-top:var(--space-4)">${items.map((t) => `<li>${tick()}<span>${esc(t)}</span></li>`).join('')}</ul></div>`; }).join('\n      ')}
    </div>
  </div>
</section>
${closing()}`;
  return {
    route,
    file: 'features.html',
    html: page({
      route,
      title: 'Features: time tracking, invoicing and reports · Involets',
      description: 'Everything in Involets: a timer and timesheet, invoices from tracked hours, projects, reports, shared company spaces and two-factor sign-in.',
      ld: [crumbsLd(trail)],
      body,
    }),
  };
}

export function featurePages() {
  return [overview(), ...FEATURE_NAV.map((f) => featurePage(f.slug))];
}
