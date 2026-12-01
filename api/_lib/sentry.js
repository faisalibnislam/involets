/* Sentry for the functions under /api: what failed on the server, sent to the
   Sentry project whose DSN is SENTRY_DSN_API (Vercel, Production). Without it
   nothing is set up and nothing is sent.

   What a report carries: the error, its stack, the function and the release.
   Never the person's IP address, cookies, the Authorization header or a body
   (sendDefaultPii is off, and beforeSend drops the request's headers, cookies,
   query and data besides); the account id is added only where a caller knows
   it. OpenTelemetry is not set up, so a cold start costs only the SDK itself.

   A function hands its response back before Vercel may freeze it, so `report`
   waits up to two seconds for the event to leave; the handlers return its
   promise, which keeps the function alive until then. */
import * as Sentry from '@sentry/node';
import { readFileSync } from 'node:fs';

const DSN = process.env.SENTRY_DSN_API || '';
let release = '';
try { release = 'involets@' + JSON.parse(readFileSync(new URL('../../version.json', import.meta.url), 'utf8')).version; } catch { /* no version file */ }

let started = false;
function start() {
  if (started || !DSN) return started;
  Sentry.init({
    dsn: DSN,
    release: release || undefined,
    environment: process.env.VERCEL_ENV || 'development',
    sendDefaultPii: false,
    skipOpenTelemetrySetup: true,
    tracesSampleRate: 0,
    /* errors only: no release-health session per function instance */
    integrations: (defaults) => defaults.filter((i) => i.name !== 'ProcessSession'),
    beforeSend(event) {
      if (event.request) event.request = { method: event.request.method, url: (event.request.url || '').split('?')[0] };
      if (event.user) event.user = event.user.id ? { id: event.user.id } : undefined;
      return event;
    },
  });
  started = true;
  return started;
}

/* An error the server did not expect. `where` names the function; `user` is
   an account id when the caller knows it. Resolves once the event has left
   (or two seconds have passed), never rejects. */
export async function report(error, where, user) {
  if (!start()) return;
  try {
    Sentry.withScope((scope) => {
      if (where) scope.setTag('function', where);
      if (user) scope.setUser({ id: String(user) });
      Sentry.captureException(error);
    });
    await Sentry.flush(2000);
  } catch { /* reporting must never break the answer */ }
}

/* A handler that reports what it throws, then throws it on to Vercel. */
export function withSentry(handler, where) {
  return async function sentryHandler(req, res) {
    try {
      return await handler(req, res);
    } catch (e) {
      await report(e, where || (req && req.url ? req.url.split('?')[0] : ''));
      throw e;
    }
  };
}
