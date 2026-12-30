/* The frame every marketing page shares: the head, the floating nav, the
 * footer. Pages are plain functions returning HTML strings; nothing here runs
 * in the browser except the few lines of site.js.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const SITE = 'https://www.involets.com';
/* The one version every platform shares (version.json, scripts/version.mjs). */
export const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8')).version;
export const OG_IMAGE = SITE + '/icons/og.jpg?v=2';
export const APP = '/app';
/* The sign-up and sign-in links. Both open /app, which for somebody signed
   out is the sign-in screen (involets-auth.jsx, SignInScreen); ?signup opens
   it on the sign-up step. */
export const SIGNUP = '/app?signup';  /* the sign-in screen opens on its sign-up step */
/* The extension's Chrome Web Store page (published October 2026). The desk
   keeps its own copy of this address in involets-desktop.jsx (CHROME_STORE). */
export const CHROME_STORE = 'https://chromewebstore.google.com/detail/involets/nfpnodnmfkdggjkoabhlpjnllkikemma';
/* The iPhone and iPad app's App Store page. PLACEHOLDER until the listing is
   public (the app is on TestFlight, bundle com.airlystudio.involets): put the
   real apps.apple.com address here, and in APP_STORE in involets-desktop.jsx,
   and nothing else changes. /ios, the Download menu, the footer and every
   page that names the app link through this. */
export const APP_STORE = 'https://apps.apple.com/app/involets/id0000000000';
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

/* The two plans (October 2026). Every price on the site is read from here,
   and so is the structured data, so the page and the rich result cannot
   disagree. Company is one price for every company a person runs, not per
   person. The key stays `team`, which the code reads. */
export const PLANS = {
  personal: { name: 'Personal', price: 0, blurb: 'Everything Involets does, for you on your own.' },
  team: { name: 'Company', month: 6, year: 60, max: 30, blurb: 'Shared company spaces, each for up to 30 people.' },
};

/* The product, as structured data, on every page: help articles and feature
   pages point at it by @id, so it has to exist wherever they are read. */
export const APP_LD = {
  '@type': 'SoftwareApplication',
  '@id': 'https://www.involets.com/#app',
  name: 'Involets',
  applicationCategory: 'BusinessApplication',
  applicationSubCategory: 'Invoicing and time tracking',
  operatingSystem: 'Web browser, iOS, iPadOS, macOS, Chrome',
  url: 'https://www.involets.com/',
  description: 'A free invoicing app and time tracker for freelancers and small businesses: track hours, bill hourly, fixed-price and recurring projects, and download branded PDF invoices in any currency.',
  publisher: { '@id': 'https://www.involets.com/#org' },
  featureList: [
    'Invoices from tracked hours or fixed prices',
    'Branded PDF invoices in any currency',
    'Recurring invoices',
    'Time tracker with timesheet',
    'iPhone and iPad app',
    'Chrome extension and Mac menu bar timer',
    'Reports with effective hourly rate',
    'Shared company spaces for up to 30 people',
    'Two-factor sign-in and CSV export',
  ],
  offers: [
    { '@type': 'Offer', name: 'Personal', price: '0', priceCurrency: 'USD', description: 'Free for personal use, with every feature.' },
    {
      '@type': 'Offer', name: 'Company, monthly', price: '6', priceCurrency: 'USD',
      description: 'Shared company spaces, each for up to 30 people. One price, not per person.',
      priceSpecification: { '@type': 'UnitPriceSpecification', price: '6', priceCurrency: 'USD', billingDuration: 'P1M', unitText: 'account' },
    },
    {
      '@type': 'Offer', name: 'Company, yearly', price: '60', priceCurrency: 'USD',
      description: 'Shared company spaces, each for up to 30 people, billed yearly.',
      priceSpecification: { '@type': 'UnitPriceSpecification', price: '60', priceCurrency: 'USD', billingDuration: 'P1Y', unitText: 'account' },
    },
  ],
};

/* Who it is for: the use-case pages (site/usecases.mjs), linked from the
   footer and from each other. */
export const FOR_NAV = [
  { slug: 'freelancers', name: 'Freelancers' },
  { slug: 'agencies', name: 'Small agencies and studios' },
  { slug: 'consultants', name: 'Consultants' },
  { slug: 'designers', name: 'Designers' },
  { slug: 'developers', name: 'Developers' },
  { slug: 'writers', name: 'Writers and editors' },
  { slug: 'translators', name: 'Translators' },
];

/* The comparison pages (site/compare.mjs). Harvest is the one Involets is
   most often weighed against, so it is first everywhere these are listed. */
export const COMPARE_NAV = [
  { slug: 'harvest', name: 'Harvest' },
  { slug: 'freshbooks', name: 'FreshBooks' },
  { slug: 'toggl', name: 'Toggl Track' },
  { slug: 'clockify', name: 'Clockify' },
  { slug: 'wave', name: 'Wave' },
  { slug: 'invoice-ninja', name: 'Invoice Ninja' },
  { slug: 'zoho-invoice', name: 'Zoho Invoice' },
  { slug: 'bonsai', name: 'Bonsai' },
];

/* The feature pages, in the order the menu and the footer list them. The
   page bodies live in features.mjs; this is only what the chrome needs. */
export const FEATURE_NAV = [
  { slug: 'time-tracking', name: 'Time tracking', blurb: 'A timer, a timesheet and every week totaled', icon: 'timer', tint: 'sage' },
  { slug: 'invoicing', name: 'Invoicing', blurb: 'Tracked hours into a PDF your client can pay', icon: 'file-text', tint: 'peach' },
  { slug: 'clients-and-projects', name: 'Clients and projects', blurb: 'Rates, fixed prices and who owes what', icon: 'folder-open', tint: 'sky' },
  { slug: 'reports', name: 'Reports', blurb: 'Billed, unbilled and your real hourly rate', icon: 'chart-column', tint: 'coral' },
  { slug: 'companies', name: 'Companies', blurb: 'A shared space for up to 30 people', icon: 'building-2', tint: 'sky' },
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
        <li><a href="/features/companies"${here('/features/companies')}>Companies</a></li>
        <li><a href="/pricing"${here('/pricing')}>Pricing</a></li>
        <li>
          <details data-menu>
            <summary${route === '/extension' || route === '/mac' || route === '/ios' ? ' aria-current="page"' : ''}>Download ${icon('chevron-down')}</summary>
            <div class="menu-panel menu-panel-apps">
              <a href="/ios">
                <span class="icon-tile tint-butter" style="width:36px;height:36px;margin:0;border-radius:10px">${icon('smartphone', 'style="width:18px;height:18px"')}</span>
                <span><b>Involets for iPhone and iPad</b><small>The timer and your invoices, in your pocket</small></span>
              </a>
              <a href="/mac">
                <span class="icon-tile tint-sky" style="width:36px;height:36px;margin:0;border-radius:10px">${icon('laptop', 'style="width:18px;height:18px"')}</span>
                <span><b>Involets for Mac</b><small>The timer in your menu bar</small></span>
              </a>
              <a href="/extension">
                <span class="icon-tile tint-sage" style="width:36px;height:36px;margin:0;border-radius:10px">${icon('chrome', 'style="width:18px;height:18px"')}</span>
                <span><b>Involets for Chrome</b><small>The timer in your toolbar</small></span>
              </a>
            </div>
          </details>
        </li>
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
            <a href="/features/companies">Companies</a>
            <a href="/pricing">Pricing</a>
            <a href="/ios">iPhone and iPad app</a>
            <a href="/mac">Mac app</a>
            <a href="/extension">Chrome extension</a>
            <a href="/help">Help center</a>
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
        <p class="footer-h">${title}</p>
        <ul>${links.map(([href, label]) => `<li><a href="${href}">${esc(label)}</a></li>`).join('')}</ul>
      </div>`;
  return `
<footer class="footer">
  <div class="wrap">
    <div class="footer-grid">
      <div>
        <a href="/" aria-label="Involets home"><img class="logo" src="/app/logo/involets-full.svg" alt="Involets" width="110" height="22" loading="lazy"></a>
        <p class="footer-blurb">Time tracking and invoicing for freelancers and small companies. Free for personal use; the Company plan is $6 a month, not per person.</p>
      </div>${col('Product', [['/features', 'All features'], ['/invoicing-app', 'Invoicing app'], ...FEATURE_NAV.slice(0, 5).map((f) => ['/features/' + f.slug, f.name]), ['/pricing', 'Pricing']])}${col('More', [...FEATURE_NAV.slice(5).map((f) => ['/features/' + f.slug, f.name]), ['/ios', 'iPhone and iPad app'], ['/mac', 'Mac app'], ['/extension', 'Chrome extension']])}${col('Who it is for', FOR_NAV.map((f) => ['/for/' + f.slug, f.name]))}${col('Resources', [['/guides', 'Guides'], ['/tools/hourly-rate-calculator', 'Hourly rate calculator'], ...COMPARE_NAV.slice(0, 3).map((c) => ['/compare/' + c.slug, 'Involets vs ' + c.name]), ['/compare', 'All comparisons']])}${col('Help', [['/help', 'Help center'], ['/help/getting-started', 'Getting started'], ['/help/plans-and-pricing', 'Plans and billing'], ['/support', 'Contact support'], [APP, 'Open your desk']])}
    </div>
    <div class="footer-base">
      <span>© ${new Date().getFullYear()} Space Cherries LLC · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · Version ${VERSION}</span>
      <span>Made for people who bill by the hour.</span>
    </div>
  </div>
</footer>`;
}

/* The head. `ld` is extra structured data for this page; Organization and
   WebSite ride on every page so any of them can be the one a search engine
   reads first. `head` is for a page with files of its own (/brand). */
export function page({ route, title, description, body, ld = [], preloadShot, type = 'website', modified, noindex = false, head = '' }) {
  const url = SITE + (route === '/' ? '/' : route);
  const hasApp = ld.some((n) => n && n['@id'] === APP_LD['@id']);
  const graph = [
    { '@type': 'Organization', '@id': SITE + '/#org', name: 'Involets', url: SITE + '/', logo: SITE + '/icons/icon-512.png', email: 'support@involets.com', sameAs: [CHROME_STORE], parentOrganization: { '@type': 'Organization', name: 'Space Cherries LLC', url: 'https://www.spacecherries.com/' } },
    { '@type': 'WebSite', '@id': SITE + '/#website', url: SITE + '/', name: 'Involets', inLanguage: 'en-US', publisher: { '@id': SITE + '/#org' } },
    ...(hasApp ? [] : [APP_LD]),
    ...ld,
  ];
  return `<!DOCTYPE html>
<html lang="en-US">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="msvalidate.01" content="FCCECBDB996BB72F41EFB53A38B1B192">
<script>/* the bare domain's root answers 200 so its HSTS header can carry preload (vercel.json, CLAUDE.md "HSTS"); send its visitors to www */if(location.hostname==='involets.com')location.replace('https://www.involets.com'+location.pathname+location.search+location.hash)</script>
<!-- Generated by scripts/build-site.mjs from site/. Edit the source, then run it again. -->
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
${noindex ? '<meta name="robots" content="noindex">' : `<link rel="canonical" href="${url}">
<meta name="robots" content="index, follow, max-image-preview:large">`}
<meta property="og:type" content="${type}">${modified ? `
<meta property="article:modified_time" content="${modified}">` : ''}
<meta property="og:site_name" content="Involets">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${OG_IMAGE}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Involets: time tracking and invoicing for freelancers and small companies">
<meta property="og:locale" content="en_US">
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
<meta name="theme-color" content="#EDF1F3">
<link rel="preload" href="/app/fonts/inter-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/app/fonts/inter-tight-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
${preloadShot ? `<link rel="preload" href="${preloadShot}" as="image" fetchpriority="high">\n` : ''}<link rel="stylesheet" href="/site/site.css?v=__CSS_VERSION__">
<script defer src="/app/dist/sentry.js"></script>
<script defer src="/site/site.js?v=__JS_VERSION__"></script>
<script defer src="https://cdn.vercel-insights.com/v1/script.js"></script>
${head}</head>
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

/* The closing band most pages end on. */
export function closing({ title = 'Start the timer now, and invoice when the work is done.', lede = 'Make an account and start the clock. It’s free for personal use, and you can bring your company in when you’re ready.', secondary = true } = {}) {
  return `
<section class="section closing">
  <div class="wrap">
    <div class="cta">
      <div class="cta-clouds" aria-hidden="true"></div>
      <h2 class="h2">${esc(title)}</h2>
      <p class="lede">${esc(lede)}</p>
      <div class="btn-row">
        <a class="btn btn-primary btn-lg" href="${SIGNUP}" data-auth="signup">Start free ${arrow()}</a>
        ${secondary ? '<a class="btn btn-paper btn-lg" href="/#demo">Try the live desk</a>' : ''}
      </div>
      <div class="fineprint"><span>${icon('check')} Free for personal use</span><span>${icon('check')} $6/mo for Companies</span><span>${icon('check')} Export your data any time</span></div>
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
