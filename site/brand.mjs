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
import { mockShot, timesheetPhone, invoicesPhone, projectsPhone, reportsPhone, storePhone, phoneMock, macMock, extensionMock, iosPadMock, anywhereScene } from './mocks.mjs';
import { invoiceSheet, invoicePage, newInvoice, signIn, socialCard, deskDock, DESK_APPS, powerCard, powerLoop, POWER_STEPS } from './brand-screens.mjs';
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
  { t: '--p-blue', name: 'Blue', cls: 'lead', role: 'The one blue. Lighter is fine, darker never.' },
  { t: '--p-yellow', name: 'Yellow', role: 'Not billed yet' },
  { t: '--p-green', name: 'Green', role: 'Running, or paid' },
  { t: '--p-black', name: 'Black', role: 'Logo, words, buttons' },
  { t: '--p-white', name: 'White', role: 'Windows and cards' },
  { t: '--p-grey-1', name: 'Light gray', cls: 'half', role: 'Fields' },
  { t: '--p-grey-2', name: 'Gray', cls: 'half', role: 'Edges' },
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
  ['typography', 'Typography'], ['visual-language', 'Visual language'], ['motion', 'Motion'], ['screens', 'Product screens'], ['applications', 'In use'], ['merchandise', 'Merchandise'],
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
  const tile = (cls, art, word, what) => `<li class="${cls}">${art}<b>${word}</b><small>${what}</small></li>`;
  return `
    <section class="bk-panel" aria-labelledby="overview">${head('overview', 'Track time. Make invoices. One desk.')}
      <div class="bk-scene">${anywhereScene()}</div>
      <ul class="bk-names">
        ${tile('sky', iconSvg('dashboard', 56), 'the desk', 'The app, in a browser')}
        ${tile('gray', icon('smartphone'), 'Involets for iPhone and iPad', 'The app on iOS')}
        ${tile('gray', icon('laptop'), 'Involets for Mac', 'In the menu bar')}
        ${tile('gray', icon('chrome'), 'Involets for Chrome', 'In the toolbar')}
        ${tile('sage', icon('user'), 'Personal', 'Free')}
        ${tile('butter', icon('building-2'), 'Company', `$${PLANS.team.month} a month. Never “team”`)}
      </ul>
    </section>`;
}

function voice() {
  return `
    <section class="bk-panel" aria-labelledby="voice">${head('voice', 'Plain words, to one person. Sentence case. No emoji.')}
      <div class="bk-voice">
        <figure class="say-big"><p>Your time, turned into invoices</p><figcaption>Home page</figcaption></figure>
        <figure class="say-price"><p>Free for you.<br>$6 for your company.</p><figcaption>Pricing</figcaption></figure>
        <figure class="say-app"><div class="bv-win"><i></i><span>${icon('timer')}</span><b>No time on this project yet</b><p>Start the timer, or add time you already worked.</p><em>${icon('play')} Start timer</em></div><figcaption>Empty project</figcaption></figure>
        <figure class="say-dark"><p>Your books stay yours</p><figcaption>Security</figcaption></figure>
        <figure class="say-buttons"><div class="bk-buttons"><span class="btn btn-primary">Start free</span><span class="btn btn-primary">${icon('plus')} New invoice</span><span class="btn btn-paper">Add time</span></div><figcaption>One to three words</figcaption></figure>
      </div>
    </section>`;
}

function logo() {
  const place = (name, size, note, art, cls = '') => `
        <figure class="bk-place ${cls}"><div class="bk-stage">${art}</div><figcaption><b>${name}</b><span>${size}</span>${note ? `<small>${note}</small>` : ''}</figcaption></figure>`;
  return `
    <section class="bk-panel" aria-labelledby="logo">${head('logo', 'Three open rings, one closed.')}
      <figure class="bk-build">
        <div class="bk-build-in">
          <img src="${FULL}" alt="The Involets logo with its proportions marked" width="1481" height="298">
          <i class="v" style="left:0"></i><i class="v" style="left:19.88%"></i><i class="v" style="left:22.8%"></i><i class="v" style="left:100%"></i>
          <i class="h" style="top:7.03%"></i><i class="h" style="top:91.6%"></i>
          <span class="bk-dim" style="left:0;width:19.88%"><b>1</b></span>
          <span class="bk-dim gap" style="left:19.88%;width:2.92%"><b>0.15</b></span>
          <span class="bk-dim" style="left:22.8%;width:77.2%"><b>3.9</b></span>
        </div>
        <figcaption>Measured in symbol heights. The file has no margin of its own.</figcaption>
      </figure>

      ${sub('Which one to use')}
      <div class="bk-versions bk-rail" data-rail="Logo versions">
        <figure class="wide"><div class="bk-stage">${full(64)}</div><figcaption><b>Full logo</b><small>The default.</small>${copy(FULL)}</figcaption></figure>
        <figure><div class="bk-stage"><img src="${MARK}" alt="Involets symbol" width="95" height="96"></div><figcaption><b>Symbol</b><small>Menu bars and toolbars.</small>${copy(MARK)}</figcaption></figure>
        <figure><div class="bk-stage"><img src="/icons/icon-512.png" alt="Involets app icon" width="112" height="112" loading="lazy"></div><figcaption><b>App icon</b><small>Home screens and stores.</small>${copy('/icons/icon-512.png')}</figcaption></figure>
        <figure><div class="bk-stage bk-fav"><img src="/icons/icon.svg" alt="Involets favicon at 32 pixels" width="32" height="32"><img src="/icons/icon.svg" alt="Involets favicon at 16 pixels" width="16" height="16"></div><figcaption><b>Favicon</b><small>Browser tabs, 32 and 16 px.</small>${copy('/icons/icon.svg')}</figcaption></figure>
      </div>

      ${sub('Space in the website header', '22 px logo, 48 px bar.')}
      <figure class="bk-header" role="img" aria-label="The website header, enlarged: 24 pixels of padding, a 22 pixel logo and 13 pixels above and below it">
        <div class="bk-bar">
          <span class="m left"><b>24</b></span>
          <span class="mid"><span class="m up"><b>13</b></span><img src="${FULL}" alt="" width="109" height="22"><span class="m up"><b>13</b></span></span>
          <span class="m right"><b>38</b></span>
          <span class="bk-word">Features</span>
        </div>
      </figure>

      ${sub('Sizes in use', 'Shown at real size.')}
      <div class="bk-places bk-rail" data-rail="Logo sizes">
        ${place('Power-on screen', '32 px high', '', `<div class="card-on">${full(32)}<i class="fill"></i><small>Powering on</small></div>`, 'sky')}
        ${place('Email', '24 px high', 'PNG only', `<div class="mail"><img src="/involets-email-logo.png" alt="Involets" width="120" height="24" loading="lazy"><i></i><i></i></div>`)}
        ${place('Sign-in card', '23 px high', '', `<div class="sign">${full(23)}<b>Welcome back</b><small>Sign in to your desk.</small></div>`, 'sky')}
        ${place('Website header and footer', '22 px high', '', `<div class="bar w48">${full(22)}</div>`)}
        ${place('Desk menu bar', '18 px high', '', `<div class="bar w38">${full(18)}<span>Live demo</span></div>`, 'sky')}
        ${place('Chrome popup', '16 px high', 'Smallest in use', `<div class="pop">${full(16)}<span>Mira</span></div>`)}
      </div>
      <p class="bk-note">${icon('file-text')}<span>Our logo never appears on a customer’s invoice.</span></p>
    </section>`;
}

function colors() {
  const red = token('--p-red'), ink = token('--p-red-ink');
  const tints = [100, 55, 50, 26, 20].map((p) => {
    const c = token('--p-blue').map((x) => x * (p / 100) + 255 * (1 - p / 100));
    return `<li style="background:${hex(c)}"><b>${p}%</b>${copy(hex(c))}</li>`;
  }).join('');
  return `
    <section class="bk-panel" aria-labelledby="colors">${head('colors', 'Seven colors. Press one to copy it.')}
      <ul class="bk-palette">
        ${PALETTE.map(swatch).join('\n        ')}
      </ul>

      ${sub('Colors are fills', 'Color goes behind. Words stay black.')}
      <ul class="bk-pairs bk-rail" data-rail="Color pairs">
        ${PAIRS.map(([fg, bg, name]) => `<li><div style="color:${hex(token(fg))};background:${hex(token(bg))}">Unbilled $5,828.75</div><b>${name}</b><small>${contrast(token(fg), token(bg))} to 1</small></li>`).join('\n        ')}
      </ul>

      ${sub('Blue, lighter')}
      <ul class="bk-tints">${tints}</ul>

      ${sub('States')}
      <ul class="bk-states">
        ${STATES.map(([k, name, what, bg, fg]) => `<li><span class="bk-pill" style="background:${hex(token(bg))};color:${hex(token(fg))}">${name}</span><span>${what}</span>${copy(hex(token(bg)))}</li>`).join('\n        ')}
      </ul>
      <div class="bk-red"><i style="background:${hex(red)}"></i><div><b>Red</b><p>Late, or deleting. Nothing else.</p></div><div class="bk-values">${copy(hex(red))}${copy(hex(ink), hex(ink) + ' text')}</div></div>

      ${sub('Gradients')}
      <div class="bk-gradients">
        <figure><div style="background:linear-gradient(180deg,#2E3339 0%,#141517 55%,#08080A 100%)"></div><figcaption><b>App icon</b><span class="bk-values">${copy('#2E3339')}${copy('#141517')}${copy('#08080A')}</span></figcaption></figure>
        <figure><div class="bk-mesh"></div><figcaption><b>Closing band</b><span class="bk-values">${copy('#AEE2F9')}${copy('#FFFFFF')}</span></figcaption></figure>
      </div>

      ${sub('Project colors', 'For customers’ projects, never for the brand.')}
      <ul class="bk-folders">${FOLDERS.map((f) => `<li style="background:var(--paper-${f.id});border-color:var(--edge-${f.id})">${f.label}</li>`).join('')}</ul>
    </section>`;
}

function typography() {
  const row = (name, spec, sample, style) => `<li><div class="bk-sample" style="${style}">${sample}</div><div class="bk-spec"><b>${name}</b><span>${spec}</span></div></li>`;
  const T = 'font-family:var(--font-serif);font-weight:500;', S = 'font-family:var(--font-sans);';
  return `
    <section class="bk-panel" aria-labelledby="typography">${head('typography', 'Inter Tight speaks. Inter works.')}
      <div class="bk-faces">
        <figure class="tight"><div aria-hidden="true">Your time, turned into invoices</div><figcaption><b>Inter Tight</b><span>Titles, Medium</span></figcaption></figure>
        <figure class="inter"><div aria-hidden="true"><b>$5,828.75</b>Tick the hours. Make the invoice.</div><figcaption><b>Inter</b><span>Everything else</span></figcaption></figure>
      </div>
      <div class="bk-glyphs" aria-hidden="true"><span class="t">Aa</span><span class="t">Gg</span><span class="t">&amp;</span><span>Aa</span><span>27</span><span>$</span></div>
      <p class="bk-tiny">Open source (SIL OFL). Falls back to the system font. Medium is the only emphasis.</p>

      ${sub('On the website', 'Desktop, then phone.')}
      <ul class="bk-scale">
        ${row('Home headline', '52 / 54, then 34 / 35<br> Inter Tight Medium −3%', 'Your time, turned into invoices', T + 'font-size:clamp(33.6px,4.4vw,52px);line-height:1.04;letter-spacing:-.03em')}
        ${row('Page title', '44 / 47, then 38 / 41<br> Inter Tight Medium −3%', 'Free for you. $6 for your company.', T + 'font-size:clamp(34px,3.8vw,44px);line-height:1.06;letter-spacing:-.03em')}
        ${row('Section', '36 / 40, then 32 / 35<br> Inter Tight Medium −2.5%', 'From a running timer to a paid invoice', T + 'font-size:clamp(32px,2.9vw,36px);line-height:1.1;letter-spacing:-.025em')}
        ${row('Lede', '16 / 24 at both sizes<br> Inter Tight Regular', 'Pick a project, tick the hours you want to bill and check the result.', 'font-family:var(--font-subtitle);font-size:16.15px;line-height:1.5')}
        ${row('Reading text', '17 / 25.5 at both sizes<br> Inter Regular', 'Start the timer, type the hours in later, or give the project a fixed price.', S + 'font-size:17px;line-height:1.5')}
      </ul>

      ${sub('On the desk')}
      <ul class="bk-scale app">
        ${row('Timer', '34 / 36<br> Inter Medium −3%', '2:17', S + 'font-weight:500;font-size:34px;line-height:1.05;letter-spacing:-.03em')}
        ${row('Page title', '26 / 30<br> Inter Tight Medium −2%', 'Good afternoon, Mira', T + 'font-size:26px;line-height:1.15;letter-spacing:-.02em')}
        ${row('Card figure', '24 / 26<br> Inter Medium −2.5%', '$5,828.75', S + 'font-weight:500;font-size:24px;line-height:1.1;letter-spacing:-.025em')}
        ${row('Section', '17 / 21<br> Inter Tight Medium −1%', 'Needs attention', T + 'font-size:17px;line-height:1.25;letter-spacing:-.01em')}
        ${row('Text', '14 / 21<br> Inter Regular', 'INV-0142 passed the due date.', S + 'font-size:14px;line-height:1.5')}
        ${row('Supporting', '13 / 19<br> Inter Regular', 'timer still running', S + 'font-size:13px;line-height:1.45;color:var(--text-secondary)')}
        ${row('Badge and table head', '11 / 13<br> Inter Medium +6%', 'Due in 9d', S + 'font-weight:500;font-size:11px;line-height:1.2;letter-spacing:.06em;text-transform:uppercase')}
      </ul>
    </section>`;
}

const APPS = [['dashboard', 'Overview'], ['time', 'Timesheet'], ['projects', 'Projects'], ['clients', 'Clients'], ['invoices', 'Invoices'], ['reports', 'Reports'], ['appstore', 'App Store'], ['settings', 'Settings'], ['brand', 'Brand'], ['support', 'Support'], ['search', 'Search'], ['calendar', 'Calendar']];
const LINE = ['timer', 'file-text', 'folder-open', 'chart-column', 'building-2', 'send', 'download', 'plus', 'arrow-right', 'triangle-alert', 'circle-check', 'shield-check'];
const WALLS = [['bliss-mls-1', 'Involets Bliss'], ['dreamy-hills', 'Dreamy hills'], ['misty-mountains', 'Misty mountains'], ['serene-hills', 'Serene hills'], ['sunny-hills', 'Sunny hills']];

function visual() {
  return `
    <section class="bk-panel" aria-labelledby="visual-language">${head('visual-language', 'Round controls, white cards, open sky.')}
      ${sub('App icons', 'Phosphor duotone, 34 on 64 px.')}
      <ul class="bk-apps">${APPS.map(([k, n]) => `<li>${iconSvg(k, 64)}<span>${n}</span></li>`).join('')}</ul>

      ${sub('Line icons', 'Lucide, 2 px on a 24 px grid.')}
      <ul class="bk-lines">${LINE.map((n) => `<li>${icon(n)}</li>`).join('')}</ul>

      ${sub('Corners', 'Bigger surface, rounder corner.')}
      <ul class="bk-corners">
        <li><i style="border-radius:8px 0 0 0"></i><b>8</b><span>Small marks and photos</span></li>
        <li><i style="border-radius:10px 0 0 0"></i><b>10</b><span>Panels inside a card</span></li>
        <li><i style="border-radius:14px 0 0 0"></i><b>14</b><span>Cards and text boxes</span></li>
        <li><i style="border-radius:18px 0 0 0"></i><b>18</b><span>Windows, sheets and the dock</span></li>
        <li><i class="round"></i><b>Pill</b><span>Buttons, fields, tabs and chips</span></li>
      </ul>

      ${sub('Page layout')}
      <figure class="bk-layout">
        <div class="bk-site" aria-hidden="true"><i class="bar"></i><i class="p1"></i><i class="p2"></i><i class="p3"></i><i class="foot"></i></div>
        <figcaption><dl>
          <div><dt>20 px</dt><dd>Around panels, 12 on phones</dd></div>
          <div><dt>18 px</dt><dd>Corners</dd></div>
          <div><dt>1360 px</dt><dd>Widest content</dd></div>
          <div><dt>#E9F5FB</dt><dd>Ground</dd></div>
        </dl></figcaption>
      </figure>

      ${sub('Photography', 'Bright sky, open hills, nobody in them.')}
      <ul class="bk-walls bk-rail" data-rail="Wallpapers">${WALLS.map(([id, n], i) => `<li${i === 0 ? ' class="lead"' : ''}><picture><source media="(max-width: 720px)" srcset="/site/brand/${id}-1280.avif" type="image/avif">${i === 0 ? `<source srcset="/app/wallpapers/${id}-6k.avif" type="image/avif"><img src="/app/wallpapers/${id}-6k.jpg"` : `<img src="/app/wallpapers/${id}-4k.webp"`} alt="${n} wallpaper" loading="lazy" decoding="async"></picture><span>${n}</span></li>`).join('')}</ul>

      ${sub('People')}
      <ul class="bk-faces-row">${Array.from({ length: 16 }, (_, i) => `<li><img src="/site/brand/av-${String(i + 1).padStart(2, '0')}.webp" alt="" width="256" height="256" loading="lazy" decoding="async"></li>`).join('')}</ul>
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
    <section class="bk-panel" aria-labelledby="motion">${head('motion', 'The logo draws itself like a clock hand.')}
      ${player('signature', 'Signature reveal', 'Films, talks, title cards', 'Three rings stop open. The last one closes with the final letter.', logoMotion('signature'))}
      ${player('short', 'Short reveal', 'Loading tiles, avatars', 'The same sweep, almost at once.', [120, 48, 24].map((n) => logoMotion('short', { attrs: `style="height:${n}px;width:auto"` })).join(''))}
      <p class="bk-tiny">Looped here. Elsewhere, play it once, and keep it still for anyone who prefers less motion.</p>

      ${sub('Motion already in the product', 'Arrive, settle, stop. Nothing bounces.')}
      <div class="bk-live bk-rail" data-rail="Motion in the product">
        <figure class="wide">${powerLoop()}<figcaption><b>Power-on</b></figcaption></figure>
        <figure><div class="bl-stage sky"><div class="bl-window"><i></i><b></b><b></b><b></b></div></div><figcaption><b>A window opens</b></figcaption></figure>
        <figure><div class="bl-stage sage"><div class="bl-timer"><i></i><b data-tick="5048">1:24:08</b></div></div><figcaption><b>The timer runs</b></figcaption></figure>
        <figure><div class="bl-stage butter"><div class="bl-bill"><p><span>Billed</span><b>$1,425.00</b></p><div><i></i></div></div></div><figcaption><b>A bar fills</b></figcaption></figure>
        <figure><div class="bl-stage blue"><div class="bl-paid"><b>INV-0141</b><strong>$2,380.00</strong><em>Paid</em></div></div><figcaption><b>An invoice is paid</b></figcaption></figure>
        <figure><div class="bl-stage gray"><div class="bl-week">${[70, 60, 92, 30, 48].map((h, i) => `<i style="--h:${h}%;--n:${i}"></i>`).join('')}</div></div><figcaption><b>The week adds up</b></figcaption></figure>
        <figure><div class="bl-stage white"><p class="bl-words">Your time, turned into <span><i>invoices</i><i>reports</i><i>profits</i><i>invoices</i></span></p></div><figcaption><b>The headline turns</b></figcaption></figure>
      </div>
      ${sub('Timing')}
      <ul class="bk-moves">
        <li><b>140 ms</b><span>Color, press</span><i style="--d:140ms"></i></li>
        <li><b>220 ms</b><span>Hover, menus</span><i style="--d:220ms"></i></li>
        <li><b>340 ms</b><span>Sheets</span><i style="--d:340ms"></i></li>
      </ul>
      <button class="btn btn-paper btn-sm bk-dots-toggle" type="button" data-dots-toggle hidden>${icon('play', 'data-i="play"')}${icon('pause', 'data-i="pause" hidden')}<span>Play</span></button>
      <div class="bk-feel"><div><span class="bk-buttons"><button class="btn btn-primary" type="button"><span class="if-mouse">Hover, then press</span><span class="if-touch">Press me</span></button><button class="btn btn-paper" type="button">This one too</button></span><p><span class="if-mouse">Up 2 px, down 1 px</span><span class="if-touch">Down 1 px</span></p></div><div>${copy('cubic-bezier(.22, .61, .36, 1)')}<p>The usual curve</p></div></div>
    </section>`;
}

function screens() {
  /* on a phone, the screen as a phone lays it out (.only-wide, .only-phone in site.css) */
  const both = (wide, phone) => `<div class="only-wide">${wide}</div>${phone}`;
  const id = (name) => { const a = DESK_APPS.find((x) => x[1] === name); return a ? ` id="screen-${a[0]}"` : ''; };
  const shot = (cls, name, art) => `
        <figure class="bk-shot ${cls}"${id(name)}><div class="bk-art">${art}</div><figcaption><h3>${name}</h3></figcaption></figure>`;
  return `
    <section class="bk-panel bk-real" aria-labelledby="screens">${head('screens', 'Every main screen, drawn in code.')}
      <div class="bk-shots bk-rail" data-rail="Product screens">
        ${shot('wide sky', 'The invoice page', invoicePage())}
        ${shot('doc', 'The invoice itself', invoiceSheet())}
        ${shot('butter', 'Invoices', both(mockShot('invoices', 'The Invoices window'), invoicesPhone()))}
        ${shot('wide sage', 'New invoice', newInvoice())}
        ${shot('green', 'Timesheet', both(mockShot('timesheet', 'The Timesheet window'), timesheetPhone()))}
        ${shot('butter', 'Projects', both(mockShot('projects', 'The Projects window'), projectsPhone()))}
        ${shot('sky mid', 'Clients', mockShot('clients', 'The Clients window'))}
        ${shot('peach', 'Reports', both(mockShot('reports', 'The Reports window'), reportsPhone()))}
        ${shot('sky mid', 'Overview', mockShot('overview', 'The Overview window'))}
        ${shot('gray', 'App Store', both(mockShot('appstore', 'The App Store window'), storePhone()))}
      </div>
    </section>`;
}

function applications() {
  const use = (cls, name, art) => `
        <figure class="bk-use ${cls}"><div class="bk-art">${art}</div><figcaption><h3>${name}</h3></figcaption></figure>`;
  return `
    <section class="bk-panel bk-real" aria-labelledby="applications">${head('applications', 'One look, everywhere it runs.')}
      <div class="bk-wallof bk-rail" data-rail="Where it runs">
        ${use('phone', 'Phone', phoneMock())}
        ${use('signin photo', 'Sign-in', signIn())}
        ${use('macos photo', 'Mac menu bar', macMock())}
        ${use('chrome', 'Chrome', extensionMock())}
      </div>
      <div class="bk-wallof bk-wides">
        ${use('pad wide', 'iPad', iosPadMock())}
        ${use('social wide', 'Shared links', socialCard())}
      </div>
    </section>`;
}

/* Print and merchandise: ideas, not things that are for sale. The objects are
   blank photographs (made for this page, public/site/brand/item-*.webp, their
   colours corrected to the palette) and the logo on each is the real file,
   laid over it. The cards, letter and stickers are drawn. */
function merchandise() {
  const mark = (x, y, w, o = {}) => `<img class="ink${o.white ? ' inv' : ''}" src="${o.full ? FULL : MARK}" alt="" width="${o.full ? 1481 : 296}" height="298" loading="lazy" style="left:${x}%;top:${y}%;width:${w}%">`;
  const photo = (name, alt, inks, cls = '', more = '') => `
        <figure class="bm ${cls}" role="img" aria-label="${alt}"><div class="bm-ph"><img src="/site/brand/item-${name}.webp" alt="" width="${cls ? 1536 : 1254}" height="${cls ? 1024 : 1254}" loading="lazy" decoding="async">${more}${inks}</div></figure>`;
  const contact = '<p><b>Your name</b>Your role</p><p>support@involets.com<br>www.involets.com</p>';
  const app = (k, n = 74) => `<i class="ms ms-app">${iconSvg(k, n)}</i>`;
  return `
    <section class="bk-panel" aria-labelledby="merchandise">${head('merchandise', 'Ideas for the desk you can touch.')}
      <div class="bk-merch">
        <figure class="bm wide bm-cards" role="img" aria-label="Business cards in white, black, blue and yellow">
          <div class="mc mc-yellow"></div><div class="mc mc-black"><img class="inv" src="${MARK}" alt="" width="296" height="298"></div><div class="mc mc-blue"><img src="${FULL}" alt="" width="1481" height="298"></div><div class="mc mc-white"><img src="${MARK}" alt="" width="296" height="298">${contact}</div>
        </figure>
        ${photo('tee', 'A white T-shirt with the full logo across the chest', mark(49.4, 34, 35, { full: true }))}
        ${photo('tote', 'A canvas tote bag with a large symbol', mark(49.6, 67, 31))}
        ${photo('mugs', 'Two mugs, a blue one with the symbol and a white one with the full logo', mark(32, 50.5, 13) + mark(67.6, 50.5, 21, { full: true }), 'wide')}
        ${photo('shorts', 'Black shorts with a small white symbol on the leg', mark(27, 74, 9, { white: true }))}
        ${photo('cap', 'A black cap with a white symbol', mark(49.4, 44, 18, { white: true }))}
        ${photo('notebook', 'A blue notebook with the full logo on its cover', mark(43.4, 46, 34, { full: true }))}
        ${photo('poster', 'A street poster with the wallpaper, the logo and the words Your time, turned into invoices', '', 'big', `<div class="bm-poster"><img src="${FULL}" alt="" width="1481" height="298" loading="lazy"><p>Your time, turned into invoices</p><small>involets.com</small></div>`)}
        ${photo('clock', 'A wall clock with the symbol on its dial', mark(50, 66, 11))}
        ${photo('bag', 'A yellow paper bag with the full logo', mark(49.7, 62, 41, { full: true }))}
        <figure class="bm wide bm-letter" role="img" aria-label="A letterhead and an envelope">
          <div class="env"><img src="${FULL}" alt="" width="1481" height="298"><i></i></div>
          <div class="let"><img src="${FULL}" alt="" width="1481" height="298"><div><i></i><i></i><i></i><i></i><i></i></div><p><span>www.involets.com</span><span>support@involets.com</span></p></div>
        </figure>
        <figure class="bm bm-stick" role="img" aria-label="A sheet of stickers: the symbol, the app icon, app icons and the word Paid">
          <i class="ms ms-black"><img class="inv" src="${MARK}" alt="" width="296" height="298"></i><i class="ms ms-full"><img src="${FULL}" alt="" width="1481" height="298"></i>${app('time')}${app('invoices')}<i class="ms ms-stamp">Paid</i><i class="ms ms-tile"><img src="/icons/icon.svg" alt="" width="512" height="512"></i>${app('projects')}<i class="ms ms-blue"><img src="${MARK}" alt="" width="296" height="298"></i>
        </figure>
      </div>
      <div class="bk-end"><p>Not covered here? <a href="mailto:support@involets.com">support@involets.com</a></p><a class="btn btn-paper" href="#top">${icon('arrow-up')} Back to top</a></div>
    </section>`;
}

/* The opening plays once in a browser session, on a plain visit, and never
   again by itself. This runs before the first paint, so the finished desk
   never flashes ahead of it: it arms the start only when motion is welcome,
   and puts the desk back by itself if the script that plays it has not
   arrived in a second and a half. */
const ARM = `<script>(function(){function seen(){try{return sessionStorage.getItem('involet.brand.opened.v1')}catch(e){return null}}var h=document.getElementById('top');if(!h||location.hash||document.hidden||seen()||!window.matchMedia||matchMedia('(prefers-reduced-motion: reduce)').matches)return;h.setAttribute('data-armed','');setTimeout(function(){h.removeAttribute('data-armed')},1500)}())</script>`;

export function brand() {
  const route = '/brand';
  const body = `
<section class="bk-hero bk-real" id="top" tabindex="-1" data-steps="${esc(JSON.stringify(POWER_STEPS))}">
  <i class="bk-wall" aria-hidden="true"></i>
  ${powerCard()}
  <div class="bk-hero-words">
    <div class="bk-hero-logo">${logoMotion('signature')}</div>
    <h1>Brand guidelines</h1>
    <p>How Involets looks, sounds and moves.</p>
  </div>
  ${ARM}
  ${deskDock()}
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
  <div class="bk-panels">${overview()}${voice()}${logo()}${colors()}${typography()}${visual()}${motion()}${screens()}${applications()}${merchandise()}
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
      head: `<link rel="preload" href="/site/brand/bliss-phone.avif" as="image" type="image/avif" media="(max-width: 720px)" fetchpriority="high">
<link rel="stylesheet" href="/site/brand.css?v=__BRAND_CSS__">
<script defer src="/site/logo-motion.js?v=__LOGO_MOTION__"></script>
<script defer src="/site/brand.js?v=__BRAND_JS__"></script>
`,
      body,
    }),
  };
}
