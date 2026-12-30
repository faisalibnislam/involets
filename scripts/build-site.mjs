/* The marketing site: /, /features/*, /pricing and /help/*.
 *
 *   node scripts/build-site.mjs     # writes the pages into public/
 *   node scripts/build-seo.mjs      # then robots.txt and the sitemap
 *
 * The sources are in site/: layout.mjs (head, nav, footer), one module per
 * kind of page, site.css and site.js. The output is committed, like every
 * other document in public/, so the dev server and a deploy serve exactly
 * what is in the repository and the build pipeline does not grow a step.
 *
 * Static HTML on purpose. The desk is drawn by JavaScript, and a page that is
 * only JavaScript is a blank page to every crawler that does not run it —
 * which is most of them, and all of the AI ones. Everything a reader or a
 * search engine needs is in the markup as it arrives; site.js only adds the
 * live desk in the hero and the help centre's search box.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGES } from '../site/pages.mjs';
import { llmsTxt } from '../site/llms.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const DS = '/_ds/involet-design-system-8d248931-c2e9-49d0-b437-b8acca6e310d';

/* One stylesheet: the design system's tokens in the order the DCs link them,
   the product's colour, then the site's own rules. Fonts.css's @import of
   Public Sans is dropped (the page links it directly, which starts it sooner)
   and its relative font URLs are made absolute, since the file moves. */
const TOKENS = ['fonts', 'colors', 'typography', 'spacing', 'radius', 'shadows', 'motion', 'materials', 'base'];
let css = '/* Built by scripts/build-site.mjs from the design system tokens, app/theme.css, app/skin.css and site/site.css. Do not edit. */\n';
for (const t of TOKENS) {
  let text = fs.readFileSync(path.join(PUBLIC, DS.slice(1), 'tokens', t + '.css'), 'utf8');
  text = text.replace(/@import url\([^)]*\);?\s*/g, '').replace(/url\("\.\.\/assets\//g, `url("${DS}/assets/`);
  css += `\n/* ---- tokens/${t}.css ---- */\n` + text;
}
css += '\n/* ---- app/theme.css ---- */\n' + fs.readFileSync(path.join(PUBLIC, 'app/theme.css'), 'utf8');
/* The desk's skin (the October 2026 look: Inter and Inter Tight, the brand palette,
   pill controls) applies to the site too, so the brochure and the product
   are one thing. Its font URLs are relative to app/, so they are made
   absolute here. Its #dc-root and [data-part] rules find nothing on the
   site and cost nothing. */
css += '\n/* ---- app/skin.css ---- */\n' + fs.readFileSync(path.join(PUBLIC, 'app/skin.css'), 'utf8').replace(/url\("fonts\//g, 'url("/app/fonts/').replace(/url\("cursor/g, 'url("/app/cursor');
css += '\n/* ---- site/site.css ---- */\n' + fs.readFileSync(path.join(ROOT, 'site/site.css'), 'utf8');
const js = fs.readFileSync(path.join(ROOT, 'site/site.js'), 'utf8');

const hash = (s) => crypto.createHash('sha1').update(s).digest('hex').slice(0, 10);
fs.mkdirSync(path.join(PUBLIC, 'site'), { recursive: true });
fs.writeFileSync(path.join(PUBLIC, 'site/site.css'), css);
fs.writeFileSync(path.join(PUBLIC, 'site/site.js'), js);
/* The brand guidelines' own files, linked by /brand alone. */
const own = { __BRAND_CSS__: 'brand.css', __BRAND_JS__: 'brand.js', __LOGO_MOTION__: 'logo-motion.js' };
for (const [mark, name] of Object.entries(own)) {
  const text = fs.readFileSync(path.join(ROOT, 'site', name), 'utf8');
  fs.writeFileSync(path.join(PUBLIC, 'site', name), text);
  own[mark] = hash(text);
}

let n = 0;
for (const p of PAGES) {
  const html = p.html
    .replace(/__CSS_VERSION__/g, hash(css))
    .replace(/__JS_VERSION__/g, hash(js))
    .replace(/__(?:BRAND_CSS|BRAND_JS|LOGO_MOTION)__/g, (m) => own[m]);
  const file = path.join(PUBLIC, p.file);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
  n += 1;
  console.log('  ' + p.route.padEnd(36) + p.file);
}
fs.writeFileSync(path.join(PUBLIC, 'llms.txt'), llmsTxt(PAGES));
console.log(`\n  ${n} pages, llms.txt, site.css (${Math.round(css.length / 1024)} KB), site.js`);
