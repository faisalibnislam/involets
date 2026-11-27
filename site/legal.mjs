/* /privacy, /terms, /support, /extension, /mac and the 404 page, as static HTML.
 *
 * These were Design Components drawn in the browser, which left a crawler
 * an empty page: no heading, no text. They are generated here like the rest
 * of the site.
 *
 * The privacy policy and the terms are also shown inside the desk, from
 * IVPAGES in app/involets-pages.8.jsx, and that file stays the one place
 * their words live: this module reads them out of it at build time. The
 * support FAQ is read from there too. Change the words there, then rebuild.
 * The extension page's words came from app/involets-ext.jsx (Extension),
 * which still draws the popup inside the real extension.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { page, icon, arrow, closing, faq, faqLd, crumbs, crumbsLd, esc, SIGNUP, CHROME_STORE, APP_STORE } from './layout.mjs';
import { extensionMock, macMock, iosPhoneMock, iosPadMock } from './mocks.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(ROOT, 'public/app/involets-pages.8.jsx'), 'utf8');

const squash = (t) => t.replace(/\s+/g, ' ').trim();

/* One document's <article> out of the JSX, as HTML. The documents are
   written with a handful of components (Stamp, H1, Lede, H2, P, List), so
   this reads exactly those and fails the build if it finds none. */
function article(fn) {
  const start = SRC.indexOf('function ' + fn + '(');
  if (start < 0) throw new Error('No ' + fn + ' in involets-pages.8.jsx');
  const a = SRC.indexOf('<article>', start), b = SRC.indexOf('</article>', a);
  const jsx = SRC.slice(a + 9, b);
  const out = { stamp: '', h1: '', lede: '', html: '' };
  const rx = /<(Stamp|H1|Lede|H2|P)>([\s\S]*?)<\/\1>|<List items=\{\[([\s\S]*?)\]\}\s*\/>/g;
  let m, n = 0;
  while ((m = rx.exec(jsx))) {
    n += 1;
    if (m[3] !== undefined) {
      const items = [...m[3].matchAll(/'((?:\\.|[^'\\])*)'/g)].map((x) => x[1].replace(/\\'/g, "'"));
      out.html += `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>\n`;
      continue;
    }
    const text = squash(m[2]);
    if (m[1] === 'Stamp') out.stamp = text;
    else if (m[1] === 'H1') out.h1 = text;
    else if (m[1] === 'Lede') out.lede = text;
    else if (m[1] === 'H2') out.html += `<h2>${esc(text)}</h2>\n`;
    else out.html += `<p>${esc(text).replace(/support@involets\.com/g, '<a href="mailto:support@involets.com">support@involets.com</a>').replace(/www\.spacecherries\.com/g, '<a href="https://www.spacecherries.com">www.spacecherries.com</a>')}</p>\n`;
  }
  if (n < 5 || !out.h1) throw new Error('Could not read ' + fn + ' from involets-pages.8.jsx');
  return out;
}

function docPage({ route, fn, title, description, other }) {
  const d = article(fn);
  const trail = [['/', 'Home'], [route, d.h1]];
  const body = `
<header class="page-head">
  <div class="wrap">
    ${crumbs(trail)}
    <div style="max-width:46rem">
      <p class="muted small" style="margin-top:var(--space-6)">${esc(d.stamp)}</p>
      <h1 class="display">${esc(d.h1)}</h1>
      <p class="lede">${esc(d.lede)}</p>
    </div>
  </div>
</header>
<section class="section-tight" style="padding-top:var(--space-8)">
  <div class="wrap">
    <article class="prose guide">
${d.html}      <p class="muted">${other}</p>
    </article>
  </div>
</section>`;
  return {
    route,
    file: route.slice(1) + '.html',
    html: page({ route, title, description, ld: [crumbsLd(trail)], body }),
  };
}

/* ---------------------------------------------------------------- support */
function supportFaq() {
  const a = SRC.indexOf('const FAQ = ['), b = SRC.indexOf('];', a);
  // eslint-disable-next-line no-new-func
  const items = new Function('return ' + SRC.slice(a + 12, b + 1))();
  if (!items.length) throw new Error('No support FAQ in involets-pages.8.jsx');
  return items.map((i) => ({ q: i.q, a: `<p>${esc(i.a)}</p>` }));
}

const TOPICS = ['Invoices', 'Time tracking', 'Projects and clients', 'Apps and widgets', 'My account', 'Something is broken', 'Something else'];

function support() {
  const route = '/support';
  const trail = [['/', 'Home'], [route, 'Support']];
  const items = supportFaq();
  const body = `
<header class="page-head">
  <div class="wrap">
    ${crumbs(trail)}
    <div style="max-width:46rem">
      <span class="eyebrow eyebrow-accent" style="margin-top:var(--space-6)">${icon('life-buoy', 'style="width:14px;height:14px"')} Support</span>
      <h1 class="display">How can we help?</h1>
      <p class="lede">One person answers these, usually within a working day. Tell us what you were doing and what happened instead. That’s almost always enough for us to fix it.</p>
    </div>
  </div>
</header>
<section class="section-tight" style="padding-top:0">
  <div class="wrap">
    <div class="feature" style="align-items:start">
      <form class="card sp-form" data-support novalidate>
        <div class="sp-done" hidden><b></b><span></span></div>
        <label class="calc-field" for="sp-topic"><span class="calc-label">What is this about</span>
          <span class="calc-input"><select id="sp-topic" name="topic">${TOPICS.map((t) => `<option>${esc(t)}</option>`).join('')}</select></span></label>
        <label class="calc-field" for="sp-email"><span class="calc-label">Your email</span>
          <span class="calc-input"><input id="sp-email" name="email" type="email" autocomplete="email" placeholder="you@studio.com"></span>
          <small>The address you signed up with, so we can find your account</small></label>
        <label class="calc-field" for="sp-subject"><span class="calc-label">Subject</span>
          <span class="calc-input"><input id="sp-subject" name="subject" placeholder="The timer did not start"></span></label>
        <label class="calc-field" for="sp-body"><span class="calc-label">What happened</span>
          <textarea id="sp-body" name="body" rows="6" placeholder="I pressed Start on the desk and the clock stayed at 0:00."></textarea>
          <small>What you did, and what the app did instead</small></label>
        <input class="sp-trap" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <p class="sp-err" role="alert" hidden></p>
        <div class="btn-row" style="margin-top:0">
          <button class="btn btn-primary" type="submit">${icon('send')} Send message</button>
          <span class="muted small">Signed in on this browser? It goes to the Support app on your desk too.</span>
        </div>
      </form>
      <div>
        <div class="cards" style="grid-template-columns:1fr">
          <div class="card"><span class="icon-tile tint-sky">${icon('life-buoy')}</span><h2 class="card-h">From your desk</h2><p>Open Support on your desk to see every ticket and its replies.</p></div>
          <div class="card"><span class="icon-tile tint-sage">${icon('mail')}</span><h2 class="card-h">By email</h2><p>Write to <a href="mailto:support@involets.com">support@involets.com</a>, or reply to any email we send you and it goes into the same ticket.</p></div>
          <div class="card"><span class="icon-tile tint-butter">${icon('book-open')}</span><h2 class="card-h">The help center</h2><p>Step-by-step answers for every part of the desk. <a href="/help">Search the help center</a>.</p></div>
        </div>
      </div>
    </div>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head center"><h2 class="h3">Answers to the usual questions</h2></div>
    ${faq(items)}
    <p class="center muted" style="margin-top:var(--space-7)">The small print: <a href="/privacy">privacy policy</a> and <a href="/terms">terms of service</a>.</p>
  </div>
</section>`;
  return {
    route,
    file: 'support.html',
    html: page({
      route,
      title: 'Support: ask a person, get an answer · Involets',
      description: 'Help with Involets: open a ticket that a person answers, usually within a working day, or read the answers to the questions people ask most.',
      ld: [crumbsLd(trail), faqLd(items)],
      body,
    }),
  };
}

/* -------------------------------------------------------------- extension */
const EXT_FAQ = [
  { q: 'Is the Involets Chrome extension free?', a: '<p>Yes. It’s part of Involets on both plans, and works with a free Personal account.</p>' },
  { q: 'Which browsers does it work in?', a: '<p>Chrome, Edge and Brave: any browser that installs Chrome extensions.</p>' },
  { q: 'Where do I get it?', a: '<p>From the <a href="' + CHROME_STORE + '">Chrome Web Store</a>. Edge and Brave install it from there too, and it keeps itself up to date.</p>' },
  { q: 'Does the extension read the pages I visit?', a: '<p>No. It shows your own projects and the day’s entries, and starts and stops your timer. It doesn’t read the page you’re on at all.</p>' },
];

function extension() {
  const route = '/extension';
  const trail = [['/', 'Home'], [route, 'Chrome extension']];
  const notes = [
    ['keyboard', 'One shortcut', 'Alt+Shift+T opens the popup with the field focused, and the same keys stop a running timer.'],
    ['badge-check', 'The toolbar wears the clock', 'While something is running the button carries the elapsed time, so you can see it from whatever tab you’re on.'],
    ['cloud-off', 'Offline is normal', 'The clock keeps going. An entry made offline lands on the desk when the connection comes back.'],
    ['folder', 'It never invents a project', 'You start from work already on your desk. There’s no way to make a project, a client or an invoice from here.'],
    ['user', 'It says whose desk it is', 'Your name, your address and your picture sit in the head, so you can’t mistake one account for another.'],
    ['bell-off', 'It doesn’t interrupt', 'It sends no notifications or nudges and never asks about idle time. It just keeps counting.'],
  ];
  const steps = [
    ['Add it to Chrome', 'Open Involets on the <a href="' + CHROME_STORE + '">Chrome Web Store</a> and press <strong>Add to Chrome</strong>. Edge and Brave install it from the same page.'],
    ['Pin it', 'Involets appears in your toolbar. If it’s hiding under the puzzle piece, pin it.'],
    ['Sign in', 'Open the popup and sign in with your Involets email and password, or press <strong>Connect to your desk</strong> to take the session from the desk you’re already signed in to, with no password at all.'],
  ];
  const body = `
<header class="page-head">
  <div class="wrap">
    ${crumbs(trail)}
    <div class="feature" style="align-items:center;margin-top:var(--space-6)">
      <div>
        <span class="eyebrow eyebrow-accent">${icon('chrome', 'style="width:14px;height:14px"')} Involets for Chrome</span>
        <h1 class="display">A time tracker in your Chrome toolbar</h1>
        <p class="lede">Start and stop the clock without leaving what you’re doing, and see what today comes to. It’s the same timer as the one on your desk, with the same projects and the same figures.</p>
        <div class="btn-row">
          <a class="btn btn-primary btn-lg" href="${CHROME_STORE}">${icon('chrome')} Add to Chrome</a>
          <a class="btn btn-paper btn-lg" href="${SIGNUP}" data-auth="signup">Make a free account</a>
        </div>
        <p class="muted small" style="margin-top:var(--space-4)">It’s free and works in Chrome, Edge and Brave. You’ll need an Involets account.</p>
      </div>
      <div class="feature-art tint-sage grain ext-art">${extensionMock()}</div>
    </div>
  </div>
</header>
<section class="section-tight">
  <div class="wrap">
    <div class="card ext-steps">
      <h2 class="h3">Installing it takes a few seconds</h2>
      <ol>
        ${steps.map(([h, t], i) => `<li><span class="ext-n">${i + 1}</span><div><h3>${esc(h)}</h3><p>${t}</p></div></li>`).join('\n        ')}
      </ol>
      <p class="muted small">Installed the earlier copy from a folder? Remove it at <code>chrome://extensions</code> after adding this one; the store copy updates itself.</p>
    </div>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head"><h2 class="h3">One job, done properly</h2><p class="muted" style="margin-top:var(--space-2)">And a short list of things it deliberately leaves to the desk.</p></div>
    <div class="cards">
      ${notes.map(([ic, h, t], i) => `<div class="card"><span class="icon-tile tint-${['sky', 'sage', 'butter', 'peach', 'lavender', 'coral'][i]}">${icon(ic)}</span><h3 class="card-h">${esc(h)}</h3><p>${esc(t)}</p></div>`).join('\n      ')}
    </div>
    <p class="muted" style="margin-top:var(--space-6)">Step-by-step help: <a href="/help/use-the-chrome-extension">Install and use the Chrome extension</a>. The same timer is in your <a href="/mac">Mac menu bar</a>.</p>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head center"><h2 class="h3">The Chrome extension: what people ask</h2></div>
    ${faq(EXT_FAQ)}
  </div>
</section>
${closing()}`;
  return {
    route,
    file: 'extension.html',
    html: page({
      route,
      title: 'Time tracker Chrome extension, free · Involets',
      description: 'The Involets timer in your Chrome toolbar: start and stop it from any tab with Alt+Shift+T, and see today’s total. Free; works in Chrome, Edge and Brave.',
      ld: [crumbsLd(trail), faqLd(EXT_FAQ), {
        '@type': 'SoftwareApplication', name: 'Involets for Chrome', applicationCategory: 'BusinessApplication',
        operatingSystem: 'Chrome, Edge, Brave', installUrl: CHROME_STORE, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      }],
      body,
    }),
  };
}

/* ------------------------------------------------------------ iphone, ipad */
/* The native app in ios/ (ios/README.md is what it does and does not do).
   APP_STORE is a placeholder until the listing is public. */
const IOS_FAQ = [
  { q: 'Is the Involets iPhone and iPad app free?', a: '<p>Yes. It’s part of Involets on both plans, and works with a free Personal account.</p>' },
  { q: 'Which devices does it run on?', a: '<p>Any iPhone or iPad with iOS 26 or iPadOS 26 or later. It’s one app for both, and on an iPad it uses the extra room to put a list beside the record you open.</p>' },
  { q: 'Is it the same as the desk?', a: '<p>It works on the same account and the same records, so a change on your phone is on your desk too. It holds the desk’s core: Overview, Timesheet, Projects, Clients, Invoices, Reports, Trash and Account. Search, Brand, Support and the rest of Settings stay on the desk, and Account links to them.</p>' },
  { q: 'Does it work offline?', a: '<p>The timer does: what you start and stop is kept and sent when you’re back online. Everything else shows what it last loaded, read-only until the connection returns.</p>' },
  { q: 'Does it track a company’s time?', a: '<p>Yes. Switch to the company’s space from the top of the home screen, and the timer, projects, clients, invoices and reports are the company’s.</p>' },
  { q: 'Is there an Android app?', a: '<p>Not yet. On an Android phone, open the desk in your browser; it lays itself out for a phone.</p>' },
];

function ios() {
  const route = '/ios';
  const trail = [['/', 'Home'], [route, 'iPhone and iPad app']];
  const notes = [
    ['lock', 'The timer on your lock screen', 'While the timer runs, a Live Activity shows it on the lock screen, with Stop right there.'],
    ['layout-grid', 'A widget for your home screen', 'Today’s total and one button to start or stop, without opening the app.'],
    ['file-text', 'Invoices you can send', 'Make an invoice from your unbilled hours, mark it sent or paid, and share its PDF from your phone.'],
    ['tablet', 'Wider on an iPad', 'The same apps, with the list beside what you open: an invoice next to the others, a day next to its week.'],
    ['cloud-off', 'Offline is normal', 'The timer keeps going without a connection, and starts and stops are sent in order when you’re back.'],
    ['bell', 'Reminders on the device', 'A daily nudge to track your time, a note when the timer has run for hours, and a heads-up two days before a sent invoice is due. They’re kept on your phone.'],
  ];
  const steps = [
    ['Get it from the App Store', 'Search for Involets on the <a href="' + APP_STORE + '">App Store</a>, or press <strong>Download on the App Store</strong> on this page from your iPhone or iPad.'],
    ['Sign in', 'Use your Involets email and password, or press <strong>Continue with Apple</strong> or <strong>Continue with Google</strong>. Your desk, projects and invoices are there when you open it.'],
    ['Start the timer', 'Press Start on the timer card. The time shows on your lock screen until you stop it.'],
  ];
  const body = `
<header class="page-head">
  <div class="wrap">
    ${crumbs(trail)}
    <div class="feature" style="align-items:center;margin-top:var(--space-6)">
      <div>
        <span class="eyebrow eyebrow-accent">${icon('smartphone', 'style="width:14px;height:14px"')} Involets for iPhone and iPad</span>
        <h1 class="display">Time tracking and invoicing on your iPhone and iPad</h1>
        <p class="lede">Start and stop the timer, check your week and send an invoice from your phone. It’s the same account as your desk, with the same projects, clients and figures.</p>
        <div class="btn-row">
          <a class="btn btn-primary btn-lg" href="${APP_STORE}">${icon('download')} Download on the App Store</a>
          <a class="btn btn-paper btn-lg" href="${SIGNUP}" data-auth="signup">Make a free account</a>
        </div>
        <p class="muted small" style="margin-top:var(--space-4)">It’s free, and runs on iOS 26 and iPadOS 26 or later. You’ll need an Involets account.</p>
      </div>
      <div class="feature-art tint-butter grain ext-art">${iosPhoneMock()}</div>
    </div>
  </div>
</header>
<section class="section-tight">
  <div class="wrap">
    <div class="card ext-steps">
      <h2 class="h3">Getting started takes a minute</h2>
      <ol>
        ${steps.map(([h, t], i) => `<li><span class="ext-n">${i + 1}</span><div><h3>${esc(h)}</h3><p>${t}</p></div></li>`).join('\n        ')}
      </ol>
    </div>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head"><h2 class="h3">The desk’s core, made for a phone</h2><p class="muted" style="margin-top:var(--space-2)">Eight apps on the wallpaper: Overview, Timesheet, Projects, Clients, Invoices, Reports, Trash and Account. Each one opens full screen, with Back and Home in its bar.</p></div>
    <div class="cards">
      ${notes.map(([ic, h, t], i) => `<div class="card"><span class="icon-tile tint-${['sky', 'sage', 'butter', 'peach', 'lavender', 'coral'][i]}">${icon(ic)}</span><h3 class="card-h">${esc(h)}</h3><p>${esc(t)}</p></div>`).join('\n      ')}
    </div>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="feature-art tint-sky grain ios-pair">${iosPadMock()}${iosPhoneMock()}</div>
    <p class="muted" style="margin-top:var(--space-6)">Step-by-step help: <a href="/help/use-the-iphone-and-ipad-app">Use the iPhone and iPad app</a>. The same timer is in your <a href="/mac">Mac menu bar</a> and your <a href="/extension">Chrome toolbar</a>.</p>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head center"><h2 class="h3">The iPhone and iPad app: what people ask</h2></div>
    ${faq(IOS_FAQ)}
  </div>
</section>
${closing()}`;
  return {
    route,
    file: 'ios.html',
    html: page({
      route,
      title: 'Time tracking and invoicing app for iPhone and iPad, free · Involets',
      description: 'Involets for iPhone and iPad: the timer on your lock screen, a home screen widget, and your projects, clients, invoices and reports. Free; iOS 26 and iPadOS 26.',
      ld: [crumbsLd(trail), faqLd(IOS_FAQ), {
        '@type': 'SoftwareApplication', name: 'Involets for iPhone and iPad', applicationCategory: 'BusinessApplication',
        operatingSystem: 'iOS 26, iPadOS 26', installUrl: APP_STORE, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      }],
      body,
    }),
  };
}

/* -------------------------------------------------------------------- mac */
/* The download is public/downloads/Involets.dmg, made by macos/build.sh --dmg
   and committed, since Vercel cannot build a Mac app. MAC_DMG is its one
   address; the desk's user menu links to the same file. */
export const MAC_DMG = '/downloads/Involets.dmg';
/* the last build of the old app (macos/, 1.15.08), for Macs below macOS 26 */
export const MAC_DMG_LEGACY = '/downloads/Involets-legacy.dmg';
const MAC_FAQ = [
  { q: 'Is the Involets Mac app free?', a: '<p>Yes. It’s part of Involets on both plans, and works with a free Personal account.</p>' },
  { q: 'Which Macs does it run on?', a: `<p>Any Mac with macOS 26 or later, Apple silicon or Intel. It’s one download for both. On macOS 13 to 15, <a href="${MAC_DMG_LEGACY}" download>the previous version</a> still works and keeps your timer in step.</p>` },
  { q: 'Do I need the Chrome extension as well?', a: '<p>No. Either one is enough, and they’re the same timer: start it in the menu bar and stop it in Chrome, or the other way round.</p>' },
  { q: 'Does it track a company’s time?', a: '<p>Yes. If you’re in a company, switch to its space under the panel’s head and the timer tracks against the company’s projects.</p>' },
  { q: 'How do I remove it?', a: '<p>Quit it from its menu, then drag Involets from your Applications folder to the Bin. Your time is in your account, not on the Mac, so nothing is lost.</p>' },
];

function mac() {
  const route = '/mac';
  const trail = [['/', 'Home'], [route, 'Mac app']];
  const notes = [
    ['clock', 'The menu bar wears the clock', 'While something runs, the time sits beside your Mac’s own clock, so you can see it from any app you’re in.'],
    ['keyboard', 'A shortcut from anywhere', 'Option+Shift+T starts and stops the timer whichever app is in front. Turn it on in Settings.'],
    ['pin', 'Keep it open', 'Drag the panel away from the menu bar and it stays in a small window above your work, instead of closing when you click away.'],
    ['coffee', 'It notices when you were away', 'If your Mac sat idle or locked with the clock running, it asks whether to keep that time or stop the clock when you left.'],
    ['cloud-off', 'Offline is normal', 'The clock keeps going without a connection. What you start and stop is sent when you’re back.'],
    ['folder', 'It never invents a project', 'You start from work already on your desk. Projects, clients and invoices are made on the desk.'],
  ];
  const steps = [
    ['Download Involets', 'One disk image for every Mac, Apple silicon or Intel.'],
    ['Drag it into Applications', 'Open <strong>Involets.dmg</strong> and drag Involets onto the Applications folder beside it.'],
    ['Open it and sign in', 'Open Involets from Applications. Its mark appears in the menu bar; click it and press <strong>Connect This Mac</strong>. Your browser opens your desk and signs this Mac in, with no password to type. You can also sign in with your email or Google.'],
  ];
  const body = `
<header class="page-head">
  <div class="wrap">
    ${crumbs(trail)}
    <div class="feature" style="align-items:center;margin-top:var(--space-6)">
      <div>
        <span class="eyebrow eyebrow-accent">${icon('laptop', 'style="width:14px;height:14px"')} Involets for Mac</span>
        <h1 class="display">A time tracker in your Mac’s menu bar</h1>
        <p class="lede">The running time sits beside your clock, and today’s entries are one click away. It’s the same timer as the one on your desk and in Chrome, with the same projects and the same figures.</p>
        <div class="btn-row">
          <a class="btn btn-primary btn-lg" href="${MAC_DMG}" download data-download="mac">${icon('download')} Download for Mac</a>
          <a class="btn btn-paper btn-lg" href="${SIGNUP}" data-auth="signup">Make a free account</a>
        </div>
        <p class="muted small" style="margin-top:var(--space-4)">It’s free, and runs on macOS 26 or later, on Apple silicon and Intel. You’ll need an Involets account. On an older Mac, <a href="${MAC_DMG_LEGACY}" download>download the previous version</a>.</p>
      </div>
      <div class="feature-art tint-sky grain ext-art">${macMock()}</div>
    </div>
  </div>
</header>
<section class="section-tight">
  <div class="wrap">
    <div class="card ext-steps">
      <h2 class="h3">Installing it takes about a minute</h2>
      <ol>
        ${steps.map(([h, t], i) => `<li><span class="ext-n">${i + 1}</span><div><h3>${esc(h)}</h3><p>${t}</p></div></li>`).join('\n        ')}
      </ol>
    </div>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head"><h2 class="h3">The timer, where your eyes already are</h2><p class="muted" style="margin-top:var(--space-2)">And the panel is the one you know from Chrome: the week, the day’s entries, play and stop.</p></div>
    <div class="cards">
      ${notes.map(([ic, h, t], i) => `<div class="card"><span class="icon-tile tint-${['sky', 'sage', 'butter', 'peach', 'lavender', 'coral'][i]}">${icon(ic)}</span><h3 class="card-h">${esc(h)}</h3><p>${esc(t)}</p></div>`).join('\n      ')}
    </div>
    <p class="muted" style="margin-top:var(--space-6)">Step-by-step help: <a href="/help/use-the-mac-app">Install and use the Mac app</a>. The same timer is in your <a href="/extension">Chrome toolbar</a>.</p>
  </div>
</section>
<section class="section-tight">
  <div class="wrap">
    <div class="section-head center"><h2 class="h3">The Mac app: what people ask</h2></div>
    ${faq(MAC_FAQ)}
  </div>
</section>
${closing()}`;
  return {
    route,
    file: 'mac.html',
    html: page({
      route,
      title: 'Time tracker for the Mac menu bar, free · Involets',
      description: 'The Involets timer in your Mac menu bar: the running time beside your clock, today’s entries a click away, and Option+Shift+T from any app. Free; Apple silicon and Intel.',
      ld: [crumbsLd(trail), faqLd(MAC_FAQ)],
      body,
    }),
  };
}

/* -------------------------------------------------------------------- 404 */
function notFound() {
  const body = `
<header class="page-head">
  <div class="wrap">
    <div style="max-width:46rem;margin-top:var(--space-6)">
      <span class="eyebrow eyebrow-accent">Page not found</span>
      <h1 class="display">That page isn’t here</h1>
      <p class="lede">The address may be mistyped, or the page has moved. These are the places people usually mean.</p>
      <div class="btn-row">
        <a class="btn btn-primary btn-lg" href="/">Go to the home page ${arrow()}</a>
        <a class="btn btn-paper btn-lg" href="/app">Open your desk</a>
      </div>
    </div>
  </div>
</header>
<section class="section-tight" style="padding-top:0">
  <div class="wrap">
    <div class="cards four">
      ${[['/features', 'Features', 'Everything Involets does'], ['/pricing', 'Pricing', 'Free, or $6 a month for your company'], ['/help', 'Help center', 'Step-by-step answers'], ['/support', 'Support', 'Ask a person']].map(([h, t, d]) => `<a class="card" href="${h}"><h2 class="card-h">${t}</h2><p>${d}</p><span class="go">Go ${arrow()}</span></a>`).join('\n      ')}
    </div>
  </div>
</section>`;
  return {
    route: '/404',
    file: '404.html',
    sitemap: false,
    html: page({ route: '/404', title: 'Page not found · Involets', description: 'This page is not here. Find Involets features, pricing, help and support.', noindex: true, body }),
  };
}

export function legalPages() {
  return [
    docPage({
      route: '/privacy', fn: 'Privacy',
      title: 'Privacy policy: what Involets keeps and why · Involets',
      description: 'What Involets stores, why it stores it, and how to export or delete it. No advertising, no trackers following you around, nothing sold on.',
      other: 'Looking for the agreement instead? Read the <a href="/terms">terms of service</a>.',
    }),
    docPage({
      route: '/terms', fn: 'Terms',
      title: 'Terms of service · Involets',
      description: 'The terms you agree to by using Involets: free for personal use, the Company plan at $6 a month, not per person, and your data is yours.',
      other: 'What we hold and what we never look at is in the <a href="/privacy">privacy policy</a>.',
    }),
    support(),
    extension(),
    ios(),
    mac(),
    notFound(),
  ];
}
