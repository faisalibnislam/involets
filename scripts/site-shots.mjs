/* The pictures on the marketing pages, taken from the real desk.
 *
 *   node scripts/dev-server.mjs &      # the site, on :4321
 *   node scripts/site-shots.mjs        # writes public/site/shots/*.webp
 *
 * WebP straight out of Chrome, with a sizes file beside them so the pages can
 * state width and height and never shift as a picture arrives.
 *
 * Every picture on the site is a window of the signed-out desk, opened from
 * its own dock, on its own sample data. Nothing is mocked up: if the desk
 * changes, run this again and the pages follow.
 *
 * It drives Chrome over the DevTools protocol with Node's own WebSocket, so it
 * needs Google Chrome and nothing from npm. 127.0.0.1 rather than localhost:
 * that origin has no saved desk, so every picture is of the first visit.
 */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public/site/shots');
const SITE = process.env.SITE || 'http://127.0.0.1:4321/app';
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9333;
const W = 1440, H = 900;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* What to photograph. `open` is the dock button's label; `win` the window's
   data-win key once it is open; `then` runs in the page before the shutter. */
const SHOTS = [
  /* The hero's stand-in, so it shows what the live frame will: /app?demo
     opens on the Overview rather than the welcome window. */
  { name: 'desk', full: true, query: '?demo' },
  { name: 'timesheet', open: 'Timesheet', win: 'demo:time' },
  { name: 'invoices', open: 'Invoices', win: 'demo:invoices' },
  { name: 'projects', open: 'Projects', win: 'demo:projects' },
  { name: 'clients', open: 'Clients', win: 'demo:clients' },
  { name: 'reports', open: 'Reports', win: 'demo:reports' },
  { name: 'overview', open: 'Overview', win: 'demo:dashboard' },
  { name: 'appstore', open: 'App Store', win: 'demo:appstore' },
];

/* Every sample window opens with a strip saying "Sample data. Nothing here is
   saved." True on the desk, noise in a picture of it: the strip is taken out
   of the window before the shutter, and nothing else is touched. */
const HIDE_SAMPLE_STRIP = `(() => {
  const leaf = [...document.querySelectorAll('[data-part="window"] *')]
    .find((e) => e.childElementCount === 0 && /^Sample data\\. Nothing here is saved\\.$/.test(e.textContent.trim()));
  let strip = leaf;
  while (strip && strip.parentElement && strip.parentElement.getBoundingClientRect().height < 90) strip = strip.parentElement;
  if (strip) strip.style.display = 'none';
})()`;

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'iv-shots-'));
  const chrome = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
    `--window-size=${W},${H}`, '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    '--force-device-scale-factor=2', 'about:blank',
  ], { stdio: 'ignore' });

  try {
    let version;
    for (let i = 0; i < 50 && !version; i++) {
      try { version = await (await fetch(`http://127.0.0.1:${PORT}/json/version`)).json(); } catch { await sleep(100); }
    }
    const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    const page = targets.find((t) => t.type === 'page');
    const cdp = await connect(page.webSocketDebuggerUrl);

    await cdp('Page.enable');
    await cdp('Runtime.enable');
    await cdp('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 2, mobile: false });

    const sizes = {};
    for (const shot of SHOTS) {
      /* A fresh desk for every picture, so one window never sits behind the
         next. The storage is cleared because the desk remembers its layout. */
      await cdp('Page.navigate', { url: SITE + (shot.query || '') });
      await until(cdp, `!!document.querySelector('[aria-label="Timesheet"]')`, 30000);
      await sleep(2500);

      let clip;
      if (shot.full) {
        clip = { x: 0, y: 0, width: W, height: H, scale: 1 };
      } else {
        await evaluate(cdp, `(() => { const b = [...document.querySelectorAll('[aria-label]')]
          .filter((e) => e.getAttribute('aria-label') === ${JSON.stringify(shot.open)}).pop(); b && b.click(); })()`);
        const sel = `[data-win="${shot.win}"] [data-part="window"]`;
        await until(cdp, `!!document.querySelector(${JSON.stringify(sel)})`, 10000);
        await sleep(1800);
        await evaluate(cdp, HIDE_SAMPLE_STRIP);
        if (shot.then) { await evaluate(cdp, shot.then); await sleep(900); }
        const r = await evaluate(cdp, `(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect();
          return { x: r.left, y: r.top, width: r.width, height: r.height }; })()`);
        /* The window's own rectangle. Its corners carry a sliver of wallpaper;
           the page rounds them away with a radius in proportion to the
           picture, since the window's 16px shrinks with it. */
        clip = { x: r.x, y: r.y, width: r.width, height: r.height, scale: 1 };
      }

      const { data } = await cdp('Page.captureScreenshot', { format: 'webp', quality: 90, clip, captureBeyondViewport: false });
      fs.writeFileSync(path.join(OUT, shot.name + '.webp'), Buffer.from(data, 'base64'));
      sizes[shot.name] = { w: Math.round(clip.width), h: Math.round(clip.height) };
      console.log('  ' + shot.name.padEnd(10) + Math.round(clip.width) + '×' + Math.round(clip.height));
      await evaluate(cdp, 'try { localStorage.clear(); sessionStorage.clear(); } catch (e) {}');
    }
    fs.writeFileSync(path.join(OUT, 'sizes.json'), JSON.stringify(sizes, null, 2) + '\n');
  } finally {
    chrome.kill();
  }
}

function connect(url) {
  const ws = new WebSocket(url);
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && waiting.has(msg.id)) {
      const { resolve, reject } = waiting.get(msg.id);
      waiting.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    }
  };
  return new Promise((resolve) => {
    ws.onopen = () => resolve((method, params = {}) => new Promise((res, rej) => {
      id += 1;
      waiting.set(id, { resolve: res, reject: rej });
      ws.send(JSON.stringify({ id, method, params }));
    }));
  });
}

async function evaluate(cdp, expression) {
  const r = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' in ' + expression.slice(0, 80));
  return r.result.value;
}

async function until(cdp, expression, ms) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    try { if (await evaluate(cdp, expression)) return; } catch { /* page still loading */ }
    await sleep(200);
  }
  throw new Error('Timed out waiting for ' + expression);
}

main().catch((e) => { console.error(e); process.exit(1); });
