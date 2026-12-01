/* GET /api/config — the desk's one question at boot: is there a backend, and
   where? Only public values. A 200 with configured:false is a SUPPORTED
   answer (an unconfigured deployment, a checkout with no environment): the
   desk then runs on local storage, as the prototype did, and the console
   stays silent. */
import { send, configured } from './_lib/convex.js';
import { withSentry } from './_lib/sentry.js';

/* POST /api/csp-report (vercel.json rewrites it here, so it costs no
   function of its own): what the browser says the Content-Security-Policy-
   Report-Only header would have blocked. One trimmed line per report in the
   runtime log, never the page's query string, so the policy can be made to
   enforce once a week of these is clean. */
function cspReport(req, res) {
  let raw = req.body;
  if (Buffer.isBuffer(raw)) raw = raw.toString('utf8');
  if (typeof raw === 'string') { try { raw = JSON.parse(raw.slice(0, 20000)); } catch (e) { raw = null; } }
  const r = (raw && (raw['csp-report'] || raw)) || {};
  const trim = (u) => String(u || '').split(/[?#]/)[0].slice(0, 200);
  console.log('[csp] ' + JSON.stringify({
    page: trim(r['document-uri']),
    directive: String(r['violated-directive'] || r['effective-directive'] || '').slice(0, 60),
    blocked: trim(r['blocked-uri']),
    source: trim(r['source-file']),
    line: r['line-number'] || undefined,
  }));
  res.status(204).end();
}

/* POST /api/apple/return (vercel.json rewrites it here, so it costs no
   function of its own): where Apple's sign-in page sends people back, for
   the desk and for the Mac app (November 2026). Apple posts the form here
   (response_mode=form_post): an identity token, a one-time code, the state
   the page was opened with and, on the first sign-in only, the name. Nothing
   is signed in here. The answer goes on, unchanged, to whoever opened the
   page, named by the first letter of the state:
     d  the desk:              /app#apple:…
     l  the desk on this Mac:  http://localhost:4321/app#apple:… (dev server)
     m  the Mac app:           involets://apple?…
   and that client signs in with it (auth:signIn, provider "apple"), giving
   the nonce only it knows; Apple signed that nonce's hash into the token,
   so a token that went astray cannot be spent by anybody else. The address
   is fixed per letter, so this cannot send anybody anywhere else. */
const APPLE_BACK = { d: '/app#apple:', l: 'http://localhost:4321/app#apple:', m: 'involets://apple?' };

function appleForm(req) {
  let b = req.body;
  if (Buffer.isBuffer(b)) b = b.toString('utf8');
  if (typeof b === 'string') return Object.fromEntries(new URLSearchParams(b));
  if (b && typeof b === 'object' && Object.keys(b).length) return b;
  /* the dev server keeps the raw text of a body that is not JSON */
  if (typeof req.rawBody === 'string') return Object.fromEntries(new URLSearchParams(req.rawBody));
  return {};
}

function appleReturn(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const f = appleForm(req);
  const state = String(f.state || '');
  const back = /^[dlm]\.[A-Za-z0-9_-]{16,128}$/.test(state) ? APPLE_BACK[state[0]] : null;
  if (!back) { res.statusCode = 303; res.setHeader('Location', '/app'); return res.end(); }
  const out = new URLSearchParams({ s: state });
  if (f.error) out.set('e', String(f.error).slice(0, 80));
  else {
    if (f.id_token) out.set('t', String(f.id_token).slice(0, 8000));
    if (f.code) out.set('c', String(f.code).slice(0, 2000));
    /* {"name":{"firstName":…,"lastName":…},"email":…}, the first time only */
    try {
      const n = JSON.parse(String(f.user || '{}')).name || {};
      const name = [n.firstName, n.lastName].filter(Boolean).join(' ').trim().slice(0, 80);
      if (name) out.set('n', name);
    } catch (e) { /* no name, then */ }
  }
  res.statusCode = 303;
  res.setHeader('Location', back + out.toString());
  return res.end();
}

function handler(req, res) {
  if (req.method === 'POST' && req.query && req.query.report === 'csp') return cspReport(req, res);
  if (req.query && req.query.apple === 'return') {
    if (req.method !== 'POST') { res.statusCode = 303; res.setHeader('Location', '/app'); return res.end(); }
    return appleReturn(req, res);
  }
  /* Short, and revalidated: a cached answer is a cached DECISION about
     whether there is a backend at all. */
  res.setHeader('Cache-Control', 'no-cache, s-maxage=300, stale-while-revalidate=60');
  if (!configured()) return send(res, 200, { configured: false });
  return send(res, 200, {
    configured: true,
    convexUrl: process.env.CONVEX_URL,
    appUrl: process.env.APP_URL || '',
    mail: Boolean(process.env.RESEND_API_KEY),
    /* Continue with Google on the sign-in card. Off until Google has
       verified the app: before that only its test users get past Google's
       screen, and everybody else would meet "Access blocked". Set
       GOOGLE_SIGNIN=on in the Production environment and redeploy. */
    google: process.env.GOOGLE_SIGNIN === 'on',
    /* Continue with Apple on the sign-in card, through Apple's own page
       (Services ID app.involets.web, back through /api/apple/return). On
       unless APPLE_SIGNIN=off. */
    apple: process.env.APPLE_SIGNIN !== 'off',
    /* The iPhone and Android apps (ios/, android/): Settings → Time tracking
       offers Connect a phone only once they can be installed. Set
       PHONE_APPS=on in the Production environment when they are. */
    phones: process.env.PHONE_APPS === 'on',
    /* Staging shares production's data on purpose; the desk draws a banner
       so nobody forgets which one they are in. */
    env: process.env.INVOLETS_ENV === 'staging' ? 'staging' : 'production',
  });
}

export default withSentry(handler, '/api/config');
