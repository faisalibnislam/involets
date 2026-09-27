/* GET /api/config — the desk's one question at boot: is there a backend, and
   where? Only public values. A 200 with configured:false is a SUPPORTED
   answer (an unconfigured deployment, a checkout with no environment): the
   desk then runs on local storage, as the prototype did, and the console
   stays silent. */
import { send, configured } from './_lib/convex.js';

export default function handler(req, res) {
  /* Short, and revalidated: a cached answer is a cached DECISION about
     whether there is a backend at all. */
  res.setHeader('Cache-Control', 'no-cache, s-maxage=300, stale-while-revalidate=60');
  if (!configured()) return send(res, 200, { configured: false });
  return send(res, 200, {
    configured: true,
    convexUrl: process.env.CONVEX_URL,
    appUrl: process.env.APP_URL || '',
    mail: Boolean(process.env.RESEND_API_KEY),
    /* Staging shares production's data on purpose; the desk draws a banner
       so nobody forgets which one they are in. */
    env: process.env.INVOLETS_ENV === 'staging' ? 'staging' : 'production',
  });
}
