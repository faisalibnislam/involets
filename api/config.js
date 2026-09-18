/* What the browser is allowed to know.

   The desk is static files, so there is no build step to bake a key into —
   and that is worth keeping, because it is what lets a DC still open straight
   off disk. Instead the page asks for its own configuration at boot, and this
   returns only the two public values. A 404 here is a meaningful answer:
   involets-backend.js reads it as "no backend", and the desk runs on local
   storage exactly as the prototype did. */

import { send } from './_lib/supabase.js';

export default function handler(req, res) {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_ANON_KEY;

  /* 200 with configured:false rather than a 5xx. A status code in the 500s
     is drawn in the browser console as a failed request, and CLAUDE.md asks
     that the console stay silent so a new warning means something you just
     did. An unconfigured deployment is a supported state, so it answers. */
  /* The browser must revalidate every time; the CDN may hold it. A browser
     that caches this answer caches the DECISION about whether there is a
     backend at all — so a page loaded while the environment was still being
     set would keep showing the local-storage desk for the life of the cache,
     long after the deployment was fixed. */
  res.setHeader('Cache-Control', 'no-cache, s-maxage=300, stale-while-revalidate=60');
  if (!url || !key) return send(res, 200, { configured: false });

  return send(res, 200, {
    configured: true,
    supabaseUrl: url,
    supabaseKey: key,
    appUrl: process.env.APP_URL || '',
    mail: Boolean(process.env.RESEND_API_KEY),
    /* Staging shares production's database. The desk says so, loudly, because
       the one thing worse than a shared database is not knowing you are in
       it — see the banner in involets-backend.js. */
    env: process.env.INVOLETS_ENV === 'staging' ? 'staging' : 'production',
  });
}
