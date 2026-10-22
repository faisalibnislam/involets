/* The Chrome Web Store package and listing images, into store/chrome/.
 *
 *   node scripts/build-store-assets.mjs
 *
 * Needs the dev server (scripts/dev-server.mjs) on 127.0.0.1:4321, for the
 * site's CSS, fonts and pictures, and Google Chrome in /Applications. Run
 * scripts/build-extension.mjs first: the package is its zip, renamed with the
 * manifest's version.
 *
 * The images are the site's own drawings (site/mocks.mjs: the popup is drawn
 * as macPanel, which is drawn exactly as the extension's popup), laid out at
 * the sizes the store asks for and photographed by headless Chrome. No
 * screenshot of a live account, so nobody's data is in them. */
import { mkdir, writeFile, copyFile, readFile, rm, stat } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { macPanel, anywhereScene } from '../site/mocks.mjs';
import { icon } from '../site/layout.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'store', 'chrome');
const IMAGES = path.join(OUT, 'images');
const SERVER = 'http://127.0.0.1:4321/';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

const page = (w, h, body, css = '') => `<!doctype html><html><head><meta charset="utf-8">
<base href="${SERVER}">
<link rel="stylesheet" href="/site/site.css">
<style>
html, body { margin: 0; width: ${w}px; height: ${h}px; overflow: hidden; }
body { position: relative; font-family: var(--font-sans); color: var(--p-black);
  background: linear-gradient(160deg, color-mix(in srgb, var(--p-sky) 40%, var(--p-white)) 0%, color-mix(in srgb, var(--p-sky) 85%, var(--p-white)) 100%); }
.copy h1 { margin: 0; font-family: var(--font-serif); font-weight: var(--fw-medium); letter-spacing: -0.03em; line-height: 1.02; }
.copy p { margin: 0; color: var(--text-secondary); line-height: 1.45; }
.copy .logo { display: block; }
.toolbar-pop { position: relative; }
.toolbar-pop .mac-panel { margin: 0; }
.toolbar-pop::before { content: ""; position: absolute; right: 22px; top: -6px; width: 12px; height: 12px; transform: rotate(45deg); background: var(--surface-raised); border-left: 1px solid var(--border-hairline); border-top: 1px solid var(--border-hairline); z-index: 1; }
${css}
</style></head><body>${body}</body></html>`;

/* The popup at a size: positioned by an outer box, enlarged inside it, since
   zoom on the positioned box would scale its offsets too. */
const popup = (left, top, zoom) => `<div style="position:absolute;left:${left}px;top:${top}px"><div class="toolbar-pop" style="width:300px;zoom:${zoom}">${macPanel()}</div></div>`;

/* A Chrome window's top: tabs and the toolbar, with the Involets button lit
   and its badge showing the running time. */
const chromeTop = (w) => `<div class="sb" style="width:${w}px">
  <div class="sb-tabs"><span class="sb-dots"><i></i><i></i><i></i></span><span class="sb-tab on">Homepage brief · Northgate</span><span class="sb-tab">Inbox</span></div>
  <div class="sb-bar"><span class="sb-url">northgate.clinic/brief/homepage</span><span class="sb-ext on badge"><img src="/app/logo/involets-mark.svg" alt="" width="15" height="15"><em>1:24</em></span><span class="sb-ext">${icon('puzzle')}</span></div>
</div>`;
const CHROME_CSS = `
.sb { position: absolute; border-radius: 16px 16px 0 0; overflow: visible; background: var(--surface-paper); box-shadow: var(--highlight-top), var(--shadow-float); }
.sb .sb-tabs { border-radius: 16px 16px 0 0; }
.sb .sb-page { height: 100%; }
.sb-ext.badge { position: relative; }
.sb-ext.badge em { position: absolute; right: -8px; bottom: -6px; padding: 0 4px; border-radius: 4px; background: var(--p-sky); color: var(--p-black); font-style: normal; font-size: 9px; font-weight: var(--fw-semibold); line-height: 13px; }
`;

const shots = [
  {
    file: 'screenshot-1.png', w: 1280, h: 800,
    html: page(1280, 800, `
      <div class="copy" style="position:absolute;left:84px;top:230px;width:430px">
        <img class="logo" src="/app/logo/involets-full.svg" alt="" width="150" height="30" style="margin-bottom:34px">
        <h1 style="font-size:60px">The timer, one click from any tab</h1>
        <p style="font-size:21px;margin-top:22px">Start and stop it on any project without leaving the page you are on.</p>
      </div>
      <div style="position:absolute;left:600px;top:70px;width:640px;height:760px">
        ${chromeTop(640)}
        <div class="sb-page" style="position:absolute;top:78px;left:0;width:640px;height:700px;box-sizing:border-box;background:var(--surface-paper)"><i style="width:46%"></i><i style="width:82%"></i><i style="width:74%"></i><i style="width:88%"></i><i style="width:38%"></i><span class="sb-img"></span><i style="width:80%"></i><i style="width:66%"></i></div>
        <div class="toolbar-pop" style="position:absolute;right:26px;top:86px;width:300px;zoom:1.3">${macPanel()}</div>
      </div>`, CHROME_CSS),
  },
  {
    file: 'screenshot-2.png', w: 1280, h: 800,
    html: page(1280, 800, `
      <div class="copy" style="position:absolute;left:0;right:0;top:56px;text-align:center">
        <h1 style="font-size:48px">One timer on the desk, in Chrome and on your Mac</h1>
        <p style="font-size:20px;margin-top:14px">Start it in one place and stop it in another. Alt+Shift+T works from any tab.</p>
      </div>
      <div style="position:absolute;left:70px;right:70px;top:210px">${anywhereScene().replace(/<div class="scene-pop">[\s\S]*?<\/div>\n<\/div><\/div>/, '<div class="scene-pop scene-pop-real"><div class="toolbar-pop">' + macPanel() + '</div></div>')}</div>`, '.scene-pop-real { width: 300px; } .scene-pop-real::before { display: none; }'),
  },
  {
    file: 'screenshot-3.png', w: 1280, h: 800,
    html: page(1280, 800, `
      <div class="copy" style="position:absolute;left:84px;top:250px;width:470px">
        <h1 style="font-size:56px">Your week, day by day</h1>
        <p style="font-size:21px;margin-top:22px">Each day's total along the top, today's entries below. Add time you already worked without opening the desk.</p>
      </div>
      ${popup(640, 80, 1.8)}`),
  },
  {
    file: 'promo-small.png', w: 440, h: 280,
    html: page(440, 280, `
      <div class="copy" style="position:absolute;left:26px;top:76px;width:180px">
        <img class="logo" src="/app/logo/involets-full.svg" alt="" width="104" height="21" style="margin-bottom:14px">
        <h1 style="font-size:26px">The timer in your toolbar</h1>
      </div>
      ${popup(226, 32, 0.66)}`),
  },
  {
    file: 'promo-marquee.png', w: 1400, h: 560,
    html: page(1400, 560, `
      <div class="copy" style="position:absolute;left:110px;top:150px;width:560px">
        <img class="logo" src="/app/logo/involets-full.svg" alt="" width="170" height="34" style="margin-bottom:30px">
        <h1 style="font-size:62px">The timer, one click from any tab</h1>
        <p style="font-size:22px;margin-top:20px">Free time tracking and invoicing for freelancers and small companies.</p>
      </div>
      ${popup(830, 36, 1.6)}`),
  },
];

/* Headless Chrome writes the picture and then often stays up on the page's
   timers, so it is stopped once the file has landed. */
function photograph(html, file, w, h) {
  return new Promise(async (resolve, reject) => {
    const dir = await import('node:fs/promises').then((fs) => fs.mkdtemp(path.join(os.tmpdir(), 'iv-store-')));
    const src = path.join(dir, 'page.html');
    await writeFile(src, html);
    await rm(file, { force: true });
    const p = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--user-data-dir=' + path.join(dir, 'profile'),
      '--window-size=' + w + ',' + h, '--force-device-scale-factor=1', '--virtual-time-budget=2500', '--screenshot=' + file, 'file://' + src], { stdio: 'ignore' });
    const started = Date.now();
    const poll = setInterval(async () => {
      const done = await stat(file).then((s) => s.size > 0).catch(() => false);
      if (done || Date.now() - started > 60000) {
        clearInterval(poll);
        p.kill('SIGKILL');
        await rm(dir, { recursive: true, force: true });
        done ? resolve() : reject(new Error('no picture for ' + path.basename(file)));
      }
    }, 300);
  });
}

await fetch(SERVER + 'site/site.css').catch(() => { throw new Error('start the dev server on 127.0.0.1:4321 first'); });
await mkdir(IMAGES, { recursive: true });
for (const s of shots) {
  await photograph(s.html, path.join(IMAGES, s.file), s.w, s.h);
  console.log('images/' + s.file + '  ' + s.w + '×' + s.h);
}
await copyFile(path.join(ROOT, 'extension', 'icons', 'icon-128.png'), path.join(IMAGES, 'icon-128.png'));
/* named for the version people see (version_name, 1.13.00), not Chrome's copy */
const { version, version_name } = JSON.parse(await readFile(path.join(ROOT, 'extension', 'manifest.json'), 'utf8'));
const zip = 'involets-chrome-' + (version_name || version) + '.zip';
await copyFile(path.join(ROOT, 'public', 'involets-extension.zip'), path.join(OUT, zip));
console.log(zip);
