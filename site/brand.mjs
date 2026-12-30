/* /brand: the brand guidelines, for designers, developers and partners.
 *
 * It documents what ships; it does not decide anything. So whatever can be
 * read from its source is read at build time: the colours out of
 * public/app/skin.css, the project colours out of involets-chrome.jsx, the
 * app icons through icons.mjs, the logo through logo-motion.mjs, the pictures
 * of the product from mocks.mjs (no screenshots on the site). A size or a
 * sentence quoted here was measured or copied from the running product in
 * December 2026: when one changes there, change it here.
 *
 * Its styles and scripts (brand.css, brand.js, logo-motion.js) are its own
 * files, loaded by this page only.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { page, icon, esc, crumbsLd, PLANS } from './layout.mjs';
import { iconSvg } from './icons.mjs';
import { mockShot, phoneMock, macMock, extensionMock, iosPadMock } from './mocks.mjs';
import { invoiceSheet, invoicePage, newInvoice, signIn, socialCard, deskWidgets, deskWindows, deskDock, powerCard, powerLoop, POWER_STEPS } from './brand-screens.mjs';
import { logoMotion, lanes, REVEALS } from './logo-motion.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIN = fs.readFileSync(path.join(ROOT, 'public/app/skin.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const CHROME = fs.readFileSync(path.join(ROOT, 'public/app/involets-chrome.jsx'), 'utf8');

/* ------------------------------------------------------------ the colours */
const TOKENS = new Map();
for (const m of SKIN.matchAll(/(--[\w-]+):\s*([^;}]+);/g)) if (!TOKENS.has(m[1])) TOKENS.set(m[1], m[2].trim());

const parse = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function colour(value) {
  const v = value.trim();
  if (/^#[0-9a-f]{6}$/i.test(v)) return parse(v);
  let m = /^var\((--[\w-]+)\)$/.exec(v);
  if (m && TOKENS.has(m[1])) return colour(TOKENS.get(m[1]));
  m = /^color-mix\(in srgb, (.+?) (\d+)%, (.+)\)$/.exec(v);
  if (m) { const a = colour(m[1]), b = colour(m[3]), p = m[2] / 100; return a.map((x, i) => x * p + b[i] * (1 - p)); }
  throw new Error('brand.mjs cannot read the colour ' + v);
}
const token = (name) => { if (!TOKENS.has(name)) throw new Error('skin.css has no ' + name); return colour(TOKENS.get(name)); };
const hex = (c) => '#' + c.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('').toUpperCase();
const rgb = (c) => c.map((x) => Math.round(x)).join(', ');
const lum = (c) => { const [r, g, b] = c.map((x) => { const s = x / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (Math.floor(((x + 0.05) / (y + 0.05)) * 10) / 10).toFixed(1).replace(/\.0$/, ''); };

const copy = (value, label = value) => `<button class="bk-copy" type="button" data-copy="${esc(value)}"><span>${esc(label)}</span>${icon('copy')}</button>`;

const PALETTE = [
  { t: '--p-blue', name: 'Blue', cls: 'lead', role: 'The brand’s one blue. Selected rows, sent invoices, the hero and the closing band. Any other blue is this one mixed toward white, never darker.' },
  { t: '--p-yellow', name: 'Yellow', role: 'Time and money not billed yet, and the Beta badge.' },
  { t: '--p-green', name: 'Green', role: 'A running timer, and anything paid.' },
  { t: '--p-black', name: 'Black', role: 'The logo, all words and every main button.' },
  { t: '--p-white', name: 'White', role: 'Windows, cards, the menu bar and the dock.' },
  { t: '--p-grey-1', name: 'Light gray', cls: 'half', role: 'Fields, tracks and quiet panels.' },
  { t: '--p-grey-2', name: 'Gray', cls: 'half', role: 'Edges and drafts.' },
];
const swatch = (s) => {
  const c = token(s.t), dark = lum(c) < 0.2;
  return `<li class="bk-swatch${s.cls ? ' ' + s.cls : ''}${dark ? ' dark' : ''}" style="background:${hex(c)}">
          <h3>${s.name}</h3><p>${s.role}</p>
          <div class="bk-values">${copy(hex(c))}${copy(`rgb(${rgb(c)})`, rgb(c))}<code>${s.t}</code></div>
        </li>`;
};

const STATES = [
  ['draft', 'Draft', 'Not sent to the client yet', '--status-draft-surface', '--text-secondary'],
  ['sent', 'Sent', 'Waiting for payment', '--status-sent-surface', '--p-black'],
  ['paid', 'Paid', 'Settled', '--status-paid-surface', '--p-black'],
  ['late', 'Overdue', 'Past its due date', '--status-overdue-surface', '--status-overdue'],
  ['unbilled', 'Unbilled', 'Tracked, not on an invoice', '--status-unbilled-surface', '--p-black'],
  ['running', 'Running', 'The timer is on', '--status-running-surface', '--p-black'],
];

const PAIRS = [
  ['--p-black', '--p-blue', 'Black on blue'],
  ['--p-black', '--p-yellow', 'Black on yellow'],
  ['--p-black', '--p-green', 'Black on green'],
  ['--p-white', '--p-black', 'White on black'],
  ['--text-secondary', '--p-white', 'Secondary text on white'],
  ['--text-muted', '--p-grey-1', 'Muted text on light gray'],
];

/* The twenty colours a project can have, as the picker lists them. */
const FOLDERS = (() => {
  const a = CHROME.indexOf('const FOLDER_COLOURS = ['), b = CHROME.indexOf('];', a);
  const list = [...CHROME.slice(a, b).matchAll(/id: '([\w-]+)', label: '([^']+)'/g)].map((m) => ({ id: m[1], label: m[2] }));
  if (a < 0 || list.length < 10) throw new Error('No FOLDER_COLOURS in involets-chrome.jsx');
  return list;
})();

/* ------------------------------------------------------------ small parts */
const SECTIONS = [
  ['overview', 'Overview'], ['voice', 'Voice'], ['logo', 'Logo'], ['colors', 'Color'],
  ['typography', 'Typography'], ['visual-language', 'Visual language'], ['motion', 'Motion'], ['screens', 'Product screens'], ['applications', 'In use'],
];
const title = Object.fromEntries(SECTIONS);
const head = (id, lede) => `
      <header class="bk-head">
        <div class="bk-title"><h2 class="h2" id="${id}" tabindex="-1">${title[id]}</h2><a class="bk-anchor" href="#${id}" data-copy-link aria-label="Copy a link to ${title[id]}">${icon('link')}</a></div>
        <p class="lede">${lede}</p>
      </header>`;
const sub = (t, p = '') => `<div class="bk-sub"><h3>${t}</h3>${p ? `<p>${p}</p>` : ''}</div>`;
const FULL = '/app/logo/involets-full.svg', MARK = '/app/logo/involets-mark.svg';
const full = (h, extra = '') => `<img src="${FULL}" alt="Involets" width="${Math.round(h * 1481 / 298)}" height="${h}" style="height:${h}px;width:auto"${extra}>`;

const links = SECTIONS.map(([id, t]) => `<li><a href="#${id}" data-bk-to="${id}">${t}</a></li>`).join('');

/* --------------------------------------------------------------- sections */
function overview() {
  return `
    <section class="bk-panel" aria-labelledby="overview">${head('overview', 'Involets is a free invoicing app and time tracker for freelancers and small businesses. You track the hours, and Involets turns them into an invoice you can send.')}
      <p class="bk-body">It is drawn as a desktop. There is a wallpaper, a menu bar, a dock, and every screen opens in its own window. We call it <b>the desk</b>. The same timer runs in the browser, on iPhone and iPad, in the Mac menu bar and in Chrome.</p>
      ${sub('How to write the names')}
      <dl class="bk-names">
        <div><dt>Involets</dt><dd>One word with a capital I. The lettering in the logo is artwork, so in running text the name is set in the same type as the words around it.</dd></div>
        <div><dt>The desk</dt><dd>The app in the browser. Lower case inside a sentence.</dd></div>
        <div><dt>Personal</dt><dd>The free plan, for one person. It has every feature.</dd></div>
        <div><dt>Company</dt><dd>The paid plan, $${PLANS.team.month} a month for up to ${PLANS.team.max} people. People share a <i>company</i> or a <i>company space</i>. We don’t call it a team.</dd></div>
        <div><dt>Involets for iPhone and iPad<br>Involets for Mac<br>Involets for Chrome</dt><dd>The apps around the desk, named for where they run.</dd></div>
        <div><dt>Space Cherries LLC</dt><dd>The company that operates Involets. It appears in legal lines, such as the copyright in the website footer.</dd></div>
      </dl>
    </section>`;
}

function voice() {
  const say = (where, text) => `<li><p>${text}</p><small>${where}</small></li>`;
  return `
    <section class="bk-panel" aria-labelledby="voice">${head('voice', 'Plain words, said once. We write to one person, in the present tense, and use sentence case for everything from headlines to buttons. No emoji.')}
      <div class="bk-two">
        <div class="bk-says">
          <h3>On the website</h3>
          <p>Says what you get and what it costs.</p>
          <ul>
            ${say('Home page headline', 'Your time, turned into invoices')}
            ${say('Pricing', 'Free for you. $6 for your company.')}
            ${say('Security', 'Your books stay yours')}
            ${say('Footer', 'Made for people who bill by the hour.')}
          </ul>
        </div>
        <div class="bk-says in-app">
          <h3>Inside the desk</h3>
          <p>Says what happened, then what you can do.</p>
          <ul>
            ${say('Empty timesheet', 'Nothing tracked this week')}
            ${say('Empty project', 'Start the timer, or add time you already worked.')}
            ${say('Recently deleted projects, when empty', 'We keep deleted projects here for 30 days, then delete them for good.')}
            ${say('Notification settings', 'Nothing here emails a client or leaves your desk.')}
          </ul>
        </div>
      </div>
      ${sub('Buttons', 'Name the action in one to three words. The same action keeps the same name everywhere.')}
      <div class="bk-buttons" aria-label="Button labels in use"><span class="btn btn-primary">Start free</span><span class="btn btn-primary">${icon('plus')} New invoice</span><span class="btn btn-paper">Add time</span><span class="btn btn-paper">Create an account</span></div>
    </section>`;
}

function logo() {
  const place = (name, size, note, art, cls = '') => `
        <figure class="bk-place ${cls}"><div class="bk-stage">${art}</div><figcaption><b>${name}</b><span>${size}</span><small>${note}</small></figcaption></figure>`;
  return `
    <section class="bk-panel" aria-labelledby="logo">${head('logo', 'Four rings and the name. Three rings stand open and the fourth is closed, like clock faces with the last hour filled in.')}
      <figure class="bk-build">
        <div class="bk-build-in">
          <img src="${FULL}" alt="The Involets logo with its proportions marked" width="1481" height="298">
          <i class="v" style="left:0"></i><i class="v" style="left:19.88%"></i><i class="v" style="left:22.8%"></i><i class="v" style="left:100%"></i>
          <i class="h" style="top:7.03%"></i><i class="h" style="top:91.6%"></i>
          <span class="bk-dim" style="left:0;width:19.88%"><b>1</b></span>
          <span class="bk-dim gap" style="left:19.88%;width:2.92%"><b>0.15</b></span>
          <span class="bk-dim" style="left:22.8%;width:77.2%"><b>3.9</b></span>
        </div>
        <figcaption>Measured in symbol heights. The gap is 0.15 of the symbol, and the symbol stands slightly taller than the capital I at both ends. The whole logo is 4.97 times as wide as it is high. The file has no empty margin around it, so any space you see comes from the layout.</figcaption>
      </figure>

      ${sub('Which one to use')}
      <div class="bk-versions">
        <figure class="wide"><div class="bk-stage">${full(64)}</div><figcaption><b>Full logo</b><small>The default. Website, desk, sign-in card and email.</small>${copy(FULL)}</figcaption></figure>
        <figure><div class="bk-stage"><img src="${MARK}" alt="Involets symbol" width="95" height="96"></div><figcaption><b>Symbol</b><small>Where the full logo can’t fit: the Mac menu bar and Chrome’s toolbar.</small>${copy(MARK)}</figcaption></figure>
        <figure><div class="bk-stage"><img src="/icons/icon-512.png" alt="Involets app icon" width="112" height="112" loading="lazy"></div><figcaption><b>App icon</b><small>Home screens, the Chrome Web Store and installed apps.</small>${copy('/icons/icon-512.png')}</figcaption></figure>
        <figure><div class="bk-stage bk-fav"><img src="/icons/icon.svg" alt="Involets favicon at 32 pixels" width="32" height="32"><img src="/icons/icon.svg" alt="Involets favicon at 16 pixels" width="16" height="16"></div><figcaption><b>Favicon</b><small>Browser tabs. The symbol fills 78% of the tile here and 62% of the app icon, so its gaps survive at 16 px.</small>${copy('/icons/icon.svg')}</figcaption></figure>
      </div>
      <p class="bk-body">The full logo and the symbol are black. White appears in the app icon and favicon, where the symbol sits on a near-black tile.</p>

      ${sub('Space in the website header', 'The bar is 48 px high. The logo is 22 px and sits in the middle of it, 24 px from the bar’s left edge and 38 px before the first menu label.')}
      <figure class="bk-header" role="img" aria-label="The website header, enlarged: 24 pixels of padding, a 22 pixel logo and 13 pixels above and below it">
        <div class="bk-bar">
          <span class="m left"><b>24</b></span>
          <span class="mid"><span class="m up"><b>13</b></span><img src="${FULL}" alt="" width="109" height="22"><span class="m up"><b>13</b></span></span>
          <span class="m right"><b>38</b></span>
          <span class="bk-word">Features</span>
        </div>
      </figure>

      ${sub('Sizes in use', 'Each is drawn here at its real size, in CSS pixels.')}
      <div class="bk-places">
        ${place('Power-on screen', '32 px high', 'Centered in a 300 px card', `<div class="card-on">${full(32)}<i class="fill"></i><small>Powering on</small></div>`, 'sky')}
        ${place('Email', '24 px high', 'Sent as a PNG, because mail apps drop SVG', `<div class="mail"><img src="/involets-email-logo.png" alt="Involets" width="120" height="24" loading="lazy"><i></i><i></i></div>`)}
        ${place('Sign-in card', '23 px high', '28 px from the card’s left edge', `<div class="sign">${full(23)}<b>Welcome back</b><small>Sign in to your desk.</small></div>`, 'sky')}
        ${place('Website header and footer', '22 px high', 'The same size on phones', `<div class="bar w48">${full(22)}</div>`)}
        ${place('Desk menu bar', '18 px high', 'In a 38 px bar, 25 px from its left edge', `<div class="bar w38">${full(18)}<span>Live demo</span></div>`, 'sky')}
        ${place('Chrome popup', '16 px high', 'The smallest the full logo appears in the product', `<div class="pop">${full(16)}<span>Mira</span></div>`)}
      </div>
      <p class="bk-note">${icon('file-text')}<span>An invoice carries the logo of the business sending it. The Involets logo does not appear on the PDF.</span></p>
    </section>`;
}

function colors() {
  const red = token('--p-red'), ink = token('--p-red-ink');
  const onWhite = (t) => contrast(token(t), token('--p-white'));
  const tints = [100, 55, 50, 26, 20].map((p) => {
    const c = token('--p-blue').map((x) => x * (p / 100) + 255 * (1 - p / 100));
    return `<li style="background:${hex(c)}"><b>${p}%</b>${copy(hex(c))}</li>`;
  }).join('');
  return `
    <section class="bk-panel" aria-labelledby="colors">${head('colors', 'Seven colors carry the brand. Every other brand tint is one of them mixed toward white. Press a value to copy it.')}
      <ul class="bk-palette">
        ${PALETTE.map(swatch).join('\n        ')}
      </ul>

      ${sub('Colors are fills', `Blue, yellow and green are too light to read as text on white (${onWhite('--p-blue')}, ${onWhite('--p-yellow')} and ${onWhite('--p-green')} to 1). When something has a color, the words stay black and the color goes behind or beside them.`)}
      <ul class="bk-pairs">
        ${PAIRS.map(([fg, bg, name]) => `<li><div style="color:${hex(token(fg))};background:${hex(token(bg))}">Unbilled $5,828.75</div><b>${name}</b><small>${contrast(token(fg), token(bg))} to 1</small></li>`).join('\n        ')}
      </ul>

      ${sub('Blue, lighter', 'The strengths the site and the desk use most, over white.')}
      <ul class="bk-tints">${tints}</ul>

      ${sub('States', 'These say something about an invoice or a timer. They are not decoration, and each one always comes with its word.')}
      <ul class="bk-states">
        ${STATES.map(([k, name, what, bg, fg]) => `<li><span class="bk-pill" style="background:${hex(token(bg))};color:${hex(token(fg))}">${name}</span><span>${what}</span>${copy(hex(token(bg)))}</li>`).join('\n        ')}
      </ul>
      <div class="bk-red"><i style="background:${hex(red)}"></i><div><b>Red is outside the palette</b><p>It is kept for overdue money and for actions that delete something. As text it is darkened so it reads on white.</p></div><div class="bk-values">${copy(hex(red))}${copy(hex(ink), hex(ink) + ' text')}</div></div>

      ${sub('Gradients', 'There are two in regular use. The app icon runs from top to bottom. The closing band mixes a light blue with white and fades out into the footer.')}
      <div class="bk-gradients">
        <figure><div style="background:linear-gradient(180deg,#2E3339 0%,#141517 55%,#08080A 100%)"></div><figcaption><b>App icon</b><span class="bk-values">${copy('#2E3339')}${copy('#141517')}${copy('#08080A')}</span></figcaption></figure>
        <figure><div class="bk-mesh"></div><figcaption><b>Closing band</b><span class="bk-values">${copy('#AEE2F9')}${copy('#FFFFFF')}</span></figcaption></figure>
      </div>

      ${sub('Project colors', `People pick one of ${FOLDERS.length} colors for a project. They belong to the project, so we don’t use them for the brand. The desk paints them as light tints under black words.`)}
      <ul class="bk-folders">${FOLDERS.map((f) => `<li style="background:var(--paper-${f.id});border-color:var(--edge-${f.id})">${f.label}</li>`).join('')}</ul>
      <p class="bk-note">${icon('sun')}<span>The website and the desk have one light appearance. There is no dark version of either.</span></p>
    </section>`;
}

function typography() {
  const row = (name, spec, sample, style) => `<li><div class="bk-sample" style="${style}">${sample}</div><div class="bk-spec"><b>${name}</b><span>${spec}</span></div></li>`;
  const T = 'font-family:var(--font-serif);font-weight:500;', S = 'font-family:var(--font-sans);';
  return `
    <section class="bk-panel" aria-labelledby="typography">${head('typography', 'Two related typefaces. Inter Tight sets titles and ledes; Inter sets everything you read, press or add up.')}
      <div class="bk-faces">
        <figure class="tight"><div aria-hidden="true">Your time, turned into invoices</div><figcaption><b>Inter Tight</b><span>Medium for titles, Regular for ledes. Tracking tightens as the size grows.</span></figcaption></figure>
        <figure class="inter"><div aria-hidden="true">Tick the hours you want to bill. Each one becomes a line on the invoice, with your rate, tax and logo.</div><figcaption><b>Inter</b><span>Regular for text, Medium for labels, buttons and figures.</span></figcaption></figure>
      </div>
      <p class="bk-body">Both are open source under the SIL Open Font License, and we serve them ourselves as variable fonts. If they can’t load, text falls back to the system font: San Francisco on Apple devices, Segoe UI on Windows. Medium (500) is the usual emphasis. Bold is not part of the regular scale.</p>

      ${sub('On the website', 'Desktop size first, then the size on a 390 px phone.')}
      <ul class="bk-scale">
        ${row('Home headline', '52 / 54, then 34 / 35. Inter Tight Medium, tracking −3%', 'Your time, turned into invoices', T + 'font-size:clamp(33.6px,4.4vw,52px);line-height:1.04;letter-spacing:-.03em')}
        ${row('Page title', '44 / 47, then 38 / 41. Inter Tight Medium, tracking −3%', 'Free for you. $6 for your company.', T + 'font-size:clamp(34px,3.8vw,44px);line-height:1.06;letter-spacing:-.03em')}
        ${row('Section', '36 / 40, then 32 / 35. Inter Tight Medium, tracking −2.5%', 'From a running timer to a paid invoice', T + 'font-size:clamp(32px,2.9vw,36px);line-height:1.1;letter-spacing:-.025em')}
        ${row('Lede', '16 / 24 at both sizes. Inter Tight Regular', 'Pick a project, tick the hours you want to bill and check the result.', 'font-family:var(--font-subtitle);font-size:16.15px;line-height:1.5')}
        ${row('Reading text', '17 / 25.5 at both sizes. Inter Regular', 'Start the timer, type the hours in later, or give the project a fixed price.', S + 'font-size:17px;line-height:1.5')}
      </ul>

      ${sub('On the desk', 'Smaller, because a window holds more. Figures are Medium and tight, so an amount reads before its label.')}
      <ul class="bk-scale app">
        ${row('Timer', '34 / 36. Inter Medium, tracking −3%', '2:17', S + 'font-weight:500;font-size:34px;line-height:1.05;letter-spacing:-.03em')}
        ${row('Page title', '26 / 30. Inter Tight Medium, tracking −2%', 'Good afternoon, Mira', T + 'font-size:26px;line-height:1.15;letter-spacing:-.02em')}
        ${row('Card figure', '24 / 26. Inter Medium, tracking −2.5%', '$5,828.75', S + 'font-weight:500;font-size:24px;line-height:1.1;letter-spacing:-.025em')}
        ${row('Section', '17 / 21. Inter Tight Medium, tracking −1%', 'Needs attention', T + 'font-size:17px;line-height:1.25;letter-spacing:-.01em')}
        ${row('Text', '14 / 21. Inter Regular', 'INV-0142 passed the due date.', S + 'font-size:14px;line-height:1.5')}
        ${row('Supporting', '13 / 19. Inter Regular, secondary gray', 'timer still running', S + 'font-size:13px;line-height:1.45;color:var(--text-secondary)')}
        ${row('Badge and table head', '11 / 13. Inter Medium, capitals, tracking +6%', 'Due in 9d', S + 'font-weight:500;font-size:11px;line-height:1.2;letter-spacing:.06em;text-transform:uppercase')}
      </ul>
    </section>`;
}

const APPS = [['dashboard', 'Overview'], ['time', 'Timesheet'], ['projects', 'Projects'], ['clients', 'Clients'], ['invoices', 'Invoices'], ['reports', 'Reports'], ['appstore', 'App Store'], ['settings', 'Settings'], ['brand', 'Brand'], ['support', 'Support'], ['search', 'Search'], ['calendar', 'Calendar']];
const LINE = ['timer', 'file-text', 'folder-open', 'chart-column', 'building-2', 'send', 'download', 'plus', 'arrow-right', 'triangle-alert', 'circle-check', 'shield-check'];
const WALLS = [['bliss-mls-1', 'Involets Bliss'], ['dreamy-hills', 'Dreamy hills'], ['misty-mountains', 'Misty mountains'], ['serene-hills', 'Serene hills'], ['sunny-hills', 'Sunny hills']];

function visual() {
  return `
    <section class="bk-panel" aria-labelledby="visual-language">${head('visual-language', 'Round controls, white cards and open sky. The desk keeps its color for icons, states and the wallpaper.')}
      ${sub('App icons', 'A flat circle with a two-tone glyph from Phosphor. On a 64 px circle the glyph is 34 px, with its back layer at 35% strength. Glyphs are white, except on yellow and light blue, where they are near-black.')}
      <ul class="bk-apps">${APPS.map(([k, n]) => `<li>${iconSvg(k, 64)}<span>${n}</span></li>`).join('')}</ul>

      ${sub('Line icons', 'Everything else is Lucide: a 24 px grid with a 2 px line, in the color of the words beside it. Buttons use them at 18 px.')}
      <ul class="bk-lines">${LINE.map((n) => `<li>${icon(n)}</li>`).join('')}</ul>

      ${sub('Corners', 'The larger the surface, the rounder the corner. Anything you press or type into is a pill, apart from text boxes, which take the card corner.')}
      <ul class="bk-corners">
        <li><i style="border-radius:8px 0 0 0"></i><b>8</b><span>Small marks and photos</span></li>
        <li><i style="border-radius:10px 0 0 0"></i><b>10</b><span>Panels inside a card</span></li>
        <li><i style="border-radius:14px 0 0 0"></i><b>14</b><span>Cards and text boxes</span></li>
        <li><i style="border-radius:18px 0 0 0"></i><b>18</b><span>Windows, sheets and the dock</span></li>
        <li><i class="round"></i><b>Pill</b><span>Buttons, fields, tabs and chips</span></li>
      </ul>

      ${sub('Page layout', 'Website sections are rounded panels on a pale blue ground. The header hangs from the top edge and the footer stands on the bottom one.')}
      <figure class="bk-layout">
        <div class="bk-site" aria-hidden="true"><i class="bar"></i><i class="p1"></i><i class="p2"></i><i class="p3"></i><i class="foot"></i></div>
        <figcaption><dl>
          <div><dt>20 px</dt><dd>From the window’s sides, and between panels. 12 px on phones.</dd></div>
          <div><dt>18 px</dt><dd>Panel corners.</dd></div>
          <div><dt>1360 px</dt><dd>The widest the content gets.</dd></div>
          <div><dt>#E9F5FB</dt><dd>The ground behind the panels.</dd></div>
        </dl></figcaption>
      </figure>

      ${sub('Photography', 'Landscapes with a bright sky, green or misty hills and nobody in them. Pictures are anchored to the bottom edge, so the hills stay in view at any window shape. Involets Bliss is the default on the desk, and the one the website shows.')}
      <ul class="bk-walls">${WALLS.map(([id, n], i) => `<li${i === 0 ? ' class="lead"' : ''}>${i === 0 ? `<picture><source srcset="/app/wallpapers/${id}-6k.avif" type="image/avif"><img src="/app/wallpapers/${id}-6k.jpg" alt="${n} wallpaper" loading="lazy" decoding="async"></picture>` : `<img src="/app/wallpapers/${id}-4k.webp" alt="${n} wallpaper" loading="lazy" decoding="async">`}<span>${n}</span></li>`).join('')}</ul>

      ${sub('People', 'The desk has sixteen drawn avatars. Each person in our sample data keeps the same face everywhere.')}
      <ul class="bk-faces-row">${Array.from({ length: 16 }, (_, i) => `<li><img src="/app/avatars/av-${String(i + 1).padStart(2, '0')}.png" alt="" width="256" height="256" loading="lazy" decoding="async"></li>`).join('')}</ul>
    </section>`;
}

function player(kind, name, use, text, stage) {
  const d = REVEALS[kind].duration, secs = (d / 1000).toFixed(1);
  return `
      <article class="bk-player" data-player="${kind}">
        <div class="bk-screen ${kind}">${stage}</div>
        <div class="bk-controls" hidden>
          <button class="btn btn-primary btn-sm" type="button" data-lm-toggle>${icon('play', 'data-i="play"')}${icon('pause', 'data-i="pause" hidden')}<span>Play</span></button>
          <button class="btn btn-paper btn-sm" type="button" data-lm-replay>${icon('rotate-ccw')}<span>Replay</span></button>
          <output data-lm-time>${secs} s</output>
        </div>
        <div class="bk-timeline">
          ${lanes(kind).map((l) => `<div class="lane"><span>${l.label}</span><i><b class="${l.full ? 'full' : ''}" style="left:${(l.at / d * 100).toFixed(2)}%;width:${(l.len / d * 100).toFixed(2)}%"></b></i></div>`).join('')}
          <label class="scrub" hidden><span>Scrub</span><input type="range" min="0" max="${d}" step="10" value="${d}" aria-label="Position in the ${name.toLowerCase()}, in milliseconds"></label>
        </div>
        <div class="bk-about"><h3>${name}</h3><p>${text}</p><dl><div><dt>Length</dt><dd>${secs} seconds</dd></div><div><dt>Use it for</dt><dd>${use}</dd></div><div><dt>Status</dt><dd>New, made for this guide</dd></div></dl></div>
      </article>`;
}

function motion() {
  return `
    <section class="bk-panel" aria-labelledby="motion">${head('motion', 'The symbol already looks like four clocks, so the logo draws itself the way a clock hand moves. Both reveals end on the original artwork.')}
      ${player('signature', 'Signature reveal', 'Openings with room to breathe: a launch film, a talk, a title card.', 'Each ring is swept clockwise from the quarter hour where it opens. Three stop after three quarters of a turn. The fourth goes all the way round and closes as the last letter lands.', logoMotion('signature'))}
      ${player('short', 'Short reveal', 'Small places, using the symbol alone: a loading tile, an avatar, a video corner.', 'The same sweep on all four rings, almost together. It stays readable down to the 24 px version on the right.', [120, 48, 24].map((n) => logoMotion('short', { attrs: `style="height:${n}px;width:auto"` })).join(''))}
      <p class="bk-body">They repeat here so you can study them. Anywhere else, play one once and leave the finished logo still. If someone has asked their device for less motion, show the still logo and let them press Play.</p>

      ${sub('Motion already in the product', 'Short and calm. Things arrive, settle and stop, and nothing bounces. Here they rest for a moment, then repeat.')}
      <div class="bk-live">
        <figure class="wide">${powerLoop()}<figcaption><b>Power-on</b><span>The wallpaper starts under a 40 px blur and sharpens as the green bar fills, one step at a time. Then the card steps back and the desk is there.</span></figcaption></figure>
        <figure><div class="bl-stage sky"><div class="bl-window"><i></i><b></b><b></b><b></b></div></div><figcaption><b>A window opens</b><span>It grows from 95% and fades in.</span></figcaption></figure>
        <figure><div class="bl-stage sage"><div class="bl-timer"><i></i><b data-tick="5048">1:24:08</b></div></div><figcaption><b>The timer runs</b><span>One small dot fades in and out every two seconds.</span></figcaption></figure>
        <figure><div class="bl-stage butter"><div class="bl-bill"><p><span>Billed</span><b>$1,425.00</b></p><div><i></i></div></div></div><figcaption><b>A bar fills</b><span>Segments light from left to right. Green is billed, yellow is still to bill.</span></figcaption></figure>
        <figure><div class="bl-stage blue"><div class="bl-paid"><b>INV-0141</b><strong>$2,380.00</strong><em>Paid</em></div></div><figcaption><b>An invoice is paid</b><span>The stamp comes down from above and presses into place.</span></figcaption></figure>
        <figure><div class="bl-stage gray"><div class="bl-week">${[70, 60, 92, 30, 48].map((h, i) => `<i style="--h:${h}%;--n:${i}"></i>`).join('')}</div></div><figcaption><b>The week adds up</b><span>Each day rises just after the one before it.</span></figcaption></figure>
        <figure><div class="bl-stage white"><p class="bl-words">Your time, turned into <span><i>invoices</i><i>reports</i><i>profits</i><i>invoices</i></span></p></div><figcaption><b>The headline turns</b><span>One word changes. The rest of the line stays put.</span></figcaption></figure>
      </div>
      ${sub('Timing', 'Three speeds cover nearly everything.')}
      <ul class="bk-moves">
        <li><b>140 ms</b><span>Color changes and presses</span><i style="--d:140ms"></i></li>
        <li><b>220 ms</b><span>Hover lifts, menus and shadows</span><i style="--d:220ms"></i></li>
        <li><b>340 ms</b><span>Larger surfaces, such as sheets</span><i style="--d:340ms"></i></li>
      </ul>
      <button class="btn btn-paper btn-sm bk-dots-toggle" type="button" data-dots-toggle hidden>${icon('play', 'data-i="play"')}${icon('pause', 'data-i="pause" hidden')}<span>Play</span></button>
      <div class="bk-feel"><div><span class="bk-buttons"><button class="btn btn-primary" type="button">Hover, then press</button><button class="btn btn-paper" type="button">This one too</button></span><p>Up 2 px on hover, down 1 px when pressed.</p></div><div>${copy('cubic-bezier(.22, .61, .36, 1)')}<p>The usual curve. It starts quickly and eases out.</p></div></div>
    </section>`;
}

function screens() {
  const shot = (cls, name, text, art) => `
        <figure class="bk-shot ${cls}"><div class="bk-art">${art}</div><figcaption><h3>${name}</h3><p>${text}</p></figcaption></figure>`;
  return `
    <section class="bk-panel bk-real" aria-labelledby="screens">${head('screens', 'Every main screen, with sample data. They are drawn in code, so you can zoom in and they stay sharp.')}
      <div class="bk-shots">
        ${shot('wide sky', 'The invoice page', 'The document sits on blue, like paper on a table. What you can do with it is on the right.', invoicePage())}
        ${shot('doc', 'The invoice itself', 'This is what a client receives. It carries the sender’s name, logo and accent color, and none of ours.', invoiceSheet())}
        ${shot('butter', 'Invoices', 'Totals first, then the list. Red is only on what’s late.', mockShot('invoices', 'The Invoices window'))}
        ${shot('wide sage', 'New invoice', 'Tick the hours on the left and watch the total on the right.', newInvoice())}
        ${shot('green', 'Timesheet', 'Green marks the entry the timer is running on.', mockShot('timesheet', 'The Timesheet window'))}
        ${shot('butter', 'Projects', 'A bar shows how much of each project is billed.', mockShot('projects', 'The Projects window'))}
        ${shot('sky', 'Clients', 'Who you work for and what each of them owes.', mockShot('clients', 'The Clients window'))}
        ${shot('peach', 'Reports', 'Green is billed and yellow is not, the same as everywhere else.', mockShot('reports', 'The Reports window'))}
        ${shot('sky', 'Overview', 'The first window of the day: what’s running, what’s unbilled and what’s late.', mockShot('overview', 'The Overview window'))}
        ${shot('gray', 'App Store', 'Round icons in full color carry this screen.', mockShot('appstore', 'The App Store window'))}
      </div>
    </section>`;
}

function applications() {
  const use = (cls, name, art, points) => `
      <figure class="bk-use ${cls}"><div class="bk-art">${art}</div><figcaption><h3>${name}</h3><ul>${points.map((p) => `<li>${p}</li>`).join('')}</ul></figcaption></figure>`;
  return `
    <section class="bk-panel bk-real" aria-labelledby="applications">${head('applications', 'The same pieces in different places. These are drawn in code too.')}
      ${use('phone', 'On a phone', phoneMock(), ['The same icons, in a four-column grid.', 'The bar floats as one white pill, 12 px from the sides.', 'The timer card has the largest figure on the screen.'])}
      ${use('pad', 'On an iPad', iosPadMock(), ['The list and the open invoice sit side by side.', 'The selected row is tinted blue.', 'One black button, for marking it paid.'])}
      ${use('macos', 'In the Mac menu bar', macMock(), ['The symbol stands alone beside the running time.', 'The full logo comes back at the top of the panel, where it has room.', 'Blue marks the row being tracked.'])}
      ${use('macos chrome', 'In Chrome', extensionMock(), ['The full logo at 16 px, its smallest size.', 'The running time is the largest thing in the popup.', 'Stop is always in the same place, on the right.'])}
      ${use('macos signin', 'Signing in', signIn(), ['The logo is at the top left, in line with the words below it.', 'A white card on the wallpaper, with nothing else around it.', 'One black button. The others are white.'])}
      ${use('social', 'Shared links', socialCard(), ['The logo is black and centered on open sky.', 'One short line in Inter Tight under it.', 'A window rises from the bottom edge.'])}
      <div class="bk-end"><div><h3>Something not covered here?</h3><p>Write to <a href="mailto:support@involets.com">support@involets.com</a> and tell us what you’re making.</p></div><a class="btn btn-paper" href="#top">${icon('arrow-up')} Back to top</a></div>
    </section>`;
}

/* The hero's logo opens with its reveal on a plain visit. This runs before
   the first paint, so the finished logo never flashes ahead of it: it hides
   the art only when motion is welcome, and puts it back by itself if the
   script that plays it has not arrived in a second and a half. */
const ARM = `<script>(function(){var h=document.getElementById('top');if(!h||location.hash||document.hidden||!window.matchMedia||matchMedia('(prefers-reduced-motion: reduce)').matches)return;h.setAttribute('data-armed','');setTimeout(function(){h.removeAttribute('data-armed')},1500)}())</script>`;

export function brand() {
  const route = '/brand';
  const body = `
<section class="bk-hero bk-real" id="top" tabindex="-1" data-steps="${esc(JSON.stringify(POWER_STEPS))}">
  <i class="bk-wall" aria-hidden="true"></i>
  ${powerCard()}
  ${deskWidgets()}
  <div class="bk-hero-words">
    <div class="bk-hero-logo">${logoMotion('signature')}</div>
    <h1>Brand guidelines</h1>
    <p>How Involets looks, sounds and moves.</p>
  </div>
  ${ARM}
  <div class="bs-stage">${deskWindows()}</div>
  ${deskDock()}
  <button class="btn btn-paper btn-sm bk-hero-toggle" type="button" data-hero-toggle aria-describedby="bk-hero-what" hidden>${icon('play', 'data-i="play"')}${icon('pause', 'data-i="pause" hidden')}<span>Play</span></button><span class="sr-only" id="bk-hero-what">The opening: power-on, the logo and the windows</span>
</section>
<div class="bk-jump">
  <details data-menu>
    <summary><span class="sr-only">Jump to section. Current section: </span><b data-bk-current>Overview</b>${icon('chevron-down')}</summary>
    <nav aria-label="Jump to section"><ul>${links}</ul></nav>
  </details>
</div>
<div class="bk-page">
  <aside class="bk-side">
    <nav aria-label="On this page"><ul>${links}</ul></nav>
    <a class="bk-up" href="#top">${icon('arrow-up')} Back to top</a>
  </aside>
  <div class="bk-panels">${overview()}${voice()}${logo()}${colors()}${typography()}${visual()}${motion()}${screens()}${applications()}
  </div>
</div>
<div class="sr-only" role="status" data-bk-say></div>`;
  return {
    route,
    file: 'brand.html',
    html: page({
      route,
      title: 'Brand guidelines · Involets',
      description: 'The Involets logo, colors, typefaces, icons, voice and logo animation, with real sizes and values to copy. For designers, developers, marketers and partners.',
      ld: [crumbsLd([['/', 'Home'], [route, 'Brand guidelines']])],
      head: `<link rel="stylesheet" href="/site/brand.css?v=__BRAND_CSS__">
<script defer src="/site/logo-motion.js?v=__LOGO_MOTION__"></script>
<script defer src="/site/brand.js?v=__BRAND_JS__"></script>
`,
      body,
    }),
  };
}
