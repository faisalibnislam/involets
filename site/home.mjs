/* The home page. Every claim on it is something the desk does today. Kept
   short on purpose: the live desk in the hero does most of the explaining. */
import { page, icon, arrow, closing, faq, faqLd, SITE, SIGNUP, APP_LD, OG_IMAGE, CHROME_STORE } from './layout.mjs';
import { planCards } from './plans.mjs';
import { teamScene, securityMock, anywhereScene, deskMock, phoneMock, timesheetMock, invoicesMock, projectsMock, reportsMock, storeMock, timesheetPhone, invoicesPhone, projectsPhone, reportsPhone, storePhone, securityPhone, storeIcon, STORE_APPS } from './mocks.mjs';

export const HOME_FAQ = [
  { q: 'Is Involets free?', a: '<p>Yes, for personal use. The free Personal plan has every feature, and it never asks for a card.</p>' },
  { q: 'What does the Company plan add?', a: '<p>Shared company spaces, where up to 30 people track time, run projects and invoice together. Each company has its own details, invoice branding and payment methods, every project has an owner, and roles decide who can invite. One plan covers every company you run, for $6 a month or $60 a year. <a href="/features/companies">See how companies work</a>.</p>' },
  { q: 'Is the Company plan priced per person?', a: '<p>No. $6 a month covers everyone, whether a company is two people or thirty. The people you invite join free.</p>' },
  { q: 'How is Involets different from Harvest?', a: '<p>Both track time and turn it into invoices. Involets is free for one person with no project limit, and $6 a month for a whole company of up to 30 instead of $9 a person. Harvest also emails invoices and takes card payments, which Involets doesn’t do yet. See <a href="/compare/harvest">Involets vs Harvest</a>.</p>' },
  { q: 'Does Involets email my invoices?', a: '<p>No. You download the PDF and send it from your own email, then mark it sent.</p>' },
  { q: 'Does it take payments?', a: '<p>No. Your invoice tells the client how to pay you, and they pay you directly.</p>' },
  { q: 'Can I use it on my phone?', a: '<p>Yes. Involets has an app for iPhone and iPad, with the timer on your lock screen, and on any other phone the desk works in the browser. Either way, you can track time, create invoices and mark them paid.</p>' },
  { q: 'Can I get my data out?', a: '<p>Yes. Export everything as CSV from Settings, whenever you like.</p>' },
];

const FEATURES = [
  { slug: 'time-tracking', tint: 'sage', icon: 'timer', eyebrow: 'Time tracking', title: 'Every hour, on the right day', text: 'One timer runs at a time. Look back over any day, week or month.', mock: timesheetMock, phone: timesheetPhone },
  { slug: 'invoicing', tint: 'peach', icon: 'file-text', eyebrow: 'Invoicing', title: 'Invoices from tracked hours', text: 'Tick the hours, add your tax, download a branded PDF.', mock: invoicesMock, phone: invoicesPhone },
  { slug: 'clients-and-projects', tint: 'sky', icon: 'folder-open', eyebrow: 'Clients and projects', title: 'Hourly or fixed price', text: 'See what each project has billed, what is unbilled and what is left.', mock: projectsMock, phone: projectsPhone },
  { slug: 'reports', tint: 'coral', icon: 'chart-column', eyebrow: 'Reports', title: 'What the month earned', text: 'Billed, unbilled, tracked and your real hourly rate.', mock: reportsMock, phone: reportsPhone },
];

export function home() {
  const body = `
<section class="hero">
  <div class="hero-clouds" aria-hidden="true"></div>
  <div class="wrap">
    <div class="hero-copy">
      <h1 class="display"><span class="eyebrow hero-kicker">Free invoicing app and time tracker</span>Your time, turned into <span class="rotate" aria-hidden="true"><span><i data-w="invoices"></i><i data-w="reports"></i><i data-w="profits"></i><i data-w="invoices"></i></span></span><span class="sr-only">invoices, reports and profits</span></h1>
    </div>

    <div class="demo" id="demo">
      <div class="demo-frame">
        <div class="demo-bar" aria-hidden="true">
          <span class="demo-dots"><i></i><i></i><i></i></span>
          <span class="demo-url">${icon('lock')} involets.com/app</span>
          <span class="demo-live"><i></i>Live demo</span>
        </div>
        <div class="demo-stage" data-demo>
          <div class="demo-boot" aria-hidden="true"><div class="db-wall"></div><div class="db-card"><span class="db-mark"></span><span class="db-bar"></span><span class="db-line">Powering on</span></div></div>
          ${deskMock()}
          <div class="demo-cover">
            <a class="btn btn-primary btn-lg btn-pulse" href="/app" data-demo-start>${icon('mouse-pointer-2')} <span class="wide-only">Click to try it</span><span class="narrow-only">Open the live desk</span></a>
          </div>
        </div>
      </div>
      <div class="demo-phone">
        ${phoneMock()}
      </div>
    </div>

    <div class="hero-after">
      <p class="lede">Involets is a free invoicing app and time tracker for freelancers and small businesses. Track hours, manage fixed-price projects and recurring billing, and create invoices in any currency.</p>
      <div class="btn-row"><a class="btn btn-primary btn-lg" href="${SIGNUP}" data-auth="signup">Start free ${arrow()}</a><a class="btn btn-paper btn-lg" href="#how">See how it works</a></div>
    </div>

  </div>
</section>

<section class="section how" id="how">
  <div class="wrap">
    <div class="section-head center">
      <h2 class="h2">From a running timer to a paid invoice</h2>
    </div>
    <ol class="flow" data-flow>
      <li class="flow-step">
        <div class="flow-art tint-sage grain" aria-hidden="true">
          <div class="mini mini-timer"><i class="dot"></i><div><b data-clock="5048">1:24:08</b><small>Homepage copy</small></div><span class="mini-stop"><i></i></span></div>
        </div>
        <span class="flow-num">Step</span>
        <h3>Track or fixed price</h3>
        <p>Start the timer, type the hours in later, or give the project a fixed price.</p>
      </li>
      <li class="flow-step">
        <div class="flow-art tint-peach grain" aria-hidden="true">
          <div class="mini mini-invoice">
            <div class="row"><span>Homepage copy</span><b data-amt="171.25">$171.25</b></div>
            <div class="row"><span>Pricing page</span><b data-amt="131.25">$131.25</b></div>
            <div class="row total"><span>Total</span><b data-sum>$302.50</b></div>
          </div>
        </div>
        <span class="flow-num">Step</span>
        <h3>Invoice</h3>
        <p>Tick the hours you want to bill. Each one becomes a line on the invoice, with your rate, tax and logo.</p>
      </li>
      <li class="flow-step">
        <div class="flow-art tint-sky grain" aria-hidden="true">
          <div class="mini mini-paid"><span class="pill sent">Sent</span>${icon('arrow-right')}<span class="stamp">Paid</span></div>
        </div>
        <span class="flow-num">Step</span>
        <h3>Get paid</h3>
        <p>Send the PDF from your own email. When the money arrives, mark it paid.</p>
      </li>
    </ol>
  </div>
</section>

<section class="section-tight paper-band" id="features">
  <div class="wrap">
    <div class="tour" data-tour>
      <div class="tour-side">
      <div class="tour-head">
        <h2 class="h2">What you track, and what it earns</h2>
      </div>
      <div class="tour-list" role="tablist" aria-label="What is in it">
        ${FEATURES.map((f, i) => `<div class="tour-item${i === 0 ? ' on' : ''}" data-tint="${f.tint}">
          <button class="tour-tab" type="button" role="tab" id="tour-tab-${f.slug}" aria-controls="tour-${f.slug}" aria-selected="${i === 0}">
            <span class="icon-tile tint-${f.tint}">${icon(f.icon)}</span>
            <span class="tour-words"><b>${f.title}</b><small>${f.text}</small></span>
          </button>
          <a class="go" href="/features/${f.slug}">Learn more about ${f.eyebrow.toLowerCase()} ${arrow()}</a>
          <span class="tour-bar" aria-hidden="true"><i></i></span>
        </div>`).join('\n        ')}
      </div>
      </div>
      <div class="tour-stage tint-${FEATURES[0].tint} grain">
        ${FEATURES.map((f, i) => `<div class="tour-panel${i === 0 ? ' on' : ''}" id="tour-${f.slug}" role="tabpanel" aria-labelledby="tour-tab-${f.slug}"><div class="only-wide">${f.mock()}</div>${f.phone()}</div>`).join('\n        ')}
      </div>
    </div>
    <div class="store-in" id="app-store">
    <div class="store-copy">
        <h3 class="h2">An App Store of add-ons</h3>
        <p class="lede">Add only the apps you&rsquo;ll use. Each one opens in its own window, and many bring a widget for the desk.</p>
        <ul class="chips">
          <li>Finance</li><li>Clients</li><li>Time</li><li>Productivity</li><li>Utilities</li><li>Games</li>
        </ul>
        <div class="btn-row" style="margin-top:var(--space-7)"><a class="btn btn-primary" href="/features/app-store">See every app ${arrow()}</a></div>
    </div>
    <div class="store-art" data-store><div class="only-wide">${storeMock()}</div>${storePhone()}</div>
    </div>
  </div>
  <div class="marquee" aria-hidden="true">
    <div class="marquee-row">${[...STORE_APPS, ...STORE_APPS].map(([n, , ic, r]) => `<span class="mq">${storeIcon(n, ic, r, 34)}<b>${n}</b></span>`).join('')}</div>
    <div class="marquee-row rev">${[...STORE_APPS.slice(15), ...STORE_APPS.slice(0, 15), ...STORE_APPS.slice(15), ...STORE_APPS.slice(0, 15)].map(([n, , ic, r]) => `<span class="mq">${storeIcon(n, ic, r, 34)}<b>${n}</b></span>`).join('')}</div>
  </div>
</section>

<section class="section-tight" id="security">
  <div class="wrap">
    <div class="sec-band">
      <div class="sec-copy">
        <h2 class="h2">Your books stay yours</h2>
        <p class="lede">Only your own sign-in opens your clients, rates and invoices, and you can export all of it whenever you like.</p>
        <ul class="sec-points">
          <li><span class="icon-tile tint-lavender">${icon('key-round')}</span><div><b>Two-factor sign-in</b><small>A code from your authenticator app, plus ten recovery codes.</small></div></li>
          <li><span class="icon-tile tint-sky">${icon('monitor-smartphone')}</span><div><b>Every device, listed</b><small>See where you&rsquo;re signed in, and sign any of them out.</small></div></li>
          <li><span class="icon-tile tint-butter">${icon('mail-check')}</span><div><b>Email changes by code</b><small>We send a code to confirm a new email address.</small></div></li>
          <li><span class="icon-tile tint-sage">${icon('download')}</span><div><b>Your data, as CSV</b><small>Export everything, any time.</small></div></li>
        </ul>
        <div class="btn-row"><a class="btn btn-paper" href="/features/security">How it&rsquo;s kept safe ${arrow()}</a></div>
      </div>
      <div class="sec-stage tint-lavender grain"><div class="only-wide">${securityMock()}</div>${securityPhone()}</div>
    </div>
  </div>
</section>

<section class="section-tight" id="anywhere">
  <div class="wrap">
    <div class="section-head center" style="margin-bottom:var(--space-8)">
      <h2 class="h2">The timer, wherever you work</h2>
      <p class="lede">One clock in four places: the desk, your iPhone or iPad, the Mac menu bar and your Chrome toolbar. Start it in one and stop it in another.</p>
    </div>
    ${anywhereScene()}
    <div class="scene-ctas">
      <a class="scene-cta" href="/ios"><span class="icon-tile tint-sky">${icon('smartphone')}</span><div><b>iPhone and iPad app</b><small>The timer on your lock screen, and your invoices on your phone.</small></div><span class="go">Get it ${arrow()}</span></a>
      <a class="scene-cta" href="${CHROME_STORE}"><span class="icon-tile tint-butter">${icon('chrome')}</span><div><b>Chrome extension</b><small>The timer in your toolbar, on every tab.</small></div><span class="go">Add to Chrome ${arrow()}</span></a>
      <a class="scene-cta" href="/mac"><span class="icon-tile tint-lavender">${icon('laptop')}</span><div><b>Mac app</b><small>The running time next to your clock.</small></div><span class="go">Get it ${arrow()}</span></a>
    </div>
  </div>
</section>

<section class="section-tight" id="companies">
  <div class="wrap">
    <div class="team-band">
      <div class="team-copy">
        <h2 class="h2">Bring your company into the same desk</h2>
        <p class="lede">A company space holds the company&rsquo;s clients, projects, time and invoices, and every invoice carries the company&rsquo;s own details and branding. Each project has an owner, everyone can see who tracked what, and your personal space stays separate.</p>
        <div class="team-price">
          <b><sup>$</sup>6</b>
          <span><strong>a month, not per person</strong>Up to 30 people in each company. You invite them by email, and they join free.</span>
        </div>
        <div class="btn-row"><a class="btn btn-primary" href="/features/companies">How companies work ${arrow()}</a><a class="btn btn-paper" href="/pricing">Compare plans</a></div>
      </div>
      <div class="team-art">
        ${teamScene()}
      </div>
    </div>
  </div>
</section>

<section class="section-tight paper-band" id="pricing">
  <div class="wrap">
    <div class="section-head center" style="margin-bottom:var(--space-8)">
      <h2 class="h2">Free for you. $6 for your company.</h2>
      <p class="lede">Personal has everything Involets does, and it&rsquo;s free. Company adds shared spaces for up to 30 people each, at one price.</p>
    </div>
    ${planCards({ compact: true })}
    <ul class="plan-promises">
      <li><i class="butter">${icon('credit-card')}</i><span><b>No card for Personal</b><small>Just an email address.</small></span></li>
      <li><i class="sage">${icon('users')}</i><span><b>Members join free</b><small>Only the owner pays.</small></span></li>
      <li><i class="sky">${icon('rotate-ccw')}</i><span><b>Cancel any time</b><small>Company work stays, read-only.</small></span></li>
      <li><i class="grey">${icon('download')}</i><span><b>Your data out as CSV</b><small>From Settings, any time.</small></span></li>
    </ul>
    <div class="btn-row" style="justify-content:center;margin-top:var(--space-7)"><a class="btn btn-paper" href="/pricing">Compare the plans feature by feature ${arrow()}</a></div>
  </div>
</section>

<section class="section-tight" id="faq">
  <div class="wrap">
    <div class="faq-band">
      <div class="faq-side">
        <h2 class="h2">What people ask first</h2>
        <p class="lede">Short answers about plans, payments, phones and your data.</p>
        <div class="faq-ask">
          <span class="icon-tile tint-sky">${icon('message-circle')}</span>
          <b>Still have a question?</b>
          <p>A person answers support tickets, usually within a working day.</p>
          <div class="btn-row"><a class="btn btn-primary" href="/help/contact-support">Ask us ${arrow()}</a><a class="btn btn-paper" href="/help">Help center</a></div>
        </div>
      </div>
      ${faq(HOME_FAQ)}
    </div>
  </div>
</section>
${closing({ secondary: false })}
`;

  return { route: '/', file: 'index.html', html: page({
    route: '/',
    title: 'Free invoicing and time tracking for freelancers · Involets',
    description: 'A free invoicing app and time tracker for freelancers and small businesses. Track hours, make branded PDF invoices in any currency. $6 a month for companies.',
    ld: [
      {
        ...APP_LD,
        description: 'Time tracking and invoicing for freelancers and small companies, drawn as a desktop: a timer, a timesheet, projects, clients, PDF invoices, reports and shared company spaces.',
        image: OG_IMAGE,
        publisher: { '@id': SITE + '/#org' },
        featureList: ['Time tracking with a timer and timesheet', 'Invoices from tracked time', 'PDF invoices with your logo', 'Hourly and fixed-price projects', 'Reports', 'Shared company spaces for up to 30 people', 'Each company\'s own details and invoice branding', 'Project owners and company roles', 'iPhone and iPad app', 'Mac menu bar app', 'Chrome extension timer', 'Two-factor sign-in', 'CSV export'],
      },
      faqLd(HOME_FAQ),
    ],
    body,
  }) };
}
