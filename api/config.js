/* GET /api/config — the desk's one question at boot: is there a backend, and
   where? Only public values. A 200 with configured:false is a SUPPORTED
   answer (an unconfigured deployment, a checkout with no environment): the
   desk then runs on local storage, as the prototype did, and the console
   stays silent. */
import { send, configured } from './_lib/convex.js';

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

export default function handler(req, res) {
  if (req.method === 'POST' && req.query && req.query.report === 'csp') return cspReport(req, res);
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
    /* The iPhone and Android apps (ios/, android/): Settings → Time tracking
       offers Connect a phone only once they can be installed. Set
       PHONE_APPS=on in the Production environment when they are. */
    phones: process.env.PHONE_APPS === 'on',
    /* Staging shares production's data on purpose; the desk draws a banner
       so nobody forgets which one they are in. */
    env: process.env.INVOLETS_ENV === 'staging' ? 'staging' : 'production',
  });
}
