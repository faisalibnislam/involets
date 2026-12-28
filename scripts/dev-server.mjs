/* The desk, locally, without the Vercel CLI.

   Serves public/ the way the platform does and runs api/*.js the way a Node
   function is invoked, so "open the DC in a browser and the console should be
   silent" can be checked here rather than on a deployment. It is a
   development aid — the real routing is vercel.json. */

import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compileJsx, LUCIDE_SRC, LUCIDE_PATH, VENDOR, LIBS, libFile, SENTRY_FILE, sentryBundle } from './build-app.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(ROOT, 'public');
const PORT = Number(process.env.PORT || 4321);
const API = path.join(ROOT, 'api');
/* This machine only. It used to answer on every interface, so anybody on the
   same network could reach a server that runs code from disk on request.
   Both loopbacks, because `localhost` may be either and CLAUDE.md tests on
   127.0.0.1 as well. HOST=0.0.0.0 opens it to a phone on the LAN, knowingly. */
const HOSTS = process.env.HOST ? [process.env.HOST] : ['127.0.0.1', '::1'];

/* THE LOCAL CONVEX DEPLOYMENT, when there is one. `npx convex dev` writes
   its URL to .env.local and keeps its admin key in .convex/local; the
   endpoints read CONVEX_URL and CONVEX_ADMIN_KEY, so they are lifted from
   there unless the environment already names a deployment. Nothing here is
   read in production — vercel.json routes there, and its environment is set
   on the project. */
async function localConvex() {
  if (process.env.CONVEX_URL) return;
  try {
    const env = await readFile(path.join(ROOT, '.env.local'), 'utf8');
    const url = /^CONVEX_URL=(.+)$/m.exec(env);
    if (url) process.env.CONVEX_URL = url[1].trim();
    const site = /^CONVEX_SITE_URL=(.+)$/m.exec(env);
    if (site && !process.env.CONVEX_SITE_URL) process.env.CONVEX_SITE_URL = site[1].trim();
    /* Continue with Google is on here (api/config.js): the dev deployment's
       Google client works for the app's test users. */
    if (!process.env.GOOGLE_SIGNIN) process.env.GOOGLE_SIGNIN = 'on';
    /* And so is Connect a phone, for the apps built in ios/ and android/. */
    if (!process.env.PHONE_APPS) process.env.PHONE_APPS = 'on';
  } catch { return; }
  try {
    const local = JSON.parse(await readFile(path.join(ROOT, '.convex/local/default/config.json'), 'utf8'));
    /* only for a deployment on this Mac: a key left behind by an old local
       backend, sent to the cloud dev deployment, failed every server-side
       call (sessions:register answered 500) */
    const isLocal = /^https?:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(process.env.CONVEX_URL || '');
    if (isLocal && local.adminKey && !process.env.CONVEX_ADMIN_KEY) process.env.CONVEX_ADMIN_KEY = local.adminKey;
  } catch { /* a cloud dev deployment: no local admin key */ }
}
await localConvex();

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.jsx': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png',
  /* vercel.json sets this in production. Without it here the manifest was
     served as octet-stream and the PWA would not install locally — the deploy
     and the dev server disagreeing about a file is the whole reason
     check-vercel-build.sh exists. */
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.ttf': 'font/ttf',
  '.woff2': 'font/woff2', '.ico': 'image/x-icon',
  /* robots.txt and sitemap.xml, which were octet-stream here for the same
     reason the manifest was: no entry. A sitemap served as a binary download
     is a sitemap a crawler is entitled to ignore. */
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8',
};

/* The shim is deliberately thin: res.status().setHeader().end() is the whole
   surface the endpoints in api/ actually use. */
function shim(res) {
  res.status = (code) => { res.statusCode = code; return res; };
  return res;
}

/* Returns the parse AND keeps the raw text on the request. A signed webhook
   is signed over the bytes that arrived, so an endpoint that re-serialises
   what it was handed can never verify one — and this server consumes the
   stream, so the endpoint cannot go back for them itself. */
async function body(req) {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  if (!chunks.length) { req.rawBody = ''; return {}; }
  req.rawBody = Buffer.concat(chunks).toString('utf8');
  try { return JSON.parse(req.rawBody); } catch { return {}; }
}

/* The Content Security Policy every page gets in production (vercel.json),
   so what it would block shows here too. Its Convex addresses are
   production's; the local deployment's are added. Read per request, so an
   edit to vercel.json is the next page's policy. */
async function pageHeaders(route) {
  try {
    const rules = JSON.parse(await readFile(path.join(ROOT, 'vercel.json'), 'utf8')).headers;
    const all = rules.find((h) => h.source === '/(.*)').headers;
    /* and the ones a page has of its own, such as never being framed */
    const own = Object.fromEntries((rules.find((h) => h.source === route) || { headers: [] }).headers.map((h) => [h.key, h.value]));
    const csp = all.find((h) => h.key === 'Content-Security-Policy-Report-Only');
    if (!csp) return {};
    let value = csp.value;
    if (process.env.CONVEX_URL) {
      const cloud = new URL(process.env.CONVEX_URL);
      const extra = [cloud.origin, (cloud.protocol === 'https:' ? 'wss://' : 'ws://') + cloud.host, process.env.CONVEX_SITE_URL || ''].join(' ');
      value = value.replace('connect-src ', 'connect-src ' + extra + ' ');
    }
    return { 'Content-Security-Policy-Report-Only': value, ...own };
  } catch { return {}; }
}

const handle = async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  let pathname;
  /* A malformed escape threw here, outside any try, and took the server down. */
  try { pathname = decodeURIComponent(url.pathname); } catch { res.writeHead(400).end('Bad request'); return; }

  /* Web Analytics is the platform's, not this server's: the script is served
     from /_vercel and posts back to it. Locally there is nothing behind that
     path, so every page load printed a 404 into the console CLAUDE.md asks to
     keep silent. Accept and drop it — a development server counting nothing is
     the right amount of counting. */
  if (pathname.startsWith('/_vercel/insights/')) { res.writeHead(204).end(); return; }

  /* Continue with Google comes back through here, as it comes back through
     www.involets.com in production (vercel.json): the deployment's own
     /api/auth/*, passed on untouched, redirects and cookies included. The dev
     deployment's CUSTOM_AUTH_SITE_URL is http://localhost:4321.
     The public API (/api/v1/*, convex/publicApi.ts) and connecting an app
     (convex/oauth.ts) go the same way. */
  if (/^(\/api\/(auth|v1)\/|\/oauth\/(register|token|revoke)$|\/\.well-known\/oauth-authorization-server$)/.test(pathname) && process.env.CONVEX_SITE_URL) {
    try {
      const upstream = await fetch(process.env.CONVEX_SITE_URL + req.url, {
        method: req.method,
        headers: Object.fromEntries(Object.entries(req.headers).filter(([k]) => !['host', 'connection', 'accept-encoding'].includes(k))),
        body: req.method === 'GET' || req.method === 'HEAD' ? undefined : (await body(req), req.rawBody),
        redirect: 'manual',
      });
      const headers = {};
      upstream.headers.forEach((v, k) => { if (k !== 'set-cookie' && k !== 'content-encoding' && k !== 'content-length') headers[k] = v; });
      const cookies = upstream.headers.getSetCookie ? upstream.headers.getSetCookie() : [];
      if (cookies.length) headers['set-cookie'] = cookies;
      res.writeHead(upstream.status, headers);
      res.end(Buffer.from(await upstream.arrayBuffer()));
    } catch (e) {
      res.writeHead(502, { 'content-type': 'text/plain' }).end(String(e.message));
    }
    return;
  }

  /* vercel.json's rewrite: the CSP reports go to the config endpoint */
  if (pathname === '/api/csp-report') { pathname = '/api/config'; url.searchParams.set('report', 'csp'); }
  /* and Apple's sign-in page comes back to it too */
  if (pathname === '/api/apple/return') { pathname = '/api/config'; url.searchParams.set('apple', 'return'); }

  if (pathname.startsWith('/api/')) {
    /* Endpoints are names, never paths. The path was decoded first and
       joined after, so /api/..%2f..%2fanything imported, and ran, any .js
       file on the disk. Vercel does not route _-prefixed files either. */
    if (!/^\/api(\/[A-Za-z0-9-][\w-]*)+\/?$/.test(pathname)) {
      res.writeHead(404, { 'content-type': 'application/json' }).end(JSON.stringify({ error: 'No such endpoint' }));
      return;
    }
    const file = path.join(ROOT, `${pathname.replace(/\/$/, '')}.js`);
    if (!file.startsWith(API + path.sep)) { res.writeHead(403).end('No'); return; }
    try {
      await stat(file);
      const mod = await import(`${pathToFileURL(file).href}?t=${Date.now()}`);
      req.body = req.method === 'POST' ? await body(req) : {};
      /* Vercel hands every function req.query; without it here, ?team=,
         ?week= and DELETE ?id= were quietly ignored on this machine. */
      req.query = Object.fromEntries(url.searchParams);
      await mod.default(req, shim(res));
    } catch (e) {
      res.writeHead(e.code === 'ENOENT' ? 404 : 500, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: e.code === 'ENOENT' ? 'No such endpoint' : String(e.message) }));
    }
    return;
  }

  // cleanUrls, as vercel.json asks for
  /* / is the marketing site and /app the desk (app.html), which cleanUrls
     reaches by the rule below even though public/app/ is also a folder. */
  if (pathname.endsWith('/') && pathname !== '/') pathname = pathname.slice(0, -1);
  if (pathname === '/') pathname = '/index.html';
  if (pathname === '/console') pathname = '/admin.html';
  if (!path.extname(pathname)) pathname += '.html';

  /* The desk's compiled modules (scripts/build-app.mjs), compiled here on
     request from the .jsx beside them, unminified, so a local edit is what the
     next new tab runs and a stale dist/ left by a build can never shadow it. */
  /* Sentry, bundled on request as the build does (off without SENTRY_DSN_BROWSER) */
  if (pathname === '/app/dist/' + SENTRY_FILE) {
    res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' });
    res.end(await sentryBundle({ minify: false }));
    return;
  }
  const dist = /^\/app\/dist\/([\w.-]+)\.js$/.exec(pathname);
  if (dist) {
    try {
      const name = dist[1] + '.jsx';
      const src = await readFile(path.join(PUBLIC, 'app', name), 'utf8');
      res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store' });
      res.end(await compileJsx(src, name, { minify: false }));
    } catch (e) {
      res.writeHead(e.code === 'ENOENT' ? 404 : 500, { 'content-type': 'text/plain' });
      res.end(e.code === 'ENOENT' ? 'Not found' : String(e.message));
    }
    return;
  }

  /* React and the design system's icons, from node_modules, as build-app.mjs
     copies them. */
  const vendor = /^\/app\/vendor\/([\w.-]+)$/.exec(pathname);
  if (vendor && (VENDOR[vendor[1]] || LIBS[vendor[1]])) {
    res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8' });
    res.end(await readFile(VENDOR[vendor[1]] || await libFile(vendor[1])));
    return;
  }
  if (pathname.startsWith(LUCIDE_PATH) && /^[\w-]+\.svg$/.test(pathname.slice(LUCIDE_PATH.length))) {
    try {
      const data = await readFile(path.join(LUCIDE_SRC, pathname.slice(LUCIDE_PATH.length)));
      res.writeHead(200, { 'content-type': 'image/svg+xml' });
      res.end(data);
    } catch (e) {
      res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    }
    return;
  }

  const file = path.join(PUBLIC, pathname);
  if (!file.startsWith(PUBLIC + path.sep)) { res.writeHead(403).end('No'); return; }

  try {
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', ...(file.endsWith('.html') ? await pageHeaders(pathname.replace(/\.html$/, '')) : {}) });
    res.end(data);
  } catch {
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('Not found');
  }
};

HOSTS.forEach((host, i) => {
  const server = http.createServer(handle);
  /* a machine without IPv6 still serves on 127.0.0.1 */
  server.on('error', (e) => { if (i === 0 || e.code !== 'EADDRNOTAVAIL') throw e; });
  server.listen(PORT, host, () => { if (i === 0) console.log(`Involets on http://localhost:${PORT}`); });
});
