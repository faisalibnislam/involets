/* /compare/<product>: Involets beside the tools people weigh it against.
 *
 * Harvest first: it is the closest match (time tracking with invoicing, for
 * freelancers and small companies) and the one most often named. Each page is
 * written to be fair, because a comparison that hides the other side's
 * strengths is not believed: it says what the other product does that
 * Involets does not, and when to choose it.
 *
 * Every price here was read off the product's own pricing page on CHECKED,
 * and the page says so. When a price changes, change it here and the date
 * with it. Involets' side follows the rule every page on this site keeps:
 * only what the desk does today.
 */
import { page, icon, arrow, closing, faq, faqLd, crumbs, crumbsLd, esc, SIGNUP, PLANS, COMPARE_NAV } from './layout.mjs';

const T = PLANS.team;
/* When the first three were checked. A product checked later carries its
   own `checked` and `checkedIso`. */
const CHECKED = '3 October 2026';
const CHECKED_ISO = '2026-10-03';
const LATER = { checked: '27 October 2026', checkedIso: '2026-10-27' };

const yes = () => `<span class="cmp-yes">${icon('check')}<span class="sr-only">Yes</span></span>`;
const no = () => `<span class="cmp-no">${icon('minus')}<span class="sr-only">No</span></span>`;
const cell = (v) => (v === true ? yes() : v === false ? no() : `<span class="cmp-text">${esc(v)}</span>`);

/* What Involets is, once, for every table. */
const US = {
  free: 'Every feature, unlimited projects, clients and invoices',
  team: `$${T.month} a month or $${T.year} a year, up to ${T.max} people in each company`,
  apps: 'Web desk, iPhone and iPad, Mac menu bar, Chrome extension',
};

const PRODUCTS = {
  harvest: {
    name: 'Harvest',
    site: 'https://www.getharvest.com/pricing',
    title: 'Harvest alternative: one price for the whole company · Involets',
    description: `Involets vs Harvest: time tracking and invoicing for freelancers and small companies. It’s free for one person with no project limit, and $${T.month} a month for up to ${T.max} people.`,
    h1: 'A Harvest alternative with one price for the whole company',
    lede: `Harvest charges $9 a person each month and limits its free plan to two projects. Involets is free for one person with no limits, and $${T.month} a month for a whole company of up to ${T.max}. Here’s how the two compare, including what Harvest does that Involets doesn’t.`,
    cost: (n) => 9 * n,
    seatNote: 'Teams plan. Harvest also bills some invoices, projects, clients and tasks by usage.',
    rows: [
      ['Price', [
        ['Free plan', US.free, '1 person, 2 projects'],
        ['Price for several people', US.team, '$9 a person a month ($108 a year)'],
        ['Price grows with each person', false, true],
      ]],
      ['Tracking and billing', [
        ['Timer and timesheet', true, true],
        ['Hourly and fixed-price projects', true, true],
        ['Invoices from tracked time', true, true],
        ['Your logo and typefaces on invoices', true, 'Logo'],
        ['Emails invoices to clients', false, true],
        ['Takes card payments', false, 'Through Stripe'],
        ['Expense tracking on invoices', false, true],
        ['Profitability in reports', 'Effective hourly rate', 'Enterprise plan'],
      ]],
      ['Working together', [
        ['Shared space for several people', 'Companies', true],
        ['Roles', 'Owner, admin, member', true],
        ['Timesheet approvals', false, 'Enterprise plan'],
      ]],
      ['Where you use it', [
        ['Apps', US.apps, 'Web, Mac, Windows, iPhone, Android'],
        ['Browser extension', 'Chrome, Edge, Brave', 'Chrome, Firefox, Edge'],
        ['Integrations', false, 'Asana, Slack, QuickBooks, Xero and more'],
      ]],
      ['Your data', [
        ['CSV export', true, true],
        ['Two-factor sign-in', true, true],
      ]],
    ],
    ahead: [
      ['Sending and getting paid', 'Harvest emails an invoice to your client and can take the payment by card through Stripe. Involets makes the PDF; you send it from your own email and mark it paid when the money arrives.'],
      ['Android and Windows', 'Harvest has apps for Android and Windows as well as iPhone. Involets runs in the browser, on iPhone and iPad, in Chrome’s toolbar and in the Mac menu bar, but has no Android or Windows app yet.'],
      ['Integrations and expenses', 'Harvest connects to Asana, Slack, QuickBooks, Xero and others, and puts expenses on invoices. Involets has no integrations and keeps expenses in a separate app that doesn’t bill them.'],
    ],
    different: [
      ['One price, not one per person', `Ten people pay Harvest $90 a month; on Involets they pay $${T.month}. Adding a freelancer for a busy month costs nothing, and the people you invite join free.`],
      ['A free plan you can run a business on', 'Harvest’s free plan stops at two projects. Personal in Involets has no limit on projects, clients or invoices, and no feature is held back for the paid plan.'],
      ['Your real hourly rate, on every plan', 'Reports put what you billed beside the hours you worked, so you see your effective hourly rate on every plan. Harvest keeps profitability reporting for its Enterprise plan.'],
    ],
    choose: `Choose Harvest if you need invoices emailed and paid by card from inside the app, an Android or Windows app, or an integration with your accounting software. Choose Involets if you want the tracking and invoicing without a per-person bill, or a free plan without a project limit.`,
    faq: [
      { q: 'Is Involets a good alternative to Harvest?', a: `<p>For freelancers and small companies who track time and invoice from it, yes: the timer, timesheet, hourly and fixed-price projects, branded PDF invoices and reports are all there. It costs nothing for one person and $${T.month} a month for up to ${T.max}. If you rely on Harvest emailing invoices, taking card payments or its integrations, Involets doesn’t do those yet.</p>` },
      { q: 'How much would my company save?', a: `<p>Harvest’s Teams plan is $9 a person a month, so five people pay $45 and twenty pay $180. Involets is $${T.month} a month for the whole company at either size, or $${T.year} a year.</p>` },
      { q: 'Can I move my data from Harvest to Involets?', a: '<p>There’s no importer for Harvest’s time entries. Most people start Involets with their current clients and projects, and keep Harvest’s CSV export as the record of past work. Your Involets data exports as CSV whenever you want it.</p>' },
      { q: 'Does Involets send invoices and take payments like Harvest?', a: '<p>No. You download the PDF and send it yourself, and your invoice tells the client how to pay you: bank details, PayPal, Wise, or a Stripe or Payoneer link. The money goes straight to you. See <a href="/help/send-an-invoice-and-get-paid">Send an invoice and mark it paid</a>.</p>' },
      { q: 'Does Involets have a free plan like Harvest?', a: '<p>Yes, and with no project limit. Personal includes every feature, unlimited projects, clients and invoices, the iPhone, iPad, Mac and Chrome apps and all thirty App Store apps, and you don’t need a card.</p>' },
    ],
  },

  toggl: {
    name: 'Toggl Track',
    site: 'https://toggl.com/track/pricing/',
    title: 'Toggl Track alternative with invoicing included · Involets',
    description: `Involets vs Toggl Track: a timer that turns into branded PDF invoices, free for one person, and $${T.month} a month for up to ${T.max} people instead of a price per user.`,
    h1: 'A Toggl Track alternative with invoices built in',
    lede: `Toggl Track has one of the best timers there is, and charges from $9 a user each month for its paid plans. Involets has a timer too, makes invoices from it on the free plan, and costs $${T.month} a month for a whole company of up to ${T.max}.`,
    cost: (n) => 9 * n,
    seatNote: 'Starter plan. Premium is $16 a user a month.',
    rows: [
      ['Price', [
        ['Free plan', US.free, 'For a limited number of users'],
        ['Price for several people', US.team, 'From $9 a user a month'],
        ['Price grows with each person', false, true],
      ]],
      ['Tracking and billing', [
        ['Timer and timesheet', true, true],
        ['Invoices on the free plan', true, false],
        ['Billable rates', true, 'Paid plans'],
        ['Profitability in reports', 'Effective hourly rate', 'Premium plan'],
      ]],
      ['Where you use it', [
        ['Apps', US.apps, 'Web, desktop and phone apps'],
        ['Browser extension', 'Chrome, Edge, Brave', 'Works inside 100+ tools'],
        ['Integrations', false, true],
      ]],
    ],
    ahead: [
      ['Tracking everywhere', 'Toggl Track has desktop and phone apps and a browser extension that adds a timer inside many other tools, from project boards to email. Involets has the web desk, an iPhone and iPad app, a Mac menu bar app and a Chrome extension.'],
      ['Integrations and planning', 'Toggl connects to calendars and a long list of other tools, and adds planning features. Involets has none of those integrations.'],
    ],
    different: [
      ['Invoices without upgrading', 'In Involets the hours you track become invoice lines on the free plan, with your tax, terms and payment details, and a PDF with your logo. Toggl Track’s free plan doesn’t make invoices.'],
      ['One price for everyone', `Toggl’s paid plans are priced per user. Involets’ Company plan is $${T.month} a month for up to ${T.max} people, so ten people pay $${T.month}, not $90 or more.`],
    ],
    choose: 'Choose Toggl Track if the timer has to live inside your other tools, on Android, Windows or Linux. Choose Involets if you want the time and the invoice in one place on the free plan, and one price for your company.',
    faq: [
      { q: 'Is Involets a good Toggl Track alternative?', a: '<p>If you track time to bill it, yes. Involets keeps the timer simple and puts invoicing, clients, fixed-price projects and reports beside it, free for one person. If you mainly need a timer inside other tools, Toggl Track does more of that.</p>' },
      { q: 'Does Involets have a free plan with invoicing?', a: '<p>Yes. Personal is free and includes invoicing: branded PDF invoices made from your tracked hours, with your tax and payment details.</p>' },
      { q: 'Can I import my Toggl Track time?', a: '<p>Not yet. Start with your current clients and projects in Involets, and keep Toggl’s export for past work.</p>' },
    ],
  },

  clockify: {
    name: 'Clockify',
    site: 'https://clockify.me/pricing',
    title: 'Clockify alternative with free invoicing · Involets',
    description: `Involets vs Clockify: free time tracking with invoicing included, and $${T.month} a month for up to ${T.max} people instead of a price per seat for invoices.`,
    h1: 'A Clockify alternative with invoicing on the free plan',
    lede: `Clockify is generous with free tracking and puts invoicing on its Standard plan, priced per seat. Involets includes invoicing for free, and the Company plan is $${T.month} a month for up to ${T.max} people.`,
    cost: (n) => 6.99 * n,
    seatNote: 'Standard plan, the first with invoicing. $5.49 a seat billed yearly.',
    rows: [
      ['Price', [
        ['Free plan', US.free, 'Tracking for up to 5 users'],
        ['Invoicing', 'Free', 'Standard plan, $6.99 a seat a month'],
        ['Price grows with each person', false, true],
      ]],
      ['Tracking and billing', [
        ['Timer and timesheet', true, true],
        ['Invoices from tracked time', true, 'Standard plan'],
        ['Recurring invoices', true, 'Standard plan'],
        ['Expenses', 'Separate app', 'Pro plan'],
      ]],
      ['Where you use it', [
        ['Apps', US.apps, 'Web, desktop and phone apps'],
        ['Integrations', false, true],
      ]],
    ],
    ahead: [
      ['More apps, more features', 'Clockify has desktop and phone apps, an auto tracker, kiosks, GPS and scheduling on its higher plans. Involets is a smaller product: the desk, an iPhone and iPad app, a Mac menu bar app and a Chrome extension.'],
    ],
    different: [
      ['Invoicing without a per-seat plan', `Clockify’s invoicing starts on its Standard plan at $6.99 a seat a month. Involets includes invoicing for free, and a company of up to ${T.max} pays $${T.month} a month in all.`],
      ['Made for billing, not monitoring', 'Involets has no activity monitoring, screenshots or GPS. It’s a timer, a timesheet and the invoices that come from them, for people who bill their own time.'],
    ],
    choose: 'Choose Clockify if you need kiosks, GPS, scheduling or an Android app. Choose Involets if you want invoicing without paying for it per seat, in a tool built around billing your time.',
    faq: [
      { q: 'Is Involets a good Clockify alternative?', a: '<p>For freelancers and small companies who track time to invoice it, yes, and invoicing is included free. For workforce features like kiosks, GPS and scheduling, Clockify does more.</p>' },
      { q: 'How much does invoicing cost in Involets?', a: `<p>Nothing on Personal. On the Company plan it’s part of the $${T.month} a month for the whole company.</p>` },
      { q: 'Can I import from Clockify?', a: '<p>Not yet. Start with your current clients and projects, and keep Clockify’s export for past work.</p>' },
    ],
  },

  freshbooks: {
    ...LATER,
    name: 'FreshBooks',
    site: 'https://www.freshbooks.com/pricing',
    title: 'FreshBooks alternative with a free plan · Involets',
    description: `Involets vs FreshBooks: invoicing and time tracking free for one person, and $${T.month} a month for up to ${T.max} people instead of a plan plus $11 for each team member.`,
    h1: 'A FreshBooks alternative with a free plan',
    lede: `FreshBooks is full accounting software built around invoicing, from $23 a month plus $11 for each extra team member. Involets does the invoicing and time tracking for free, and $${T.month} a month covers a company of up to ${T.max}. Here’s how they compare, including the many things FreshBooks does that Involets doesn’t.`,
    cost: (n) => 23 + 11 * (n - 1),
    seatNote: 'Lite plan, $23 a month for up to 5 billable clients, plus $11 a month for each team member after the first. Plus is $43 and Premium $70.',
    rows: [
      ['Price', [
        ['Free plan', US.free, 'No, a 30-day trial'],
        ['Price for several people', US.team, '$23 to $70 a month, plus $11 for each team member'],
        ['Client limit', 'None', '5 on Lite, 50 on Plus'],
      ]],
      ['Tracking and billing', [
        ['Timer and timesheet', true, true],
        ['Invoices from tracked time', true, true],
        ['Fixed-price and recurring invoices', true, true],
        ['Emails invoices to clients', false, true],
        ['Takes card and bank payments', false, true],
        ['Estimates and proposals', false, true],
        ['Expenses and receipts', 'Separate app', true],
        ['Accounting and tax reports', false, true],
      ]],
      ['Where you use it', [
        ['Apps', US.apps, 'Web, iPhone, Android'],
        ['Integrations', false, 'A large app marketplace'],
      ]],
      ['Your data', [
        ['CSV export', true, true],
        ['Two-factor sign-in', true, true],
      ]],
    ],
    ahead: [
      ['Getting paid from the invoice', 'FreshBooks emails the invoice, sends reminders and takes card and bank payments from it. Involets makes the PDF; you send it from your own email and mark it paid when the money arrives.'],
      ['Accounting', 'FreshBooks does double-entry accounting, expenses with receipts, mileage, profit and loss and tax reports, and has an accountant view. Involets isn’t accounting software. It tracks time and makes invoices.'],
      ['Estimates, proposals and Android', 'FreshBooks sends estimates and proposals that become invoices, and has an Android app as well as iPhone. Involets has neither estimates nor an Android app, though its desk works in any phone’s browser.'],
    ],
    different: [
      ['Free for one person, with no client limit', 'FreshBooks has no free plan, and its Lite plan bills up to 5 clients. Personal in Involets is free, with no limit on clients, projects or invoices.'],
      ['One price for a whole company', `Five people on FreshBooks Lite pay $67 a month; on Involets they pay $${T.month}. The people you invite to an Involets company join free.`],
      ['Time tracking first', 'Involets is built around the timer, with an iPhone and iPad app, a Chrome extension, a Mac menu bar app, a timesheet by day, week and month, and reports that show your effective hourly rate.'],
    ],
    choose: 'Choose FreshBooks if you want invoicing, payments, expenses and accounting in one paid product, with an accountant working in it too. Choose Involets if you mainly bill your time and want that free, or one small price for a company.',
    faq: [
      { q: 'Is Involets a good FreshBooks alternative?', a: `<p>If what you need is time tracking and invoices made from it, yes, and it’s free for one person. If you rely on FreshBooks for payments, expenses or accounting, Involets doesn’t replace those.</p>` },
      { q: 'Does Involets have a free plan, unlike FreshBooks?', a: '<p>Yes. Personal is free with every feature and unlimited clients, projects and invoices, and you don’t need a card.</p>' },
      { q: 'Can I move my clients from FreshBooks?', a: '<p>There’s no importer. Add your current clients and projects in Involets and keep FreshBooks’ export as the record of past invoices.</p>' },
      { q: 'Does Involets do accounting like FreshBooks?', a: '<p>No. It tracks time, makes invoices and reports what you billed and earned per hour. Keep your accounting in a separate tool, or with your accountant.</p>' },
    ],
  },

  wave: {
    ...LATER,
    name: 'Wave',
    site: 'https://www.waveapps.com/pricing',
    title: 'Wave alternative with time tracking built in · Involets',
    description: 'Involets vs Wave: both are free for invoicing. Involets adds a timer, a timesheet and invoices made from tracked hours; Wave adds accounting and online payments.',
    h1: 'A Wave alternative for people who bill their time',
    lede: 'Wave is free invoicing and accounting for small businesses, with no time tracking. Involets is free invoicing with a time tracker at its center: the hours you track become the lines on your invoice. Both are good, and which one suits you depends on how you bill.',
    priceText: 'Wave’s Starter plan is free. Pro is $19 a month, or $190 a year, and card payments cost 2.9% plus 60 cents each (3.4% for Amex). Involets is free for one person, and $6 a month for a company of up to 30.',
    rows: [
      ['Price', [
        ['Free plan', US.free, 'Invoicing and bookkeeping'],
        ['Paid plan', US.team, '$19 a month (Pro)'],
      ]],
      ['Tracking and billing', [
        ['Timer and timesheet', true, false],
        ['Invoices from tracked time', true, false],
        ['Hourly and fixed-price projects', true, false],
        ['Recurring invoices', true, true],
        ['Emails invoices to clients', false, true],
        ['Takes card and bank payments', false, 'With a fee per payment'],
        ['Bookkeeping and accounting', false, true],
        ['Effective hourly rate in reports', true, false],
      ]],
      ['Working together', [
        ['Shared space for several people', 'Companies', false],
      ]],
      ['Where you use it', [
        ['Apps', US.apps, 'Web, iPhone, Android'],
      ]],
    ],
    ahead: [
      ['Accounting', 'Wave keeps your books: income, expenses, receipts and the reports your accountant asks for. Involets isn’t accounting software.'],
      ['Payments from the invoice', 'Wave emails invoices and can take card and bank payments from them, for a fee on each. Involets makes a PDF that tells the client how to pay you, and the money goes straight to you.'],
    ],
    different: [
      ['Time tracking at the center', 'Involets has a timer, a timesheet, an iPhone and iPad app, a Chrome extension and a Mac menu bar app, and the hours you track become invoice lines. Wave doesn’t track time.'],
      ['Projects that know what’s left', 'Hourly and fixed-price projects show what is billed, unbilled and left, and Reports show your effective hourly rate. Wave invoices are made from products and services instead.'],
      ['A company space', `On the Company plan up to ${T.max} people track time and invoice in one shared space for $${T.month} a month.`],
    ],
    choose: 'Choose Wave if you sell products or fixed services and want free invoicing with bookkeeping and online payments. Choose Involets if you bill your time, by the hour or by the project, and want the tracking and the invoice in one place.',
    faq: [
      { q: 'Is Involets a good Wave alternative?', a: '<p>For freelancers and consultants who bill their time, yes: it’s free like Wave and adds a timer, timesheets and invoices made from tracked hours. For bookkeeping and online payments, Wave does more.</p>' },
      { q: 'Does Wave have time tracking?', a: '<p>Wave doesn’t include a time tracker. Involets does, on the free plan, along with an iPhone and iPad app, a Chrome extension and a Mac menu bar app.</p>' },
      { q: 'Is Involets free like Wave?', a: '<p>Yes. Personal is free with every feature and no card. Involets charges no fee on payments, because it doesn’t handle them. Your client pays you directly.</p>' },
    ],
  },

  'invoice-ninja': {
    ...LATER,
    name: 'Invoice Ninja',
    site: 'https://invoiceninja.com/pricing-plans/',
    title: 'Invoice Ninja alternative with no client limit · Involets',
    description: `Involets vs Invoice Ninja: free invoicing and time tracking with no client limit, and $${T.month} a month for a company of up to ${T.max} people.`,
    h1: 'An Invoice Ninja alternative with no client limit',
    lede: `Invoice Ninja is a capable invoicing app with time tracking, a free plan for up to 5 clients and paid plans from $14 a month. Involets is free with no client limit, and $${T.month} a month covers a company of up to ${T.max}. Here’s how they compare.`,
    priceText: `Invoice Ninja’s free plan covers up to 5 clients. Ninja Pro is $14 a month or $140 a year, and Enterprise starts at $18 a month for 1 or 2 users and rises with the number of users. Involets is free for one person with no client limit, and $${T.month} a month or $${T.year} a year for a company of up to ${T.max}.`,
    rows: [
      ['Price', [
        ['Free plan', US.free, 'Up to 5 clients'],
        ['Paid plans', US.team, 'From $14 a month; more users from $18'],
      ]],
      ['Tracking and billing', [
        ['Time tracking', true, true],
        ['Invoices from tracked time', true, true],
        ['Recurring invoices', true, true],
        ['Quotes', false, true],
        ['Emails invoices to clients', false, true],
        ['Takes online payments', false, 'Through many gateways'],
        ['Client portal', false, true],
        ['Expenses', 'Separate app', true],
      ]],
      ['Where you use it', [
        ['Apps', US.apps, 'Web, desktop and phone apps'],
        ['Self-hosting', false, true],
      ]],
    ],
    ahead: [
      ['Getting paid', 'Invoice Ninja emails invoices, has a portal where clients view and pay them, and connects to many payment gateways. Involets makes the PDF and leaves sending and payment to you.'],
      ['Quotes, expenses and self-hosting', 'Invoice Ninja sends quotes, tracks expenses on invoices, and can run on your own server from its source code. Involets does none of these.'],
    ],
    different: [
      ['No client limit on the free plan', 'Invoice Ninja’s free plan stops at 5 clients. Personal in Involets has no limit on clients, projects or invoices.'],
      ['A timer you can reach from anywhere', 'An iPhone and iPad app, a Chrome extension and a Mac menu bar app run the Involets timer, and the timesheet shows every day, week and month.'],
      ['One price for a company', `Involets’ Company plan is $${T.month} a month for up to ${T.max} people, however many there are.`],
    ],
    choose: 'Choose Invoice Ninja if you want a client portal, online payments, quotes or to host it yourself. Choose Involets if you want time tracking and invoicing free with no client limit, or one low price for a company.',
    faq: [
      { q: 'Is Involets a good Invoice Ninja alternative?', a: '<p>If you bill your time and have more than 5 clients, yes: Involets is free with no client limit. If you need a client portal, online payments or self-hosting, Invoice Ninja does those.</p>' },
      { q: 'Is Involets open source like Invoice Ninja?', a: '<p>No. Involets is a hosted service. Your data exports as CSV whenever you want it.</p>' },
      { q: 'Can I import from Invoice Ninja?', a: '<p>Not yet. Start with your current clients and projects, and keep Invoice Ninja’s export for past invoices.</p>' },
    ],
  },

  'zoho-invoice': {
    ...LATER,
    name: 'Zoho Invoice',
    site: 'https://www.zoho.com/us/invoice/pricing/',
    title: 'Zoho Invoice alternative for freelancers · Involets',
    description: `Involets vs Zoho Invoice: both are free. Involets puts a timer and timesheet first and has a company plan for up to ${T.max} people; Zoho Invoice adds payments and a client portal.`,
    h1: 'A Zoho Invoice alternative built around your hours',
    lede: 'Zoho Invoice is free invoicing software from the Zoho suite, for up to two users. Involets is free too, puts time tracking at its center, and has a Company plan for up to 30 people. Here’s how they compare.',
    priceText: `Zoho Invoice is free, for up to two users and 500 invoices a year; bigger businesses are pointed to Zoho’s paid billing software. Involets is free for one person with no invoice limit, and $${T.month} a month for a company of up to ${T.max}.`,
    rows: [
      ['Price', [
        ['Free plan', US.free, 'Up to 2 users and 500 invoices a year'],
        ['More people', US.team, 'Zoho’s paid billing software'],
      ]],
      ['Tracking and billing', [
        ['Time tracking', true, true],
        ['Invoices from tracked time', true, true],
        ['Recurring invoices', true, true],
        ['Estimates', false, true],
        ['Emails invoices to clients', false, true],
        ['Takes online payments', false, true],
        ['Client portal', false, true],
      ]],
      ['Where you use it', [
        ['Apps', US.apps, 'Web, phone apps'],
        ['Integrations', false, 'The Zoho suite and more'],
      ]],
    ],
    ahead: [
      ['Sending and getting paid', 'Zoho Invoice emails invoices, sends reminders, takes online payments and gives clients a portal. Involets makes the PDF and leaves sending and payment to you.'],
      ['The Zoho suite', 'Zoho Invoice connects to Zoho’s CRM, books and other apps. Involets has no integrations.'],
    ],
    different: [
      ['Time tracking you can reach from anywhere', 'The Involets timer runs on the desk, on iPhone and iPad, in Chrome’s toolbar and in the Mac menu bar, and reports show your effective hourly rate.'],
      ['Room for a company', `Zoho Invoice’s free plan has two users. Involets’ Company plan is $${T.month} a month for up to ${T.max} people.`],
      ['A desk you arrange', 'Involets is drawn as a desktop: windows side by side, a dock, widgets and thirty small add-on apps.'],
    ],
    choose: 'Choose Zoho Invoice if you want free invoicing with online payments and a client portal, or already use Zoho. Choose Involets if time tracking is where your invoices start, or you need more than two people in one space.',
    faq: [
      { q: 'Is Involets a good Zoho Invoice alternative?', a: '<p>For people who bill their time, yes: both are free, and Involets puts the timer, timesheet and effective hourly rate first. For online payments and a client portal, Zoho Invoice does more.</p>' },
      { q: 'Is there an invoice limit in Involets?', a: '<p>No. Personal has no limit on clients, projects or invoices.</p>' },
    ],
  },

  bonsai: {
    ...LATER,
    name: 'Bonsai',
    site: 'https://www.hellobonsai.com/pricing',
    title: 'Bonsai alternative: free invoicing and time tracking · Involets',
    description: `Involets vs Bonsai: time tracking and invoicing free for one person, and $${T.month} a month for up to ${T.max} people instead of a price per user.`,
    h1: 'A Bonsai alternative that is free for one person',
    lede: `Bonsai is an all-in-one suite for freelancers and agencies, priced per user, with invoicing from $25 a user a month. Involets does time tracking and invoicing for free, and $${T.month} a month covers a company of up to ${T.max}.`,
    cost: (n) => 25 * n,
    seatNote: 'Essentials plan, the first with invoicing, billed monthly. $19 a user a month billed yearly.',
    rows: [
      ['Price', [
        ['Free plan', US.free, 'No, a 7-day trial'],
        ['Price for several people', US.team, 'From $25 a user a month'],
        ['Price grows with each person', false, true],
      ]],
      ['Tracking and billing', [
        ['Timer and timesheet', true, true],
        ['Invoices from tracked time', true, true],
        ['Recurring invoices', true, true],
        ['Proposals and contracts', false, true],
        ['Emails invoices and takes payments', false, true],
        ['Client portal', false, true],
      ]],
      ['Where you use it', [
        ['Apps', US.apps, 'Web, phone apps'],
      ]],
    ],
    ahead: [
      ['Proposals, contracts and payments', 'Bonsai covers the whole job: a proposal, a contract the client signs, invoices it emails and payments it takes, and a portal for the client. Involets tracks the time and makes the invoice.'],
      ['Running the work', 'Bonsai adds project management, scheduling and accounting on its higher plans. Involets keeps to time, projects, invoices and reports.'],
    ],
    different: [
      ['Free for one person', 'Bonsai has no free plan. Personal in Involets is free with every feature and unlimited clients, projects and invoices, and you don’t need a card.'],
      ['One price for a company', `Ten people on Bonsai Essentials pay $250 a month. On Involets they pay $${T.month}.`],
    ],
    choose: 'Choose Bonsai if you want proposals, contracts, payments and project management in one paid suite. Choose Involets if you want time tracking and invoicing without paying for them, or one small price for a company.',
    faq: [
      { q: 'Is Involets a good Bonsai alternative?', a: '<p>If you mainly need to track time and invoice it, yes, and it’s free for one person. If you rely on Bonsai’s proposals, contracts or payments, Involets doesn’t do those.</p>' },
      { q: 'Does Involets have contracts or proposals?', a: '<p>No. It tracks time, manages hourly and fixed-price projects, and makes invoices and reports.</p>' },
    ],
  },
};

/* What a group of people pays each month, at six sizes, from the product's
   `cost(n)`. One person is the free plan in Involets; on the other side it
   is the cheapest paid plan that does what the table says, since a free plan
   with a project or client limit is not the same thing. A product whose
   price does not grow with people (Wave, Zoho Invoice) or grows in tiers we
   cannot state for every size (Invoice Ninja) has `priceText` instead. */
const checkedOf = (p) => p.checked || CHECKED;

function costTable(p) {
  const sizes = [1, 2, 5, 10, 20, 30];
  const fmt = (n) => '$' + (Number.isInteger(n) ? n : n.toFixed(2));
  return `
<div class="compare-wrap" style="margin-top:var(--space-7)">
  <table class="compare">
    <caption class="sr-only">What a company pays each month, Involets and ${esc(p.name)}</caption>
    <thead><tr><th scope="col">People</th><th scope="col">Involets<small>a month</small></th><th scope="col">${esc(p.name)}<small>a month</small></th></tr></thead>
    <tbody>${sizes.map((n) => `
      <tr><th scope="row">${n} ${n === 1 ? 'person' : 'people'}</th><td><span class="cmp-text"><b>${n === 1 ? '$0' : '$' + T.month}</b></span></td><td><span class="cmp-text">${fmt(Math.round(p.cost(n) * 100) / 100)}</span></td></tr>`).join('')}
    </tbody>
  </table>
</div>
<p class="muted small center" style="margin-top:var(--space-4)">${esc(p.name)}: ${esc(p.seatNote)} Prices from <a href="${p.site}" rel="nofollow noopener">${esc(p.name)}’s pricing page</a>, checked ${checkedOf(p)}.</p>`;
}

function featureTable(p) {
  return `
<div class="compare-wrap">
  <table class="compare">
    <caption class="sr-only">Involets and ${esc(p.name)}, feature by feature</caption>
    <thead><tr><th scope="col"><span class="sr-only">Feature</span></th><th scope="col">Involets</th><th scope="col">${esc(p.name)}</th></tr></thead>
    <tbody>${p.rows.map(([group, rows]) => `
      <tr class="cmp-group"><th scope="rowgroup" colspan="3">${esc(group)}</th></tr>${rows.map(([label, a, b]) => `
      <tr><th scope="row">${esc(label)}</th><td>${cell(a)}</td><td>${cell(b)}</td></tr>`).join('')}`).join('')}
    </tbody>
  </table>
</div>`;
}

function comparePage(slug) {
  const p = PRODUCTS[slug];
  const route = '/compare/' + slug;
  const trail = [['/', 'Home'], ['/compare', 'Compare'], [route, 'Involets vs ' + p.name]];
  const others = COMPARE_NAV.filter((c) => c.slug !== slug);
  const body = `
<header class="page-head">
  <div class="wrap">
    ${crumbs(trail)}
    <div style="max-width:52rem">
      <span class="eyebrow eyebrow-accent" style="margin-top:var(--space-6)">${icon('scale', 'style="width:14px;height:14px"')} Involets vs ${esc(p.name)}</span>
      <h1 class="display">${esc(p.h1)}</h1>
      <p class="lede">${esc(p.lede)}</p>
      <div class="btn-row">
        <a class="btn btn-primary btn-lg" href="${SIGNUP}" data-auth="signup">Start free ${arrow()}</a>
        <a class="btn btn-paper btn-lg" href="/#demo">Try the live desk</a>
      </div>
      <p class="muted small" style="margin-top:var(--space-5)">${esc(p.name)}’s prices checked on ${checkedOf(p)}.</p>
    </div>
  </div>
</header>
<section class="section-tight" style="padding-top:0">
  <div class="wrap">
    <div class="section-head center"><h2 class="h3">Involets and ${esc(p.name)}, feature by feature</h2></div>
    ${featureTable(p)}
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    ${p.cost ? `<div class="section-head center"><h2 class="h3">One price, against a price per person</h2></div>
    ${costTable(p)}` : `<div class="section-head center"><h2 class="h3">Involets and ${esc(p.name)} on price</h2></div>
    <p class="center" style="max-width:min(46rem, 56ch);margin:0 auto">${esc(p.priceText)}</p>
    <p class="muted small center" style="margin-top:var(--space-4)">From <a href="${p.site}" rel="nofollow noopener">${esc(p.name)}’s pricing page</a>, checked ${checkedOf(p)}.</p>`}
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="feature" style="align-items:start">
      <div class="prose">
        <h2>Where ${esc(p.name)} is ahead</h2>
        ${p.ahead.map(([h, t]) => `<h3>${esc(h)}</h3>\n        <p>${esc(t)}</p>`).join('\n        ')}
      </div>
      <div class="prose">
        <h2>Where Involets is different</h2>
        ${p.different.map(([h, t]) => `<h3>${esc(h)}</h3>\n        <p>${esc(t)}</p>`).join('\n        ')}
      </div>
    </div>
    <div class="card" style="margin-top:var(--space-8);padding:var(--space-7)">
      <span class="eyebrow">Which to choose</span>
      <p style="margin-top:var(--space-3)">${esc(p.choose)}</p>
    </div>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head center"><h2 class="h3">Involets and ${esc(p.name)}: what people ask</h2></div>
    ${faq(p.faq)}
    <p class="center muted" style="margin-top:var(--space-7)">Also compared: ${others.map((o) => `<a href="/compare/${o.slug}">${esc(o.name)}</a>`).join(', ')}. <a href="/compare">See every comparison</a>.</p>
  </div>
</section>
${closing()}`;
  return {
    route,
    file: 'compare/' + slug + '.html',
    html: page({
      route, title: p.title, description: p.description, modified: p.checkedIso || CHECKED_ISO,
      ld: [crumbsLd(trail), faqLd(p.faq)], body,
    }),
  };
}

/* /compare: every comparison on one page, with the few facts people (and
   the AI assistants answering them) ask first: is there a free plan, does it
   track time, what do ten people pay. The same honesty as each page: the
   columns include what the others do that Involets does not. */
const HUB = {
  harvest: { free: '1 person, 2 projects', time: true, ten: '$90', sends: true },
  toggl: { free: 'Tracking only', time: true, ten: '$90', sends: 'Paid plans' },
  clockify: { free: 'Tracking only', time: true, ten: '$69.90', sends: 'Paid plans' },
  freshbooks: { free: false, time: true, ten: '$122', sends: true },
  wave: { free: 'Invoicing and bookkeeping', time: false, ten: '$19 (Pro)', sends: true },
  'invoice-ninja': { free: 'Up to 5 clients', time: true, ten: 'Enterprise, by users', sends: true },
  'zoho-invoice': { free: 'Up to 2 users', time: true, ten: 'Not on the free plan', sends: true },
  bonsai: { free: false, time: true, ten: '$250', sends: true },
};

function hubPage() {
  const route = '/compare';
  const trail = [['/', 'Home'], [route, 'Compare']];
  const faqs = [
    { q: 'What is the best free invoicing app for freelancers?', a: `<p>It depends on how you bill. If you bill your time, Involets is free with a timer, timesheets and invoices made from tracked hours, with no limit on clients or invoices. Wave and Zoho Invoice are free too and add online payments, without putting time tracking first. Invoice Ninja is free for up to 5 clients.</p>` },
    { q: 'Which invoicing apps include time tracking?', a: '<p>Involets, Harvest, FreshBooks, Invoice Ninja, Zoho Invoice and Bonsai track time and invoice it. Toggl Track and Clockify track time and keep invoicing for paid plans. Wave invoices without tracking time.</p>' },
    { q: 'Which is cheapest for a small company?', a: `<p>Involets. It’s $${T.month} a month for a company of up to ${T.max} people, not a price per person. Most of the others charge for each person, so ten people pay about $70 to $250 a month.</p>` },
    { q: 'What does Involets not do?', a: '<p>It doesn’t email invoices or take payments, doesn’t do accounting, and has no integrations or Android app yet. You download the PDF, send it yourself, and your client pays you directly.</p>' },
  ];
  const yesno = (v) => (v === true ? yes() : v === false ? no() : `<span class="cmp-text">${esc(v)}</span>`);
  const body = `
<header class="page-head">
  <div class="wrap">
    ${crumbs(trail)}
    <div style="max-width:52rem">
      <span class="eyebrow eyebrow-accent" style="margin-top:var(--space-6)">${icon('scale', 'style="width:14px;height:14px"')} Compare</span>
      <h1 class="display">Involets compared with other invoicing and time tracking apps</h1>
      <p class="lede">See how Involets compares with Harvest, Toggl Track, Clockify, FreshBooks, Wave, Invoice Ninja, Zoho Invoice and Bonsai on price and free plans, and what each one does that the others don’t.</p>
    </div>
  </div>
</header>
<section class="section-tight" style="padding-top:0">
  <div class="wrap">
    <div class="compare-wrap">
      <table class="compare">
        <caption class="sr-only">Invoicing and time tracking apps at a glance</caption>
        <thead><tr><th scope="col">App</th><th scope="col">Free plan</th><th scope="col">Tracks time</th><th scope="col">Emails invoices</th><th scope="col">10 people<small>a month</small></th></tr></thead>
        <tbody>
          <tr><th scope="row"><b>Involets</b></th><td><span class="cmp-text">Every feature, no limits</span></td><td>${yes()}</td><td>${no()}</td><td><span class="cmp-text"><b>$${T.month}</b></span></td></tr>${COMPARE_NAV.map((c) => { const h = HUB[c.slug]; return `
          <tr><th scope="row"><a href="/compare/${c.slug}">${esc(c.name)}</a></th><td>${yesno(h.free)}</td><td>${yesno(h.time)}</td><td>${yesno(h.sends)}</td><td><span class="cmp-text">${esc(h.ten)}</span></td></tr>`; }).join('')}
        </tbody>
      </table>
    </div>
    <p class="muted small center" style="margin-top:var(--space-4)">Prices from each product’s own pricing page, checked in October 2026, on the cheapest plan that invoices. Each comparison names its plan and date.</p>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head"><h2 class="h3">Each comparison</h2></div>
    <div class="cards">
      ${COMPARE_NAV.map((c) => `<a class="card" href="/compare/${c.slug}"><span class="icon-tile tint-sky">${icon('scale')}</span><h3>Involets vs ${esc(c.name)}</h3><p>${esc(PRODUCTS[c.slug].h1)}.</p><span class="go">Compare ${arrow()}</span></a>`).join('\n      ')}
    </div>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head center"><h2 class="h3">Choosing an invoicing app</h2></div>
    ${faq(faqs)}
  </div>
</section>
${closing()}`;
  return {
    route,
    file: 'compare.html',
    html: page({
      route,
      title: 'Invoicing apps compared: Harvest, FreshBooks, Wave · Involets',
      description: 'Involets beside Harvest, Toggl Track, Clockify, FreshBooks, Wave, Invoice Ninja, Zoho Invoice and Bonsai: free plans, time tracking and what ten people pay.',
      modified: LATER.checkedIso,
      ld: [crumbsLd(trail), faqLd(faqs)],
      body,
    }),
  };
}

export function comparePages() {
  return [hubPage(), ...COMPARE_NAV.map((c) => comparePage(c.slug))];
}
