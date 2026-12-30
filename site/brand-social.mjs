/* Social posts, stories, a profile and the common ad sizes for /brand, drawn
 * in HTML. Every line of copy is one the site or the desk already uses, so
 * an ad here cannot promise what the product does not do. Each piece is a
 * container and everything in it is sized in shares of its width (cqw), so it
 * scales like a picture. Styles are in brand.css under .so-.
 */
import { icon } from './layout.mjs';
import { iconSvg } from './icons.mjs';
import { mockShot, phoneMock } from './mocks.mjs';

const FULL = '<img class="so-logo" src="/app/logo/involets-full.svg" alt="" width="1481" height="298" loading="lazy">';
const mark = (cls = '') => `<img class="so-mark ${cls}" src="/app/logo/involets-mark.svg" alt="" width="296" height="298" loading="lazy">`;
const cta = (t = 'Start free', cls = '') => `<span class="so-cta ${cls}">${t}</span>`;
const piece = (cls, label, html) => `<figure class="so ${cls}" role="img" aria-label="${label}">${html}</figure>`;
const dock = (n = 5) => `<div class="so-dock">${['dashboard', 'time', 'projects', 'clients', 'invoices', 'reports', 'appstore'].slice(0, n).map((k) => iconSvg(k, 48)).join('')}</div>`;

export const posts = () => `<div class="so-posts">
  ${piece('sq photo', 'Post: Your time, turned into invoices, over the wallpaper', `<p class="xl">Your time, turned into invoices</p>${FULL}`)}
  ${piece('sq yellow', 'Post: Unbilled, $5,828.75, ready to invoice', '<small>Unbilled</small><p class="num">$5,828<sup>.75</sup></p><p class="md">Ready to invoice</p>' + mark('corner'))}
  ${piece('sq black', 'Post: the symbol, very large, cropped', mark('huge inv'))}
  ${piece('sq green', 'Post: a running timer at 1:24:08', '<small><i class="so-dot"></i>Homepage copy</small><p class="num" data-tick="5048">1:24:08</p><p class="md">The timer, wherever you work</p>' + mark('corner'))}
  ${piece('sq blue', 'Post: an invoice stamped Paid', '<div class="so-inv"><small>INV-0141</small><b>$2,380.00</b><span></span><span></span><em>Paid</em></div>' + mark('corner'))}
  ${piece('sq white', 'Post: Free for you. $6 for your company.', `<p class="xl">Free for you. $6 for your company.</p>${FULL}`)}
</div>`;

export const stories = () => `<div class="so-stories bk-rail" data-rail="Stories and profile">
  ${piece('st photo', 'Story: the phone app over the wallpaper', `${FULL}<div class="so-phone">${phoneMock()}</div>`)}
  ${piece('st yellow', 'Story: Your books stay yours', `<p class="xl">Your books stay yours</p>${dock(4)}${FULL}`)}
  ${piece('st black', 'Story: Free for you, with a Start free button', `${mark('inv top')}<p class="xl">Free for you.</p>${cta('Start free', 'light')}`)}
  <figure class="so-profile" role="img" aria-label="A social profile: the wallpaper as its cover and the app icon as its picture">
    <div class="cover"></div><img src="/icons/icon-512.png" alt="" width="512" height="512" loading="lazy"><b>Involets</b><small>Free invoicing. Simple time tracking.</small><small>involets.com</small>
    <div class="row"><i class="a">${mark()}</i><i class="b">$6</i><i class="c">${mark('inv')}</i><i class="d">1:24</i><i class="e"></i><i class="f">Paid</i></div>
  </figure>
</div>`;

export const ads = () => `<div class="so-ads">
  ${piece('bill photo', 'Billboard ad, 970 by 250: Your time, turned into invoices, with the Invoices window', `<div>${FULL}<p>Your time, turned into invoices</p>${cta()}</div><div class="so-win">${mockShot('invoices', 'The Invoices window')}</div>`)}
  <div class="so-left">
    ${piece('link blue', 'Link ad, 1200 by 628: The timer, one click from any tab', `<div>${FULL}<p>The timer, one click from any tab</p>${cta('Add to Chrome')}</div><div class="so-timer"><small><i class="so-dot"></i>Tracking</small><b>1:24:08</b><span>Homepage copy</span></div>`)}
    ${piece('lead black', 'Leaderboard ad, 728 by 90: Free invoicing. Simple time tracking.', `${mark('inv')}<p>Free invoicing. Simple time tracking.</p>${cta('Start free', 'light')}`)}
  </div>
  <div class="so-mid">
    ${piece('mpu yellow', 'Square ad, 300 by 250: Free for you. $6 for your company.', `<p>Free for you.<br>$6 for your company.</p>${cta()}${mark('corner')}`)}
    ${piece('mpu green', 'Square ad, 300 by 250: Every hour, on the right day', `<p>Every hour, on the right day</p>${cta()}${mark('corner')}`)}
  </div>
  ${piece('sky photo', 'Tall ad, 160 by 600: Your time, turned into invoices', `${FULL}<p>Your time, turned into invoices</p>${cta()}`)}
</div>`;
