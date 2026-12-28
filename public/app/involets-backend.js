/* window.IVDB — the desk, with a server behind it.

   Everything above this file is unchanged. The seventeen modules still read
   window.IV, window.IVACC, window.IVMAIL and window.IVSUP exactly as they did
   when all four lived in local storage; what changed is who answers. This
   file waits for those namespaces, then fills the same members IN PLACE —
   the convention the rest of the project already runs on (see CLAUDE.md,
   "Every shared namespace is pre-created and then filled IN PLACE") — so no
   screen has to know there is a database.

   THE SERVER IS CONVEX (convex/). It was Supabase until the move of
   September 2026, and the shape of this file changed with it in one way that
   matters: the desk no longer pulls. `desk:load` is a LIVE query — Convex
   sends a new answer whenever anything it read changes, from any device —
   and a save sends only the rows that changed. The pull-on-focus, the
   whole-state push and the prune that the Supabase version needed, and most
   of the sync bugs that lived between them, are gone.

   THE OFF SWITCH IS THE POINT. If /api/config does not answer — opening the
   DC off disk, a checkout with no environment, a function that is down — this
   file installs nothing at all and the desk runs on local storage exactly as
   the prototype did. "Open the DC in a browser, the console should be silent"
   has to stay true, so a missing backend is a supported state, not an error.

   Load order: after data.9.js, involets-accounts.js and
   involets-support-store.js, because it replaces members those files create. */

window.IVDB = window.IVDB || {};

(function () {
  /* The host can evaluate a helmet script more than once in a session — the
     same hazard data.9.js guards against. Set on the first synchronous pass. */
  if (window.IVDB.__loaded) return;
  window.IVDB.__loaded = true;

  var CDN = '/app/vendor/convex-1.52.0.browser.bundle.js';
  var DATA_KEY = 'involet.data.v4';
  /* The sign-in: Convex Auth's access and refresh tokens. Versioned like
     every other key (CLAUDE.md). */
  var AUTH_KEY = 'involet.auth.v1';
  /* Continue with Google: the verifier Convex Auth hands out when the trip to
     Google starts, kept for this tab until Google sends it back with a code. */
  var OAUTH_KEY = 'involet.oauth.v1';
  /* Continue with Apple: the state and nonce this tab made when it opened
     Apple's page, kept until /api/apple/return sends it back (#apple:…). */
  var APPLE_KEY = 'involet.apple.v1';
  var APPLE_WEB = 'app.involets.web';
  var APPLE_RETURN = 'https://www.involets.com/api/apple/return';

  var cfg = null;
  var client = null;      // ConvexClient: live queries, mutations, actions
  var authHttp = null;    // ConvexHttpClient with no token, for signing in
  var tokens = null;      // { token, refreshToken }
  var session = null;     // { token, user: { id, email }, sessionId }
  var me = null;          // the profile, in the shape the screens know
  var subs = [];
  var rev = 0;

  function bump() {
    rev += 1;
    subs.slice().forEach(function (fn) { try { fn(rev); } catch (e) {} });
  }

  function script(src) {
    return new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = src; s.async = true;
      s.onload = ok;
      s.onerror = function () { no(new Error('could not load ' + src)); };
      document.head.appendChild(s);
    });
  }

  /* A Convex error's own words, or the fallback. Errors the functions throw
     on purpose are ConvexErrors and carry `data`; anything else reaches a
     production deployment as a bare "Server Error", deliberately — which is
     also what stops sign-in from saying which addresses have accounts. */
  function said(e, fallback) {
    var d = e && e.data;
    if (typeof d === 'string') return d;
    if (d && d.message) return d.message;
    return fallback;
  }
  function codeOf(e) { return (e && e.data && e.data.code) || null; }

  /* ------------------------------------------------ this device, and its sign-in ---
   *
   * Every sign-in is recorded beside Convex Auth's own session by
   * /api/session: which device, and the city and country the edge read. That
   * is what "Where you are signed in" lists, and what decides whether this
   * sign-in has to give a code (convex/sessions.ts, the rule of 0029).
   *
   * The device id is random and kept by this browser. It names the device so
   * a code passed here is remembered for thirty days; it proves nothing on its
   * own — the session and the country do that on the server. */
  var DEVICE_KEY = 'involet.device.v1';
  function deviceId() {
    try {
      var id = window.localStorage.getItem(DEVICE_KEY);
      if (!id) {
        id = (window.crypto && window.crypto.randomUUID) ? window.crypto.randomUUID()
          : String(Date.now()) + Math.random().toString(36).slice(2);
        window.localStorage.setItem(DEVICE_KEY, id);
      }
      return id;
    } catch (e) { return null; }
  }
  /* "Chrome on macOS", the way a person names their own machine. */
  function deviceLabel() {
    var ua = navigator.userAgent || '';
    var touch = (navigator.maxTouchPoints || 0) > 1;
    var os = /iPad/.test(ua) || (/Macintosh/.test(ua) && touch) ? 'iPadOS'
      : /iPhone|iPod/.test(ua) ? 'iOS'
      : /Android/.test(ua) ? 'Android'
      : /Mac OS X|Macintosh/.test(ua) ? 'macOS'
      : /Windows/.test(ua) ? 'Windows'
      : /CrOS/.test(ua) ? 'ChromeOS'
      : /Linux/.test(ua) ? 'Linux' : 'a computer';
    var browser = /Edg\//.test(ua) ? 'Edge'
      : /OPR\//.test(ua) ? 'Opera'
      : /Firefox\//.test(ua) ? 'Firefox'
      : /Chrome\//.test(ua) ? 'Chrome'
      : /Safari\//.test(ua) ? 'Safari' : 'A browser';
    var kind = os === 'iPadOS' ? 'tablet'
      : (os === 'iOS' || (os === 'Android' && /Mobile/.test(ua))) ? 'phone'
      : os === 'Android' ? 'tablet' : 'desktop';
    return { label: browser + ' on ' + os, kind: kind };
  }

  /* ------------------------------------------------------------ tokens --- */

  function readTokens() {
    try {
      var t = JSON.parse(window.localStorage.getItem(AUTH_KEY) || 'null');
      return t && t.token && t.refreshToken ? t : null;
    } catch (e) { return null; }
  }
  function writeTokens(t) {
    tokens = t;
    try {
      if (t) window.localStorage.setItem(AUTH_KEY, JSON.stringify(t));
      else window.localStorage.removeItem(AUTH_KEY);
    } catch (e) { /* storage blocked: this tab stays signed in, the next does not */ }
  }
  function expOf(jwt) {
    try {
      var part = String(jwt).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      while (part.length % 4) part += '=';
      return (JSON.parse(atob(part)).exp || 0) * 1000;
    } catch (e) { return 0; }
  }

  /* SPENDING A REFRESH TOKEN IS DESTRUCTIVE. Convex Auth rotates it on use,
     so two tabs refreshing with the same one race, and a reuse outside its
     short grace window ends the whole sign-in. One renewal at a time, then:
     in this tab (the shared promise), and across tabs (a Web Lock, with the
     stored token re-read inside it — another tab may have just renewed). */
  var renewing = null;
  function renew() {
    if (renewing) return renewing;
    var run = async function () {
      var stored = readTokens();
      if (stored && (!tokens || stored.refreshToken !== tokens.refreshToken)
          && expOf(stored.token) - Date.now() > 60000) {
        tokens = stored;
        return stored.token;
      }
      var rt = (stored || tokens || {}).refreshToken;
      if (!rt) return null;
      try {
        var r = await authHttp.action('auth:signIn', { refreshToken: rt });
        if (r && r.tokens) { writeTokens(r.tokens); return r.tokens.token; }
        /* Refused: the sign-in has ended (signed out elsewhere, or ended
           from Settings on another device). */
        writeTokens(null);
        return null;
      } catch (e) {
        /* No network. Not an ending: keep the token while it is still good,
           and the next request tries again. */
        return tokens && expOf(tokens.token) > Date.now() ? tokens.token : null;
      }
    };
    renewing = (navigator.locks && navigator.locks.request
      ? navigator.locks.request('involet-auth-renew', run)
      : run());
    var done = function () { renewing = null; };
    renewing.then(done, done);
    return renewing;
  }

  async function fetchToken(opts) {
    if (!tokens) tokens = readTokens();
    if (!tokens) return null;
    var fresh = expOf(tokens.token) - Date.now() > 60000;
    if (fresh && !(opts && opts.forceRefreshToken)) return tokens.token;
    return renew();
  }

  /* The token the server just refused, or nothing to send: this sign-in is
     over, wherever it was ended. */
  function onAuthChange(ok) {
    if (ok || !session) return;
    signedOutHere();
    bump();
  }

  /* Tell the server about this sign-in and learn whether it needs a code.
     Null when the server could not be asked — every function refuses an
     untrusted session anyway, so failing open here costs nothing. */
  async function registerSession() {
    var tok = await fetchToken();
    if (!tok) return null;
    var d = deviceLabel();
    try {
      var r = await fetch('/api/session?action=register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
        body: JSON.stringify({ device: deviceId(), label: d.label, kind: d.kind }),
      });
      if (!r.ok) return null;
      return await r.json();
    } catch (e) { return null; }
  }

  /* Which desk Apple's page goes back to (api/config.js, APPLE_BACK). */
  function appleTarget() {
    var o = window.location.origin;
    if (o === 'https://www.involets.com') return 'd';
    if (o === 'http://localhost:4321') return 'l';
    return '';
  }

  /* ------------------------------------------------------------- boot --- */

  var ready = (async function boot() {
    /* Off disk there is nothing to ask, and asking would print a failed
       request into the console the project keeps silent. */
    if (location.protocol === 'file:') return false;

    try {
      var r = await fetch('/api/config', { headers: { accept: 'application/json' } });
      if (!r.ok) return false;
      cfg = await r.json();
      if (!cfg || !cfg.configured || !cfg.convexUrl) return false;
    } catch (e) {
      return false;
    }

    try {
      if (!window.convex) await script(CDN);
      client = new window.convex.ConvexClient(cfg.convexUrl);
      authHttp = new window.convex.ConvexHttpClient(cfg.convexUrl);
    } catch (e) {
      return false;
    }

    tokens = readTokens();

    /* Back from Google (auth.google below): Convex Auth sends the browser to
       /app?code=…, and the code is spent with the verifier this tab kept
       before the desk draws anything, so the sign-in card never shows. The
       code leaves the address bar either way. */
    try {
      var back = new URLSearchParams(window.location.search).get('code');
      var verifier = back ? window.sessionStorage.getItem(OAUTH_KEY) : null;
      if (back && verifier) {
        window.sessionStorage.removeItem(OAUTH_KEY);
        var clean = new URLSearchParams(window.location.search);
        clean.delete('code');
        window.history.replaceState(null, '', window.location.pathname + (clean.toString() ? '?' + clean : '') + window.location.hash);
        try {
          var g = await authHttp.action('auth:signIn', { params: { code: back }, verifier: verifier });
          if (g && g.tokens) { writeTokens(g.tokens); tokens = g.tokens; }
          else window.IVDB.googleError = 'Signing in with Google did not finish. Try again.';
        } catch (e) {
          window.IVDB.googleError = said(e, 'Signing in with Google did not work. Try again.');
        }
      }
    } catch (e) { /* no storage or no history: the card is shown as usual */ }

    /* Back from Apple (auth.apple below): Apple's page posted to
       /api/apple/return, which sent the browser here as /app#apple:… with
       the identity token, the state this tab made and, the first time, the
       name. The token is spent with the nonce this tab kept, before the desk
       draws anything; it leaves the address bar either way. Errors share the
       spot under the buttons with Google's. */
    try {
      var hash = window.location.hash || '';
      if (hash.indexOf('#apple:') === 0) {
        var ap = new URLSearchParams(hash.slice(7));
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        var kept = null;
        try { kept = JSON.parse(window.sessionStorage.getItem(APPLE_KEY) || 'null'); } catch (e) { kept = null; }
        try { window.sessionStorage.removeItem(APPLE_KEY); } catch (e) { /* nothing kept */ }
        if (ap.get('e')) {
          if (ap.get('e') !== 'user_cancelled_authorize') window.IVDB.googleError = 'Signing in with Apple did not finish. Try again.';
        } else if (!kept || !kept.nonce || kept.state !== ap.get('s') || !ap.get('t')) {
          window.IVDB.googleError = 'Signing in with Apple did not finish. Try again.';
        } else {
          var aparams = { identityToken: ap.get('t'), nonce: kept.nonce };
          if (ap.get('c')) aparams.authorizationCode = ap.get('c');
          if (ap.get('n')) aparams.name = ap.get('n');
          try {
            var a = await authHttp.action('auth:signIn', { provider: 'apple', params: aparams });
            if (a && a.tokens) { writeTokens(a.tokens); tokens = a.tokens; }
            else window.IVDB.googleError = 'Signing in with Apple did not finish. Try again.';
          } catch (e) {
            window.IVDB.googleError = said(e, 'Signing in with Apple did not work. Try again.');
          }
        }
      }
    } catch (e) { /* no storage or no history: the card is shown as usual */ }

    /* Signed out, there is no account to wait for. */
    if (!tokens) window.IVDB.hydrated = true;

    /* Coming back from /confirm with a reset code already typed there. */
    try {
      if (/(^|#)reset\b/.test(window.location.hash || '')) window.IVDB.recovering = true;
    } catch (e) { /* no location */ }

    if (cfg.env === 'staging') banner();

    install();
    if (tokens) {
      client.setAuth(fetchToken, onAuthChange);
      await adopt();
    }

    window.IVDB.online = true;
    /* "Active now" in Settings is only true if the desk says so now and
       then: every ten minutes, while the tab is open and signed in. */
    setInterval(function () {
      if (session && !window.IVDB.needs2fa && document.visibilityState !== 'hidden') registerSession();
    }, 10 * 60 * 1000);
    bump();
    return true;
  })().then(function (online) {
    /* Every false above means one thing: there is no backend, so nothing will
       ever arrive and the desk must not wait for it. */
    if (!online) window.IVDB.hydrated = true;
    return online;
  });

  /* The profile in the shape the screens and the console always read. */
  function profileOf(u) {
    return {
      id: u.id, email: u.email, name: u.name || '', role: u.role || 'user',
      avatar: u.avatar || null, avatar_photo: u.avatarPhoto || null,
      twofa_on: !!u.twofaOn, twofa_since: u.twofaSince || null, twofa_reset_at: u.twofaResetAt || null,
      onboarded_at: u.onboardedAt || null, sections: u.sections || null, root_owner: !!u.rootOwner,
      email_confirmed_at: u.emailConfirmedAt || null,
      plan: u.plan || { plan: 'personal' },
      last_space: u.lastSpace,
      has_password: u.hasPassword !== false, google: !!u.google,
    };
  }

  function publishIdentity() {
    /* avatar: the picture is the ACCOUNT's, not the browser's. The toolbar
       extension and the Mac panel read it from the profile, so the desk has
       to as well or the three show three different faces. */
    window.IV_SESSION = me ? {
      name: me.name || '', email: me.email, avatar: me.avatar || '', avatarPhoto: me.avatar_photo || '',
      staff: isStaffRole(me.role), role: me.role, sections: me.sections || null, rootOwner: !!me.root_owner,
      plan: (me.plan && me.plan.plan) || 'personal',
    } : null;
  }

  /* The signed-in identity the desk reads is window.IV_SESSION ({name, email}).
     It is written here so the auth window, the console and the Support app all
     agree on who is at the desk. */
  async function adopt() {
    var u = null;
    try { u = await client.query('users:me', {}); } catch (e) { u = null; }

    /* No account behind a stored sign-in: it was ended, or the account is
       gone. Opening an empty desk that silently fails every write is worse
       than asking to sign in. */
    if (!u) {
      signedOutHere();
      window.IVDB.hydrated = true;
      bump();
      return null;
    }

    me = profileOf(u);
    session = { token: tokens && tokens.token, user: { id: u.id, email: u.email }, sessionId: u.sessionId };
    /* error reports carry the account's opaque id, never the email or name */
    if (window.IVSentry) window.IVSentry.user(u.id);
    publishIdentity();

    /* THE SECOND STEP, WHEN THIS SIGN-IN LOOKS UNUSUAL. The server decides
       (a device not verified in 30 days, or a country not seen in 90, on an
       account with 2FA on); the desk does not load the account's work until
       it is answered, and every function would refuse it anyway. */
    var gate = await registerSession();
    window.IVDB.needs2fa = gate && gate.needs2fa ? { reason: gate.reason, place: gate.place } : null;
    /* No answer from /api/session (a deployment without the key it needs, a
       dropped request) is no licence to open the desk: every function still
       refuses an untrusted session, and the desk would sit empty. Whether
       this session is trusted is also on the profile, so ask that instead. */
    if (!gate && u.trusted === false) window.IVDB.needs2fa = { reason: 'new device', place: null };
    if (window.IVDB.needs2fa) {
      window.IVDB.hydrated = true;
      bump();
      return me;
    }
    /* The space the account was last in, from any device, wins over this
       browser's memory of it (null: the account has never switched). */
    if (u.lastSpace !== null && u.lastSpace !== undefined && !deskSub) {
      space = String(u.lastSpace || '');
      try { if (space) localStorage.setItem(SPACE_KEY, space); else localStorage.removeItem(SPACE_KEY); } catch (e) { /* private mode */ }
    }
    await startSync();
    return me;
  }

  /* Forget this sign-in in this browser. Not the server's sign-out — that
     is IVDB.auth.signOut — only the local half, for a sign-in that has
     already ended. */
  function signedOutHere() {
    stopSync();
    writeTokens(null);
    session = null; me = null;
    window.IV_SESSION = null;
    if (window.IVSentry) window.IVSentry.user(null);
    window.IVDB.needs2fa = null;
    window.IVDB.recovering = false;
    if (client) client.setAuth(function () { return Promise.resolve(null); });
  }

  /* WHO COUNTS AS STAFF. 'staff' stays in the list because an account made
     before the console had real roles is still a staff account. */
  var STAFF_ROLES = ['owner', 'admin', 'support', 'staff'];
  function isStaffRole(role) { return STAFF_ROLES.indexOf(String(role || '')) !== -1; }

  /* Staging runs against production's data on purpose, so the only thing
     standing between a test and somebody's real invoice is knowing which one
     you are looking at. Drawn in the page rather than the design system: it
     has to survive a module failing to load. */
  function banner() {
    try {
      var bar = document.createElement('div');
      bar.setAttribute('role', 'status');
      bar.textContent = 'STAGING: this is the live database. Email goes to a test address, not to anybody.';
      bar.style.cssText = [
        'position:fixed', 'inset:0 0 auto 0', 'z-index:2147483647',
        'padding:5px 12px', 'text-align:center',
        'font:600 12px/1.4 ui-sans-serif,-apple-system,BlinkMacSystemFont,sans-serif',
        'letter-spacing:.02em', 'color:#12100C', 'background:#F6C54A',
        'box-shadow:0 1px 0 rgba(18,16,12,.18)', 'pointer-events:none',
      ].join(';');
      document.documentElement.appendChild(bar);
    } catch (e) { /* a desk without a banner is still better than no desk */ }
  }

  /* ------------------------------------------------- the working store --- */

  /* Rows in, arrays out. The screens read IV.projectsAll / IV.entries /
     IV.clients / IV.invoices in the shapes they already expect; Convex's
     field names are mapped here and not leaked upward. */

  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function int(v) { var n = parseInt(v, 10); return isFinite(n) ? n : 0; }
  function isoDate(v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null; }
  /* Read off window at call time: the store's day map is not ours to snapshot. */
  function dayDate(key) {
    var IV = window.IV;
    return (IV && IV.isoForDay) ? IV.isoForDay(key) : null;
  }
  /* The screens carry dates as '12 Aug' as often as ISO; only a real date
     goes to the server, and anything else stays absent. */
  function iso(v) {
    if (!v) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
    var d = new Date(v);
    return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  }
  function ms(v) {
    if (v === null || v === undefined || v === '') return null;
    var n = typeof v === 'number' ? v : Date.parse(v);
    return isFinite(n) ? n : null;
  }
  function isoAt(n) { return n ? new Date(n).toISOString() : undefined; }
  function plainCopy(v) { return JSON.parse(JSON.stringify(v)); }
  /* Convex has no null in an optional field: absent is absent. */
  function clean(o) {
    var out = {};
    Object.keys(o).forEach(function (k) { if (o[k] !== null && o[k] !== undefined) out[k] = o[k]; });
    return out;
  }
  /* The sent and paid dates, as the Invoices list prints them. */
  function stamp(at) {
    return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function clientName(id) {
    return ((window.IV.clients || []).filter(function (c) { return c.id === id; })[0] || {}).name || '';
  }

  function fromProject(p) {
    var tracked = num(p.trackedMinutes);
    var billedMinutes = num(p.billedMinutes);
    return {
      id: p.id, name: p.name, clientId: p.clientId || '', tint: (window.IVC && window.IVC.paletteTint) ? window.IVC.paletteTint(p.tint) : p.tint, model: p.model,
      rate: num(p.rate), price: num(p.price), billed: num(p.billed),
      billedMinutes: billedMinutes, historyMinutes: num(p.historyMinutes),
      trackedMinutes: tracked,
      /* history the entry list does not describe; without it the first
         recount treats all of it as newly tracked (see IV.recount) */
      baseMinutes: num(p.historyMinutes),
      billing: (p.model === 'fixed'
        ? (num(p.billed) >= num(p.price) && num(p.price) > 0)
        : (billedMinutes >= tracked && tracked > 0)) ? 'billed' : 'unbilled',
      archived: !!p.archived,
      client: clientName(p.clientId),
      /* in a team's space: the member who owns it */
      owner: p.owner || '',
    };
  }
  function toProject(p) {
    return clean({
      id: String(p.id), name: p.name || '', clientId: p.clientId || null,
      tint: p.tint || 'sky', model: p.model === 'fixed' || p.model === 'recurring' ? p.model : 'hourly',
      rate: num(p.rate), price: num(p.price), billed: num(p.billed),
      billedMinutes: int(p.billedMinutes), historyMinutes: int(p.historyMinutes),
      archived: !!p.archived,
      owner: p.owner || null,
    });
  }

  function fromEntry(e) {
    return {
      id: e.id, project: e.projectId || null, description: e.description, day: e.day,
      date: e.entryDate || isoDate(e.day),
      start: e.startTime, minutes: e.minutes,
      billable: e.billable, billed: e.billed, running: e.running,
      note: e.note || undefined, share: e.share,
      startedAt: isoAt(e.startedAt),
      /* in a team's space: the member who tracked it (read-only) */
      by: e.by || '',
    };
  }
  function toEntry(e) {
    return clean({
      id: String(e.id), projectId: e.project ? String(e.project) : null,
      description: e.description || '', day: e.day || 'today',
      /* The store resolves the date when an entry is made; an entry without
         one gets the date its day key stands for, now — 'today' means
         something relative to the day the person is having, which the
         browser knows and the server does not. */
      entryDate: isoDate(e.date) || isoDate(dayDate(e.day || 'today')),
      startTime: e.start || '',
      minutes: int(e.minutes), billable: e.billable !== false,
      billed: !!e.billed, running: !!e.running,
      /* The clock's anchor. A running entry without one is given now, so
         another device starting the count cannot restart it from zero. */
      startedAt: e.running ? (ms(e.startedAt) || Date.now()) : null,
      note: e.note || null, share: !!e.share,
    });
  }

  var STATUSES = ['draft', 'sent', 'paid', 'overdue', 'void'];
  function fromInvoice(i) {
    return {
      id: i.id, clientId: i.clientId || '', project: i.project, status: i.status,
      currency: i.currency, issued: i.issued, due: i.due,
      amount: num(i.amount), subtotal: num(i.subtotal), tax: num(i.tax), total: num(i.total),
      lines: i.lines || [], pay: i.pay || [],
      /* what it consumed, so rolling it back can give exactly that back */
      projectId: i.projectId || '',
      entryIds: Array.isArray(i.entryIds) ? i.entryIds : [],
      posted: i.posted || undefined,
      notes: i.notes || undefined,
      /* drafted by a recurring project's schedule: { project, period, until } */
      schedule: i.schedule || undefined,
      /* in a company: who it names as its contact, as copied on */
      contact: i.contact || undefined,
      sentAt: isoAt(i.sentAt), sentOn: i.sentAt ? stamp(i.sentAt) : undefined,
      paidAt: isoAt(i.paidAt), paidOn: i.paidAt ? stamp(i.paidAt) : undefined,
      client: clientName(i.clientId),
    };
  }
  function toInvoice(i) {
    return clean({
      id: String(i.id), clientId: i.clientId || null, projectId: i.projectId || null,
      project: i.project || '', status: STATUSES.indexOf(i.status) !== -1 ? i.status : 'draft',
      currency: i.currency || 'USD', issued: iso(i.issued), due: iso(i.due),
      amount: num(i.amount), subtotal: num(i.subtotal), tax: num(i.tax), total: num(i.total),
      /* Documents, copied through JSON: a field the screens left undefined
         is not a value Convex will store. */
      lines: plainCopy(i.lines || []), pay: plainCopy(i.pay || []),
      paidAt: ms(i.paidAt), sentAt: ms(i.sentAt),
      entryIds: Array.isArray(i.entryIds) ? i.entryIds.map(String) : [],
      posted: i.posted ? plainCopy(i.posted) : null,
      /* Written whole each time, so clearing the notes clears them. */
      notes: i.notes ? String(i.notes).slice(0, 4000) : null,
      /* carried back as it came: the row is replaced on every save, and an
         invoice that lost this would no longer say which period it bills */
      schedule: i.schedule && i.schedule.project ? { project: String(i.schedule.project), period: String(i.schedule.period), until: String(i.schedule.until) } : null,
      contact: i.contact && i.contact.id ? { id: String(i.contact.id), name: String(i.contact.name || ''), title: String(i.contact.title || ''), email: String(i.contact.email || ''), phone: String(i.contact.phone || '') } : null,
    });
  }

  function fromClient(c) {
    return { id: c.id, name: c.name, contact: c.contact, email: c.email, address: c.address, logo: c.logo || '', archived: !!c.archived, phone: c.phone || '', website: c.website || '', currency: c.currency || undefined, outstanding: 0, unbilled: 0, projects: 0, overdue: false };
  }
  function toClient(c) {
    var row = { id: String(c.id), name: c.name || '', contact: c.contact || '', email: c.email || '', address: c.address || '' };
    if (c.logo) row.logo = c.logo;
    if (c.archived) row.archived = true;
    if (c.phone) row.phone = String(c.phone);
    if (c.website) row.website = String(c.website);
    if (c.currency) row.currency = String(c.currency);
    return row;
  }

  /* A trash item is { tid, kind, at, rec } plus whatever it holds —
     `projects` for a client, `entries` and `invoices` for a project, and
     `rolledBack` for an invoice. The row keeps three of those as fields and
     everything else in payload, whole. */
  function fromTrash(r) {
    var payload = r.payload || {};
    var t = Object.assign({}, payload, { tid: r.id, kind: r.kind, at: r.removedAt || Date.now() });
    if (!t.rec) t.rec = payload;
    return t;
  }
  function toTrash(t) {
    var payload = {};
    Object.keys(t).forEach(function (k) { if (k !== 'tid' && k !== 'kind' && k !== 'at') payload[k] = t[k]; });
    return { id: String(t.tid || t.id), kind: t.kind || 'project', payload: plainCopy(payload), removedAt: num(t.at) || Date.now() };
  }

  function fromBusiness(b) {
    return {
      name: b.name, ownerName: b.ownerName || '', occupation: b.occupation || '',
      contactName: b.contactName || '', contactTitle: b.contactTitle || '',
      address: b.address, email: b.email, phone: b.phone,
      accent: b.accent, currency: b.currency, currencyCode: b.currencyCode || '', taxLabel: b.taxLabel,
      taxRate: num(b.taxRate), payment: b.payment, footer: b.footer,
      timeZone: b.timeZone || '',
      invoicePrefix: b.invoicePrefix || 'INV-',
      invoiceNext: num(b.invoiceNext) || 1,
      paymentTerms: b.paymentTerms || '14 days',
      website: b.website || '', taxId: b.taxId || '', regNumber: b.regNumber || '',
      /* a company's own; the personal space keeps these in the desk state */
      brand: b.brand || undefined, payMethods: Array.isArray(b.payMethods) ? b.payMethods : undefined,
    };
  }
  function toBusiness(b) {
    return clean({
      name: b.name || '', ownerName: b.ownerName || '', occupation: b.occupation || '',
      contactName: b.contactName || '', contactTitle: b.contactTitle || '',
      address: b.address || '', email: b.email || '', phone: b.phone || '',
      accent: b.accent || '#4F5CB2', currency: b.currency || '$', currencyCode: b.currencyCode || null,
      taxLabel: b.taxLabel || 'VAT', taxRate: num(b.taxRate), payment: b.payment || '', footer: b.footer || '',
      timeZone: b.timeZone || '',
      invoicePrefix: b.invoicePrefix || 'INV-',
      invoiceNext: Math.max(1, int(b.invoiceNext) || 1),
      paymentTerms: b.paymentTerms || '14 days',
      website: b.website || null, taxId: b.taxId || null, regNumber: b.regNumber || null,
      brand: b.brand && Object.keys(b.brand).length ? b.brand : null,
      payMethods: Array.isArray(b.payMethods) ? b.payMethods : null,
    });
  }

  /* ----------------------------------------------------------- the sync ---
   *
   * `shadow` is what the server holds, as this browser last saw it — each
   * row in the exact shape a save would send. A save compares the store
   * against it: a row that differs is sent, a row the server had and the
   * store no longer does is removed, and a row the server has that this
   * browser never saw (tracked on the Mac a moment ago) is left alone.
   *
   * An answer from the live query is APPLIED only when nothing local is
   * waiting to go up. One that arrives mid-edit is held, and the save's own
   * answer — which Convex guarantees reflects the save — replaces it. That
   * is what stops a copy from before an edit overwriting the edit. */
  var TABLES = [
    { key: 'clients', local: function (IV) { return IV.clients || []; }, to: toClient, from: fromClient },
    { key: 'projects', local: function (IV) { return IV.projectsAll || IV.projects || []; }, to: toProject, from: fromProject },
    { key: 'entries', local: function (IV) { return IV.entries || []; }, to: toEntry, from: fromEntry },
    { key: 'invoices', local: function (IV) { return IV.invoices || []; }, to: toInvoice, from: fromInvoice },
    { key: 'trash', local: function (IV) { return IV.trash || []; }, to: toTrash, from: fromTrash },
  ];
  var shadow = {};
  var shadowBusiness = null;
  /* The version of each invoice this desk holds, or null while the server
     does not say (desk:load's `revs`): sent back with a save, so an older
     copy here never replaces a newer invoice (convex/lib/invoiceSave.ts). */
  var seen = null;
  /* the person's name and occupation, as the personal space last held them */
  var personWho = {};
  /* WHICH SPACE the desk shows: '' for the person's own, or a team's id.
     Remembered per browser; the server checks membership on every read and
     write, so a stale id only ever falls back to the person's own space. */
  var SPACE_KEY = 'involet.space.v1';
  var space = (function () { try { return localStorage.getItem(SPACE_KEY) || ''; } catch (e) { return ''; } }());
  var latest = null;
  var deskSub = null;
  var hydrated = false;
  var pushing = false;
  var dirty = false;
  var writing = null;

  function busy() { return pushing || dirty || !!writing; }
  /* the account's memory of the space (users:setLastSpace), best effort */
  function rememberSpace(id) {
    if (!client || !session) return;
    client.mutation('users:setLastSpace', { space: id || '' }).catch(function () { /* this browser still remembers */ });
  }

  function stopSync() {
    if (deskSub) { try { deskSub(); } catch (e) { /* gone */ } }
    deskSub = null;
    latest = null;
    shadow = {};
    shadowBusiness = null;
    seen = null;
    hydrated = false;
    window.IVDB.hydrated = false;
  }

  /* Somebody who came from /oauth/authorize to sign in goes back there, to
     the request that waited in this tab (public/oauth/authorize.html). Only
     ever to that page, once, and only for a quarter of an hour. */
  var CONNECT_KEY = 'involet.connect.v1';
  function backToConnect() {
    try {
      var kept = JSON.parse(window.sessionStorage.getItem(CONNECT_KEY) || 'null');
      window.sessionStorage.removeItem(CONNECT_KEY);
      if (!kept || String(kept.q).charAt(0) !== '?' || Date.now() - kept.at > 15 * 60 * 1000) return false;
      window.location.replace('/oauth/authorize' + kept.q);
      return true;
    } catch (e) { return false; }
  }

  /* A link to one invoice: /app?app=invoices&invoice=INV-0171&space=<id>,
     which is `url` in the API's answers (convex/publicApi.ts). Kept in this
     tab as the page loads, so that it is still there after signing in, even
     by way of Google or Apple, and spent once, within a quarter of an hour.
     `space` is a company's id or the person's own; without it the invoice is
     looked for in the space the desk opens on. */
  var LINK_KEY = 'involet.link.v1';
  (function keepLink() {
    try {
      var url = new URL(window.location.href);
      var id = url.searchParams.get('invoice');
      if (!id) return;
      window.sessionStorage.setItem(LINK_KEY, JSON.stringify({ id: id.slice(0, 200), space: url.searchParams.get('space') || '', at: Date.now() }));
      url.searchParams.delete('invoice');
      url.searchParams.delete('space');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch (e) { /* no storage: the link opens the list */ }
  }());
  /* The space to go back to when a link names one that is not this person's. */
  var linkFrom = null;
  function takeLink() {
    try {
      var kept = JSON.parse(window.sessionStorage.getItem(LINK_KEY) || 'null');
      window.sessionStorage.removeItem(LINK_KEY);
      if (!kept || !kept.id || Date.now() - kept.at > 15 * 60 * 1000) return;
      window.IVDB.invoiceLink = { id: String(kept.id), denied: false };
      var want = !kept.space || kept.space === ((me && me.id) || '') ? '' : String(kept.space);
      if (kept.space && want !== space) { linkFrom = { space: space }; space = want; }
    } catch (e) { /* nothing kept */ }
  }

  function startSync() {
    if (backToConnect()) return new Promise(function () {});
    var IV = window.IV;
    if (!IV || !IV.__seeded) return new Promise(function (ok) { setTimeout(function () { startSync().then(ok); }, 40); });
    takeLink();
    return pullDeskState().then(function () {
      watchDeskState();
      return new Promise(function (resolve) {
        if (deskSub) { try { deskSub(); } catch (e) { /* gone */ } }
        var first = true;
        deskSub = client.onUpdate('desk:load', space ? { team: space } : {}, function (data) {
          latest = data;
          /* a link's space is theirs: from here it is as if they had switched */
          if (linkFrom) {
            linkFrom = null;
            try { if (space) localStorage.setItem(SPACE_KEY, space); else localStorage.removeItem(SPACE_KEY); } catch (e) { /* private mode */ }
            rememberSpace(space);
          }
          if (first || !busy()) apply(data);
          if (first) { first = false; resolve(); }
        }, function (err) {
          /* The session lost its trust or ended while the desk was open. */
          if (codeOf(err) === 'needs2fa') { window.IVDB.needs2fa = { reason: 'new device' }; bump(); }
          /* A link into a space that is not theirs, or that never was one:
             the desk opens where it would have, and says so. */
          if (linkFrom && codeOf(err) !== 'needs2fa') {
            space = linkFrom.space;
            linkFrom = null;
            if (window.IVDB.invoiceLink) window.IVDB.invoiceLink.denied = true;
            first = false;
            startSync().then(resolve);
            return;
          }
          /* Out of that team (removed, or it was deleted): back to the
             person's own space, which is always theirs. */
          if (space && (codeOf(err) === 'forbidden' || codeOf(err) === 'not-found')) {
            space = '';
            try { localStorage.removeItem(SPACE_KEY); } catch (e) { /* private mode */ }
            rememberSpace('');
            first = false;
            startSync().then(resolve);
            return;
          }
          if (first) { first = false; window.IVDB.hydrated = true; bump(); resolve(); }
        });
      });
    });
  }

  function apply(data) {
    var IV = window.IV;
    if (!IV || !data) return;

    /* The space and its people: the team's members are who a project can
       be owned by and who an entry was tracked by. */
    window.IVDB.team = data.team || null;
    window.IVDB.people = data.people || [];
    window.IVDB.teamInactive = !!(data.team && !data.team.active);

    IV.clients = (data.clients || []).map(fromClient);
    IV.projectsAll = (data.projects || []).map(fromProject);
    IV.projects = IV.projectsAll.slice();
    IV.entries = (data.entries || []).map(fromEntry);
    /* A day key is usually one of the named ones, but anything outside the
       named week carries the ISO date, and so does everything the extension
       writes. dayForIso recognises the date as one of the named days or adds
       a day for it; the store keeps keys in step with dates from there. */
    IV.entries.forEach(function (e) {
      if (IV.dayForIso && /^\d{4}-\d{2}-\d{2}$/.test(String(e.day || ''))) e.day = IV.dayForIso(e.day);
    });
    IV.invoices = (data.invoices || []).map(fromInvoice);
    IV.trash = (data.trash || []).map(fromTrash);
    /* Recurring projects' schedules, read-only here: they change through
       IVDB.recurring, never through the desk's own save. */
    IV.schedules = data.schedules || [];
    window.IVDB.prefs = data.prefs || { mailRecurring: true };

    if (data.business) {
      IV.business = fromBusiness(data.business);
    } else if (data.team) {
      /* A company with no details yet starts from its own name and nothing
         of anybody's: not the person's address, bank or branding. */
      IV.business = Object.assign({}, IV.business, {
        name: data.team.name || '', contactName: '', contactTitle: '', address: '', phone: '', email: '',
        payment: '', footer: '', website: '', taxId: '', regNumber: '', brand: undefined, payMethods: undefined,
        invoicePrefix: 'INV-', invoiceNext: 1,
      });
    } else {
      /* An account with no business row yet keeps nothing of the SAMPLE's:
         a stranger's name and bank details on a first invoice is the leak
         this guards. The account's own name and address are the identity. */
      IV.business = Object.assign({}, IV.business, {
        name: (me && me.name) || '', ownerName: (me && me.name) || '', occupation: '',
        contactName: '', contactTitle: '', address: '', phone: '',
        email: (me && me.email) || '', payment: '',
        website: '', taxId: '', regNumber: '', brand: undefined, payMethods: undefined,
      });
    }
    /* The person's own name and occupation are never a company's. They are
       what the menu bar and the greeting say, so in a company's space they
       stay the ones last read from the personal space (or the account). */
    if (data.team) {
      IV.business.ownerName = personWho.ownerName || (me && me.name) || '';
      IV.business.occupation = personWho.occupation || '';
    } else {
      personWho = { ownerName: IV.business.ownerName || '', occupation: IV.business.occupation || '' };
    }

    /* What the server now holds, in the shape a save sends. */
    shadow = {};
    TABLES.forEach(function (t) {
      shadow[t.key] = {};
      (data[t.key] || []).forEach(function (row) {
        var mine = t.to(t.from(row));
        shadow[t.key][mine.id] = JSON.stringify(mine);
      });
    });
    seen = null;
    if (Array.isArray(data.revs)) {
      seen = new Map();
      data.revs.forEach(function (r) { seen.set(r.id, r.rev); });
    }
    shadowBusiness = data.business ? JSON.stringify(toBusiness(fromBusiness(data.business))) : null;

    /* The seed also ships week, activity and revenue — sample rows naming
       projects that are not in this store. None has a table behind it, so
       they are emptied rather than filled with something invented. */
    IV.days = (IV.days && IV.days.length) ? IV.days : [{ key: 'today', label: 'Today', date: '' }];
    IV.week = { days: (IV.week && IV.week.days) || [], rows: [] };
    IV.activity = [];
    IV.revenue = [];

    if (Array.isArray(IV.nav)) {
      var counts = {
        projects: IV.projectsAll.filter(function (p) { return !p.archived; }).length,
        clients: IV.clients.length,
        invoices: IV.invoices.length,
      };
      IV.nav = IV.nav.map(function (item) {
        return (item && item.id in counts) ? Object.assign({}, item, { count: counts[item.id] }) : item;
      });
    }

    /* __empty guarded the prototype's fresh-account demo. Signed in, the
       server is the truth and an empty desk is just an empty desk. */
    IV.__empty = false;

    if (typeof IV.recount === 'function') IV.recount();
    if (typeof IV.bump === 'function') IV.bump();

    hydrated = true;
    window.IVDB.hydrated = true;
    bump();
  }

  async function mirror() {
    if (!client || !session || !hydrated) return;
    var IV = window.IV;
    if (!IV || !IV.__seeded) return;
    if (pushing) { dirty = true; return; }
    pushing = true;
    dirty = false;
    window.IVDB.syncing = true;
    bump();

    try {
      var up = {};
      var rm = {};
      var any = false;
      var sent = {};
      TABLES.forEach(function (t) {
        var known = shadow[t.key] || {};
        var here = {};
        t.local(IV).forEach(function (row) {
          var r = t.to(row);
          if (here[r.id]) return;
          here[r.id] = true;
          var j = JSON.stringify(r);
          if (known[r.id] !== j) {
            (up[t.key] = up[t.key] || []).push(r);
            (sent[t.key] = sent[t.key] || {})[r.id] = j;
            any = true;
          }
        });
        Object.keys(known).forEach(function (id) {
          if (!here[id]) { (rm[t.key] = rm[t.key] || []).push(id); any = true; }
        });
      });
      /* NEVER SEND AN EMPTIED STORE. A save is the store minus what the
         server sent; a store that went empty by mistake would remove every
         row the server has. Removing all of a table's rows (three or more)
         in one save is not something anybody does on purpose, so it is not
         sent, and the server's copy is put back. convex/desk.ts refuses it
         too (the save guard), and keeps every removed row for 30 days. */
      var emptied = ['projects', 'invoices', 'entries', 'clients'].filter(function (k) {
        var known = Object.keys(shadow[k] || {}).length;
        return known >= 3 && (rm[k] || []).length >= known;
      });
      if (emptied.length) {
        if (window.console) console.warn('Involets: a save would have removed every ' + emptied.join(', ') + ', so it was not sent. Putting back what the server holds.');
        dirty = false;
        if (latest) setTimeout(function () { apply(latest); }, 0);
        return;
      }
      var biz = IV.business ? toBusiness(IV.business) : null;
      /* in a company's space the name and occupation on IV.business are the
         person's (see apply), never sent as the company's */
      if (biz && space && shadowBusiness) {
        var was = JSON.parse(shadowBusiness);
        biz.ownerName = was.ownerName; biz.occupation = was.occupation;
      }
      var bizJson = biz ? JSON.stringify(biz) : null;
      var bizChanged = !!biz && bizJson !== shadowBusiness;

      if (any || bizChanged) {
        /* Only once the server has given versions: one from before them
           would refuse the whole save for a field it doesn't know. */
        var from = seen && up.invoices ? up.invoices.filter(function (r) { return seen.has(r.id); }).map(function (r) { return { id: r.id, rev: seen.get(r.id) }; }) : null;
        var done = await client.mutation('desk:save', clean({ upsert: up, remove: rm, business: bizChanged ? biz : null, team: space || null, seen: from }));
        if (seen && done && done.revs) done.revs.forEach(function (r) { seen.set(r.id, r.rev); });
        if (done && ((done.kept && done.kept.length) || (done.moved && done.moved.length))) {
          try { window.dispatchEvent(new CustomEvent('involets:invoices-changed', { detail: { kept: done.kept || [], moved: done.moved || [] } })); } catch (e) { /* old browser */ }
        }
        /* Until the live query's answer lands, what was sent is what the
           server holds. */
        Object.keys(sent).forEach(function (k) { Object.assign(shadow[k] = shadow[k] || {}, sent[k]); });
        Object.keys(rm).forEach(function (k) { rm[k].forEach(function (id) { delete shadow[k][id]; }); });
        if (bizChanged) shadowBusiness = bizJson;
      }
    } catch (e) {
      /* A failed save must not take the desk down with it. The arrays in
         memory are still right; the next write tries again. */
      if (window.console) console.warn('Involets: could not sync this change.', said(e, e && e.message));
      /* A team whose plan has ended keeps its work and takes no changes:
         put back what the server holds, and say so. */
      if (codeOf(e) === 'team-inactive') {
        window.IVDB.teamInactive = true;
        dirty = false;
        if (latest) setTimeout(function () { apply(latest); }, 0);
      }
      /* The server's save guard refused a removal that looked like an
         emptied store: what it holds is the truth, so it comes back. */
      if (codeOf(e) === 'mass-delete') {
        dirty = false;
        if (latest) setTimeout(function () { apply(latest); }, 0);
      }
    } finally {
      pushing = false;
      if (dirty) {
        setTimeout(mirror, 0);
      } else {
        window.IVDB.syncing = false;
        /* The answer held back while this save was on its way. */
        if (latest && !busy()) apply(latest);
        bump();
      }
    }
  }

  /* ------------------------------------------------- the desk's own state ---

     The desk's layout, brand, payment methods and installed add-ons
     (desktop_state), and the App Store's own settings (store_meta). The desk
     reads these keys from localStorage as it mounts, so the server copy is
     written there BEFORE it does, and mirrored back on every save. */

  var DESK_KEYS = {
    /* Versioned by the modules that own them — see CLAUDE.md. If either
       module bumps its key, bump it here in the same change. */
    'involet.desktop.v7': 'desk',
    'involet.store.meta.v1': 'meta',
  };

  async function readServerState() {
    var st = await client.query('desk:state', {});
    return {
      desk: st && st.desk ? st.desk.state : null,
      meta: st && st.meta ? st.meta.meta : null,
    };
  }

  async function pullDeskState() {
    if (!client || !session) return;
    var uid = session.user.id;
    var server;
    try { server = await readServerState(); } catch (e) { return; }

    Object.keys(DESK_KEYS).forEach(function (key) {
      var value = server[DESK_KEYS[key]];
      deskBase[key] = value && Object.keys(value).length ? value : null;
      try {
        if (value && Object.keys(value).length) {
          /* THE PULL RESCUES RATHER THAN REPLACES. A push that has not gone
             out yet lives only in this browser, so where the server has
             nothing and this browser has something, this browser's is kept —
             but only a copy stamped with THIS account: the desk answers a
             missing key with the sample, which is how a stranger's bank
             details reach a real invoice. */
          var mine = readLocal(key);
          var keep = mine && mine.__account && mine.__account === uid ? rescue(value, mine) : value;
          keep.__account = uid;
          deskBase[key] = keep;
          nativeSet(key, JSON.stringify(keep));
        } else if (key === 'involet.desktop.v7') {
          /* Nothing saved yet: an empty desk, never an absent key, which the
             desk would answer with the seed. */
          nativeSet(key, JSON.stringify({ payMethods: [], brand: {}, installed: [], __account: uid }));
        } else {
          window.localStorage.removeItem(key);
        }
      } catch (e) { /* storage blocked; the desk still runs, it just forgets */ }
    });
  }

  var deskWrites = {};
  /* What the server held when this browser last read or wrote it, per key. */
  var deskBase = {};
  var nativeSetItem = null;
  function nativeSet(key, value) {
    if (nativeSetItem) nativeSetItem(key, value);
    else window.localStorage.setItem(key, value);
  }

  /* THE DESK IS ONE BLOB, AND TWO BROWSERS BOTH WRITE ALL OF IT. A three-way
     merge at its top-level keys: a key changed here since the last pull is
     ours, anything else is theirs. So a browser that never touched
     payMethods cannot erase them, and one that did still wins. */
  function readLocal(key) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  /* Empty enough that the server plainly does not have it. Zero and false
     are answers, not absences. */
  function blank(v) {
    if (v === undefined || v === null || v === '') return true;
    if (Array.isArray(v)) return v.length === 0;
    if (typeof v === 'object') return Object.keys(v).length === 0;
    return false;
  }

  function rescue(theirs, ours) {
    var out = Object.assign({}, theirs);
    Object.keys(ours).forEach(function (k) {
      if (k === '__account') return;
      if (blank(out[k]) && !blank(ours[k])) out[k] = ours[k];
    });
    return out;
  }

  function mergeDesk(base, theirs, ours) {
    if (!theirs || !Object.keys(theirs).length) return ours;
    if (!ours) return theirs;
    var out = Object.assign({}, theirs);
    var seen = {};
    Object.keys(ours).forEach(function (k) {
      seen[k] = true;
      var mine = JSON.stringify(ours[k]);
      var was = base && Object.prototype.hasOwnProperty.call(base, k) ? JSON.stringify(base[k]) : undefined;
      if (mine !== was || !Object.prototype.hasOwnProperty.call(theirs, k)) out[k] = ours[k];
    });
    if (base) {
      Object.keys(base).forEach(function (k) {
        if (!seen[k] && Object.prototype.hasOwnProperty.call(out, k)
          && JSON.stringify(base[k]) === JSON.stringify(theirs[k])) delete out[k];
      });
    }
    return out;
  }

  function watchDeskState() {
    if (window.IVDB.__watchingDesk) return;
    window.IVDB.__watchingDesk = true;

    nativeSetItem = window.localStorage.setItem.bind(window.localStorage);
    window.localStorage.setItem = function (key, value) {
      nativeSetItem(key, value);
      if (!DESK_KEYS[key] || !session) return;
      if (deskWrites[key]) clearTimeout(deskWrites[key]);
      /* The desk saves on every drag frame; a push per frame would be one
         request per pixel. */
      deskWrites[key] = setTimeout(function () {
        deskWrites[key] = null;
        var parsed;
        try { parsed = JSON.parse(value); } catch (e) { return; }
        var uid = session && session.user.id;
        if (!uid) return;
        readServerState().then(function (server) {
          var theirs = server[DESK_KEYS[key]];
          var merged = mergeDesk(deskBase[key], theirs, parsed);
          /* Whose desk this is. The desk itself has no idea there are
             accounts, so it is stamped here, on the way past. */
          merged.__account = uid;
          var args = {};
          args[DESK_KEYS[key]] = merged;
          return client.mutation('desk:saveState', args).then(function () {
            deskBase[key] = merged;
            /* Anything the merge brought back from the other browser has to
               reach this one too, or the next save would push it away. */
            if (JSON.stringify(merged) !== JSON.stringify(parsed)) {
              try { nativeSetItem(key, JSON.stringify(merged)); } catch (e) { /* storage blocked */ }
              /* The desk holds its state in React, not in storage, so a key
                 another device changed (the wallpaper, picked on the phone)
                 is told to it as well; otherwise its next save would put
                 its own copy back. */
              try { window.dispatchEvent(new CustomEvent('involets:desk-merged', { detail: { key: key, state: merged } })); } catch (e) { /* old browser */ }
            }
          });
        }).catch(function (e) {
          if (window.console) console.warn('Involets: could not save the desk.', said(e, e && e.message));
        });
      }, 800);
    };
  }

  /* ------------------------------------------------------------ install --- */

  /* The sample, in this browser: involets-accounts.js and
     involets-support-store.js seed themselves on load, and those rows must
     never reach the screen of a real account. Emptied rather than removed —
     those files re-seed when the key is absent. Only when online, so opening
     the document off disk still gets its sample. */
  function emptyTheSample() {
    var EMPTY = {
      'involet.accounts.v1': {},
      'involet.support.v1': { seq: 1049, tickets: [] },
      'involet.mail.v1': [],
    };
    Object.keys(EMPTY).forEach(function (key) {
      try {
        var raw = window.localStorage.getItem(key);
        if (raw && raw !== JSON.stringify(EMPTY[key])) {
          window.localStorage.setItem(key, JSON.stringify(EMPTY[key]));
        }
      } catch (e) { /* storage blocked */ }
    });
  }

  function install() {
    emptyTheSample();
    installStore();
    installAccounts();
    installMail();
    window.IVDB.__installed = true;
  }

  /* IV.persist is the single funnel every write already goes through. */
  function installStore() {
    var IV = window.IV;
    /* __store is set when involets-store.jsx has finished installing, which
       defines IV.persist; overriding before that loses the override. */
    if (!IV || !IV.__seeded || !IV.__store) { setTimeout(installStore, 30); return; }

    var localPersist = IV.persist;

    IV.persist = function () {
      if (!session) return localPersist && localPersist.call(IV);
      if (writing) clearTimeout(writing);
      writing = setTimeout(function () { writing = null; mirror(); }, 400);
    };

    /* Signing out must not leave one person's work in the next person's
       browser. The server copy is the real one. */
    IV.forget = function () {
      try { window.localStorage.removeItem(DATA_KEY); } catch (e) {}
    };

    /* The live query keeps the store current; asked to reload, apply the
       latest answer now. */
    IV.reload = function () { if (latest && !busy()) apply(latest); return Promise.resolve(); };
  }

  /* IVACC answered accounts and verification from local storage. With a
     server, the only account in this browser is the one signed in. */
  function installAccounts() {
    var ACC = window.IVACC;
    if (!ACC) { setTimeout(installAccounts, 30); return; }

    ACC.find = function (email) {
      if (!me) return null;
      if (String(email || '').toLowerCase() !== String(me.email).toLowerCase()) return null;
      return { email: me.email, name: me.name, verified: true, since: me.email_confirmed_at, twofa: null };
    };
    /* An unconfirmed account cannot sign in at all, so anything that can ask
       is confirmed. The gate screen is reached from the sign-in instead. */
    ACC.isVerified = function () { return true; };
    ACC.sendVerification = function (email) { return window.IVDB.auth.resend(email, 'signup').catch(function () {}); };
    ACC.twofa = function () { return null; };
  }

  /* IVMAIL: the same argument shape, a real delivery behind it, and the
     list the Support app and the console read is the outbox, live. */
  function installMail() {
    var MAIL = window.IVMAIL;
    if (!MAIL) { setTimeout(installMail, 30); return; }

    var cache = [];
    var pending = [];
    var mailSub = null;

    function shape(m) {
      return {
        id: m._id, to: m.to, name: m.name, subject: m.subject, kind: m.kind,
        lines: m.lines || [], action: m.action || null, ref: m.ref || null,
        when: new Date(m.sentAt).toLocaleString(), at: m.sentAt,
        read: m.read, status: m.status,
      };
    }

    function watch() {
      if (mailSub || !session) return;
      mailSub = client.onUpdate('mail:list', { all: isStaffRole(me && me.role) }, function (rows) {
        cache = (rows || []).map(shape);
        pending = pending.filter(function (p) { return p.status === 'failed'; });
        bump();
      }, function () { /* signed out or untrusted: the list stays as it was */ });
    }
    window.IVDB.subscribe(function () {
      if (session && hydrated) watch();
      if (!session && mailSub) { try { mailSub(); } catch (e) {} mailSub = null; cache = []; }
    });

    function all() { return pending.concat(cache); }
    MAIL.all = function () { return all().slice(); };
    MAIL.to = function (a) {
      var k = String(a || '').toLowerCase();
      return all().filter(function (m) { return m.to === k; });
    };
    MAIL.unread = function (a) {
      var k = String(a || '').toLowerCase();
      return all().filter(function (m) { return m.to === k && !m.read; }).length;
    };

    MAIL.send = function (m) {
      /* Optimistic: the desk says "sent" the moment the click lands, and the
         live list replaces this row when the server has it. A rejected send
         stays in the outbox as failed rather than vanishing. */
      var local = {
        id: 'pending-' + Date.now(), to: String(m.to || '').toLowerCase(), name: m.name || '',
        subject: m.subject, kind: m.kind || 'notice', lines: m.lines || [],
        action: m.action || null, ref: m.ref || null,
        when: window.IVACC.stamp(), at: Date.now(), read: false, status: 'queued',
      };
      pending = [local].concat(pending);
      bump();
      client.action('mail:send', clean({
        to: m.to, name: m.name || '', subject: m.subject, kind: m.kind || 'notice',
        lines: m.lines || [], action: m.action || null, ref: m.ref || null,
      })).then(function () {
        pending = pending.filter(function (p) { return p !== local; });
        bump();
      }).catch(function (e) {
        local.status = 'failed';
        if (window.console) console.warn('Involets: the message was not sent.', said(e, e && e.message));
        bump();
      });
      return local;
    };

    MAIL.markRead = function (id) {
      cache = cache.map(function (m) { return m.id === id ? Object.assign({}, m, { read: true }) : m; });
      bump();
      if (!/^pending-/.test(String(id))) client.mutation('mail:markRead', { id: id }).catch(function () {});
    };
    MAIL.markAllRead = function () {
      var unread = cache.filter(function (m) { return !m.read; });
      cache = cache.map(function (m) { return Object.assign({}, m, { read: true }); });
      bump();
      unread.forEach(function (m) { client.mutation('mail:markRead', { id: m.id }).catch(function () {}); });
    };
    MAIL.refresh = function () { return Promise.resolve(); };
    window.IVDB.__refreshMail = MAIL.refresh;
  }

  /* --------------------------------------------------------------- auth --- */

  /* Held for this page only, never stored: the password of a sign-in that
     is waiting on its email code (resending the code is signing in again),
     and a reset code waiting for the new password it is spent with. */
  var awaiting = null;
  var resetting = null;

  function norm(email) { return String(email || '').trim().toLowerCase(); }

  async function signedIn(t) {
    writeTokens(t);
    client.setAuth(fetchToken, onAuthChange);
    window.IVDB.hydrated = false;
    bump();
    await adopt();
  }

  window.IVDB.auth = {
    /* Sign-up does not open a desk: a code goes to the address, and the
       account cannot sign in until it comes back. */
    signUp: async function (email, password, name) {
      await ready;
      var e = norm(email);
      try {
        var r = await authHttp.action('auth:signIn', {
          provider: 'password',
          params: { email: e, password: password, name: name || '', flow: 'signUp' },
        });
        awaiting = { email: e, password: password };
        if (r && r.tokens) { await signedIn(r.tokens); return { pendingVerification: false, email: e }; }
        return { pendingVerification: true, email: e };
      } catch (err) {
        /* Deliberately general: which addresses already have accounts is not
           something this form answers. */
        throw new Error(said(err, 'That did not work. If you already have an account, sign in instead.'));
      }
    },

    /* Continue with Google, for signing in and for signing up alike: the
       server says where to send the browser, and the verifier waits in this
       tab for the trip back (boot, above). An address Google has verified
       opens the account that already has it (convex/auth.ts). */
    google: async function () {
      await ready;
      if (!authHttp) throw new Error('We could not reach Involets. Check your connection and try again.');
      var r;
      try {
        r = await authHttp.action('auth:signIn', { provider: 'google', params: { redirectTo: window.location.origin + '/app' } });
      } catch (err) {
        throw new Error(said(err, 'Google sign-in is not available right now. Use your email and password instead.'));
      }
      if (!r || !r.redirect || !r.verifier) throw new Error('Google sign-in is not available right now. Use your email and password instead.');
      try { window.sessionStorage.setItem(OAUTH_KEY, r.verifier); } catch (e) {
        throw new Error('This browser is blocking what Google sign-in needs. Use your email and password instead.');
      }
      window.location.assign(r.redirect);
    },
    /* Continue with Apple, for signing in and for signing up alike: Apple's
       own page, opened with a nonce and a state this tab keeps. The page
       posts back to /api/apple/return (Apple accepts no other address), which
       sends the browser to the desk that asked: www.involets.com, or this
       Mac's dev server. Inside the home page's demo frame it takes the whole
       window, because Apple's page refuses to be framed. */
    apple: async function () {
      var target = appleTarget();
      if (!target) throw new Error('Apple sign-in is not available here. Use your email and password instead.');
      var hex = function (buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); };
      var nonce, state, hashed;
      try {
        nonce = hex(window.crypto.getRandomValues(new Uint8Array(32)));
        state = target + '.' + hex(window.crypto.getRandomValues(new Uint8Array(16)));
        hashed = hex(await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce)));
        window.sessionStorage.setItem(APPLE_KEY, JSON.stringify({ state: state, nonce: nonce }));
      } catch (e) {
        throw new Error('This browser is blocking what Apple sign-in needs. Use your email and password instead.');
      }
      var q = new URLSearchParams({
        client_id: APPLE_WEB, redirect_uri: APPLE_RETURN, response_type: 'code id_token',
        response_mode: 'form_post', scope: 'name email', state: state, nonce: hashed,
      });
      var top = window;
      try { if (window.top !== window && window.top.location.origin === window.location.origin) top = window.top; } catch (e) { top = window; }
      top.location.assign('https://appleid.apple.com/auth/authorize?' + q.toString().replace(/\+/g, '%20'));
    },
    /* Offered where Apple can send people back to: www.involets.com, and
       the dev server on this Mac (api/config.js, APPLE_SIGNIN). */
    appleOn: function () { return !!(cfg && cfg.apple && appleTarget()); },
    /* Whether to offer it at all (api/config.js, GOOGLE_SIGNIN). */
    googleOn: function () { return !!(cfg && cfg.google); },
    /* Whether the phone apps exist yet (api/config.js, PHONE_APPS). */
    phonesOn: function () { return !!(cfg && cfg.phones); },
    /* What went wrong on the way back from Google or Apple, once. */
    takeGoogleError: function () {
      var e = window.IVDB.googleError || '';
      window.IVDB.googleError = '';
      return e;
    },

    signIn: async function (email, password) {
      await ready;
      var e = norm(email);
      var r;
      try {
        r = await authHttp.action('auth:signIn', {
          provider: 'password', params: { email: e, password: password, flow: 'signIn' },
        });
      } catch (err) {
        if (err && /fetch|network/i.test(String(err.message))) throw new Error('We could not reach Involets. Check your connection and try again.');
        throw new Error('That email and password do not match an account.');
      }
      /* The right password on an account that never confirmed: a fresh code
         has just gone to the address. The one failure worth naming, because
         there is an action that fixes it. */
      if (!r || !r.tokens) {
        awaiting = { email: e, password: password };
        var needs = new Error('Confirm your email address before signing in.');
        needs.needsVerification = true;
        throw needs;
      }
      awaiting = null;
      await signedIn(r.tokens);
      return me;
    },

    /* The code from the email. 'signup' confirms the address and signs in.
       'recovery' is only HELD here: Convex Auth spends a reset code together
       with the new password, so setPassword is where it is checked. */
    verifyCode: async function (email, token, type) {
      await ready;
      var e = norm(email);
      var code = String(token || '').replace(/\D/g, '');
      if (type === 'recovery') {
        resetting = { email: e, code: code };
        window.IVDB.recovering = true;
        return me;
      }
      var r;
      try {
        r = await authHttp.action('auth:signIn', {
          provider: 'password', params: { email: e, code: code, flow: 'email-verification' },
        });
      } catch (err) {
        throw new Error('That code is wrong or has expired. Check the email or ask for a new one.');
      }
      if (!r || !r.tokens) throw new Error('That code is wrong or has expired. Check the email or ask for a new one.');
      awaiting = null;
      await signedIn(r.tokens);
      return me;
    },

    /* Sending the code again is signing in again with the password this page
       was given; after a reload there is no password here, and the person is
       asked to sign in, which sends one. */
    resend: async function (email, type) {
      await ready;
      var e = norm(email);
      if (!awaiting || awaiting.email !== e) throw new Error('Sign in again and we will send a new code.');
      try {
        await authHttp.action('auth:signIn', {
          provider: 'password', params: { email: e, password: awaiting.password, flow: 'signIn' },
        });
      } catch (err) {
        throw new Error('Sign in again and we will send a new code.');
      }
      return true;
    },

    /* The answer is the same whether or not the address has an account. */
    resetPassword: async function (email) {
      await ready;
      try {
        await authHttp.action('auth:signIn', { provider: 'password', params: { email: norm(email), flow: 'reset' } });
      } catch (err) { /* said nothing, on purpose */ }
      return true;
    },

    /* The new password, with the reset code typed on the step before. The
       desk then asks for a sign-in with it, so the session this makes is
       ended straight away. */
    setPassword: async function (password) {
      await ready;
      if (!resetting) throw new Error('Ask for a new reset code and start again.');
      var r;
      try {
        r = await authHttp.action('auth:signIn', {
          provider: 'password',
          params: { email: resetting.email, code: resetting.code, newPassword: password, flow: 'reset-verification' },
        });
      } catch (err) {
        throw new Error(said(err, 'That reset code is wrong or has expired. Go back and ask for a new one.'));
      }
      if (!r || !r.tokens) throw new Error('That reset code is wrong or has expired. Go back and ask for a new one.');
      try {
        var once = new window.convex.ConvexHttpClient(cfg.convexUrl);
        once.setAuth(r.tokens.token);
        await once.action('auth:signOut', {});
      } catch (e) { /* it expires on its own */ }
      resetting = null;
      window.IVDB.recovering = false;
      return true;
    },

    needsOnboarding: function () { return !!(me && !me.onboarded_at); },

    /* The address you SIGN IN with, which is not the address on your
       invoices. */
    email: function () { return (me && me.email) || ''; },
    /* the account's id, which is how a team names its members */
    userId: function () { return (me && me.id) || ''; },
    plan: function () { return (me && me.plan) || { plan: 'personal' }; },

    /* When the address was confirmed, as an ISO string, or ''. */
    emailConfirmedAt: function () {
      return me && me.email_confirmed_at ? new Date(me.email_confirmed_at).toISOString() : '';
    },

    /* ---- two-factor, enforced by the server (convex/twofa.ts) ---- */

    /* The code at sign-in, when the server asked for one. */
    verify2fa: async function (code) {
      await ready;
      if (!client || !session || !window.IVDB.needs2fa) return { error: 'Nothing is waiting for a code.' };
      try {
        var r = await client.mutation('twofa:verify', { code: String(code || '').replace(/\s/g, '') });
        if (r && r.ok === false) return { error: r.error || 'That code is not right. Codes change every thirty seconds.' };
      } catch (e) {
        return { error: said(e, 'That code is not right. Codes change every thirty seconds.') };
      }
      window.IVDB.needs2fa = null;
      window.IVDB.hydrated = false;
      bump();
      await registerSession();
      await startSync();
      bump();
      return { ok: true };
    },

    /* A recovery code instead, when the phone is gone. The server spends it
       and removes the lost authenticator; Settings then asks for a new one. */
    recover2fa: async function (code) {
      await ready;
      try {
        await client.mutation('twofa:recover', { code: String(code || '') });
      } catch (e) {
        return { error: said(e, 'That recovery code is wrong or has already been used.') };
      }
      if (me) me.twofa_reset_at = Date.now();
      window.IVDB.needs2fa = null;
      window.IVDB.hydrated = false;
      bump();
      await registerSession();
      await startSync();
      bump();
      return { ok: true };
    },

    /* Where 2FA stands for this account and this session. */
    twofa: async function () {
      await ready;
      if (!client || !session) return { on: false };
      try {
        var st = await client.query('twofa:status', {});
        return {
          on: st.on, factorId: st.on ? 'totp' : null, since: st.since,
          left: st.codesLeft, aal: st.passedHere ? 'aal2' : 'aal1',
          resetPending: st.resetNeeded,
        };
      } catch (e) { return { on: false }; }
    },

    /* A code, for the acts that ask again. */
    stepUp: async function (code) {
      await ready;
      try {
        var r = await client.mutation('twofa:verify', { code: String(code || '').replace(/\s/g, '') });
        if (r && r.ok === false) return { error: r.error || 'That code is not right. Codes change every thirty seconds.' };
      } catch (e) {
        return { error: said(e, 'That code is not right. Codes change every thirty seconds.') };
      }
      return { ok: true };
    },

    /* Setting it up: a secret the server keeps, shown here once for the QR. */
    enroll2fa: async function () {
      await ready;
      if (!client || !session) return { error: 'You are not signed in.' };
      try {
        var r = await client.mutation('twofa:enroll', {});
        return { factorId: r.factorId, qr: null, secret: r.secret, uri: r.uri };
      } catch (e) {
        return { error: codeOf(e) === 'stepup' ? 'stepup' : said(e, 'We could not start that. Try again.') };
      }
    },

    /* The first code proves the app was added; the recovery codes come back
       from the server, made there, shown here once. */
    confirm2fa: async function (factorId, code) {
      await ready;
      var r;
      try {
        r = await client.mutation('twofa:confirm', { factorId: factorId, code: String(code || '').replace(/\s/g, '') });
      } catch (e) {
        return { error: said(e, 'That code is not right. Codes change every thirty seconds.') };
      }
      if (me) { me.twofa_reset_at = null; me.twofa_on = true; }
      if (window.IVMAIL && me) {
        try {
          window.IVMAIL.send({
            to: me.email, name: me.name, kind: 'security',
            subject: 'Two-factor authentication is on',
            lines: [
              'An authenticator app was added to your account.',
              'If this was not you, change your password and remove the app in Settings.',
            ],
          });
        } catch (e) { /* the notice is a courtesy */ }
      }
      bump();
      return { codes: r.codes };
    },

    newRecoveryCodes: async function () {
      await ready;
      try {
        var r = await client.mutation('twofa:newRecoveryCodes', {});
        return { codes: r.codes };
      } catch (e) {
        return { error: codeOf(e) === 'stepup' ? 'stepup' : said(e, 'That did not work. Try again.') };
      }
    },

    disable2fa: async function () {
      await ready;
      try {
        await client.mutation('twofa:disable', {});
      } catch (e) {
        return { error: codeOf(e) === 'stepup' ? 'stepup' : said(e, 'That did not work. Try again.') };
      }
      if (me) me.twofa_on = false;
      if (window.IVMAIL && me) {
        try {
          window.IVMAIL.send({
            to: me.email, name: me.name, kind: 'security',
            subject: 'Two-factor authentication is off',
            lines: ['The authenticator app was removed from your account. Only your password protects it now.'],
          });
        } catch (e) { /* the notice is a courtesy */ }
      }
      bump();
      return { ok: true };
    },

    /* ---- where you are signed in ---- */
    sessions: async function () {
      await ready;
      if (!client || !session) return [];
      try {
        var rows = await client.query('sessions:mine', {});
        /* The shape the Settings list has always read. */
        return rows.map(function (s) {
          return {
            id: s.id, current: s.current, label: s.label, kind: s.kind, user_agent: s.userAgent,
            city: s.city, country: s.country,
            created_at: new Date(s.createdAt).toISOString(), last_active: new Date(s.lastActive).toISOString(),
            verified: s.verified,
          };
        });
      } catch (e) { return []; }
    },
    endSession: async function (id) {
      await ready;
      try { await client.mutation('sessions:end', { sessionId: id }); return { ok: true }; }
      catch (e) { return { error: said(e, 'That did not work.') }; }
    },
    endOtherSessions: async function () {
      await ready;
      try { await client.mutation('sessions:endOthers', {}); return { ok: true }; }
      catch (e) { return { error: said(e, 'That did not work.') }; }
    },

    /* Whether the account has a password at all: one that came in with
       Google may not, and Settings then offers to set one. */
    hasPassword: function () { return !me || me.has_password !== false; },

    /* On a 2FA account, only from a session that has passed a code; on any
       account with a password, only with the current one. Sets a password
       where the account has none (convex/account.ts). A wrong current
       password is answered, not thrown, so the server can count it. */
    changePassword: async function (password, current) {
      await ready;
      try {
        var r = await client.mutation('account:changePassword', current ? { password: password, current: String(current) } : { password: password });
        if (r && r.error) return { error: r.error };
        if (me) me.has_password = true;
        bump();
        return { ok: true, created: !!(r && r.created) };
      } catch (e) {
        return codeOf(e) === 'stepup' ? { error: 'stepup' } : { error: said(e, 'That did not work. Try again.') };
      }
    },

    /* A code goes to the NEW address, and nothing changes until it comes
       back: confirmEmail spends it. */
    changeEmail: async function (next, current) {
      await ready;
      var want = norm(next);
      if (!client || !session) return { error: 'You are not signed in.' };
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(want)) return { error: 'That does not look like an email address.' };
      if (want === norm(window.IVDB.auth.email())) return { error: 'That is already your address.' };
      try {
        var r = await client.action('account:requestEmailChange', current ? { newEmail: want, current: String(current) } : { newEmail: want });
        return { sent: r.sent, needsCode: true };
      } catch (e) {
        return codeOf(e) === 'stepup' ? { error: 'stepup' } : { error: said(e, 'We could not change that. Try again.') };
      }
    },
    confirmEmail: async function (code) {
      await ready;
      try {
        var r = await client.mutation('account:confirmEmailChange', { code: String(code || '') });
        if (r && r.error) return { error: r.error };
        if (me) me.email = r.email;
        publishIdentity();
        bump();
        return { ok: true, email: r.email };
      } catch (e) { return { error: said(e, 'That code is wrong. Check the email or ask for a new one.') }; }
    },

    /* Closing the account, for good. The server asks for the email typed
       back and, on a 2FA account, a session that passed a code; it ends
       every sign-in before it removes a thing, so all this browser has left
       to do is forget its own. */
    deleteAccount: async function (confirm) {
      await ready;
      if (!client || !session) return { error: 'You are not signed in.' };
      try {
        await client.mutation('account:deleteAccount', { confirm: String(confirm || '') });
      } catch (e) {
        return codeOf(e) === 'stepup' ? { error: 'stepup' } : { error: said(e, 'We could not delete your account. Try again.') };
      }
      signedOutHere();
      awaiting = null;
      resetting = null;
      if (window.IV && window.IV.forget) window.IV.forget();
      bump();
      return { ok: true };
    },

    /* ---- who runs the console ---- refused by the server unless an owner
       asks, and never for the permanent owner (convex/admin.ts). */
    staffList: async function () {
      if (!client || !session) return [];
      var rows = await client.query('admin:staffList', {});
      return rows.map(function (u) {
        return {
          id: u.id, email: u.email, name: u.name || '(no name)',
          role: u.role, sections: u.sections || null,
          rootOwner: !!u.rootOwner, joined: new Date(u.createdAt).toISOString(),
        };
      });
    },
    /* An exact address, because you are adding somebody you already know. */
    findAccount: async function (email) {
      if (!client || !session) return null;
      var row = await client.query('admin:findAccount', { email: String(email || '') });
      return row ? { id: row.id, email: row.email, name: row.name || '(no name)', role: row.role } : null;
    },
    setStaffRole: async function (id, role) {
      if (!client || !session) return false;
      try { await client.mutation('admin:setRole', { id: id, role: role }); }
      catch (e) { throw new Error(said(e, 'We could not change that. Try again.')); }
      return true;
    },
    setStaffSections: async function (id, sections) {
      if (!client || !session) return false;
      try { await client.mutation('admin:setSections', { id: id, sections: sections || null }); }
      catch (e) { throw new Error(said(e, 'We could not change that. Try again.')); }
      return true;
    },

    userList: async function () {
      if (!client || !session) return [];
      var rows = await client.query('admin:userList', {});
      var now = Date.now();
      return rows.map(function (u) {
        return {
          /* The shape the console's table already reads. Fields the account
             genuinely does not carry are left empty rather than invented. */
          id: u.id,
          name: u.name || '(no name)',
          email: u.email,
          cc: '', country: '', currency: '',
          joined: u.createdAt ? new Date(u.createdAt).getFullYear() : '',
          projects: Number(u.projectCount || 0),
          invoices: Number(u.invoiceCount || 0),
          apps: 0,
          lastSeen: u.lastActivity ? Math.max(0, Math.round((now - u.lastActivity) / 86400000)) : 0,
          state: u.onboarded ? 'active' : 'pending',
          role: u.role,
          staff: isStaffRole(u.role),
          twofa: u.twofaOn,
          since: u.createdAt ? new Date(u.createdAt).toISOString() : null,
          plan: u.plan || 'personal',
          planSource: u.planSource || null,
          planInterval: u.planInterval || null,
        };
      });
    },
    /* Give somebody the Team plan free, or end a given one. */
    setPlan: async function (id, plan) {
      if (!client || !session) return false;
      try { await client.mutation('admin:setPlan', { id: id, plan: plan === 'team' ? 'team' : 'personal' }); }
      catch (e) { throw new Error(said(e, 'We could not change the plan.')); }
      return true;
    },

    /* Delete somebody's account (owner or admin): `confirm` is their email. */
    deleteUser: async function (id, confirm) {
      if (!client || !session) return false;
      try { await client.mutation('admin:deleteUser', { id: id, confirm: confirm }); }
      catch (e) { throw new Error(said(e, 'We could not delete the account.')); }
      return true;
    },

    /* Called when setup finishes: what was chosen goes to the account. */
    completeOnboarding: async function (setup) {
      if (!session) throw new Error('Sign in first');
      var s = setup || {};
      var IV = window.IV;
      var biz = Object.assign({}, IV.business || {});
      biz.name = s.name || biz.name || (me && me.name) || '';
      biz.email = biz.email || (me && me.email) || '';
      if (s.currency) biz.currency = s.currency;
      if (s.currencyCode) biz.currencyCode = s.currencyCode;
      if (s.taxLabel) biz.taxLabel = s.taxLabel;
      if (s.taxRate != null) biz.taxRate = Number(s.taxRate) || 0;
      if (s.timeZone) biz.timeZone = s.timeZone;
      await client.mutation('desk:save', { upsert: {}, remove: {}, business: toBusiness(biz) });
      if (s.name || s.avatar) await client.mutation('users:update', clean({ name: s.name || null, avatar: s.avatar || null }));
      await client.mutation('users:completeOnboarding', {});
      if (me) { me.onboarded_at = Date.now(); if (s.name) me.name = s.name; if (s.avatar) me.avatar = s.avatar; }
      publishIdentity();
      bump();
      return true;
    },

    /* ---- the console's own tables ---- */

    flags: async function () {
      var rows = await client.query('admin:flags', {});
      return rows.map(function (x) {
        return { id: x.key, key: x.key, name: x.label, label: x.label, note: x.description, state: x.state, pct: x.pct };
      });
    },
    setFlag: async function (key, patch) {
      var p = {};
      if (patch.state) p.state = patch.state;
      if (patch.pct != null) p.pct = Math.max(0, Math.min(100, Number(patch.pct) || 0));
      try { await client.mutation('admin:setFlag', { key: key, patch: p }); }
      catch (e) { throw new Error(said(e, 'We could not change that. Try again.')); }
      return true;
    },

    announcements: async function () {
      var rows = await client.query('admin:announcements', {});
      return rows.slice(0, 50).map(function (a) {
        return { id: a._id, title: a.title, body: a.body, who: a.audience, when: new Date(a.postedAt).toISOString(), by: a.postedBy, state: a.live ? 'live' : 'draft' };
      });
    },
    postAnnouncement: async function (a) {
      var id;
      try {
        id = await client.mutation('admin:postAnnouncement', {
          title: String(a.title || '').slice(0, 160),
          body: String(a.body || '').slice(0, 4000),
          audience: a.who || 'Everyone',
          live: a.state !== 'draft',
        });
      } catch (e) { throw new Error(said(e, 'We could not post that.')); }
      return { id: id };
    },

    audit: async function () {
      var rows = await client.query('admin:audit', { limit: 100 });
      return rows.map(function (x) {
        return { id: x._id, icon: x.icon, what: x.what, who: x.actor, role: x.actorRole, target: x.target, when: new Date(x.at).toISOString() };
      });
    },
    /* Append only: nothing written here can be quietly tidied up later. */
    recordAudit: async function (entry) {
      if (!session) return false;
      try {
        await client.mutation('admin:recordAudit', clean({
          what: String(entry.what || '').slice(0, 300),
          icon: entry.icon || 'scroll-text',
          target: entry.target ? String(entry.target).slice(0, 120) : null,
        }));
        return true;
      } catch (e) { return false; }
    },

    /* The messages sign-in sends, as they look. They are drawn by
       convex/auth.ts from the same stationery as every other email (see
       api/_lib/email.js); the files here are the preview of that. */
    emailTemplates: async function () {
      var names = [
        ['confirmation', 'Confirm your email address', 'Sent when somebody signs up.'],
        ['recovery', 'Reset your password', 'Sent when somebody asks to reset.'],
        ['email_change', 'Confirm your new email address', 'Sent to the new address when one is changed.'],
      ];
      var out = [];
      for (var i = 0; i < names.length; i += 1) {
        var n = names[i];
        try {
          var res = await fetch('/email-templates/' + n[0] + '.html');
          out.push({ id: n[0], name: n[1], note: n[2], html: res.ok ? await res.text() : null, ok: res.ok });
        } catch (e) {
          out.push({ id: n[0], name: n[1], note: n[2], html: null, ok: false });
        }
      }
      return out;
    },

    /* This browser only. Signing everywhere out is its own act, in Settings
       (endOtherSessions, and ending one device from the list) — and it no
       longer takes the Mac app or the extension with it: each has a sign-in
       of its own. */
    signOut: async function () {
      try { if (client && session) await client.action('auth:signOut', {}); } catch (e) { /* ended anyway, below */ }
      signedOutHere();
      awaiting = null;
      resetting = null;
      if (window.IV && window.IV.forget) window.IV.forget();
      bump();
    },

    /* The picture, written to the account, so the extension and the Mac
       panel — which read the profile — show the same face. photo: a small
       data URL, or '' for none. */
    setAvatar: async function (id, photo) {
      await ready;
      if (!me || !id) return false;
      var nextPhoto = photo ? String(photo) : null;
      if (me.avatar === id && (me.avatar_photo || null) === nextPhoto) return false;
      try { await client.mutation('users:update', { avatar: String(id), avatarPhoto: nextPhoto }); }
      catch (e) { throw new Error(said(e, 'We could not save that picture.')); }
      me.avatar = String(id);
      me.avatar_photo = nextPhoto;
      if (window.IV_SESSION) { window.IV_SESSION.avatar = me.avatar; window.IV_SESSION.avatarPhoto = nextPhoto || ''; }
      return true;
    },

    /* A one-time code for the Mac app, the toolbar extension or a phone,
       which it spends on a sign-in of its own (convex/devices.ts). */
    deviceCode: async function (kind) {
      await ready;
      if (!client || !session) return { error: 'Sign in first.' };
      try { return await client.mutation('devices:mint', { kind: kind === 'mac' || kind === 'phone' ? kind : 'extension' }); }
      catch (e) { return { error: said(e, 'That did not work. Try again.') }; }
    },

    /* The access token, for the endpoints under /api that act as the person. */
    token: function () { return fetchToken(); },

    session: function () { return session; },
    me: function () { return me; },
    isStaff: function () { return !!(me && isStaffRole(me.role)); },
    /* What the console gates its sidebar on. */
    staffRole: function () { return (me && me.role) || null; },
    staffSections: function () { return (me && me.sections) || null; },
    isRootOwner: function () { return !!(me && me.root_owner); },
  };

  /* How many boxes the code screen draws: the codes convex/auth.ts sends are
     eight digits. Change both together. */
  window.IVDB.OTP_LENGTH = 8;

  /* Has the account finished arriving? The desk reads its whole state once,
     as it mounts; mounted before the server answers, it would fill the gaps
     from the sample and SAVE that over what arrives. The document waits for
     this before mounting the desk. */
  window.IVDB.hydrated = false;

  /* True while a save is in flight: "saved" and "saving" are different
     states, and the desk says which. */
  window.IVDB.syncing = false;

  window.IVDB.ready = ready;
  window.IVDB.online = false;

  /* ---------------------------------------------------------- spaces ---
     The person's own space ('') or a team's. Switching waits for anything
     still going up, so nothing from one space is ever saved into the other,
     then reads the new space whole. */
  window.IVDB.team = null;
  window.IVDB.people = [];
  window.IVDB.space = function () { return space; };
  window.IVDB.setSpace = async function (id) {
    var next = id || '';
    if (next === space || !client || !session) return;
    /* A save still waiting out its debounce goes now, into the space it was
       made in; then whatever is in flight is let land. */
    if (writing) { clearTimeout(writing); writing = null; await mirror(); }
    for (var i = 0; i < 50 && (pushing || dirty); i++) await new Promise(function (ok) { setTimeout(ok, 80); });
    stopSync();
    space = next;
    try { if (space) localStorage.setItem(SPACE_KEY, space); else localStorage.removeItem(SPACE_KEY); } catch (e) { /* private mode */ }
    rememberSpace(space);
    window.IVDB.team = null;
    window.IVDB.people = [];
    bump();
    await startSync();
    bump();
  };

  /* ----------------------------------------------------------- teams --- */
  function call(kind, name, args, fallback) {
    if (!client || !session) return Promise.reject(new Error('Sign in first'));
    return client[kind](name, args || {}).catch(function (e) {
      var err = new Error(said(e, fallback || 'That did not work. Try again.'));
      err.code = codeOf(e);
      throw err;
    });
  }
  /* ------------------------------------------------------- recurring ---
     A recurring project's schedule (convex/recurring.ts), in the space on
     screen. Each answers once the server has done it; the live query brings
     the schedule, and any draft it made, a moment later. A project that is
     not yet saved is waited for, so a schedule set up as the project is
     created finds it on the server. */
  function inSpace(args) { return space ? Object.assign({ team: space }, args) : args; }
  async function settled() {
    if (writing) { clearTimeout(writing); writing = null; await mirror(); }
    for (var i = 0; i < 80 && busy(); i++) await new Promise(function (ok) { setTimeout(ok, 100); });
  }
  window.IVDB.recurring = {
    save: async function (project, spec) {
      await settled();
      return call('mutation', 'recurring:save', inSpace(Object.assign({ project: String(project) }, spec)), 'We could not save the schedule.');
    },
    pause: function (project) { return call('mutation', 'recurring:pause', inSpace({ project: String(project) })); },
    resume: function (project) { return call('mutation', 'recurring:resume', inSpace({ project: String(project) })); },
    skip: function (project) { return call('mutation', 'recurring:skip', inSpace({ project: String(project) })); },
    createNow: function (project) { return call('mutation', 'recurring:createNow', inSpace({ project: String(project) }), 'We could not draft the invoice.'); },
    createMissed: function (project) { return call('mutation', 'recurring:createMissed', inSpace({ project: String(project) }), 'We could not draft the invoices.'); },
    remove: function (project) { return call('mutation', 'recurring:remove', inSpace({ project: String(project) })); },
    setMail: function (on) {
      window.IVDB.prefs = Object.assign({}, window.IVDB.prefs, { mailRecurring: !!on });
      return call('mutation', 'recurring:setMail', { on: !!on });
    },
  };

  /* ------------------------------------------------------------ keys ---
     Settings -> Connections: keys another app reads this space with
     (convex/apiKeys.ts). `failed` is called when the list can't be had. */
  window.IVDB.keys = {
    watch: function (fn, failed) {
      if (!client || !session) return function () {};
      return client.onUpdate('apiKeys:list', inSpace({}), fn, failed);
    },
    create: function (name, write) {
      var args = inSpace(write ? { name: name, write: true } : { name: name });
      return call('mutation', 'apiKeys:create', Object.assign({ lines: true }, args), 'We could not make the key.').catch(function (e) {
        /* a server from before `lines` refuses the word, with no code */
        if (e.code) throw e;
        return call('mutation', 'apiKeys:create', args, 'We could not make the key.');
      });
    },
    /* apps let in with Allow (convex/oauth.ts); removed as a key is */
    watchApps: function (fn, failed) {
      if (!client || !session) return function () {};
      return client.onUpdate('apiKeys:apps', inSpace({}), fn, failed);
    },
    remove: function (id) { return call('mutation', 'apiKeys:remove', { key: id }, 'We could not remove it.'); },
  };

  window.IVDB.teams = {
    mine: function () { return call('query', 'teams:mine'); },
    watch: function (fn) {
      if (!client || !session) return function () {};
      return client.onUpdate('teams:mine', {}, fn, function () { /* signed out mid-watch */ });
    },
    members: function (team) { return call('query', 'teams:members', { team: team }); },
    watchMembers: function (team, fn) {
      if (!client || !session || !team) return function () {};
      return client.onUpdate('teams:members', { team: team }, fn, function () { /* removed */ });
    },
    create: function (name) { return call('mutation', 'teams:create', { name: name }, 'We could not create the company.'); },
    rename: function (team, name) { return call('mutation', 'teams:rename', { team: team, name: name }); },
    invite: function (team, email) { return call('mutation', 'teams:invite', { team: team, email: email }, 'We could not send the invitation.'); },
    revoke: function (invite) { return call('mutation', 'teams:revokeInvite', { invite: invite }); },
    respond: function (invite, accept) { return call('mutation', 'teams:respond', { invite: invite, accept: !!accept }); },
    setRole: function (team, user, role) { return call('mutation', 'teams:setRole', { team: team, user: user, role: role }); },
    remove: function (team, user) { return call('mutation', 'teams:removeMember', { team: team, user: user }); },
    leave: function (team) { return call('mutation', 'teams:leave', { team: team }); },
    /* the owner only; the company and its space go for everybody */
    destroy: function (team) { return call('mutation', 'teams:destroy', { team: team }, 'We could not delete the company.'); },
    /* The team's picture as a data URL, or null for its letter again. */
    setMark: function (team, mark) { return call('mutation', 'teams:setMark', mark ? { team: team, mark: mark } : { team: team }, 'We could not save the picture.'); },
    /* Move a project, with its time and invoices, from the space on screen
       to `to` (a team id, or '' for the personal space). Anything still
       being saved goes first; then the moved rows leave this desk at once,
       and from the shadow too, so the next save neither puts them back nor
       sends their deletion. The live query confirms it a moment later. */
    moveProject: async function (projectId, to) {
      for (var waited = 0; busy() && waited < 8000; waited += 100) {
        await new Promise(function (ok) { setTimeout(ok, 100); });
      }
      var args = { project: projectId };
      if (space) args.from = space;
      if (to) args.to = to;
      var out = await call('mutation', 'teams:moveProject', args, 'We could not move the project.');
      var IV = window.IV;
      if (IV) {
        var proj = (IV.projectsAll || IV.projects || []).filter(function (x) { return x.id === projectId; })[0];
        var gone = { projects: {}, entries: {}, invoices: {} };
        gone.projects[projectId] = true;
        (IV.entries || []).forEach(function (e) { if (e.project === projectId) gone.entries[e.id] = true; });
        (IV.invoices || []).forEach(function (i) { if (i.projectId === projectId || (proj && !i.projectId && i.project === proj.name)) gone.invoices[i.id] = true; });
        IV.projectsAll = (IV.projectsAll || []).filter(function (x) { return !gone.projects[x.id]; });
        IV.projects = (IV.projects || []).filter(function (x) { return !gone.projects[x.id]; });
        IV.entries = (IV.entries || []).filter(function (x) { return !gone.entries[x.id]; });
        IV.invoices = (IV.invoices || []).filter(function (x) { return !gone.invoices[x.id]; });
        Object.keys(gone).forEach(function (t) { if (shadow[t]) Object.keys(gone[t]).forEach(function (id) { delete shadow[t][id]; }); });
        if (typeof IV.recount === 'function') IV.recount();
        if (typeof IV.bump === 'function') IV.bump();
      }
      return out;
    },
  };

  /* --------------------------------------------------------- billing ---
     Stripe's own pages: checkout to start the Team plan, and the billing
     portal to change or cancel it. The card is typed there, never here. */
  async function billing(path, body) {
    var tok = session ? await fetchToken() : null;
    if (!tok) throw new Error('Sign in first');
    var r = await fetch('/api/billing?action=' + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + tok },
      body: JSON.stringify(body || {}),
    });
    var out = await r.json().catch(function () { return {}; });
    if (!r.ok || !out.url) {
      var err = new Error(out.error || 'Billing is not available right now.');
      err.code = out.code || null;
      throw err;
    }
    return out.url;
  }
  window.IVDB.billing = {
    checkout: function (interval) { return billing('checkout', { interval: interval === 'year' ? 'year' : 'month' }); },
    portal: function () { return billing('portal'); },
  };
  /* The live query makes a pull unnecessary; kept for callers that ask. */
  window.IVDB.pull = function () { if (latest && !busy()) apply(latest); return Promise.resolve(); };
  window.IVDB.refetch = window.IVDB.pull;
  window.IVDB.client = function () { return client; };
  window.IVDB.subscribe = function (fn) {
    subs.push(fn);
    return function () { subs = subs.filter(function (f) { return f !== fn; }); };
  };
  /* A getter, like every other rev in this project: a subscriber reads it
     at call time rather than capturing a number that has since moved. */
  Object.defineProperty(window.IVDB, 'rev', { configurable: true, get: function () { return rev; } });
})();
