/* Every icon the product ships, drawn from one vector.
 *
 *   node scripts/build-icons.mjs
 *
 * The source is the brand mark at public/app/logo/involets-mark.svg. This
 * composes it in white over an ink gradient and rasterises each target at its
 * own native resolution, so nothing in the set is ever resampled up from a
 * smaller file — which is what keeps it sharp on 2x and 3x displays.
 *
 * Rasterising needs Chrome, which is not a dependency of anything else here;
 * the icons are committed, so this only runs when the artwork changes.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TMP = fs.mkdtempSync('/tmp/involets-icons-');
const MARK = path.join(ROOT, 'public/app/logo/involets-mark.svg');

const CHROME = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].find((p) => fs.existsSync(p));

if (!CHROME) {
  console.error('No Chrome or Chromium found — install one, or edit the list in this file.');
  process.exit(1);
}

/* The mark ships with a viewBox and four paths under a block of C2PA
   metadata; only the geometry is wanted. */
const source = fs.readFileSync(MARK, 'utf8');
const [, , vw, vh] = /viewBox="([^"]+)"/.exec(source)[1].split(/\s+/).map(Number);
const paths = [...source.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map((m) => m[1]);

/* The ramp runs top to bottom rather than corner to corner on purpose. A
   diagonal gradient gives every pixel row a different colour, which defeats
   PNG's row filters: the same artwork cost 190KB at 512px diagonally and
   30KB vertically, for a difference nobody can see at icon size. */
function svg(size, mark, radius) {
  const w = size * mark;
  const h = w * (vh / vw);
  const x = (size - w) / 2;
  const y = (size - h) / 2;
  const rx = radius ? ` rx="${+(size * radius).toFixed(3)}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">`
    + `<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="${size}" gradientUnits="userSpaceOnUse">`
    + `<stop offset="0" stop-color="#2E3339"/><stop offset=".55" stop-color="#141517"/>`
    + `<stop offset="1" stop-color="#08080A"/></linearGradient></defs>`
    + `<rect width="${size}" height="${size}"${rx} fill="url(#g)"/>`
    + `<g transform="translate(${+x.toFixed(4)} ${+y.toFixed(4)}) scale(${+(w / vw).toFixed(8)})" fill="#FFFFFF">`
    + paths.map((d) => `<path d="${d}"/>`).join('')
    + `</g></svg>`;
}

function render(size, mark, radius, dest) {
  const page = `<!doctype html><meta charset="utf-8"><style>`
    + `html,body{margin:0;padding:0;background:transparent;overflow:hidden}svg{display:block}`
    + `</style>${svg(size, mark, radius)}`;
  const html = path.join(TMP, 'page.html');
  fs.writeFileSync(html, page);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  execFileSync(CHROME, [
    '--headless', '--disable-gpu', '--hide-scrollbars',
    '--force-device-scale-factor=1', '--default-background-color=00000000',
    `--window-size=${size},${size}`, `--screenshot=${dest}`, `file://${html}`,
  ], { stdio: 'ignore' });
  return fs.statSync(dest).size;
}

/* A tab favicon and a toolbar button are read at 16 logical pixels, where the
   gaps between the four petals fall below a pixel and the mark turns to mush.
   Those sizes carry a larger mark than the artwork's own proportion. They all
   carry the SAME one, because Chrome swaps 16/32/48 by display scale and a
   mark that changed size when you dragged the window would be worse than a
   slightly tight one. */
const GLYPH = 0.78;
const APP = 0.62;

const TARGETS = [
  ['extension/icons/icon-16.png', 16, GLYPH, 0.22],
  ['extension/icons/icon-32.png', 32, GLYPH, 0.22],
  ['extension/icons/icon-48.png', 48, GLYPH, 0.22],
  ['extension/icons/icon-128.png', 128, APP, 0.22],
  ['public/icons/icon-192.png', 192, APP, 0.22],
  ['public/icons/icon-512.png', 512, APP, 0.22],
  /* Android crops a maskable icon to its own shape, so this one is
     full-bleed and the mark stays inside the 80% safe circle. */
  ['public/icons/icon-maskable-512.png', 512, 0.58, 0],
  /* iOS and macOS round the home-screen icon themselves; pre-rounding it
     here would round it twice. */
  ['public/icons/apple-touch-icon.png', 180, APP, 0],
];

for (const [name, size, mark, radius] of TARGETS) {
  const bytes = render(size, mark, radius, path.join(ROOT, name));
  console.log(`${String((bytes / 1024).toFixed(1)).padStart(7)} KB  ${name}`);
}

/* The card other sites draw when a link to Involets is pasted into them.
   1200x630 is what Open Graph and Twitter both read, and it is the one image
   here that is never an icon: a link preview is a poster, so it carries the
   wordmark and a line saying what the thing IS, not a mark on its own. */
{
  const W = 1200;
  const H = 630;
  const full = fs.readFileSync(path.join(ROOT, 'public/app/logo/involets-full.svg'), 'utf8');
  const wv = /viewBox="([^"]+)"/.exec(full)[1].split(/\s+/).map(Number);
  const ww = wv[2];
  const wh = wv[3];
  const wordPaths = [...full.matchAll(/<path[^>]*\sd="([^"]+)"/g)].map((m) => m[1]);

  /* No separate mark: the wordmark already opens with it, and stacking the
     two just drew the same glyph twice. */
  const logoW = 520;
  const logoH = logoW * (wh / ww);
  const left = 96;
  const top = (H - (logoH + 150)) / 2;

  const body = ''
    + '<rect width="' + W + '" height="' + H + '" fill="url(#g)"/>'
    + '<g transform="translate(' + left + ' ' + (top) + ') scale(' + (logoW / ww) + ')" fill="#FFFFFF">'
    + wordPaths.map((d) => '<path d="' + d + '"/>').join('')
    + '</g>'
    + '<text x="' + left + '" y="' + (top + logoH + 76) + '" fill="#C4BEB4"'
    + ' font-family="Georgia, serif" font-size="36">Invoicing and time tracking for one person.</text>'
    + '<text x="' + left + '" y="' + (top + logoH + 128) + '" fill="#837C73"'
    + ' font-family="Georgia, serif" font-size="27">Free, with no paid tier.</text>';

  const svgCard = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">'
    + '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="' + H + '" gradientUnits="userSpaceOnUse">'
    + '<stop offset="0" stop-color="#2E3339"/><stop offset=".55" stop-color="#141517"/>'
    + '<stop offset="1" stop-color="#08080A"/></linearGradient></defs>'
    + body + '</svg>';

  const page = '<!doctype html><meta charset="utf-8"><style>'
    + 'html,body{margin:0;padding:0;overflow:hidden}svg{display:block}</style>' + svgCard;
  const html = path.join(TMP, 'og.html');
  fs.writeFileSync(html, page);
  const dest = path.join(ROOT, 'public/icons/og.png');
  execFileSync(CHROME, ['--headless', '--disable-gpu', '--hide-scrollbars',
    '--force-device-scale-factor=1', '--window-size=' + W + ',' + H,
    '--screenshot=' + dest, 'file://' + html], { stdio: 'ignore' });
  console.log(String((fs.statSync(dest).size / 1024).toFixed(1)).padStart(7) + ' KB  public/icons/og.png');
}

/* The vector one, which is what a modern browser prefers and the only file
   here that is sharp at every display scale and zoom level. */
const vector = path.join(ROOT, 'public/icons/icon.svg');
fs.writeFileSync(vector, `${svg(512, GLYPH, 0.22)}\n`);
console.log(`${String((fs.statSync(vector).size / 1024).toFixed(1)).padStart(7)} KB  public/icons/icon.svg`);

/* favicon.ico answers the implicit /favicon.ico request that no markup can.
   16/32/48/64 so a 2x and a 3x tab each find a native entry rather than a
   scaled one. PNG-in-ICO, which every browser in use reads. */
const ICO = [16, 32, 48, 64];
const entries = ICO.map((n) => {
  const p = path.join(TMP, `ico-${n}.png`);
  render(n, GLYPH, 0.22, p);
  return fs.readFileSync(p);
});
const dir = Buffer.alloc(6 + 16 * entries.length);
dir.writeUInt16LE(0, 0);
dir.writeUInt16LE(1, 2);
dir.writeUInt16LE(entries.length, 4);
let offset = dir.length;
entries.forEach((buf, i) => {
  const o = 6 + 16 * i;
  dir[o] = ICO[i];
  dir[o + 1] = ICO[i];
  dir.writeUInt16LE(1, o + 4);
  dir.writeUInt16LE(32, o + 6);
  dir.writeUInt32LE(buf.length, o + 8);
  dir.writeUInt32LE(offset, o + 12);
  offset += buf.length;
});
const ico = path.join(ROOT, 'public/favicon.ico');
fs.writeFileSync(ico, Buffer.concat([dir, ...entries]));
console.log(`${String((fs.statSync(ico).size / 1024).toFixed(1)).padStart(7)} KB  public/favicon.ico`);

fs.rmSync(TMP, { recursive: true, force: true });

console.log('\nThese filenames carry no version, so changing the artwork changes the'
  + '\nbytes behind a name that has already been served. Two caches have to be'
  + '\ntold: bump VERSION in public/sw.js, which serves /icons/ cache-first, and'
  + '\nkeep the /icons/ rule in vercel.json off max-age=immutable. (vercel.json'
  + '\nis strict JSON and rejects an unknown key, so the note lives here.)');
