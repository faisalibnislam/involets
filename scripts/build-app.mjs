/* The desk's modules, compiled ahead of time: public/app/*.jsx → public/app/dist/*.js.
 *
 * Until October 2026 every visit downloaded Babel standalone from unpkg (about
 * a megabyte gzipped) and compiled some two megabytes of JSX on the main thread
 * before the desk could draw: half a second on a fast Mac, several seconds on a
 * phone, on every load. The DC runtime (support.js) only reaches for Babel when
 * an <x-import> names a .jsx file (`kindOf`), so app.html and admin.html name
 * these compiled files instead and Babel is never fetched.
 *
 * The transform is the one Babel did — classic JSX to React.createElement, no
 * syntax lowering — minified, with names kept (`keepNames`), since a few
 * components read their own `.name`. The extension's build does the same to the
 * files it carries (scripts/build-extension.mjs).
 *
 * It also puts the Lucide icons the design system draws beside them, at
 * public/app/lucide/<version>/ (LUCIDE). They came from unpkg one request per
 * icon, about twenty-five on the first view, each a connection to a third
 * party before the glyph could paint. The version is in the path, so
 * vercel.json can serve them as immutable.
 *
 * And React, at public/app/vendor/ (VENDOR), which support.js fetched from
 * unpkg: a third party on the critical path of every load, and an outage
 * there was an outage here. The files are checked against the integrity
 * hashes support.js pins, so a different build of React fails the deploy,
 * not the page.
 *
 * Run by scripts/vercel-build.mjs on every deploy; the output is not committed.
 * Locally, scripts/dev-server.mjs compiles the same file on request instead, so
 * an edit to a .jsx is what the next new tab runs, and serves the icons
 * straight from node_modules. */
import { readdir, readFile, writeFile, mkdir, copyFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { transform, build } from 'esbuild';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const APP = path.join(ROOT, 'public/app');
export const DIST = path.join(APP, 'dist');
export const LUCIDE_SRC = path.join(ROOT, 'node_modules/lucide-static/icons');
const LUCIDE_VERSION = JSON.parse(await readFile(path.join(ROOT, 'node_modules/lucide-static/package.json'), 'utf8')).version;
/* what _ds_bundle.js asks for; the bundle names the version it was drawn with */
export const LUCIDE_PATH = '/app/lucide/' + LUCIDE_VERSION + '/';
/* /app/vendor/<name> → the file in node_modules; support.js names these */
export const VENDOR = {
  'react-18.3.1.production.min.js': path.join(ROOT, 'node_modules/react/umd/react.production.min.js'),
  'react-dom-18.3.1.production.min.js': path.join(ROOT, 'node_modules/react-dom/umd/react-dom.production.min.js'),
};

/* The other libraries the pages load, at /app/vendor/ too: the Convex
   client (the desk and connect.html), the authenticator's QR generator, and
   pdf-lib with fontkit for the invoice PDF. They came from jsDelivr until
   October 2026, unchecked, so a change there was code running on the desk.
   Each name carries the version the pages ask for; the installed package must
   be that version, or the build fails rather than serving a different one. */
export const LIBS = {
  'convex-1.52.0.browser.bundle.js': ['convex', 'dist/browser.bundle.js'],
  'qrcode-generator-1.4.4.js': ['qrcode-generator', 'qrcode.js'],
  'pdf-lib-1.17.1.min.js': ['pdf-lib', 'dist/pdf-lib.min.js'],
  'fontkit-1.1.1.umd.min.js': ['@pdf-lib/fontkit', 'dist/fontkit.umd.min.js'],
};
export async function libFile(name) {
  const [pkg, file] = LIBS[name];
  const dir = path.join(ROOT, 'node_modules', pkg);
  const version = JSON.parse(await readFile(path.join(dir, 'package.json'), 'utf8')).version;
  if (!name.includes('-' + version + '.')) throw new Error(name + ' is asked for, but ' + pkg + ' ' + version + ' is installed');
  return path.join(dir, file);
}

/* Sentry for the browser (scripts/sentry-browser.mjs): @sentry/browser has no
   ready-made file in its package, so esbuild bundles it here, one IIFE with
   SENTRY_DSN_BROWSER, the release and the environment written in, at
   /app/dist/sentry.js: dist is revalidated on every load, where /app/vendor is
   cached for a year and would keep a copy made before a DSN was set. The
   installed SDK must be SENTRY_SDK. No DSN, no Sentry: the file then only
   defines window.IVSentry, which does nothing (56 bytes). */
export const SENTRY_FILE = 'sentry.js';
const SENTRY_SDK = '11.21.0';
export async function sentryBundle({ minify = true } = {}) {
  const version = JSON.parse(await readFile(path.join(ROOT, 'node_modules/@sentry/browser/package.json'), 'utf8')).version;
  if (version !== SENTRY_SDK) throw new Error('@sentry/browser ' + SENTRY_SDK + ' is asked for, but ' + version + ' is installed');
  const release = 'involets@' + JSON.parse(await readFile(path.join(ROOT, 'version.json'), 'utf8')).version;
  const out = await build({
    entryPoints: [path.join(ROOT, 'scripts/sentry-browser.mjs')],
    bundle: true, format: 'iife', minify, write: false, target: 'es2020', legalComments: 'none',
    define: {
      __IV_DSN__: JSON.stringify(process.env.SENTRY_DSN_BROWSER || ''),
      __IV_RELEASE__: JSON.stringify(release),
      __IV_ENV__: JSON.stringify(process.env.VERCEL_ENV || 'development'),
    },
  });
  return out.outputFiles[0].text;
}

export async function compileJsx(src, file, { minify = true } = {}) {
  const out = await transform(src, {
    loader: 'jsx',
    jsx: 'transform',
    jsxFactory: 'React.createElement',
    jsxFragment: 'React.Fragment',
    minify,
    keepNames: true,
    legalComments: 'none',
    charset: 'utf8',
    sourcefile: file,
  });
  return out.code;
}

async function main() {
  await mkdir(DIST, { recursive: true });
  const files = (await readdir(APP)).filter((f) => f.endsWith('.jsx'));
  let before = 0;
  let after = 0;
  for (const f of files) {
    const src = await readFile(path.join(APP, f), 'utf8');
    const code = await compileJsx(src, f);
    await writeFile(path.join(DIST, f.replace(/\.jsx$/, '.js')), code);
    before += Buffer.byteLength(src);
    after += Buffer.byteLength(code);
  }
  console.log(`${files.length} modules compiled to public/app/dist: ${(before / 1024).toFixed(0)} KB of JSX → ${(after / 1024).toFixed(0)} KB`);

  const bundle = await readFile(path.join(ROOT, 'public/_ds/involet-design-system-8d248931-c2e9-49d0-b437-b8acca6e310d/_ds_bundle.js'), 'utf8');
  if (!bundle.includes(LUCIDE_PATH)) {
    throw new Error('_ds_bundle.js does not ask for ' + LUCIDE_PATH + ': the installed lucide-static and the bundle disagree');
  }
  const to = path.join(ROOT, 'public', LUCIDE_PATH);
  await mkdir(to, { recursive: true });
  const icons = (await readdir(LUCIDE_SRC)).filter((f) => f.endsWith('.svg'));
  for (const f of icons) await copyFile(path.join(LUCIDE_SRC, f), path.join(to, f));
  console.log(`${icons.length} icons copied to public${LUCIDE_PATH}`);

  const runtime = await readFile(path.join(ROOT, 'public/support.js'), 'utf8');
  await mkdir(path.join(APP, 'vendor'), { recursive: true });
  for (const [name, from] of Object.entries(VENDOR)) {
    const m = new RegExp('"/app/vendor/' + name.replace(/\./g, '\\.') + '";\\s*var \\w+ = "(sha384-[^"]+)"').exec(runtime);
    if (!m) throw new Error('support.js does not load /app/vendor/' + name);
    const bytes = await readFile(from);
    const sri = 'sha384-' + createHash('sha384').update(bytes).digest('base64');
    if (sri !== m[1]) throw new Error(name + ' in node_modules does not match the integrity support.js pins');
    await writeFile(path.join(APP, 'vendor', name), bytes);
  }
  for (const name of Object.keys(LIBS)) await copyFile(await libFile(name), path.join(APP, 'vendor', name));
  console.log(`${Object.keys(VENDOR).length + Object.keys(LIBS).length} vendor files copied to public/app/vendor`);
  await writeFile(path.join(DIST, SENTRY_FILE), await sentryBundle());
  console.log(SENTRY_FILE + (process.env.SENTRY_DSN_BROWSER ? ' (reporting to Sentry)' : ' (no SENTRY_DSN_BROWSER: off)'));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => { console.error(e); process.exit(1); });
}
