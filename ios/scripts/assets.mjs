/* The iOS asset catalog, written from the site's own drawings:
 *
 *   node ios/scripts/assets.mjs
 *
 * - AppIcon: public/icons/icon.svg at 1024px, square and full-bleed (iOS
 *   rounds the corners itself, so the site's rounded rectangle is drawn
 *   without its radius), photographed by headless Chrome.
 * - The Lucide icons the screens use, from node_modules/lucide-static with
 *   their stroke made black, as vector templates that take any ink.
 * - The wordmark and the mark from public/app/logo, also as templates.
 *
 * The output is committed (ios/Assets.xcassets) so Xcode needs nothing else;
 * run this again when an icon is added to ICONS or a drawing changes. */
import { readFile, writeFile, mkdir, rm, mkdtemp } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = path.join(ROOT, 'ios', 'Assets.xcassets');
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

export const ICONS = [
  'chevron-left', 'chevron-right', 'chevron-down', 'play', 'square', 'ellipsis', 'plus', 'clock', 'timer',
  'calendar', 'folder-plus', 'cloud-off', 'log-out', 'x', 'check', 'building-2', 'user', 'scan-qr-code',
  'external-link', 'trash-2', 'pencil', 'refresh-cw', 'circle-alert', 'mail', 'key-round',
  /* 1.14.00: the desk's apps on the phone */
  'house', 'bell', 'search', 'share', 'send', 'circle-check', 'undo-2', 'archive', 'file-text', 'download',
  'minus', 'chevrons-up-down', 'lock', 'image', 'paperclip', 'arrow-up', 'list-filter', 'rotate-ccw', 'users',
  'folder', 'receipt-text', 'circle-dollar-sign', 'arrow-right', 'layout-grid', 'triangle-alert', 'repeat',
  /* the paper menus (App/UI/Floating.swift) */
  'settings', 'globe', 'archive-restore', 'circle-plus', 'circle-minus', 'arrow-up-right', 'copy', 'eye',
];

/* The desk's app icons (FLAT in public/app/involets-icons.jsx): each app's
   Phosphor duotone glyph, read out of that file so the phone draws exactly
   the desk's, as a template whose body is the ink at 35%. The round tile is
   drawn in Swift (AppTile), in the same colour as the desk's. */
export const APPS = {
  dashboard: 'squares-four', time: 'clock', projects: 'folder-simple', clients: 'users', invoices: 'receipt',
  reports: 'chart-bar', search: 'magnifying-glass', brand: 'paint-brush', support: 'lifebuoy', settings: 'gear-six',
  trash: 'trash',
};

const json = (o) => JSON.stringify(o, null, 2) + '\n';
const info = { author: 'xcode', version: 1 };

async function imageset(name, svg) {
  const dir = path.join(OUT, 'Icons', name + '.imageset');
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name + '.svg'), svg);
  await writeFile(path.join(dir, 'Contents.json'), json({
    images: [{ filename: name + '.svg', idiom: 'universal' }],
    info,
    properties: { 'preserves-vector-representation': true, 'template-rendering-intent': 'template' },
  }));
}

/* Headless Chrome writes the picture and then often stays up, so it is
   stopped once the file has landed (as scripts/build-store-assets.mjs). */
async function photograph(html, file, size) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'iv-icon-'));
  const src = path.join(dir, 'icon.html');
  await writeFile(src, html);
  await rm(file, { force: true });
  await new Promise((resolve, reject) => {
    const p = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--user-data-dir=' + path.join(dir, 'p'),
      '--window-size=' + size + ',' + size, '--force-device-scale-factor=1', '--default-background-color=00000000', '--screenshot=' + file, 'file://' + src], { stdio: 'ignore' });
    const started = Date.now();
    const poll = setInterval(async () => {
      const ok = await readFile(file).then((b) => b.length > 0).catch(() => false);
      if (ok || Date.now() - started > 60000) { clearInterval(poll); p.kill('SIGKILL'); ok ? resolve() : reject(new Error('no icon')); }
    }, 300);
  });
  await rm(dir, { recursive: true, force: true });
}

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
await writeFile(path.join(OUT, 'Contents.json'), json({ info }));
await mkdir(path.join(OUT, 'Icons'), { recursive: true });
await writeFile(path.join(OUT, 'Icons', 'Contents.json'), json({ info, properties: { 'provides-namespace': false } }));

for (const name of ICONS) {
  const svg = (await readFile(path.join(ROOT, 'node_modules/lucide-static/icons', name + '.svg'), 'utf8')).replace(/currentColor/g, '#000000');
  await imageset(name, svg);
}
for (const [name, file] of [['wordmark', 'involets-full.svg'], ['mark', 'involets-mark.svg']]) {
  const svg = (await readFile(path.join(ROOT, 'public/app/logo', file), 'utf8')).replace(/<metadata>[\s\S]*?<\/metadata>/g, '');
  await imageset(name, svg);
}

/* Google's own four-colour mark for Continue with Google, which its brand
   rules ask for: the one drawing here outside the palette, because it is
   Google's (the same paths as GoogleButton in public/app/involets-auth.jsx). */
{
  const dir = path.join(OUT, 'google-g.imageset');
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, 'google-g.svg'), '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">'
    + '<path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>'
    + '<path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>'
    + '<path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>'
    + '<path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/></svg>');
  await writeFile(path.join(dir, 'Contents.json'), json({
    images: [{ filename: 'google-g.svg', idiom: 'universal' }], info, properties: { 'preserves-vector-representation': true },
  }));
}

{
  const src = await readFile(path.join(ROOT, 'public/app/involets-icons.jsx'), 'utf8');
  const table = (name) => {
    const at = src.indexOf('const ' + name + ' = {');
    const end = src.indexOf('\n};', at);
    /* an object literal of strings, as written there */
    return new Function('return ' + src.slice(src.indexOf('{', at), end + 2))();
  };
  const flat = table('FLAT_GLYPH');
  const duo = table('DUO_GLYPH');
  for (const [app, glyph] of Object.entries(APPS)) {
    const paths = duo[glyph]
      ? `<path d="${duo[glyph][0]}" fill="#000000" fill-opacity=".35"/><path d="${duo[glyph][1]}" fill="#000000"/>`
      : `<path d="${flat[glyph]}" fill="#000000"/>`;
    await imageset('app-' + app, `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256">${paths}</svg>`);
  }
}

const paper = path.join(OUT, 'LaunchPaper.colorset');
await mkdir(paper, { recursive: true });
await writeFile(path.join(paper, 'Contents.json'), json({
  colors: [{ color: { 'color-space': 'srgb', components: { red: '1.000', green: '1.000', blue: '1.000', alpha: '1.000' } }, idiom: 'universal' }],
  info,
}));

const iconSet = path.join(OUT, 'AppIcon.appiconset');
await mkdir(iconSet, { recursive: true });
const svg = (await readFile(path.join(ROOT, 'public/icons/icon.svg'), 'utf8')).replace(/ rx="[^"]*"/, '');
await photograph(`<!doctype html><html><body style="margin:0;width:1024px;height:1024px;overflow:hidden">${svg.replace('width="512" height="512"', 'width="1024" height="1024"')}</body></html>`, path.join(iconSet, 'icon-1024.png'), 1024);
await writeFile(path.join(iconSet, 'Contents.json'), json({
  images: [{ filename: 'icon-1024.png', idiom: 'universal', platform: 'ios', size: '1024x1024' }],
  info,
}));
console.log(`Assets.xcassets: AppIcon, ${ICONS.length} icons, wordmark, mark`);
