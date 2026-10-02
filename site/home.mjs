/* The home page. Every claim on it is something the desk does today. Kept
   short on purpose: the live desk in the hero does most of the explaining. */
import { page, icon, arrow, tick, closing, faq, faqLd, SITE, SIGNUP, APP_LD } from './layout.mjs';
import { planCards } from './plans.mjs';
import { teamMock, deskMock, timesheetMock, invoicesMock, projectsMock, reportsMock, storeMock, extensionMock, macMock, storeIcon, STORE_APPS } from './mocks.mjs';

export const HOME_FAQ = [
  { q: 'Is Involets free?', a: '<p>Yes, for personal use. Every feature is in the free Personal plan, and you never enter a card.</p>' },
  { q: 'What does the Team plan add?', a: '<p>A shared space where up to 30 people track time, run projects and invoice together, with an owner on every project and roles for who can invite. It is $6 a month or $60 a year. <a href="/features/teams">See how teams work</a>.</p>' },
  { q: 'Is Team priced per person?', a: '<p>No. $6 a month covers the whole team, whether that is two people or thirty. The people you invite join free.</p>' },
  { q: 'Does Involets email my invoices?', a: '<p>No. You download the PDF and send it from your own email, then mark it sent.</p>' },
  { q: 'Does it take payments?', a: '<p>No. Your invoice tells the client how to pay you, and the money goes straight to you.</p>' },
  { q: 'Can I use it on my phone?', a: '<p>Yes. You can add time, create invoices and mark them paid from your phone.</p>' },
  { q: 'Can I get my data out?', a: '<p>Yes. Export everything as CSV from Settings, whenever you like.</p>' },
];

const FEATURES = [
  { slug: 'time-tracking', tint: 'sage', icon: 'timer', eyebrow: 'Time tracking', title: 'Every hour, on the right day', text: 'One timer at a time. Read the day, the week or the month.', mock: timesheetMock },
  { slug: 'invoicing', tint: 'peach', icon: 'file-text', eyebrow: 'Invoicing', title: 'Invoices from tracked hours', text: 'Tick the hours, add your tax, download a branded PDF.', mock: invoicesMock },
  { slug: 'clients-and-projects', tint: 'sky', icon: 'folder-open', eyebrow: 'Clients and projects', title: 'Hourly or fixed price', text: 'See what is billed, unbilled and left on every project.', mock: projectsMock },
  { slug: 'reports', tint: 'coral', icon: 'chart-column', eyebrow: 'Reports', title: 'What the month earned', text: 'Billed, unbilled, tracked and your real hourly rate.', mock: reportsMock },
];

export function home() {
  const body = `
<section class="hero">
  <div class="hero-clouds" aria-hidden="true"></div>
  <div class="wrap">
    <div class="hero-copy">
      <h1 class="display">Your time, turned into <span class="rotate" aria-hidden="true"><span><i>invoices</i><i>reports</i><i>profits</i><i>invoices</i></span></span><span class="sr-only">invoices, reports and profits</span></h1>
      <p class="lede">Track your hours and turn them into PDF invoices. There is nothing to pay and nothing to upgrade to.</p>
    </div>

    <div class="demo" id="demo">
      <div class="demo-frame">
        <div class="demo-bar" aria-hidden="true">
          <span class="demo-dots"><i></i><i></i><i></i></span>
          <span class="demo-url">${icon('lock')} involets.com/app</span>
          <span class="demo-live"><i></i>Live</span>
        </div>
        <div class="demo-stage" data-demo>
          ${deskMock()}
          <div class="demo-cover">
            <a class="btn btn-primary btn-lg btn-pulse" href="/app" data-demo-start>${icon('mouse-pointer-2')} <span class="wide-only">Click to try it</span><span class="narrow-only">Open the live desk</span></a>
          </div>
        </div>
      </div>
      <div class="demo-caption">
        <span>${icon('app-window')} The real desk, on sample data</span>
        <span>${icon('eye-off')} Nothing you do here is saved</span>
      </div>
    </div>

    <ul class="stats">
      <li class="stat tint-sage grain"><span class="stat-icon">${icon('gift')}</span><b>$0</b><span>For personal use, every feature</span></li>
      <li class="stat tint-sky grain"><span class="stat-icon">${icon('users')}</span><b>$6</b><span>A month for your whole team</span></li>
      <li class="stat tint-butter grain"><span class="stat-icon">${icon('store')}</span><b>30</b><span>Add-on apps</span></li>
      <li class="stat tint-peach grain"><span class="stat-icon">${icon('landmark')}</span><b>6</b><span>Ways to get paid</span></li>
    </ul>
  </div>
</section>

<section class="section how" id="how">
  <div class="wrap">
    <div class="section-head center">
      <span class="eyebrow">How it works</span>
      <h2 class="h2">From a running timer to a paid invoice</h2>
    </div>
    <ol class="flow">
      <li class="flow-step">
        <div class="flow-art tint-sage grain" aria-hidden="true">
          <div class="mini mini-timer"><i class="dot"></i><div><b>1:24:08</b><small>Homepage copy</small></div><span class="mini-stop"><i></i></span></div>
        </div>
        <span class="flow-num">Step</span>
        <h3>Track</h3>
        <p>Start the timer, or type the hours in later.</p>
      </li>
      <li class="flow-step">
        <div class="flow-art tint-peach grain" aria-hidden="true">
          <div class="mini mini-invoice">
            <div class="row"><span>Homepage copy</span><b>$171.25</b></div>
            <div class="row"><span>Pricing page</span><b>$131.25</b></div>
            <div class="row total"><span>Total</span><b>$302.50</b></div>
          </div>
        </div>
        <span class="flow-num">Step</span>
        <h3>Invoice</h3>
        <p>Tick the hours. Each one becomes a line.</p>
      </li>
      <li class="flow-step">
        <div class="flow-art tint-sky grain" aria-hidden="true">
          <div class="mini mini-paid"><span class="pill sent">Sent</span>${icon('arrow-right')}<span class="stamp">Paid</span></div>
        </div>
        <span class="flow-num">Step</span>
        <h3>Get paid</h3>
        <p>Send the PDF yourself and mark it paid.</p>
      </li>
    </ol>
  </div>
</section>

<section class="section-tight paper-band" id="features">
  <div class="wrap">
    <div class="section-head center" style="margin-bottom:var(--space-8)">
      <span class="eyebrow">What is in it</span>
      <h2 class="h2">The work, the hours and the money</h2>
    </div>
    <div class="tiles">
      ${FEATURES.map((f) => `<a class="tile" href="/features/${f.slug}">
        <div class="tile-art tint-${f.tint} grain">${f.mock()}</div>
        <div class="tile-copy">
          <span class="eyebrow eyebrow-accent">${icon(f.icon, 'style="width:14px;height:14px"')} ${f.eyebrow}</span>
          <h3>${f.title}</h3>
          <p>${f.text}</p>
          <span class="go">Learn more ${arrow()}</span>
        </div>
      </a>`).join('\n      ')}
    </div>
  </div>
</section>

<section class="section store-band" id="app-store">
  <div class="wrap">
    <div class="store-hero">
      <div class="store-copy">
        <span class="eyebrow">App Store</span>
        <h2 class="h2">Thirty small apps. All included.</h2>
        <p class="lede">Add only what you need. Each app opens in a window, and many bring a widget for the desk.</p>
        <ul class="chips">
          <li>Finance</li><li>Clients</li><li>Time</li><li>Productivity</li><li>Utilities</li><li>Games</li>
        </ul>
        <div class="btn-row" style="margin-top:var(--space-7)"><a class="btn btn-primary" href="/features/app-store">See every app ${arrow()}</a></div>
      </div>
    </div>
    <div class="store-art" data-store>${storeMock()}</div>
  </div>
  <div class="marquee" aria-hidden="true">
    <div class="marquee-row">${[...STORE_APPS, ...STORE_APPS].map(([n, , ic, r]) => `<span class="mq">${storeIcon(n, ic, r, 34)}<b>${n}</b></span>`).join('')}</div>
    <div class="marquee-row rev">${[...STORE_APPS.slice(15), ...STORE_APPS.slice(0, 15), ...STORE_APPS.slice(15), ...STORE_APPS.slice(0, 15)].map(([n, , ic, r]) => `<span class="mq">${storeIcon(n, ic, r, 34)}<b>${n}</b></span>`).join('')}</div>
  </div>
</section>

<section class="section-tight" id="anywhere">
  <div class="wrap">
    <div class="section-head center" style="margin-bottom:var(--space-8)">
      <span class="eyebrow">Beyond the browser tab</span>
      <h2 class="h2">The timer, wherever you work</h2>
    </div>
    <div class="duo">
      <div class="tint-butter grain">
        <span class="eyebrow">${icon('chrome', 'style="width:14px;height:14px"')} Chrome extension</span>
        <h3 class="h3">In your toolbar</h3>
        <p>Start and stop from any tab. <kbd class="kbd">Alt</kbd> + <kbd class="kbd">Shift</kbd> + <kbd class="kbd">T</kbd> works too.</p>
        ${extensionMock()}
        <div class="btn-row"><a class="btn btn-paper" href="/extension">Get the extension ${arrow()}</a></div>
      </div>
      <div class="tint-lavender grain">
        <span class="eyebrow">${icon('laptop', 'style="width:14px;height:14px"')} Mac app</span>
        <h3 class="h3">In your menu bar</h3>
        <p>The running time sits next to your clock. One click opens the week.</p>
        ${macMock()}
        <div class="btn-row"><a class="btn btn-paper" href="/features/time-tracking#mac">How it works ${arrow()}</a></div>
      </div>
    </div>
  </div>
</section>

<section class="section-tight">
  <div class="wrap">
    <div class="section-head center" style="margin-bottom:var(--space-8)">
      <span class="eyebrow">Security and privacy</span>
      <h2 class="h2">Your books stay yours</h2>
    </div>
    <div class="cards four">
      <div class="card"><span class="icon-tile tint-lavender">${icon('key-round')}</span><h3>Two-factor sign-in</h3><p>With ten recovery codes.</p></div>
      <div class="card"><span class="icon-tile tint-sky">${icon('monitor-smartphone')}</span><h3>Every device, listed</h3><p>Sign any of them out.</p></div>
      <div class="card"><span class="icon-tile tint-butter">${icon('mail-check')}</span><h3>Codes, not links</h3><p>Email changes are confirmed.</p></div>
      <div class="card"><span class="icon-tile tint-sage">${icon('download')}</span><h3>Your data, as CSV</h3><p>Export it any time.</p></div>
    </div>
  </div>
</section>

<section class="section-tight" id="teams">
  <div class="wrap">
    <div class="team-band">
      <div class="team-copy">
        <span class="eyebrow">${icon('users', 'style="width:14px;height:14px"')} Teams</span>
        <h2 class="h2">Bring your team into the same desk</h2>
        <p class="lede">A team space holds the team&rsquo;s clients, projects, time and invoices. Everybody in it sees the same work, every project has an owner, and your personal space stays your own.</p>
        <ul class="team-points">
          <li>${tick()}<span>Up to 30 people, one price: $6 a month</span></li>
          <li>${tick()}<span>Invite by email; joining is free</span></li>
          <li>${tick()}<span>Owners on projects, and who tracked what</span></li>
          <li>${tick()}<span>Invoices from the whole team&rsquo;s hours</span></li>
        </ul>
        <div class="btn-row"><a class="btn btn-primary" href="/features/teams">How teams work ${arrow()}</a><a class="btn btn-paper" href="/pricing">Compare plans</a></div>
      </div>
      <div class="team-art" aria-hidden="true">
        ${teamMock()}
      </div>
    </div>
  </div>
</section>

<section class="section-tight paper-band" id="pricing">
  <div class="wrap">
    <div class="section-head center" style="margin-bottom:var(--space-8)">
      <span class="eyebrow">Pricing</span>
      <h2 class="h2">Free for you. $6 for your team.</h2>
      <p class="lede">Personal is everything Involets does, free. Team adds a shared space for up to 30 people, for one price.</p>
    </div>
    ${planCards({ compact: true })}
    <p class="center muted" style="margin-top:var(--space-7)"><a href="/pricing">Compare the plans feature by feature</a></p>
  </div>
</section>

<section class="section-tight" id="faq">
  <div class="wrap">
    <div class="section-head center" style="margin-bottom:var(--space-7)">
      <span class="eyebrow">Questions</span>
      <h2 class="h2">What people ask first</h2>
    </div>
    ${faq(HOME_FAQ)}
    <p class="center muted" style="margin-top:var(--space-7)">More in the <a href="/help">help centre</a>.</p>
  </div>
</section>
${closing({ secondary: false })}
`;

  return { route: '/', file: 'index.html', html: page({
    route: '/',
    title: 'Involets: free time tracking and invoicing for freelancers and teams',
    description: 'Free time tracking and invoicing for freelancers, and a $6 a month team plan for up to 30 people. Track hours, make PDF invoices, see what you earned.',
    ld: [
      {
        ...APP_LD,
        description: 'Time tracking and invoicing for freelancers and small teams, drawn as a desktop: a timer, a timesheet, projects, clients, PDF invoices, reports and shared team spaces.',
        image: SITE + '/site/shots/desk.webp',
        publisher: { '@id': SITE + '/#org' },
        featureList: ['Time tracking with a timer and timesheet', 'Invoices from tracked time', 'PDF invoices with your logo', 'Hourly and fixed-price projects', 'Reports', 'Shared team spaces for up to 30 people', 'Project owners and team roles', 'Chrome extension timer', 'Two-factor sign-in', 'CSV export'],
      },
      faqLd(HOME_FAQ),
    ],
    body,
  }) };
}
