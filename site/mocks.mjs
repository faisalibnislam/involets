/* The desk, drawn in HTML for the home page.
 *
 * No screenshots on the home page: a picture of the app goes stale the day the
 * app changes and is dead on the page, so each window here is built from
 * markup in the product's own tokens and sample data (Mira, Northgate Clinic,
 * the Website Rewrite: the same people the live desk's sample data has).
 * site.js brings them to life: clocks tick ([data-tick]), figures count up
 * ([data-count]), bars grow when they scroll into view ([data-reveal]), and a
 * few things cycle on their own ([data-cycle]).
 */
import { icon, esc } from './layout.mjs';
import { iconSvg } from './icons.mjs';

/* The core apps wear the desk's own icons, drawn inline from the same
   table AppIcon uses (site/icons.mjs reads involets-icons.jsx), so the drawn
   desk and the live one have one dock. */
const APP = {
  overview: { label: 'Overview', file: 'dashboard' },
  time: { label: 'Timesheet', file: 'time' },
  projects: { label: 'Projects', file: 'projects' },
  clients: { label: 'Clients', file: 'clients' },
  invoices: { label: 'Invoices', file: 'invoices' },
  reports: { label: 'Reports', file: 'reports' },
  store: { label: 'App Store', file: 'appstore' },
};

export function appIcon(key, size = 18) {
  return iconSvg(APP[key].file, size);
}

function win(key, body, cls = '') {
  return `<div class="mw ${cls}">
  <div class="mw-bar"><i class="mw-x"></i>${appIcon(key, 15)}<span>${APP[key].label}</span><i class="mw-more">···</i></div>
  <div class="mw-body">${body}</div>
</div>`;
}

/* The people in the sample data wear the desk's own avatars (public/app/
   avatars, cut to 96px in public/site/avatars), one each, so a person has
   the same face wherever they appear. */
const FACES = { Mira: '01', Sam: '04', Jonah: '07', Priya: '13' };
export const face = (who, cls = 'tm-face') => `<img class="${cls} av" src="/site/avatars/av-${FACES[who]}.png" alt="" width="96" height="96" loading="lazy">`;

const money = (n) => '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* A figure that counts up to itself when it scrolls into view. */
const count = (n, cls = '') => `<b class="${cls}" data-count="${n}">${money(n)}</b>`;

/* ---------------------------------------------------------------- timesheet */
export function timesheetMock() {
  const days = [['M', '7 Sep', '6:12', 70], ['T', '8 Sep', '7:05', 80], ['W', '9 Sep', '8:41', 98], ['T', '10 Sep', '3:20', 38], ['F', '11 Sep', '0:00', 0], ['S', '12 Sep', '0:00', 0], ['S', '13 Sep', '0:00', 0]];
  return win('time', `
  <div class="mw-head"><p class="mh">Timesheet</p><span class="mw-btn">${icon('plus')} Add time</span></div>
  <div class="mw-seg"><span class="on">Day</span><span>Week</span><span>Month</span></div>
  <div class="ts-week" data-reveal>
    ${days.map(([d, date, t, h], i) => `<div class="ts-day${i === 3 ? ' today' : ''}"><small>${d}</small><i style="--h:${h}%"></i><b data-hm="${t}">${t}</b></div>`).join('')}
  </div>
  <div class="ts-group">
    <div class="ts-proj">${icon('folder')}<b>Website Rewrite</b><small>Northgate Clinic</small><span data-count="302.5">$302.50</span></div>
    <div class="ts-row running"><i class="dot"></i><span>Homepage copy rewrite</span><b data-tick="5048">1:24:08</b></div>
    <div class="ts-row">${icon('play')}<span>Pricing page copy</span><b>1:45</b></div>
    <div class="ts-row">${icon('play')}<span>Client call</span><b class="muted">0:45</b></div>
  </div>
  <div class="ts-group">
    <div class="ts-proj peach">${icon('folder')}<b>Bilingual Brochure</b><small>Foldwell Logistics</small><span>Fixed</span></div>
    <div class="ts-row">${icon('play')}<span>Spanish layout, pages 1 to 6</span><b>2:10</b></div>
    <div class="ts-row">${icon('play')}<span>Proof corrections</span><b>0:40</b></div>
  </div>
  <div class="ts-group">
    <div class="ts-proj sage">${icon('folder')}<b>Newsletter Localisation</b><small>Meridian Legal</small><span>$390.00</span></div>
    <div class="ts-row">${icon('play')}<span>German edition, October issue</span><b>1:30</b></div>
    <div class="ts-row">${icon('play')}<span>Glossary check</span><b>0:35</b></div>
  </div>`, 'mw-time');
}

/* ----------------------------------------------------------------- invoices */
export function invoicesMock() {
  return win('invoices', `
  <div class="mw-head"><p class="mh">Invoices</p><span class="mw-btn">${icon('plus')} New invoice</span></div>
  <div class="iv-kpis" data-reveal>
    <div class="k"><small>Outstanding</small>${count(4700.5)}</div>
    <div class="k late"><small>Overdue</small>${count(2320.5)}</div>
    <div class="k paid"><small>Paid this year</small>${count(1359.58)}</div>
  </div>
  <div class="iv-list">
    <div class="iv-row"><b>INV-0142</b><span>Northgate Clinic</span><i class="pill late">6 days late</i><em class="owed">$2,320.50</em></div>
    <div class="iv-row" data-cycle="paid" data-every="3600"><b>INV-0141</b><span>Foldwell Logistics</span><i class="pill sent">Sent</i><i class="pill paid">Paid</i><em>$2,380.00</em></div>
    <div class="iv-row"><b>INV-0140</b><span>Palewood Press</span><i class="pill paid">Paid</i><em>$1,359.58</em></div>
    <div class="iv-row"><b>INV-0139</b><span>Ardley Foundation</span><i class="pill sent">Sent</i><em>$880.00</em></div>
    <div class="iv-row"><b>INV-0138</b><span>Northgate Clinic</span><i class="pill paid">Paid</i><em>$1,240.00</em></div>
    <div class="iv-row"><b>INV-0137</b><span>Foldwell Logistics</span><i class="pill paid">Paid</i><em>$600.00</em></div>
    <div class="iv-row"><b>INV-0136</b><span>Ardley Foundation</span><i class="pill paid">Paid</i><em>$1,020.00</em></div>
    <div class="iv-row"><b>INV-0135</b><span>Meridian Legal</span><i class="pill paid">Paid</i><em>$390.00</em></div>
    <div class="iv-row"><b>INV-0134</b><span>Palewood Press</span><i class="pill paid">Paid</i><em>$720.00</em></div>
    <div class="iv-row"><b>INV-0133</b><span>Northgate Clinic</span><i class="pill paid">Paid</i><em>$1,125.00</em></div>
    <div class="iv-row"><b>INV-0143</b><span>Palewood Press</span><i class="pill draft">Draft</i><em>$412.50</em></div>
  </div>`, 'mw-inv');
}

/* ----------------------------------------------------------------- projects */
export function projectsMock() {
  const rows = [
    ['Website Rewrite', 'Northgate Clinic', 'sky', 62, 24, '$302.50 unbilled'],
    ['Bilingual Brochure', 'Foldwell Logistics', 'peach', 48, 30, 'Fixed · $1,200 left'],
    ['Manuscript Edit', 'Palewood Press', 'sage', 90, 6, '$96.00 unbilled'],
    ['Grant Application', 'Ardley Foundation', 'lavender', 30, 44, '$880.00 unbilled'],
    ['Annual Report', 'Northgate Clinic', 'plum', 74, 12, '$215.00 unbilled'],
    ['Podcast Show Notes', 'Palewood Press', 'butter', 55, 20, 'Fixed · $350 left'],
    ['Board Pack', 'Ardley Foundation', 'teal', 20, 15, '$140.00 unbilled'],
    ['Signage Copy', 'Foldwell Logistics', 'ocean', 85, 10, '$60.00 unbilled'],
    ['Newsletter Localisation', 'Meridian Legal', 'sage', 52, 34, '$390.00 unbilled'],
    ['Press Kit', 'Palewood Press', 'amber', 0, 12, 'Fixed · $1,800 left'],
  ];
  return win('projects', `
  <div class="mw-head"><p class="mh">Projects</p><span class="mw-btn">${icon('plus')} New project</span></div>
  <div class="pj-grid" data-reveal>
    ${rows.map(([n, c, t, b, u, note]) => `<div class="pj"><span class="pj-tab" style="background:var(--mount-${t})"></span>
      <b>${n}</b><small>${c}</small>
      <div class="pj-bar"><i class="billed" style="--w:${b}%"></i><i class="unbilled" style="--w:${u}%"></i></div>
      <small class="pj-note">${note}</small></div>`).join('')}
  </div>`, 'mw-proj');
}

/* ------------------------------------------------------------------ reports */
export function reportsMock() {
  const months = [['Apr', 40, 10], ['May', 62, 8], ['Jun', 48, 18], ['Jul', 75, 12], ['Aug', 58, 22], ['Sep', 70, 26]];
  const clients = [['Northgate Clinic', '46h 20m', '$2,560.50', 100], ['Foldwell Logistics', '38h 05m', '$2,380.00', 93], ['Palewood Press', '24h 40m', '$1,359.58', 53], ['Ardley Foundation', '12h 50m', '$436.38', 17], ['Meridian Legal', '6h 30m', '$390.00', 15]];
  return win('reports', `
  <div class="mw-head"><p class="mh">Reports</p><span class="mw-seg sm"><span>30 days</span><span class="on">6 months</span><span>Year</span></span></div>
  <div class="rp-kpis" data-reveal>
    <div class="k"><small>Billed</small>${count(6736.46)}</div>
    <div class="k un"><small>Unbilled</small>${count(5828.75)}</div>
    <div class="k"><small>Tracked</small><b>121h 55m</b></div>
    <div class="k"><small>Effective rate</small><b>$55.25</b></div>
  </div>
  <div class="rp-chart" data-reveal>
    ${months.map(([m, b, u]) => `<div class="col"><span class="stack"><i class="unbilled" style="--h:${u}%"></i><i class="billed" style="--h:${b}%"></i></span><small>${m}</small></div>`).join('')}
  </div>
  <div class="rp-clients">
    <div class="rp-clients-head"><small>By client</small><small>Hours</small><small>Billed</small></div>
    ${clients.map(([n, h, b, w]) => `<div class="rp-client"><span><b>${n}</b><i style="--w:${w}%"></i></span><em>${h}</em><em>${b}</em></div>`).join('')}
  </div>
  <div class="rp-cta"><span><b>${money(5828.75)} unbilled</b><small>Across six projects, ready to invoice</small></span><span class="mw-btn">${icon('plus')} New invoice</span></div>`, 'mw-rep');
}

/* ------------------------------------------------------------------ clients */
export function clientsMock() {
  const rows = [
    ['NC', 'sky', 'Northgate Clinic', '3 projects · net 14', '$302.50', '$2,320.50', true],
    ['FL', 'peach', 'Foldwell Logistics', '2 projects · net 30', '$0.00', '$2,380.00'],
    ['PP', 'sage', 'Palewood Press', '3 projects · net 30', '$96.00', '$0.00'],
    ['AF', 'coral', 'Ardley Foundation', '2 projects · net 14', '$880.00', '$0.00'],
    ['ML', 'butter', 'Meridian Legal', '1 project · net 30', '$390.00', '$0.00'],
  ];
  return win('clients', `
  <div class="mw-head"><p class="mh">Clients</p><span class="mw-btn">${icon('plus')} New client</span></div>
  <div class="cl-list" data-reveal>
    <div class="cl-row cl-head"><span></span><small>Client</small><small>Unbilled</small><small>Outstanding</small></div>
    ${rows.map(([ini, t, n, sub, un, out, late]) => `<div class="cl-row"><i class="cl-mark" style="background:var(--paper-${t})">${ini}</i><span><b>${n}</b><small>${sub}</small></span><em>${un}</em><em${late ? ' class="owed"' : ''}>${out}</em></div>`).join('')}
  </div>`, 'mw-clients');
}

/* ----------------------------------------------------------------- overview */
export function overviewMock() {
  return win('overview', `
  <p class="mh ov-hello">${face('Mira', 'ov-av')}Good afternoon, Mira</p>
  <div class="ov-alert">${icon('triangle-alert')}<span><b>One invoice is overdue</b><small>INV-0142 passed the due date.</small></span><i>Review</i></div>
  <div class="iv-kpis ov-kpis" data-reveal>
    <div class="k"><small>Today</small><b data-tick="20820" data-format="hm">5h 47m</b></div>
    <div class="k"><small>This week</small><b>34h 17m</b></div>
    <div class="k un"><small>Unbilled</small>${count(5828.75)}</div>
    <div class="k late"><small>Outstanding</small>${count(4700.5)}</div>
  </div>
  <p class="ov-sub">Needs attention</p>
  <div class="iv-list">
    <div class="iv-row"><b>INV-0142</b><span>Northgate Clinic</span><i class="pill late">6 days late</i><em class="owed">$2,320.50</em></div>
    <div class="iv-row"><b>INV-0141</b><span>Foldwell Logistics</span><i class="pill sent">Due in 9d</i><em>$2,380.00</em></div>
  </div>`, 'mw-overview');
}

/* -------------------------------------------------------- the phone screens
   What the home page shows on a phone in place of each window above: the
   same screen as the desk lays it out on a phone (usePhone in
   involets-screens.jsx), one column, at the size it is read. The content
   only, no phone around it; the hero keeps its device frame. Shown by
   .only-phone, with the window wrapped in .only-wide. */
const ps = (cls, title, action, body) => `<div class="ps ${cls} only-phone" aria-hidden="true">
  <div class="ps-head"><p class="mh">${title}</p>${action ? `<span class="ps-btn">${icon('plus')} ${action}</span>` : ''}</div>
  ${body}
</div>`;
const psRow = (lead, name, sub, end, pill = '') => `<div class="ps-row">${lead}<span class="ps-row-w"><b>${name}</b>${sub ? `<small>${sub}</small>` : ''}</span><span class="ps-row-e">${end}${pill}</span></div>`;

export function timesheetPhone() {
  const days = [['M', '6:12', 70], ['T', '7:05', 80], ['W', '8:41', 98], ['T', '3:20', 38], ['F', '0:00', 0], ['S', '0:00', 0], ['S', '0:00', 0]];
  const entry = (name, time, running) => `<div class="ps-entry${running ? ' running' : ''}">${running ? '<i class="dot"></i>' : icon('play')}<span>${name}</span><b${running ? ' data-tick="5048"' : ''}>${time}</b></div>`;
  return ps('ps-time', 'Timesheet', 'Add time', `
  <div class="ps-seg"><span class="on">Day</span><span>Week</span><span>Month</span></div>
  <div class="ps-week">${days.map(([d, t, h], i) => `<span class="${i === 3 ? 'today' : ''}"><small>${d}</small><i style="--h:${h}%"></i><b>${t}</b></span>`).join('')}</div>
  <div class="ps-day"><b>Thursday 10 September</b><span>3h 20m</span></div>
  <div class="ps-group">
    <div class="ps-proj"><i style="background:var(--mount-sky)"></i><b>Website Rewrite</b><small>Northgate Clinic</small></div>
    ${entry('Homepage copy rewrite', '1:24:08', true)}${entry('Pricing page copy', '1:45')}${entry('Client call', '0:45')}
  </div>
  <div class="ps-group">
    <div class="ps-proj"><i style="background:var(--mount-peach)"></i><b>Bilingual Brochure</b><small>Foldwell Logistics</small></div>
    ${entry('Spanish layout, pages 1 to 6', '2:10')}${entry('Proof corrections', '0:40')}
  </div>`);
}

export function invoicesPhone() {
  const inv = (no, client, amt, pill, label) => psRow('', no, client, `<em${pill === 'late' ? ' class="owed"' : ''}>${amt}</em>`, `<i class="pill ${pill}">${label}</i>`);
  return ps('ps-inv', 'Invoices', 'New invoice', `
  <div class="ps-tiles"><div><small>Outstanding</small><b>$4,700.50</b></div><div class="late"><small>Overdue</small><b>$2,320.50</b></div></div>
  <div class="ps-chips"><span class="on">All</span><span>Drafts</span><span>Sent</span><span>Paid</span><span>Archived</span></div>
  <div class="ps-list">
    ${inv('INV-0143', 'Palewood Press', '$412.50', 'draft', 'Draft')}
    ${inv('INV-0142', 'Northgate Clinic', '$2,320.50', 'late', '6 days late')}
    ${inv('INV-0141', 'Foldwell Logistics', '$2,380.00', 'sent', 'Sent')}
    ${inv('INV-0140', 'Palewood Press', '$1,359.58', 'paid', 'Paid')}
    ${inv('INV-0139', 'Ardley Foundation', '$880.00', 'sent', 'Sent')}
    ${inv('INV-0138', 'Northgate Clinic', '$1,240.00', 'paid', 'Paid')}
  </div>`);
}

export function projectsPhone() {
  const rows = [
    ['Website Rewrite', 'Northgate Clinic', 'sky', 62, 24, 'Hourly · $75/h', '$302.50 unbilled'],
    ['Bilingual Brochure', 'Foldwell Logistics', 'peach', 48, 30, 'Fixed · $2,400', '$1,200 left'],
    ['Manuscript Edit', 'Palewood Press', 'sage', 90, 6, 'Hourly · $60/h', '$96.00 unbilled'],
    ['Grant Application', 'Ardley Foundation', 'lavender', 30, 44, 'Hourly · $80/h', '$880.00 unbilled'],
  ];
  return ps('ps-projects', 'Projects', 'New project', `
  <div class="ps-chips"><span class="on">Active 10</span><span>Archived</span><span>Recently deleted</span></div>
  <div class="ps-cards">
    ${rows.map(([n, c, t, b, u, model, note]) => `<div class="ps-pj"><span class="ps-pj-tab" style="background:var(--mount-${t})"></span>
      <div class="ps-pj-top"><b>${n}</b><small>${c}</small></div>
      <small class="ps-pj-model">${model}</small>
      <div class="pj-bar"><i class="billed" style="--w:${b}%"></i><i class="unbilled" style="--w:${u}%"></i></div>
      <small class="ps-pj-note">${note}</small></div>`).join('')}
  </div>`);
}

export function reportsPhone() {
  const months = [['Apr', 40, 10], ['May', 62, 8], ['Jun', 48, 18], ['Jul', 75, 12], ['Aug', 58, 22], ['Sep', 70, 26]];
  const clients = [['Northgate Clinic', '46h 20m', '$2,560.50', 100], ['Foldwell Logistics', '38h 05m', '$2,380.00', 93], ['Palewood Press', '24h 40m', '$1,359.58', 53]];
  return ps('ps-rep', 'Reports', '', `
  <div class="ps-seg"><span>30 days</span><span class="on">6 months</span><span>Year</span></div>
  <div class="ps-tiles four">
    <div><small>Billed</small><b>$6,736.46</b></div><div class="un"><small>Unbilled</small><b>$5,828.75</b></div>
    <div><small>Tracked</small><b>121h 55m</b></div><div><small>Effective rate</small><b>$55.25</b></div>
  </div>
  <div class="ps-chart">${months.map(([m, b, u]) => `<span><span class="stack"><i class="unbilled" style="--h:${u}%"></i><i class="billed" style="--h:${b}%"></i></span><small>${m}</small></span>`).join('')}</div>
  <div class="ps-sub">By client</div>
  <div class="ps-list">${clients.map(([n, h, b, w]) => `<div class="ps-client"><span><b>${n}</b><small>${h}</small><i style="--w:${w}%"></i></span><em>${b}</em></div>`).join('')}</div>`);
}

export function storePhone() {
  const card = (name, tagline, about, size, ramp) => `<div class="ps-app">
    <div class="ps-app-top" style="background:var(--paper-${ramp})">${iconSvg(STORE_KEY[name], 44)}<b>${name} <i class="ps-beta">Beta</i></b><small>${tagline}</small></div>
    <div class="ps-app-body"><p>${about}</p><div class="ps-app-foot"><small>${size}</small><span>${icon('download')} Install</span></div></div>
  </div>`;
  return `<div class="ps ps-store only-phone" aria-hidden="true">
  <div class="ps-store-rail"><span class="ps-search">${icon('search')} Search apps</span>
    <div class="ps-chips"><span class="on dark">Home</span><span>All apps <em>31</em></span><span>Installed <em>1</em></span><span>Productivity</span><span>Finance</span></div></div>
  <div class="ps-store-main">
    <div class="ps-sub">Featured <small>Hand-picked for freelancers and small companies</small></div>
    ${card('Expense Tracker', 'Every cost, in one column', 'Log what you spend, sort it by category, and see the month total without opening a spreadsheet.', '180 KB', 'peach')}
    ${card('Rate Calculator', 'What you should be charging', 'Work backwards from the income you want to the hourly rate that gets you there.', '96 KB', 'lavender')}
  </div>
</div>`;
}

export function securityPhone() {
  const dev = (ic, name, when, now) => psRow(`<span class="ps-ic">${icon(ic)}</span>`, name, when, now ? '' : '<span class="ps-link">Sign out</span>', now ? '<i class="pill paid">This device</i>' : '');
  return `<div class="ps ps-sec only-phone" aria-hidden="true">
  <div class="ps-head"><p class="mh">Security</p><span class="sec-on">${icon('shield-check')} Protected</span></div>
  <div class="ps-2fa"><span class="ps-ic">${icon('key-round')}</span><span class="ps-row-w"><b>Two-factor sign-in</b><small>On · authenticator app · 10 recovery codes</small></span></div>
  <div class="ps-sub">Signed in on</div>
  <div class="ps-list">
    ${dev('laptop', 'Safari on a MacBook Air', 'Now · London', true)}
    ${dev('puzzle', 'Chrome extension', '2 hours ago · London')}
    ${dev('monitor', 'Involets for Mac', 'Yesterday · London')}
    ${dev('smartphone', 'Safari on an iPhone', '3 days ago · Leeds')}
  </div>
</div>`;
}

/* The feature pages' pictures of the product: the same windows, laid out
   at a design width and zoomed to the column (site.js, [data-fit]), so the
   type is drawn at the size it is read and stays sharp. No screenshots
   anywhere on the site. */
const SHOTS = {
  timesheet: timesheetMock, invoices: invoicesMock, projects: projectsMock, clients: clientsMock,
  reports: reportsMock, overview: overviewMock, appstore: storeMock,
};
export function mockShot(name, label, width = 760) {
  if (name === 'desk') return `<div class="shot-mock shot-desk" role="img" aria-label="${esc(label)}" data-fit="1440"><div class="shot-desk-in">${deskMock()}</div></div>`;
  if (!SHOTS[name]) throw new Error('No drawn window called ' + name);
  return `<div class="shot-mock" role="img" aria-label="${esc(label)}" data-fit="${width}"><div class="shot-in" style="width:${width}px">${SHOTS[name]()}</div></div>`;
}

/* ---------------------------------------------------------------- App Store */
export const STORE_APPS = [
  ['Expense Tracker', 'Every cost, in one column', 'receipt', 'cor'],
  ['Rate Calculator', 'What you should be charging', 'calculator', 'lav'],
  ['Mileage Log', 'Every journey, priced', 'car', 'sky'],
  ['Payment Reminders', 'Chasing, worded for you', 'bell-ring', 'but'],
  ['Tax Set-aside', 'Put it by as it lands', 'piggy-bank', 'sag'],
  ['Focus Timer', 'One stretch at a time', 'target', 'pea'],
  ['Project Estimator', 'Price a project before you quote it', 'clipboard-list', 'lav'],
  ['World Clock', 'Everywhere you work, now', 'earth', 'sky'],
  ['Calendar', 'A month, and what is on it', 'calendar', 'cor'],
  ['Sticky Notes', 'Paper squares for the desk', 'sticky-note', 'but'],
  ['Notes', 'Somewhere to write properly', 'notebook-pen', 'sag'],
  ['Client Directory', 'Everyone you work with', 'contact', 'pea'],
  ['Calculator', 'Sums, with a tape', 'calculator', 'sky'],
  ['Desktop Clock', 'Three ways to tell the time', 'clock', 'lav'],
  ['Quotes', 'One line, once a day', 'quote', 'but'],
  ['Terminal', 'Your invoices, on a command line', 'terminal', 'sag'],
  ['Late Fee Calculator', 'What the delay is costing', 'hourglass', 'cor'],
  ['Income Goal', 'A target, and what is left of it', 'flag', 'pea'],
  ['Tax Calculator', 'A rough number to plan with', 'percent', 'lav'],
  ['Reminder', 'Small things, at the right time', 'alarm-clock', 'sky'],
  ['Stopwatch', 'Start, lap, reset', 'timer', 'sag'],
  ['Checklist', 'The same five things, every time', 'list-checks', 'but'],
  ['Bookmarks', 'The pages you keep going back to', 'bookmark', 'cor'],
  ['Time Zone Converter', 'What time is it for them', 'globe', 'pea'],
  ['Unit Converter', 'Six kinds, one box', 'ruler', 'lav'],
  ['Currency Converter', 'What it comes to over there', 'coins', 'sag'],
  ['Client Revenue Ranking', 'Who actually pays the bills', 'trophy', 'but'],
  ['Weather', 'Whether to leave the desk', 'cloud-sun', 'sky'],
  ['Solitaire', 'Klondike, one card turned', 'spade', 'cor'],
  ['Minesweeper', 'Ten mines, nine by nine', 'bomb', 'pea'],
];

/* Each store app wears its icon from the desk's own table (site/icons.mjs). */
const STORE_KEY = {
  'Expense Tracker': 'expenses', 'Rate Calculator': 'rate', 'Mileage Log': 'mileage', 'Payment Reminders': 'reminders',
  'Tax Set-aside': 'tax', 'Focus Timer': 'focus', 'Project Estimator': 'estimator', 'World Clock': 'worldclock',
  'Calendar': 'calendar', 'Sticky Notes': 'sticky', 'Notes': 'notes', 'Client Directory': 'directory',
  'Calculator': 'calculator', 'Desktop Clock': 'clock', 'Quotes': 'quotes', 'Terminal': 'terminal',
  'Late Fee Calculator': 'latefee', 'Income Goal': 'goal', 'Tax Calculator': 'taxcalc', 'Reminder': 'reminder',
  'Stopwatch': 'stopwatch', 'Checklist': 'checklist', 'Bookmarks': 'bookmarks', 'Time Zone Converter': 'timezone',
  'Unit Converter': 'units', 'Currency Converter': 'currency', 'Client Revenue Ranking': 'revenue', 'Weather': 'weather',
  'Solitaire': 'solitaire', 'Minesweeper': 'mines',
};

export function storeIcon(name, ic, ramp, size = 40) {
  return `<span class="app-ic-flat" title="${name}">${iconSvg(STORE_KEY[name], size)}</span>`;
}

export function storeMock() {
  const featured = STORE_APPS.slice(0, 6);
  const cats = [['Finance', 8], ['Clients', 5], ['Productivity', 5], ['Time', 4], ['Utilities', 4], ['Games', 2]];
  return win('store', `
  <div class="st">
    <aside class="st-side">
      <span class="st-search">${icon('search')} Search apps</span>
      <span class="on">${icon('house')} Home</span>
      <span>${icon('layout-grid')} All apps <em>30</em></span>
      <small>Categories</small>
      ${cats.map(([c, n]) => `<span>${c} <em>${n}</em></span>`).join('')}
    </aside>
    <div class="st-main">
      <p class="mh">Featured <small>Free, every one of them</small></p>
      <div class="st-grid" data-cycle="install" data-every="1700">
        ${featured.map(([n, t, ic, r]) => `<div class="st-app">${storeIcon(n, ic, r, 38)}<div><b>${n}</b><small>${t}</small></div><span class="st-get"><i class="get">Get</i><i class="busy">${icon('loader-circle')}</i><i class="open">Open</i></span></div>`).join('')}
      </div>
    </div>
  </div>`, 'mw-store');
}

/* ----------------------------------------------------------- the hero desk */
/* What sits in the frame until the live desk has loaded, and on a phone
   instead of it: the same desk, at the same 1440 by 834, drawn here. */
export function deskMock() {
  return `<div class="desk-mock" aria-hidden="true">
  <div class="dm-bar"><img src="/app/logo/involets-full.svg" alt="" width="96" height="19"><span>Live demo</span><span>Pricing</span><em>Fri, Oct 2&nbsp;&nbsp;10:46 AM</em></div>
  <div class="dm-widget dm-timer"><small>${icon('clock')} Tracking</small><b data-tick="8220" data-format="hm">2:17</b><span>Website Rewrite</span><i class="stop"><i></i></i></div>
  <div class="dm-widget dm-week"><small>${icon('chart-column')} This week</small><div class="bars">${[70, 60, 92, 30, 0, 0, 0].map((h) => `<i style="height:${Math.max(6, h * .5)}px"></i>`).join('')}</div><div class="row"><small>Tracked</small><b>18h 38m</b></div></div>
  <div class="dm-widget dm-wait"><small>${icon('loader-circle')} Waiting on</small><div class="row"><span>Foldwell Logistics<i class="pill sent">Sent</i></span><b>$2,380.00</b></div><div class="row"><span>Palewood Press<i class="pill late">Overdue</i></span><b>$1,800.00</b></div></div>
  <div class="mw dm-overview">
    <div class="mw-bar"><i class="mw-x"></i>${appIcon('overview', 15)}<span>Overview</span><i class="mw-more">···</i></div>
    <div class="mw-body">
      <p class="mh dm-hello">${face('Mira', 'avatar')}Good afternoon, Mira</p>
      <div class="dm-alert">${icon('triangle-alert')}<div><b>One invoice is overdue</b><small>INV-0142 passed the due date.</small></div><span>Review</span></div>
      <div class="dm-kpis">
        <div><small>Today</small><b data-tick="20820" data-format="hm">5h 47m</b><span>timer still running</span></div>
        <div><small>This week</small><b>34h 17m</b><span>Mon – Sun</span></div>
        <div class="un"><small>Unbilled</small><b>$5,828.75</b><span>ready to invoice</span></div>
        <div class="late"><small>Outstanding</small><b>$4,700.50</b><span>1 overdue</span></div>
      </div>
      <p class="mh5">Needs attention</p>
      <div class="iv-row"><b>INV-0142</b><span>Northgate Clinic</span><i class="pill late">6 days late</i><em class="owed">$2,320.50</em></div>
      <div class="iv-row"><b>INV-0141</b><span>Foldwell Logistics</span><i class="pill sent">Due in 9d</i><em>$2,380.00</em></div>
    </div>
  </div>
  <div class="dm-dock">${Object.keys(APP).map((k) => `<span>${appIcon(k, 46)}<small>${APP[k].label}</small></span>`).join('')}</div>
</div>`;
}

/* The desk as a phone shows it (phoneShell in involets-desktop.jsx): the
   floating bar, the greeting, the timer, every app in four columns, and Today
   and Unbilled. The hero shows this in place of the desk on a phone, where a
   1440px desk scaled to a column is too small to read. Drawn at the phone's
   own 390px and scaled to the device by CSS (.pm-in). */
const PHONE_APPS = [
  ['dashboard', 'Overview'], ['time', 'Timesheet'], ['projects', 'Projects'], ['clients', 'Clients'],
  ['invoices', 'Invoices'], ['reports', 'Reports'], ['appstore', 'App Store'], ['settings', 'Settings'],
  ['brand', 'Brand'], ['support', 'Support'], ['currency', 'Currency'], ['worldclock', 'World Clock'],
];
export function phoneMock() {
  return `<div class="pm-device" aria-hidden="true"><div class="pm-screen"><div class="pm-in">
  <div class="pm-status"><b>9:41</b><i class="pm-island"></i><span>${icon('signal')}${icon('wifi')}${icon('battery-full')}</span></div>
  <div class="pm-bar"><span class="pm-space">${icon('user')}Personal${icon('chevrons-up-down')}</span><span class="pm-bell">${icon('bell')}<i></i></span>${face('Mira', 'pm-face')}</div>
  <div class="pm-hello"><small>Friday 2 October</small><p class="mh">Good afternoon, Mira</p></div>
  <div class="pm-timer">
    <small><i></i>Timer</small>
    <div class="pm-clock"><b data-tick="8220" data-format="hm">2:17</b><span class="pm-stop"><i></i></span></div>
    <span class="pm-what">Website Rewrite</span>
    <div class="pm-foot"><span>${icon('plus')}Add time</span><span>${icon('clock')}Timesheet</span></div>
  </div>
  <div class="pm-grid">${PHONE_APPS.map(([k, label]) => `<span>${iconSvg(k, 60)}<small>${label}</small></span>`).join('')}</div>
  <div class="pm-cards">
    <div><small>Today</small><b>5h 47m</b><span>across 2 projects</span></div>
    <div class="un"><small>Unbilled</small><b>$5,828.75</b><span>across 4 projects</span></div>
  </div>
</div></div></div>`;
}

/* ------------------------------------------------- beyond the browser tab */
export function extensionMock() {
  return `<div class="popup" aria-hidden="true">
  <div class="popup-head"><img class="logo" src="/app/logo/involets-full.svg" alt="" width="80" height="16" loading="lazy"><span class="small muted">Today 3h 12m</span></div>
  <div class="popup-timer"><div><b data-tick="5048">1:24:08</b><small>Homepage copy rewrite</small></div><span class="popup-stop"><i></i></span></div>
  <div class="popup-row"><span>This week</span><b>18h 38m</b></div>
</div>`;
}

/* The menu bar app's panel, as PanelView.swift draws it since October 2026:
   the extension's popup line for line (the head with the wordmark and the
   account, the day, the week's letters, the day's rows, the footer). */
export function macPanel() {
  const week = [['M', '3:10'], ['T', '4:05'], ['W', '5:20'], ['T', '3:12'], ['F', '0:00'], ['S', '0:00'], ['S', '0:00']];
  const row = (client, name, time, live, tick) => `<div class="mp-row${live ? ' live' : ''}"><div><small>${client}</small><b>${name}</b><em${tick ? ` data-tick="${tick}" data-format="hm"` : ''}>${time}</em></div><span class="mp-btn">${live ? '<i class="sq"></i>' : icon('play')}</span></div>`;
  return `<div class="mac-panel">
    <div class="mp-head"><img src="/app/logo/involets-full.svg" alt="" width="70" height="14" loading="lazy"><span class="mp-who"><span><b>Mira</b><small>mira@studio.com</small></span>${face('Mira', 'mp-av')}</span></div>
    <div class="mp-body">
      <div class="mp-day">${icon('chevron-left')}<span>Today \u2022 2 Oct</span>${icon('chevron-right')}</div>
      <div class="mp-week">${week.map(([d, t], i) => `<span class="${i === 3 ? 'on' : ''}"><i>${d}</i><small>${t}</small></span>`).join('')}</div>
      ${row('Northgate Clinic', 'Homepage copy rewrite', '1:24', true, 5048)}
      ${row('Palewood Press', 'Pricing page copy', '1:45')}
      <div class="mp-foot"><span>${icon('plus')} Add time</span><span>${icon('clock')} Open Timesheet</span></div>
    </div>
  </div>
`;
}

export function macMock() {
  return `<div class="mac" aria-hidden="true">
  <div class="mac-bar">
    <span class="mac-item on"><img src="/app/logo/involets-mark.svg" alt="" width="14" height="14"><b data-tick="5048" data-format="hm">1:24</b></span>
    <span class="mac-item">${icon('wifi')}</span>
    <span class="mac-item">${icon('battery-full')}</span>
    <span class="mac-item">Fri 10:46</span>
  </div>
  ${macPanel()}
</div>`;
}

/* The iPhone and iPad app (ios/), drawn: not the desk in Safari but the
   native app's home screen, as ios/App/Shell/Shell.swift lays it out (the
   pill bar, the greeting, the timer card and a fixed grid of eight apps),
   and on an iPad an app open full screen under its own bar, the list beside
   the open record. Same frame and scale as phoneMock (.pm-*). */
const IOS_APPS = [
  ['dashboard', 'Overview'], ['time', 'Timesheet'], ['projects', 'Projects'], ['clients', 'Clients'],
  ['invoices', 'Invoices'], ['reports', 'Reports'], ['trash', 'Trash'], ['settings', 'Account'],
];
export function iosPhoneMock() {
  return `<div class="pm-device" aria-hidden="true"><div class="pm-screen"><div class="pm-in">
  <div class="pm-status"><b>9:41</b><i class="pm-island"></i><span>${icon('signal')}${icon('wifi')}${icon('battery-full')}</span></div>
  <div class="pm-bar"><span class="pm-space">${icon('user')}Personal${icon('chevrons-up-down')}</span>${face('Mira', 'pm-face')}</div>
  <div class="pm-hello"><small>Friday 2 October</small><p class="mh">Good afternoon, Mira</p></div>
  <div class="pm-timer">
    <small><i></i>Running</small>
    <div class="pm-clock"><b data-tick="8220" data-format="hm">2:17</b><span class="pm-stop"><i></i></span></div>
    <span class="pm-what">Website Rewrite</span>
    <div class="pm-foot"><span>${icon('plus')}Add time</span><span>${icon('clock')}Timesheet</span></div>
  </div>
  <div class="pm-grid">${IOS_APPS.map(([k, label]) => `<span>${iconSvg(k, 60)}<small>${label}</small></span>`).join('')}</div>
</div></div></div>`;
}

export function iosPadMock() {
  const row = (no, client, amt, pill, label, on) => `<div class="ip-row${on ? ' on' : ''}"><span><b>${no}</b><small>${client}</small></span><span><em>${amt}</em><i class="pill ${pill}">${label}</i></span></div>`;
  const line = (what, when, hrs, amt) => `<div class="ip-line"><span><b>${what}</b><small>${when}</small></span><span>${hrs}</span><span>${amt}</span></div>`;
  return `<div class="ip-device" aria-hidden="true"><div class="ip-screen"><div class="ip-in">
  <div class="ip-status"><b>9:41</b><span>${icon('wifi')}${icon('battery-full')}</span></div>
  <div class="ip-bar"><span>${icon('chevron-left')}Back</span><b>Invoices</b><span>${icon('house')}Home</span></div>
  <div class="ip-split">
    <div class="ip-list">
      <div class="ps-chips"><span class="on">All</span><span>Drafts</span><span>Sent</span><span>Paid</span></div>
      ${row('INV-0143', 'Palewood Press', '$412.50', 'draft', 'Draft')}
      ${row('INV-0142', 'Northgate Clinic', '$2,320.50', 'late', '6 days late', true)}
      ${row('INV-0141', 'Foldwell Logistics', '$2,380.00', 'sent', 'Sent')}
      ${row('INV-0140', 'Palewood Press', '$1,359.58', 'paid', 'Paid')}
      ${row('INV-0139', 'Ardley Foundation', '$880.00', 'sent', 'Sent')}
    </div>
    <div class="ip-doc">
      <div class="ip-doc-head"><span><small>Northgate Clinic</small><b>INV-0142</b></span><i class="pill late">6 days late</i></div>
      <div class="ip-dates"><span><small>Issued</small>14 Sep</span><span><small>Due</small>28 Sep</span><span><small>Contact</small>Mira Okafor</span></div>
      ${line('Homepage copy rewrite', 'Mon 7 Sep', '6h 30m', '$487.50')}
      ${line('Service pages, first draft', 'Wed 9 Sep', '11h 15m', '$843.75')}
      ${line('Revisions after review', 'Fri 11 Sep', '8h 40m', '$650.00')}
      <div class="ip-total"><span>Total, with 20% VAT</span><b>$2,320.50</b></div>
      <div class="ip-actions"><span class="ip-btn">${icon('share')}Share PDF</span><span class="ip-btn dark">${icon('check')}Mark paid</span></div>
    </div>
  </div>
</div></div></div>`;
}

/* Beyond the browser tab, as one scene: a Mac on the meadow, a browser with
   the extension's popup open under its toolbar button, and the menu bar app
   dropped down under its own clock. Every clock is the same [data-tick], so
   the three tick together. */
export function anywhereScene() {
  return `<div class="scene" aria-hidden="true">
  <div class="scene-menubar">
    <span class="scene-mb-left"><svg class="scene-apple" viewBox="0 0 24 24" aria-hidden="true"><path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg><span>File</span><span>Edit</span><span>View</span><span>Window</span></span>
    <span class="scene-mb-right">
      <span class="mac-item on"><img src="/app/logo/involets-mark.svg" alt="" width="14" height="14"><b data-tick="5048" data-format="hm">1:24</b></span>
      <span class="mac-item">${icon('wifi')}</span>
      <span class="mac-item">${icon('battery-full')}</span>
      <span class="mac-item">Fri 10:46</span>
    </span>
  </div>
  <div class="scene-browser">
    <div class="sb-tabs"><span class="sb-dots"><i></i><i></i><i></i></span><span class="sb-tab on">Homepage brief · Northgate</span><span class="sb-tab">Inbox</span></div>
    <div class="sb-bar"><span class="sb-url">northgate.clinic/brief/homepage</span><span class="sb-ext on"><img src="/app/logo/involets-mark.svg" alt="" width="14" height="14"></span><span class="sb-ext">${icon('puzzle')}</span></div>
    <div class="sb-page">
      <i style="width:46%"></i><i style="width:82%"></i><i style="width:74%"></i><i style="width:88%"></i><i style="width:38%"></i>
      <span class="sb-img"></span>
      <i style="width:80%"></i><i style="width:66%"></i>
    </div>
  </div>
  <div class="scene-pop">${extensionMock()}</div>
  <div class="scene-mac">${macPanel()}</div>
  <div class="scene-kbd"><kbd class="kbd">Alt</kbd><kbd class="kbd">Shift</kbd><kbd class="kbd">T</kbd><span>starts and stops it from any tab</span></div>
</div>`;
}

/* Settings → Security, drawn: two-factor on with a code counting down, the
   devices signed in, and the export. */
export function securityMock() {
  const dev = (ic, name, when, now) => `<div class="sec-dev"><span class="sec-dev-ic">${icon(ic)}</span><div><b>${name}</b><small>${when}</small></div>${now ? '<em class="pill paid">This device</em>' : '<span class="sec-out">Sign out</span>'}</div>`;
  return `<div class="mw sec-win" aria-hidden="true">
  <div class="mw-bar"><i class="mw-x"></i><span>Settings</span><i class="mw-more">···</i></div>
  <div class="mw-body">
    <div class="mw-head"><p class="mh">Security</p><span class="sec-on">${icon('shield-check')} Protected</span></div>
    <div class="sec-2fa">
      <span class="sec-2fa-ic">${icon('key-round')}</span>
      <div><b>Two-factor sign-in</b><small>On · authenticator app · 10 recovery codes</small></div>
      <div class="sec-code"><svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15"></circle><circle class="run" cx="18" cy="18" r="15"></circle></svg><b data-totp>482 913</b></div>
    </div>
    <p class="sec-sub">Signed in on</p>
    <div class="sec-devices">
      ${dev('laptop', 'Safari on a MacBook Air', 'Now · London', true)}
      ${dev('puzzle', 'Chrome extension', '2 hours ago · London')}
      ${dev('monitor', 'Involets for Mac', 'Yesterday · London')}
      ${dev('smartphone', 'Safari on an iPhone', '3 days ago · Leeds')}
    </div>
    <div class="sec-export"><span class="sec-dev-ic">${icon('download')}</span><div><b>Your data, as CSV</b><small>Clients, projects, time and invoices</small></div><span class="mw-btn">${icon('download')} Export</span></div>
  </div>
</div>`;
}

/* The Companies band's picture: the members list, with the space switcher from
   the menu bar over it, a project with its owner, and an invitation going
   out. */
export function teamScene() {
  return `<div class="tw" aria-hidden="true">
  <div class="tw-switch">
    <small>Spaces</small>
    <span class="tw-sp">${face('Mira')}<b>Personal</b></span>
    <span class="tw-sp on"><img class="tm-mark" src="/site/airly-mark.png" alt="" width="34" height="34" loading="lazy"><b>Airly Studio</b>${icon('check')}</span>
  </div>
  ${teamMock({ compact: true })}
  <div class="tw-proj">
    <div class="tw-proj-top"><span class="tw-tab"></span><b>Website Rewrite</b><small>Northgate Clinic</small></div>
    <div class="tw-proj-foot"><span class="tw-owner">${face('Mira')}Owner: Mira</span><span class="tw-faces">${face('Mira')}${face('Jonah')}${face('Sam')}</span></div>
  </div>
  <div class="tw-toast">${icon('user-plus')}<span><b>Invitation sent</b> <em>priya@example.com</em></span></div>
</div>`;
}

/* A company's people, as Settings → Company draws them (involets-team.jsx). */
/* compact: the home page's Companies scene, one member shorter. */
export function teamMock({ compact = false } = {}) {
  const row = (who, name, mail, role, wait) => `<div class="tm-row">${face(who)}<div><b>${name}</b><small>${mail}</small></div><em${wait ? ' class="tm-wait"' : ''}>${role}</em></div>`;
  return `<div class="mini team-mini" aria-hidden="true">
  <div class="tm-head"><img class="tm-mark" src="/site/airly-mark.png" alt="" width="34" height="34" loading="lazy"><div><b>Airly Studio</b><small>Company · ${compact ? 3 : 4} of 30 people</small></div></div>
  ${row('Mira', 'Mira Alvarez', 'mira@example.com', 'Owner')}
  ${row('Jonah', 'Jonah Reyes', 'jonah@example.com', 'Admin')}
  ${compact ? '' : row('Sam', 'Sam Okafor', 'sam@example.com', 'Member')}
  ${row('Priya', 'priya@example.com', 'Invited today', 'Invited', true)}
</div>`;
}
