/* The home page. Every claim on it is something the desk does today; the
   feature inventory behind it is in the commit that introduced this file. */
import { page, icon, arrow, tick, shot, closing, faq, faqLd, esc, SITE, SIGNUP } from './layout.mjs';

export const HOME_FAQ = [
  { q: 'Is Involets really free?', a: '<p>Yes. Every feature on this site is in the free account. There is no paid plan, no trial that runs out, and you never enter a card.</p>' },
  { q: 'Who is it for?', a: '<p>People who work alone and bill by the hour or by the project: freelance designers, developers, writers, translators and consultants. It is built for one person, so there are no seats, teams or approval steps to set up.</p>' },
  { q: 'Does Involets email my invoices to clients?', a: '<p>No. You download the invoice as a PDF and send it from your own email, the way you already write to your clients. Involets keeps track of whether each invoice is a draft, sent, overdue or paid.</p>' },
  { q: 'Does Involets take payments?', a: '<p>No, and it never touches your money. The invoice tells your client how to pay you: bank transfer, PayPal, Wise, Stripe, Payoneer, or instructions you write yourself. When the money arrives, you mark the invoice paid.</p>' },
  { q: 'Does the timer keep running if I close the tab?', a: '<p>Yes. The timer belongs to your account, not to the tab, so it keeps counting after you close the browser, and the Chrome extension shows the same running clock.</p>' },
  { q: 'Can I use it on my phone?', a: '<p>Yes. On a phone, your account opens as a home screen of tiles where you can add time, create an invoice, download its PDF and mark it sent or paid.</p>' },
  { q: 'Can I get my data out?', a: '<p>Yes, whenever you like. Settings, then Account, then Export downloads your time entries, invoices, invoice lines, projects and clients as CSV files that open in any spreadsheet.</p>' },
];

export function home() {
  const body = `
<section class="hero">
  <div class="wrap">
    <div class="hero-copy">
      <span class="hero-pill"><b>Free</b> No paid plan, no card, no trial that ends</span>
      <h1 class="display">Time tracking and invoicing for freelancers</h1>
      <p class="lede">Start a timer when you sit down to work. When the job is done, tick the hours you want to bill and download a PDF invoice with your name on it. Involets is free, and there is no paid plan to upgrade to.</p>
      <div class="btn-row">
        <a class="btn btn-primary btn-lg" href="${SIGNUP}" data-auth="signup">Start free ${arrow()}</a>
        <a class="btn btn-paper btn-lg" href="#demo">${icon('mouse-pointer-2')} Try the live desk</a>
      </div>
    </div>

    <div class="demo" id="demo">
      <div class="demo-frame">
        <div class="demo-bar" aria-hidden="true">
          <span class="demo-dots"><i></i><i></i><i></i></span>
          <span class="demo-url">${icon('lock')} involets.com/app</span>
          <span class="demo-live"><i></i>Live</span>
        </div>
        <div class="demo-stage" data-demo>
          <img src="/site/shots/desk.webp" width="1440" height="900" alt="The Involets desk: a running timer widget, this week's hours, a welcome window and a dock of apps" fetchpriority="high">
          <div class="demo-cover">
            <a class="btn btn-primary btn-lg" href="/app" data-demo-start>${icon('mouse-pointer-2')} <span class="wide-only">Click to try it</span><span class="narrow-only">Open the live desk</span></a>
          </div>
        </div>
      </div>
      <div class="demo-caption">
        <span>${icon('app-window')} The real desk, on sample data</span>
        <span>${icon('mouse-pointer-2')} Open any app from the dock</span>
        <span>${icon('eye-off')} Nothing you do here is saved</span>
      </div>
    </div>

    <div class="facts">
      <div><b>0</b><span>paid plans. Every feature is in the free account.</span></div>
      <div><b>30</b><span>add-on apps, from an expense tracker to Minesweeper.</span></div>
      <div><b>15</b><span>typefaces to set your invoices in, with your own logo.</span></div>
      <div><b>6</b><span>ways to tell a client how to pay you.</span></div>
    </div>
  </div>
</section>

<section class="section" id="how">
  <div class="wrap">
    <div class="section-head center">
      <span class="eyebrow">How it works</span>
      <h2 class="h2">From a running timer to a paid invoice</h2>
    </div>
    <ol class="steps">
      <li class="step tint-sage grain">
        <span class="num">1</span>
        <h3>Track your time</h3>
        <p>Start the timer from the desk or the Chrome extension. Forgot to start it? Type the hours in afterwards.</p>
      </li>
      <li class="step tint-peach grain">
        <span class="num">2</span>
        <h3>Turn it into an invoice</h3>
        <p>Pick a project and tick the hours you want to bill. Each entry becomes a line with its date, hours and amount.</p>
      </li>
      <li class="step tint-sky grain">
        <span class="num">3</span>
        <h3>Get paid</h3>
        <p>Download the PDF and send it yourself. Involets flags it when it is overdue, and you mark it paid when the money lands.</p>
      </li>
    </ol>
  </div>
</section>

<section class="section paper-band" id="features">
  <div class="wrap">
    <div class="section-head center">
      <span class="eyebrow">What is in it</span>
      <h2 class="h2">The work, the hours and the money in one place</h2>
      <p class="lede">Six apps cover a one-person business: time, projects, clients, invoices, reports and an overview of all of it.</p>
    </div>

    <div class="feature">
      <div class="feature-copy">
        <span class="eyebrow eyebrow-accent">${icon('timer', 'style="width:14px;height:14px"')} Time tracking</span>
        <h3 class="h3">Every hour, on the day you worked it</h3>
        <p>One timer runs at a time, so no hour is ever counted twice. Read the day by project, the week as a grid, or the month as a calendar.</p>
        <ul class="ticks">
          <li>${tick()}<span>Press play on yesterday's task and a fresh entry starts today</span></li>
          <li>${tick()}<span>Type time as 1:30, 1h 30m or 1.5, whichever you think in</span></li>
          <li>${tick()}<span>Mark any entry non-billable, or make that the default</span></li>
          <li>${tick()}<span>Round to 15 minutes when the timer stops, if you bill that way</span></li>
        </ul>
        <a class="more" href="/features/time-tracking">More about time tracking ${arrow()}</a>
      </div>
      <div class="feature-art tint-sage grain">${shot('timesheet', 'The Timesheet window: this week by day, with entries grouped under the Website Rewrite project')}</div>
    </div>

    <div class="feature flip">
      <div class="feature-copy">
        <span class="eyebrow eyebrow-accent">${icon('file-text', 'style="width:14px;height:14px"')} Invoicing</span>
        <h3 class="h3">Invoices built from the hours you tracked</h3>
        <p>An invoice comes from a project. Tick its unbilled entries, add your tax if you charge it, and review. The PDF is a proper document with your logo, your typefaces and your payment details.</p>
        <ul class="ticks">
          <li>${tick()}<span>Numbers that never repeat, with your own prefix</span></li>
          <li>${tick()}<span>Due dates from your payment terms: on receipt, 14 days or 30 days</span></li>
          <li>${tick()}<span>Overdue invoices flagged without you checking</span></li>
          <li>${tick()}<span>Roll an invoice back and its hours are unbilled again</span></li>
        </ul>
        <a class="more" href="/features/invoicing">More about invoicing ${arrow()}</a>
      </div>
      <div class="feature-art tint-peach grain">${shot('invoices', 'The Invoices window: outstanding, overdue and paid totals above a list of invoices with their status')}</div>
    </div>

    <div class="feature">
      <div class="feature-copy">
        <span class="eyebrow eyebrow-accent">${icon('folder-open', 'style="width:14px;height:14px"')} Clients and projects</span>
        <h3 class="h3">Hourly or fixed price, project by project</h3>
        <p>Bill an hourly project at its rate, or give a project a fixed price and invoice it in parts. Every project shows what is billed, what is not, and what is left.</p>
        <ul class="ticks">
          <li>${tick()}<span>Bill half a fixed-price project now and the rest later</span></li>
          <li>${tick()}<span>Twenty folder colours to tell projects apart at a glance</span></li>
          <li>${tick()}<span>Archive finished work without losing any of it</span></li>
          <li>${tick()}<span>Deleted by mistake? Put it back from the Trash</span></li>
        </ul>
        <a class="more" href="/features/clients-and-projects">More about clients and projects ${arrow()}</a>
      </div>
      <div class="feature-art tint-sky grain">${shot('projects', 'The Projects window: project folders grouped by client, each with its billed and unbilled amounts')}</div>
    </div>

    <div class="feature flip">
      <div class="feature-copy">
        <span class="eyebrow eyebrow-accent">${icon('chart-column', 'style="width:14px;height:14px"')} Reports</span>
        <h3 class="h3">See what the month earned</h3>
        <p>Billed, unbilled and tracked time over the last 30 days, six months, a year or any range you choose. Your effective rate shows what you billed for each hour you tracked.</p>
        <ul class="ticks">
          <li>${tick()}<span>Billing month by month, on one chart</span></li>
          <li>${tick()}<span>A table of every project: hours, billed and unbilled</span></li>
          <li>${tick()}<span>The overview shows today, this week and what is waiting to be invoiced</span></li>
        </ul>
        <a class="more" href="/features/reports">More about reports ${arrow()}</a>
      </div>
      <div class="feature-art tint-coral grain">${shot('reports', 'The Reports window: billed, unbilled, tracked hours and effective rate for six months')}</div>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="panel tint-lavender grain" style="padding:var(--space-11) var(--space-9) 0;overflow:hidden">
      <div class="section-head center" style="margin-bottom:var(--space-9)">
        <span class="eyebrow">The desk</span>
        <h2 class="h2">It looks like a desktop because it works like one</h2>
        <p class="lede">Every screen opens in its own window. Keep the timesheet open beside an invoice, drag windows wherever suits you, and find anything with <span style="white-space:nowrap"><kbd class="kbd">⌘K</kbd>.</span> Widgets keep the running timer and today's total in view.</p>
        <div class="btn-row center" style="margin-top:var(--space-6)"><a class="btn btn-paper" href="/features/desktop">Tour the desk ${arrow()}</a></div>
      </div>
      <div style="max-width:980px;margin:0 auto;transform:translateY(8px)">${shot('overview', 'The Overview window: today, this week, unbilled and outstanding, with invoices that need attention')}</div>
    </div>
  </div>
</section>

<section class="section-tight">
  <div class="wrap">
    <div class="duo">
      <div class="tint-butter grain">
        <span class="eyebrow">Chrome extension</span>
        <h2 class="h3">The timer in your toolbar</h2>
        <p>Start and stop the clock from any tab without opening the desk. The toolbar icon shows the running time, and <kbd class="kbd">Alt</kbd> + <kbd class="kbd">Shift</kbd> + <kbd class="kbd">T</kbd> starts or stops it. It never reads the pages you visit.</p>
        <div class="popup" aria-hidden="true">
          <div class="popup-head"><img class="logo" src="/app/logo/involets-full.svg" alt="" width="80" height="16" loading="lazy"><span class="small muted">Today 3h 12m</span></div>
          <div class="popup-timer"><div><b>1:24:08</b><small>Homepage copy rewrite</small></div><span class="popup-stop"><i></i></span></div>
          <div class="popup-row"><span>This week</span><b>18h 38m</b></div>
        </div>
        <div class="btn-row"><a class="btn btn-paper" href="/extension">Get the extension ${arrow()}</a></div>
      </div>
      <div class="tint-sage grain">
        <span class="eyebrow">App Store</span>
        <h2 class="h3">Thirty small apps, when you need them</h2>
        <p>Install an expense tracker, a mileage log, payment reminders, a tax set-aside jar, a focus timer or a world clock. Each opens in a window, and many bring a widget for the desk. They are free too.</p>
        <div style="margin-top:var(--space-7);margin-bottom:calc(-1 * var(--space-9));max-width:520px">${shot('appstore', 'The App Store window: featured apps including Expense Tracker, Rate Calculator, Project Estimator and Calendar')}</div>
      </div>
    </div>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="section-head center">
      <span class="eyebrow">Security and privacy</span>
      <h2 class="h2">Your books, kept to yourself</h2>
      <p class="lede">There is no advertising in Involets, and your data is not sold. You decide how locked down your account is.</p>
    </div>
    <div class="cards four">
      <div class="card"><span class="icon-tile tint-lavender">${icon('key-round')}</span><h3>Two-factor sign-in</h3><p>Any authenticator app, with ten recovery codes for the day you lose your phone.</p></div>
      <div class="card"><span class="icon-tile tint-sky">${icon('monitor-smartphone')}</span><h3>Every device, listed</h3><p>See where you are signed in and sign any of them out from Settings.</p></div>
      <div class="card"><span class="icon-tile tint-butter">${icon('mail')}</span><h3>Codes, not links</h3><p>New accounts and changed email addresses are confirmed with an eight-digit code.</p></div>
      <div class="card"><span class="icon-tile tint-sage">${icon('download')}</span><h3>Your data, as CSV</h3><p>Download your time, invoices, projects and clients whenever you want.</p></div>
    </div>
    <div class="btn-row center" style="margin-top:var(--space-8)"><a class="btn btn-ghost" href="/features/security">How Involets keeps your account safe ${arrow()}</a></div>
  </div>
</section>

<section class="section paper-band" id="pricing">
  <div class="wrap">
    <div class="price-card">
      <div class="price-top">
        <div>
          <span class="eyebrow">Pricing</span>
          <div class="price" style="margin-top:var(--space-3)"><sup>$</sup><b>0</b></div>
          <p class="price-for">For everything, for as long as you use it.</p>
        </div>
        <div class="btn-row"><a class="btn btn-primary btn-lg" href="${SIGNUP}" data-auth="signup">Start free ${arrow()}</a></div>
      </div>
      <ul class="price-list">
        <li>${tick()}<span>Unlimited projects, clients and invoices</span></li>
        <li>${tick()}<span>The timer, the timesheet and reports</span></li>
        <li>${tick()}<span>PDF invoices with your logo and typefaces</span></li>
        <li>${tick()}<span>The Chrome extension</span></li>
        <li>${tick()}<span>All thirty apps in the App Store</span></li>
        <li>${tick()}<span>Two-factor sign-in and CSV export</span></li>
      </ul>
      <p class="small muted" style="margin-top:var(--space-6)">No card, no trial and no paid plan. <a href="/pricing">Read about pricing</a></p>
    </div>
  </div>
</section>

<section class="section" id="faq">
  <div class="wrap">
    <div class="section-head center">
      <span class="eyebrow">Questions</span>
      <h2 class="h2">What people ask first</h2>
    </div>
    ${faq(HOME_FAQ)}
    <p class="center muted" style="margin-top:var(--space-7)">Something else? The <a href="/help">help centre</a> has the details, and <a href="/support">a person answers</a> the rest.</p>
  </div>
</section>
${closing()}
`;

  return { route: '/', file: 'index.html', html: page({
    route: '/',
    title: 'Involets: free time tracking and invoicing for freelancers',
    description: 'Free time tracking and invoicing for freelancers. Track hours with a timer, turn them into PDF invoices, and see what you have earned. No paid plan, no card.',
    preloadShot: null,
    ld: [
      {
        '@type': 'SoftwareApplication',
        '@id': SITE + '/#app',
        name: 'Involets',
        url: SITE + '/',
        applicationCategory: 'BusinessApplication',
        operatingSystem: 'Web browser',
        description: 'Time tracking and invoicing for freelancers, drawn as a desktop: a timer, a timesheet, projects, clients, PDF invoices and reports.',
        image: SITE + '/site/shots/desk.webp',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        publisher: { '@id': SITE + '/#org' },
        featureList: ['Time tracking with a timer and timesheet', 'Invoices from tracked time', 'PDF invoices with your logo', 'Hourly and fixed-price projects', 'Reports', 'Chrome extension timer', 'Two-factor sign-in', 'CSV export'],
      },
      faqLd(HOME_FAQ),
    ],
    body,
  }) };
}
