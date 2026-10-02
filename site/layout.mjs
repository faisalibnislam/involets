/* The frame every marketing page shares: the head, the floating nav, the
 * footer. Pages are plain functions returning HTML strings; nothing here runs
 * in the browser except the few lines of site.js.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const SITE = 'https://www.involets.com';
export const OG_IMAGE = SITE + '/icons/og.jpg';
export const APP = '/app';
/* The sign-up and sign-in links. Both open the desk; the signed-out desk
   puts its Sign up and Log in buttons in the first window you see. */
export const SIGNUP = '/app';
export const SIGNIN = '/app';

export const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* Lucide, inlined from the package already in package.json. Inline rather
   than a sprite: each page uses a dozen at most, and an inline icon cannot
   arrive late. */
const iconCache = new Map();
export function icon(name, extra = '') {
  if (!iconCache.has(name)) {
    const file = path.join(ROOT, 'node_modules/lucide-static/icons', name + '.svg');
    const svg = fs.readFileSync(file, 'utf8')
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/\s*class="[^"]*"/, '')
      .replace(/\s*width="24"\s*height="24"/, '')
      .replace(/\n\s*/g, ' ')
      .replace(/>\s+</g, '><')
      .trim();
    iconCache.set(name, svg);
  }
  return iconCache.get(name).replace('<svg', '<svg aria-hidden="true" focusable="false"' + (extra ? ' ' + extra : ''));
}

/* The feature pages, in the order the menu and the footer list them. The
   page bodies live in features.mjs; this is only what the chrome needs. */
export const FEATURE_NAV = [
  { slug: 'time-tracking', name: 'Time tracking', blurb: 'A timer, a timesheet and every week totalled', icon: 'timer', tint: 'sage' },
  { slug: 'invoicing', name: 'Invoicing', blurb: 'Tracked hours into a PDF your client can pay', icon: 'file-text', tint: 'peach' },
  { slug: 'clients-and-projects', name: 'Clients and projects', blurb: 'Rates, fixed prices and who owes what', icon: 'folder-open', tint: 'sky' },
  { slug: 'reports', name: 'Reports', blurb: 'Billed, unbilled and your real hourly rate', icon: 'chart-column', tint: 'coral' },
  { slug: 'desktop', name: 'The desk', blurb: 'Windows, a dock and widgets you arrange', icon: 'app-window', tint: 'lavender' },
  { slug: 'app-store', name: 'App Store', blurb: 'Small add-on apps, installed in a click', icon: 'store', tint: 'butter' },
  { slug: 'security', name: 'Security and privacy', blurb: 'Two-factor, devices, export and delete', icon: 'shield-check', tint: 'cream' },
];

function nav(route) {
  const here = (r) => (route === r || route.startsWith(r + '/') ? ' aria-current="page"' : '');
  const menu = FEATURE_NAV.map((f) => `
          <a href="/features/${f.slug}">
            <span class="icon-tile tint-${f.tint}" style="width:36px;height:36px;margin:0;border-radius:10px">${icon(f.icon, 'style="width:18px;height:18px"')}</span>
            <span><b>${esc(f.name)}</b><small>${esc(f.blurb)}</small></span>
          </a>`).join('');
  return `
<div class="nav-shell">
  <div class="wrap">
    <nav class="nav" aria-label="Main">
      <a class="nav-logo" href="/" aria-label="Involets home"><img class="logo" src="/app/logo/involets-full.svg" alt="Involets" width="110" height="22"></a>
      <ul class="nav-links">
        <li>
          <details data-menu>
            <summary${route.startsWith('/features') ? ' aria-current="page"' : ''}>Features ${icon('chevron-down')}</summary>
            <div class="menu-panel">${menu}
              <a class="all" href="/features">See every feature ${icon('arrow-right', 'style="width:15px;height:15px"')}</a>
            </div>
          </details>
        </li>
        <li><a href="/pricing"${here('/pricing')}>Pricing</a></li>
        <li><a href="/extension"${here('/extension')}>Extension</a></li>
        <li><a href="/help"${here('/help')}>Help</a></li>
      </ul>
      <div class="nav-actions">
        <a class="btn btn-ghost btn-sm hide-sm" href="${SIGNIN}" data-auth="signin">Log in</a>
        <a class="btn btn-primary btn-sm" href="${SIGNUP}" data-auth="signup">Start free</a>
        <details class="mobile-menu" data-menu>
          <summary aria-label="Menu">${icon('menu')}</summary>
          <div class="mobile-sheet">
            <div class="eyebrow label">Features</div>
            ${FEATURE_NAV.map((f) => `<a href="/features/${f.slug}">${esc(f.name)}</a>`).join('\n            ')}
            <div class="eyebrow label">Involets</div>
            <a href="/pricing">Pricing</a>
            <a href="/extension">Chrome extension</a>
            <a href="/features/time-tracking#mac">Mac app</a>
            <a href="/help">Help centre</a>
            <a href="${SIGNIN}" data-auth="signin">Log in</a>
            <a class="btn btn-primary" href="${SIGNUP}" data-auth="signup">Start free</a>
          </div>
        </details>
      </div>
    </nav>
  </div>
</div>`;
}

function footer() {
  const col = (title, links) => `
      <div>
        <h2>${title}</h2>
        <ul>${links.map(([href, label]) => `<li><a href="${href}">${esc(label)}</a></li>`).join('')}</ul>
      </div>`;
  return `
<footer class="footer">
  <div class="wrap">
    <div class="footer-grid">
      <div>
        <a href="/" aria-label="Involets home"><img class="logo" src="/app/logo/involets-full.svg" alt="Involets" width="110" height="22" loading="lazy"></a>
        <p class="footer-blurb">Time tracking and invoicing for freelancers. Free, with no paid tier and no card.</p>
      </div>${col('Product', [['/features', 'All features'], ...FEATURE_NAV.slice(0, 4).map((f) => ['/features/' + f.slug, f.name])])}${col('More', [...FEATURE_NAV.slice(4).map((f) => ['/features/' + f.slug, f.name]), ['/extension', 'Chrome extension'], ['/features/time-tracking#mac', 'Mac app'], ['/pricing', 'Pricing']])}${col('Help', [['/help', 'Help centre'], ['/help/getting-started', 'Getting started'], ['/help/contact-support', 'Contact support'], [APP, 'Open your desk']])}${col('Legal', [['/privacy', 'Privacy policy'], ['/terms', 'Terms of service']])}
    </div>
    <div class="footer-base">
      <span>© ${new Date().getFullYear()} Involets</span>
      <span>Made for people who bill by the hour.</span>
    </div>
  </div>
</footer>`;
}

/* The head. `ld` is extra structured data for this page; Organization and
   WebSite ride on every page so any of them can be the one a search engine
   reads first. */
export function page({ route, title, description, body, ld = [], preloadShot }) {
  const url = SITE + (route === '/' ? '/' : route);
  const graph = [
    { '@type': 'Organization', '@id': SITE + '/#org', name: 'Involets', url: SITE + '/', logo: SITE + '/icons/icon-512.png', email: 'support@involets.com' },
    { '@type': 'WebSite', '@id': SITE + '/#website', url: SITE + '/', name: 'Involets', inLanguage: 'en-GB', publisher: { '@id': SITE + '/#org' } },
    ...ld,
  ];
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- Generated by scripts/build-site.mjs from site/. Edit the source, then run it again. -->
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${url}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Involets">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${OG_IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Involets: time tracking and invoicing for freelancers">
<meta property="og:locale" content="en_GB">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${OG_IMAGE}">
<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>
<script>
/* Somebody who is signed in came for their desk, not the brochure: hand them
   straight on, before anything paints. The same for every link that was
   written when / was the desk (the extension's and the Mac app's
   /?app=time, an email's /#support/T-1052, a password reset's #reset), so
   none of them needed changing. involet.auth.v1 is the desk's own sign-in
   (involets-backend.js); it is read, never written, here. */
(function () {
  if (location.pathname !== '/') return;
  var go = /[?&](app|staff)=/.test(location.search) || /^#(support|verify|reset)/.test(location.hash);
  try {
    var t = JSON.parse(localStorage.getItem('involet.auth.v1') || 'null');
    if (t && t.token && t.refreshToken) go = true;
  } catch (e) {}
  if (go) location.replace('/app' + location.search + location.hash);
})();
</script>
<link rel="icon" href="/icons/icon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="16x16 32x32 48x48 64x64">
<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
<meta name="theme-color" content="#EEEEEF">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" href="/_ds/involet-design-system-8d248931-c2e9-49d0-b437-b8acca6e310d/assets/fonts/Recoleta-Regular.ttf" as="font" type="font/ttf" crossorigin>
${preloadShot ? `<link rel="preload" href="${preloadShot}" as="image" fetchpriority="high">\n` : ''}<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Public+Sans:ital,wght@0,300..800;1,300..600&display=swap">
<link rel="stylesheet" href="/site/site.css?v=__CSS_VERSION__">
<script defer src="/site/site.js?v=__JS_VERSION__"></script>
<script defer src="https://cdn.vercel-insights.com/v1/script.js"></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
${nav(route)}
<main id="main">
${body}
</main>
${footer()}
</body>
</html>
`;
}

export const tick = () => icon('circle-check');
export const arrow = () => icon('arrow-right');

/* A window of the real desk, from scripts/site-shots.mjs. The rounding is a
   percentage of the picture's own size so it shrinks with the picture and
   stays the window's 16px corner at any width. */
const SIZES = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/site/shots/sizes.json'), 'utf8'));
export function shot(name, alt, { cls = '', eager = false } = {}) {
  const s = SIZES[name];
  if (!s) throw new Error('No screenshot called ' + name + '. Run scripts/site-shots.mjs');
  const rx = (16 / s.w * 100).toFixed(2), ry = (16 / s.h * 100).toFixed(2);
  return `<img class="shot ${cls}" src="/site/shots/${name}.webp" width="${s.w}" height="${s.h}" alt="${esc(alt)}" style="border-radius:${rx}% / ${ry}%"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async">`;
}

/* The closing band most pages end on. */
export function closing({ title = 'Start with the timer. The invoice follows.', lede = 'Make an account, start the clock, and send your first invoice when the work is done. No card, and nothing to upgrade to later.', secondary = true } = {}) {
  return `
<section class="section">
  <div class="wrap">
    <div class="cta grain">
      <h2 class="h2">${esc(title)}</h2>
      <p class="lede">${esc(lede)}</p>
      <div class="btn-row">
        <a class="btn btn-primary btn-lg" href="${SIGNUP}" data-auth="signup">Start free ${arrow()}</a>
        ${secondary ? '<a class="btn btn-paper btn-lg" href="/#demo">Try the live desk</a>' : ''}
      </div>
      <div class="fineprint"><span>${icon('check')} Free, with every feature</span><span>${icon('check')} No card</span><span>${icon('check')} Export your data any time</span></div>
    </div>
  </div>
</section>`;
}

/* Questions and answers, drawn as <details> and stated again as FAQPage
   structured data, so the page and the rich result say the same thing. */
export function faq(items) {
  return `
<div class="faq">${items.map((q) => `
  <details>
    <summary>${esc(q.q)}${icon('plus')}</summary>
    <div class="answer">${q.a}</div>
  </details>`).join('')}
</div>`;
}
export function faqLd(items) {
  const strip = (h) => h.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
  return {
    '@type': 'FAQPage',
    mainEntity: items.map((q) => ({ '@type': 'Question', name: q.q, acceptedAnswer: { '@type': 'Answer', text: strip(q.a) } })),
  };
}

export function crumbs(trail) {
  return `<ol class="crumbs">${trail.map(([href, label], i) => i === trail.length - 1
    ? `<li aria-current="page">${esc(label)}</li>`
    : `<li><a href="${href}">${esc(label)}</a></li>`).join('')}</ol>`;
}
export function crumbsLd(trail) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: trail.map(([href, label], i) => ({ '@type': 'ListItem', position: i + 1, name: label, item: SITE + href })),
  };
}
