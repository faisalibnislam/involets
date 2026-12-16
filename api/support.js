/* POST /api/support { email, name?, subject, body, topic?, website? }
 *
 * The form on involets.com/support. It used to thank you with a made-up
 * ticket number and send nothing anywhere.
 *
 * Signed in (the page sends the desk's token), the ticket is opened as you,
 * exactly as the Support app on the desk would, so it shows up there. Signed
 * out, or with a token that has run out, it goes in through
 * support:openPublic (convex/support.ts), which keeps it apart from any
 * account and limits how many can be sent.
 *
 * `website` is a field people never see. A form that fills it in is a bot,
 * and is thanked and ignored. */
import crypto from 'node:crypto';
import { asCaller, asServer, send, body, fail } from './_lib/convex.js';
import { withSentry } from './_lib/sentry.js';

const clip = (s, n) => String(s || '').trim().slice(0, n);

async function handler(req, res) {
  if (req.method !== 'POST') return send(res, 405, { error: 'POST' });
  const b = body(req);
  if (b.website) return send(res, 200, { id: null });

  const subject = clip(b.subject, 200);
  const text = clip(b.body, 8000);
  const topic = clip(b.topic, 60);
  if (!text) return send(res, 400, { error: 'Tell us what happened and we\'ll take it from there.' });

  const me = asCaller(req);
  if (me) {
    try {
      const r = await me.mutation('support:open', {
        subject, body: text,
        context: { app: 'Support page' + (topic ? ' · ' + topic : ''), source: 'support page, signed in' },
      });
      return send(res, 200, { id: r.id, account: true });
    } catch (e) {
      /* An ended sign-in is not a reason to lose the message: fall through
         and file it from the address instead. Anything else is a real no. */
      const code = e && e.data && e.data.code;
      if (code !== 'signed-out' && code !== 'needs2fa') return fail(res, e);
    }
  }

  const server = asServer();
  if (!server) return send(res, 503, { error: 'Support is not set up on this deployment.' });

  /* Who is sending, as Vercel saw the connection: hashed, so the counter
     that limits it never stores an address. */
  const ip = String(req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || '').split(',')[0].trim();
  const origin = ip ? crypto.createHash('sha256').update('involets-support:' + ip).digest('hex').slice(0, 24) : undefined;

  try {
    const r = await server.mutation('support:openPublic', {
      email: clip(b.email, 200), name: clip(b.name, 120), subject, body: text, topic, ...(origin ? { origin } : {}),
    });
    return send(res, 200, { id: r.id, account: false });
  } catch (e) {
    const code = e && e.data && e.data.code;
    if (code === 'rate') return send(res, 429, { error: e.data.message });
    return fail(res, e);
  }
}

export default withSentry(handler, '/api/support');
