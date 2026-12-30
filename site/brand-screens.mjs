/* The product drawn in HTML for /brand, beyond what mocks.mjs already has:
 * the desk the page opens on, the invoice as a document and as a page, New
 * invoice, the sign-in card and the card a shared link shows. Copied by eye
 * and by measure from the running desk with its own sample data (December
 * 2026): nothing here is a picture, and nobody in it is real. Styles are in
 * brand.css under .bs-.
 */
import { icon } from './layout.mjs';
import { appIcon, overviewMock, timesheetMock, projectsMock, clientsMock, invoicesMock, reportsMock, storeMock } from './mocks.mjs';

const LOGO = '/app/logo/involets-full.svg';
const cents = (n) => { const [a, b] = n.split('.'); return `<sup>$</sup>${a}<small>.${b}</small>`; };
const win = (app, name, body, cls = '') => `<div class="mw ${cls}"><div class="mw-bar"><i class="mw-x"></i>${appIcon(app, 15)}<span>${name}</span><i class="mw-more">···</i></div>${body}</div>`;
const fit = (label, width, html, cls = '') => `<div class="shot-mock ${cls}" role="img" aria-label="${label}" data-fit="${width}"><div class="shot-in" style="width:${width}px">${html}</div></div>`;

/* ------------------------------------------------------------- the invoice */
function sheet() {
  const line = (what, sub, h, amt) => `<div class="bs-line"><span><b>${what}</b>${sub ? `<small>${sub}</small>` : ''}</span><span>${h}</span><span>$75.00</span><b>${amt}</b></div>`;
  return `<div class="bs-sheet">
  <div class="bs-top"><div><i class="bs-ma">MA</i><b class="t">Mira Alvarez</b><p>Oranienstraße 12<br>10999 Berlin, Germany</p><p>mira@involets.com</p></div><div class="r"><strong>Invoice</strong><span>INV-0142</span><i class="pill late">Overdue</i></div></div>
  <div class="bs-to"><div><small>Billed to</small><b class="t">Northgate Clinic</b><p>Ivy Chen<br>44 Wharf Road<br>London N1 7UX</p></div><dl><div><dt>Issued</dt><dd>12 Aug</dd></div><div><dt>Due</dt><dd>26 Aug</dd></div><div><dt>Currency</dt><dd>USD</dd></div></dl></div>
  <div class="bs-line h"><span>Description</span><span>Hours</span><span>Rate</span><span>Amount</span></div>
  ${line('Writing &amp; editing', '18 entries · 1–26 August', '24h', '$1,800.00')}
  ${line('Consultation calls', '', '2h', '$150.00')}
  <div class="bs-sum"><div><span>Subtotal</span><b>$1,950.00</b></div><div><span>VAT (19%)</span><b>$370.50</b></div><div class="total"><span>Total</span><b class="big">${cents('2,320.50')}</b></div></div>
  <div class="bs-pay"><b>Payment</b><p>Please pay using any one of the following.</p><div><p><b>Bank transfer</b><br>Berliner Sparkasse<br>Mira Alvarez<br>IBAN DE89 3704 0044 0532 0130 00</p><p><b>Wise</b><br>wise.com/pay/mira-alvarez</p></div></div>
  <p class="bs-thanks">Thank you. It’s a pleasure working with you.</p>
</div>`;
}
export const invoiceSheet = () => fit('An invoice as the client receives it: the sender’s details, two lines of work, the total and how to pay', 620, sheet(), 'bs-paper');

export const invoicePage = () => fit('The invoice page: the document in the middle, with notes and the PDF export beside it', 1060, win('invoices', 'INV-0142', `
  <div class="bs-head"><div><p class="mh">INV-0142</p><span><i class="pill late">6 days late</i> Northgate Clinic · issued 12 Aug, due 26 Aug</span></div><div class="r"><span class="bs-btn dark">${icon('circle-check')}Mark as paid</span><b class="big owed">${cents('2,320.50')}</b></div></div>
  <div class="bs-body"><div class="bs-desk">${sheet()}</div>
    <div class="bs-rail"><div class="bs-card butter">${icon('triangle-alert')}<p><b>6 days late</b>Export the PDF again and follow up with your client the way you usually do.</p></div>
      <div class="bs-card"><small>Notes</small><div class="bs-area">Anything the client should read with this invoice</div><p>Leave it empty and no note prints.</p></div>
      <div class="bs-card"><small>Billed to</small><b>Ivy Chen</b><p>ivy@northgate.co</p><span class="bs-btn dark wide">${icon('download')}Export PDF</span></div></div></div>`));

export function newInvoice() {
  const rows = [['Homepage copy rewrite', '$171.25', '2h 17m', '2.28h'], ['Pricing page copy', '$131.25', '1h 45m', '1.75h'], ['Terminology audit', '$281.25', '3h 45m', '3.75h'], ['Section rewrite', '$225.00', '3h 00m', '3.00h'], ['Content inventory', '$206.25', '2h 45m', '2.75h']];
  return fit('New invoice: unbilled time ticked on the left, and the invoice adding up on the right', 1060, win('invoices', 'New invoice', `
  <div class="bs-head"><p class="mh">New invoice</p><div class="r row"><span class="bs-btn">Save as draft</span><span class="bs-btn dark">${icon('receipt-text')}Review invoice</span></div></div>
  <div class="bs-new"><div>
    <div class="bs-card two"><label><small>Project</small><span class="bs-field"><i></i>Website Rewrite<em>$75/h</em></span></label><label><small>Client</small><span class="bs-field">Northgate Clinic</span></label></div>
    <div class="bs-card"><p class="bs-t"><b>Unbilled time</b><span>5 of 5 selected</span></p>${rows.map(([n, a, h]) => `<div class="bs-tick">${icon('check')}<span>${n}</span><b>${a}</b><strong>${h}</strong></div>`).join('')}</div></div>
    <div class="bs-card bs-sumcard"><small>This invoice</small>${rows.map(([n, a, , q]) => `<div><span>${n}<small>${q} × $75.00</small></span><b>${a}</b></div>`).join('')}<div class="tot"><span>Subtotal</span><b>$1,015.00</b></div><div class="tot"><span>VAT (19%)</span><b>$192.85</b></div><div class="tot"><span>Total</span><b class="big">${cents('1,207.85')}</b></div></div></div>`));
}

/* ----------------------------------------------------------------- sign in */
export const signIn = () => `<div class="bs-sign" role="img" aria-label="The sign-in card on the wallpaper">
  <img src="${LOGO}" alt="" width="114" height="23"><p class="mh">Welcome back</p><p>Sign in to your desk.</p>
  <span class="bs-big">Continue with Google</span><span class="bs-or">or</span>
  <small>Email address</small><span class="bs-field">you@studio.com</span><small>Password</small><span class="bs-field"></span>
  <span class="bs-big dark">Log in</span></div>`;

/* ------------------------------------------------------------- shared link */
export const socialCard = () => `<div class="shot-mock shot-desk" role="img" aria-label="The card a shared link shows: the logo and the words Free invoicing. Simple time tracking. on a blue sky, with the Overview window below" data-fit="1200"><div class="bs-social">
  <img src="${LOGO}" alt="" width="288" height="58"><p>Free invoicing. Simple time tracking.</p><div class="bs-social-win">${overviewMock()}</div></div></div>`;

/* --------------------------------------------------- the desk it opens on */
export const DESK_APPS = [
  ['overview', 'Overview', overviewMock], ['time', 'Timesheet', timesheetMock], ['projects', 'Projects', projectsMock], ['clients', 'Clients', clientsMock],
  ['invoices', 'Invoices', invoicesMock], ['reports', 'Reports', reportsMock], ['store', 'App Store', storeMock],
];
export const deskWidgets = () => `<div class="bs-widgets" aria-hidden="true">
  <div class="dm-widget dm-timer"><small>${icon('clock')} Tracking</small><b data-tick="8220" data-format="hm">2:17</b><span>Website Rewrite</span><i class="stop"><i></i></i></div>
  <div class="dm-widget dm-week"><small>${icon('chart-column')} This week</small><div class="bars">${[70, 60, 92, 30, 0, 0, 0].map((h) => `<i style="height:${Math.max(6, h * .5)}px"></i>`).join('')}</div><div class="row"><small>Tracked</small><b>18h 38m</b></div></div>
  <div class="dm-widget dm-wait"><small>${icon('loader-circle')} Waiting on</small><div class="row"><span>Foldwell Logistics<i class="pill sent">Sent</i></span><b>$2,380.00</b></div><div class="row"><span>Palewood Press<i class="pill late">Overdue</i></span><b>$1,800.00</b></div></div>
</div>`;
export const deskWindows = () => DESK_APPS.map(([k, name, mock], i) => `<div class="bs-win" data-win="${k}"${i ? ' hidden' : ''}>${fit(`The ${name} window, with sample data`, 800, mock())}</div>`).join('');
export const deskDock = () => `<div class="bs-dock" role="group" aria-label="Open an app in the window above">${DESK_APPS.map(([k, name], i) => `<button type="button" data-open="${k}" aria-pressed="${i === 0}" aria-label="${name}">${appIcon(k, 48)}<span>${name}</span></button>`).join('')}</div>`;

/* The power-on screen (#iv-boot in app.html): the card, its bar and its ten
   steps, with the wallpaper behind it coming into focus as they pass. */
export const POWER_STEPS = ['Loading the look', 'Reading your data', 'Setting the type', 'Setting up the windows', 'Drawing the icons', 'Opening your projects', 'Laying out the widgets', 'Unpacking the App Store', 'Counting your hours', 'Arranging your desk'];
export const powerCard = () => `<div class="bs-power" aria-hidden="true"><img src="${LOGO}" alt="" width="156" height="32"><div class="bar"><i></i></div><div class="say"><span>Powering on</span></div></div>`;
export const powerLoop = () => `<div class="bl-power"><i class="wall"></i><div class="bs-power"><img src="${LOGO}" alt="" width="156" height="32"><div class="bar"><i></i></div><div class="say"><div class="roll">${['Powering on', ...POWER_STEPS.map((x) => x + '…')].slice(0, 10).map((x) => `<span>${x}</span>`).join('')}</div></div></div></div>`;
