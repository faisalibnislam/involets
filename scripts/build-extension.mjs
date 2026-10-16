/* Package the extension into something a person can actually install.
 *
 * It was a folder inside public/, which meant two wrong things at once: the
 * source was served as part of the website, and there was nothing to download
 * — you had to know to clone the repo and point Load unpacked at a
 * subdirectory. It lives at extension/ now, and this produces the zip the
 * /extension page offers.
 *
 * The checks are the point. A manifest that names a file which is not there,
 * or an icon of the wrong size, fails at chrome://extensions with a message
 * that does not say which — so it fails here instead, where it says exactly.
 *
 *   node scripts/build-extension.mjs
 */

import { readFile, writeFile, mkdir, stat, readdir, rm, copyFile } from 'node:fs/promises';
import { transform } from 'esbuild';
import { deflateRawSync } from 'node:zlib';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'extension');
const OUT = path.join(ROOT, 'public', 'involets-extension.zip');

const PUBLIC = path.join(ROOT, 'public');
const DS = 'involet-design-system-8d248931-c2e9-49d0-b437-b8acca6e310d';
const VENDOR = path.join(SRC, 'vendor');

/* ---- the popup's dependencies -----------------------------------------
 *
 * The popup is the desk's own timer panel — that is the whole point of it,
 * and what the README has always said. So it needs the same things the desk
 * needs, carried INTO the extension rather than fetched: Manifest V3 refuses
 * a remote script, and the .jsx files the desk transpiles in the browser
 * cannot be transpiled here either, because the same CSP refuses eval.
 *
 * So the JSX is transformed at build time, one file at a time, into the same
 * plain scripts loaded in the same order filling the same globals. That is
 * deliberately NOT a bundler: CLAUDE.md's "globals, not modules" still holds
 * inside the extension, and a module graph would be a second architecture to
 * keep in step with the first.
 *
 * Order matters here exactly as it does in the DC documents. */
const CARRIED = [
  'app/data.9.js',
  'app/involets-money.js',
  'app/involets-invoice-meta.js',
  'app/involets-store.jsx',
  'app/involets-currency.jsx',
  'app/involets-icons.jsx',
  'app/involets-chrome.jsx',
  'app/involets-ext.jsx',
];
/* Public Sans, carried rather than fetched. The design system asks Google for
   it, which is right for a page and wrong for a popup: the request blocks the
   first paint, happens on every open, and tells a third party each time the
   toolbar button is pressed. Latin only — the panel is the product's own UI,
   not a document — and one variable file per style covers 300..800. */
const LOCAL_PUBLIC_SANS = `/* Public Sans, carried in by scripts/build-extension.mjs */
@font-face{font-family:"Public Sans";font-style:normal;font-weight:300 800;font-display:swap;src:url(fonts/public-sans-latin.woff2) format("woff2")}
@font-face{font-family:"Public Sans";font-style:italic;font-weight:300 600;font-display:swap;src:url(fonts/public-sans-latin-italic.woff2) format("woff2")}
`;

/* Token sheets first, then the components' own stylesheet — the cascade the
   DC helmets set up, kept intact. */
const STYLES = [
  'tokens/fonts.css', 'tokens/colors.css', 'tokens/typography.css', 'tokens/spacing.css',
  'tokens/radius.css', 'tokens/shadows.css', 'tokens/motion.css', 'tokens/materials.css',
  'tokens/base.css', 'styles.css',
];

async function carry() {
  await rm(VENDOR, { recursive: true, force: true });
  await rm(path.join(SRC, 'app'), { recursive: true, force: true });
  await mkdir(path.join(VENDOR, 'app'), { recursive: true });
  await mkdir(path.join(VENDOR, 'ds'), { recursive: true });

  /* React, from node_modules rather than a CDN: see the CSP note above. */
  for (const [from, to] of [
    ['react/umd/react.production.min.js', 'react.js'],
    ['react-dom/umd/react-dom.production.min.js', 'react-dom.js'],
  ]) {
    await copyFile(path.join(ROOT, 'node_modules', from), path.join(VENDOR, to));
  }

  /* The design system, whole: the popup composes its components, so shipping
     a subset would mean deciding which ones the panel is allowed to use. */
  await copyFile(path.join(PUBLIC, '_ds', DS, '_ds_bundle.js'), path.join(VENDOR, 'ds', 'bundle.js'));
  let css = '';
  for (const rel of STYLES) {
    css += '/* ' + rel + ' */\n' + await readFile(path.join(PUBLIC, '_ds', DS, rel), 'utf8') + '\n';
  }
  /* The sheets reference ../assets for the typefaces; flattened into one file
     one level down, that relative path has to move with them. */
  css = css.replace(/url\((['"]?)\.\.\/assets\//g, 'url($1assets/');

  /* styles.css ends with the nine token imports it was split into, and they
     are all concatenated above. They resolve to nothing here — there is no
     tokens/ folder in the extension — and survive only because CSS ignores an
     @import that comes after a rule. Dropped rather than shipped as nine dead
     requests waiting for a parser that changes its mind. */
  css = css.replace(/@import\s+url\((['"]?)tokens\/[^)]+\1\);\s*/g, '');

  /* The one @import that IS fetched, and the reason a popup could sit blank
     for seconds: a stylesheet blocks the first paint, and this one is a round
     trip to fonts.googleapis.com before anything can be drawn — on an
     extension, on every single open, and to a third party. The same faces are
     carried in instead. */
  const remoteFont = /@import\s+url\((['"]?)https:\/\/fonts\.googleapis\.com\/[^)]+\1\);\s*/g;
  if (!remoteFont.test(css)) throw new Error('the remote font @import is gone. Check whether this rewrite is still needed');
  css = css.replace(remoteFont, '');
  css = LOCAL_PUBLIC_SANS + css;

  await writeFile(path.join(VENDOR, 'ds', 'styles.css'), css);
  await copyDir(path.join(PUBLIC, '_ds', DS, 'assets'), path.join(VENDOR, 'ds', 'assets'));
  await mkdir(path.join(VENDOR, 'ds', 'fonts'), { recursive: true });
  for (const f of ['public-sans-latin.woff2', 'public-sans-latin-italic.woff2']) {
    await copyFile(path.join(PUBLIC, 'app', 'fonts', f), path.join(VENDOR, 'ds', 'fonts', f));
  }

  /* The wordmark is a mask-image on a RELATIVE path — 'app/logo/…' — so the
     folder has to arrive at the same place beside popup.html rather than the
     component learning where it is. Copied, not rewritten: a build that
     edits source paths is a build whose output no longer matches the file
     you debugged. */
  await copyDir(path.join(PUBLIC, 'app', 'logo'), path.join(SRC, 'app', 'logo'));
  /* The account picture in the popup's head, on the same kind of relative
     path ('app/avatars/av-NN.png'). It was never carried, so the head drew a
     broken image for everybody who had chosen one. All sixteen, because
     which one is the account's is only known once it signs in. */
  await copyDir(path.join(PUBLIC, 'app', 'avatars'), path.join(SRC, 'app', 'avatars'));

  for (const rel of CARRIED) {
    const src = await readFile(path.join(PUBLIC, rel), 'utf8');
    const out = rel.endsWith('.jsx')
      ? (await transform(src, { loader: 'jsx', jsx: 'transform', jsxFactory: 'React.createElement', jsxFragment: 'React.Fragment', target: 'chrome110' })).code
      : src;
    await writeFile(path.join(VENDOR, 'app', path.basename(rel).replace(/\.jsx$/, '.js')), out);
  }

  await carryIcons();

  return CARRIED.map((r) => 'vendor/app/' + path.basename(r).replace(/\.jsx$/, '.js'));
}

/* The design system's Icon masks an SVG fetched by name, at the moment it
   renders, from /app/lucide/ on the site (it was unpkg until October 2026;
   scripts/build-app.mjs puts them there). In a popup that would be three or four
   network requests every time the toolbar button is pressed, icons that
   arrive after everything else, and — for a panel that has an OFFLINE state —
   no icons at all in exactly the situation that state exists for.
 *
 * So they come with us. Not all 1,865 of them: every icon whose name appears
 * as a string literal anywhere in the code we just carried. That is a
 * superset of what can actually be asked for, because a name the code cannot
 * spell is a name it cannot request — the Icon components that take `name`
 * from a prop are passed one of these literals by their callers. */
async function carryIcons() {
  const from = path.join(ROOT, 'node_modules', 'lucide-static', 'icons');
  const available = new Set((await readdir(from)).filter((f) => f.endsWith('.svg')).map((f) => f.slice(0, -4)));

  let js = await readFile(path.join(VENDOR, 'ds', 'bundle.js'), 'utf8');
  const sources = [js, await readFile(path.join(SRC, 'popup.js'), 'utf8')];
  for (const f of await readdir(path.join(VENDOR, 'app'))) {
    sources.push(await readFile(path.join(VENDOR, 'app', f), 'utf8'));
  }

  const wanted = new Set(['circle']);          /* the Icon default */
  for (const text of sources) {
    for (const m of text.matchAll(/["'`]([a-z][a-z0-9]*(?:-[a-z0-9]+)*)["'`]/g)) {
      if (available.has(m[1])) wanted.add(m[1]);
    }
  }

  const to = path.join(VENDOR, 'ds', 'icons');
  await mkdir(to, { recursive: true });
  for (const name of wanted) await copyFile(path.join(from, name + '.svg'), path.join(to, name + '.svg'));

  /* Both spellings: the base the Icon component builds its mask from, and the
     two <img src> that name an icon outright.

     The full path, not 'icons/'. A mask-image in an inline style resolves
     against the DOCUMENT, and popup.html sits at the extension root — where
     icons/ is already the extension's OWN folder, the one holding the
     toolbar PNGs. Every glyph would have quietly resolved to a 16px icon. */
  const before = js;
  js = js.replace(/\/app\/lucide\/[\d.]+\//g, 'vendor/ds/icons/');
  if (js === before) throw new Error('no /app/lucide/ icon urls in the bundle. Check whether this rewrite is still needed');
  if (/unpkg\.com/.test(js)) throw new Error('an unpkg url survived the icon rewrite');
  await writeFile(path.join(VENDOR, 'ds', 'bundle.js'), js);
  /* The app's own files name the site's copy too (AppIcon's line icons). */
  for (const f of await readdir(path.join(VENDOR, 'app'))) {
    const file = path.join(VENDOR, 'app', f);
    const text = await readFile(file, 'utf8');
    const local = text.replace(/\/app\/lucide\/[\d.]+\//g, 'vendor/ds/icons/');
    if (/unpkg\.com/.test(local)) throw new Error(f + ' still loads something from unpkg');
    if (local !== text) await writeFile(file, local);
  }

  return wanted.size;
}

async function copyDir(from, to) {
  let entries;
  try { entries = await readdir(from, { withFileTypes: true }); } catch { return; }
  await mkdir(to, { recursive: true });
  for (const e of entries) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) await copyDir(a, b); else await copyFile(a, b);
  }
}

const carried = await carry();

/* The desk's skin (Inter and Inter Tight, the brand palette, pill controls) and the
   fonts it names, so the popup and the desk's own timer panel are one
   thing. Carried in, never fetched: nothing the popup draws with may come
   off the network (below). */
await mkdir(path.join(SRC, 'vendor/app'), { recursive: true });
await copyFile(path.join(PUBLIC, 'app/skin.css'), path.join(SRC, 'vendor/app/skin.css'));
await copyDir(path.join(PUBLIC, 'app/fonts'), path.join(SRC, 'vendor/app/fonts'));
/* the arrow the skin names (cursor.svg and its 2x), beside it */
for (const f of ['cursor.svg', 'cursor@2x.svg']) await copyFile(path.join(PUBLIC, 'app', f), path.join(SRC, 'vendor/app', f));

const manifest = JSON.parse(await readFile(path.join(SRC, 'manifest.json'), 'utf8'));
const problems = [];

/* The popup has to actually load what was just carried in, or the build
   silently ships a shell again — which is the failure this whole step
   exists to end. */
try {
  const popup = await readFile(path.join(SRC, manifest.action.default_popup), 'utf8');
  for (const rel of carried.concat(['vendor/react.js', 'vendor/ds/bundle.js', 'vendor/ds/styles.css', 'vendor/app/skin.css'])) {
    if (!popup.includes(rel)) problems.push('popup does not load ' + rel);
  }
} catch { /* reported by the missing-file check below */ }

/* Manifest V2 has been unloadable in Chrome since 2024. */
if (manifest.manifest_version !== 3) problems.push('manifest_version must be 3');

/* Nothing the popup draws with may come off the network. Two already had:
   the typeface, from an @import that blocked the first paint on every open,
   and the icons, one request each at render time — which also meant a panel
   with an explicit OFFLINE state had no icons in it. Both are carried in now,
   and this is what stops a third arriving unnoticed. The origins the
   extension is MEANT to reach are in host_permissions; these are the ones
   nothing declared. */
for (const [rel, allow] of [
  ['vendor/ds/styles.css', []],
  ['vendor/ds/bundle.js', []],
  ['vendor/app/skin.css', []],
  ['popup.css', []],
  ['popup.js', ['https://www.involets.com']],
]) {
  let text;
  try { text = await readFile(path.join(SRC, rel), 'utf8'); } catch { continue; }
  const remote = [...text.matchAll(/https?:\/\/[^\s"'`)]+/g)]
    .map((m) => m[0])
    .filter((u) => !u.startsWith('http://www.w3.org/'))      /* SVG namespaces */
    .filter((u) => !allow.some((a) => u.startsWith(a)));
  if (remote.length) {
    problems.push(rel + ' still reaches the network: ' + [...new Set(remote)].slice(0, 3).join(', '));
  }
}

/* Every path the manifest names has to exist, or the load fails with a
   message that does not name the file. */
const referenced = [
  manifest.action?.default_popup,
  manifest.background?.service_worker,
  ...Object.values(manifest.action?.default_icon || {}),
  ...Object.values(manifest.icons || {}),
].filter(Boolean);

for (const rel of [...new Set(referenced)]) {
  try { await stat(path.join(SRC, rel)); }
  catch { problems.push(`manifest names ${rel}, which is not in extension/`); }
}

/* Exported icons arrived carrying a 5.7 KB private chunk of the design tool's
   own notes — on a 16x16 PNG whose image data is 225 bytes. Four of them, in
   every download. It is invisible, so nothing would ever have reported it;
   this does, rather than trusting whoever re-exports next to remember. */
for (const [, rel] of Object.entries(manifest.icons || {})) {
  try {
    const buf = await readFile(path.join(SRC, rel));
    let p = 8, extra = 0;
    const KEEP = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'sRGB', 'gAMA', 'cHRM', 'iCCP']);
    while (p < buf.length) {
      const len = buf.readUInt32BE(p);
      const type = buf.toString('ascii', p + 4, p + 8);
      if (!KEEP.has(type)) extra += len + 12;
      if (type === 'IEND') break;
      p += 12 + len;
    }
    if (extra > 1024) {
      problems.push(`${rel} carries ${(extra / 1024).toFixed(1)}KB of metadata chunks. Strip it before committing`);
    }
  } catch { /* the missing-file check above already reported it */ }
}

/* An icon whose real dimensions differ from its key is silently rescaled or
   rejected depending on the surface, which is worse than either. */
for (const [size, rel] of Object.entries(manifest.icons || {})) {
  try {
    const buf = await readFile(path.join(SRC, rel));
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    if (w !== Number(size) || h !== Number(size)) {
      problems.push(`${rel} is ${w}x${h}, declared as ${size}x${size}`);
    }
  } catch { /* the missing-file check above already reported it */ }
}

/* The popup cannot use inline script under the extension CSP; it has to load
   a file. This is the mistake that produces a blank popup and no error.
   Guarded, because a popup the manifest names but that does not exist is
   already reported above and must not crash the report on its way out. */
try {
  const popup = await readFile(path.join(SRC, manifest.action.default_popup), 'utf8');
  if (/<script(?![^>]*\ssrc=)[^>]*>[\s\S]*?\S[\s\S]*?<\/script>/i.test(popup)) {
    problems.push('popup has an inline <script>; the extension CSP forbids it');
  }
} catch { /* reported by the missing-file check */ }

if (problems.length) {
  console.error('The extension would not load:\n');
  problems.forEach((p) => console.error('  - ' + p));
  process.exit(1);
}

await mkdir(path.dirname(OUT), { recursive: true });
/* -r from inside extension/, so the zip has no wrapping directory — Chrome
   wants the manifest at the root of the archive.

   This runs on Vercel now, and a build image without /usr/bin/zip would fail
   the whole deploy over one download. So the shell-out is tried first and a
   pure-Node writer stands behind it: the archive is the same either way, and
   the site never ships without the file it offers. */
try {
  await run('zip', ['-qr', OUT, '.', '-x', '.*', '__MACOSX/*'], { cwd: SRC });
} catch (e) {
  console.warn('  zip(1) unavailable (' + (e && e.code ? e.code : 'failed') + '), writing the archive with node');
  await writeZip(SRC, OUT);
}

const { size } = await stat(OUT);
console.log(`involets-extension.zip  ${(size / 1024).toFixed(1)} KB  (v${manifest.version})`);
console.log(`  ${[...new Set(referenced)].length} referenced files present, icons the size they claim`);


/* ---- the fallback writer ----------------------------------------------
   A ZIP is a run of local headers and file data, then a central directory
   describing them, then a record saying where that directory starts. Only
   deflate is used, which every unzip on earth and Chrome itself accept. */

/* Built on first use: everything below here sits after a top-level await, so
   at the moment writeZip runs, a binding down here is not yet initialised. */
/* var, not let: `let` hoists without initialising, so it is in the dead zone
   too. Function declarations are the only bindings down here that are ready
   when the code above the awaits calls them. */
var CRC_TABLE = null;
function crcTable() {
  if (CRC_TABLE) return CRC_TABLE;
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  CRC_TABLE = t;
  return t;
}

function crc32(buf) {
  const t = crcTable();
  let c = -1;
  for (let i = 0; i < buf.length; i += 1) c = t[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

async function filesUnder(dir, prefix = '') {
  const out = [];
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    /* the same exclusions as the -x flags above */
    if (entry.name.startsWith('.') || entry.name === '__MACOSX') continue;
    const rel = prefix + entry.name;
    if (entry.isDirectory()) out.push(...await filesUnder(path.join(dir, entry.name), rel + '/'));
    else out.push(rel);
  }
  return out;
}

async function writeZip(src, out) {
  const names = (await filesUnder(src)).sort();
  const locals = [];
  const central = [];
  let offset = 0;

  for (const name of names) {
    const raw = await readFile(path.join(src, name));
    const nameBuf = Buffer.from(name, 'utf8');
    const deflated = deflateRawSync(raw, { level: 9 });
    /* Storing beats deflating when deflating made it bigger. */
    const stored = deflated.length >= raw.length;
    const body = stored ? raw : deflated;
    const method = stored ? 0 : 8;
    const sum = crc32(raw);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);            /* version needed */
    local.writeUInt16LE(0x0800, 6);        /* UTF-8 names */
    local.writeUInt16LE(method, 8);
    local.writeUInt16LE(0, 10);            /* time */
    local.writeUInt16LE(0x21, 12);         /* date: a fixed one, so the archive is reproducible */
    local.writeUInt32LE(sum, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, nameBuf, body);

    const dir = Buffer.alloc(46);
    dir.writeUInt32LE(0x02014b50, 0);
    dir.writeUInt16LE(20, 4);              /* version made by */
    dir.writeUInt16LE(20, 6);              /* version needed */
    dir.writeUInt16LE(0x0800, 8);
    dir.writeUInt16LE(method, 10);
    dir.writeUInt16LE(0, 12);
    dir.writeUInt16LE(0x21, 14);
    dir.writeUInt32LE(sum, 16);
    dir.writeUInt32LE(body.length, 20);
    dir.writeUInt32LE(raw.length, 24);
    dir.writeUInt16LE(nameBuf.length, 28);
    dir.writeUInt16LE(0, 30);              /* extra */
    dir.writeUInt16LE(0, 32);              /* comment */
    dir.writeUInt16LE(0, 34);              /* disk */
    dir.writeUInt16LE(0, 36);              /* internal attrs */
    /* >>> 0 because << in JS yields a SIGNED 32-bit int, and 0o100644 << 16
       comes back negative. */
    dir.writeUInt32LE((0o100644 << 16) >>> 0, 38); /* external attrs: a regular file */
    dir.writeUInt32LE(offset, 42);
    central.push(dir, nameBuf);

    offset += local.length + nameBuf.length + body.length;
  }

  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(names.length, 8);
  end.writeUInt16LE(names.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);

  await writeFile(out, Buffer.concat([...locals, centralBuf, end]));
}
