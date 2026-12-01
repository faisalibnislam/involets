/* Sentry in the browser: the desk (/app), the console and the marketing site.
 *
 * build-app.mjs bundles this with @sentry/browser into
 * public/app/vendor/sentry-browser-<version>.js (the dev server makes the same
 * file on request), with SENTRY_DSN_BROWSER, the release and the environment
 * written in as `__IV_DSN__`, `__IV_RELEASE__` and `__IV_ENV__`. Without a DSN
 * the SDK is left out and the file only defines window.IVSentry, whose calls
 * do nothing.
 *
 * What a report carries: the error, its stack, the page's path (never its query
 * or hash, which can hold a sign-in code), the browser, the release and, once
 * someone is signed in, their account id (IVSentry.user). Never an email, a
 * name, an IP address, cookies, what was typed, a fetch's body or a session
 * replay; console and click breadcrumbs are off, fetch breadcrumbs keep only
 * the method, the path and the status, and there are no session pings. */
import * as Sentry from '@sentry/browser';

const bare = (u) => { try { const x = new URL(u, location.href); return x.origin + x.pathname; } catch { return String(u || '').split(/[?#]/)[0]; } };

/* a constant: with no DSN esbuild drops the SDK, and the file is a few lines */
if (__IV_DSN__) {
  Sentry.init({
    dsn: __IV_DSN__,
    release: __IV_RELEASE__ || undefined,
    environment: __IV_ENV__ || 'production',
    sendDefaultPii: false,
    tracesSampleRate: 0,
    integrations: (defaults) => defaults
      /* no release-health sessions: each asks Sentry to record the sender's IP */
      .filter((i) => i.name !== 'Breadcrumbs' && i.name !== 'BrowserSession')
      .concat(Sentry.breadcrumbsIntegration({ console: false, dom: false, fetch: true, xhr: true, history: true, sentry: false })),
    /* the desk's own scripts and Involets' pages only, not extensions' or
       other sites' errors that land in window.onerror */
    allowUrls: [/https?:\/\/(www\.)?involets\.com/, /https?:\/\/(localhost|127\.0\.0\.1):4321/],
    beforeBreadcrumb(b) {
      if (b.data && b.data.url) b.data = { method: b.data.method, url: bare(b.data.url), status_code: b.data.status_code };
      if (b.category === 'navigation' && b.data) b.data = { from: bare(b.data.from), to: bare(b.data.to) };
      return b;
    },
    beforeSend(event) {
      if (event.request) event.request = { url: bare(event.request.url) };
      if (event.user) event.user = event.user.id ? { id: event.user.id } : undefined;
      return event;
    },
  });
  window.IVSentry = {
    /* the signed-in account's opaque id, or null on signing out */
    user(id) { Sentry.setUser(id ? { id: String(id) } : null); },
    /* an error a screen caught and handled, but that should not have happened */
    report(error, where) {
      Sentry.withScope((scope) => { if (where) scope.setTag('where', String(where)); Sentry.captureException(error); });
    },
    on: true,
  };
} else {
  window.IVSentry = { user() {}, report() {}, on: false };
}
