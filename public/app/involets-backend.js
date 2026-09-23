/* window.IVDB — the desk, with a server behind it.

   Everything above this file is unchanged. The seventeen modules still read
   window.IV, window.IVACC, window.IVMAIL and window.IVSUP exactly as they did
   when all four lived in local storage; what changed is who answers. This
   file waits for those namespaces, then fills the same members IN PLACE —
   the convention the rest of the project already runs on (see CLAUDE.md,
   "Every shared namespace is pre-created and then filled IN PLACE") — so no
   screen has to know there is a database.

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
     same hazard data.9.js guards against. __installed is set at the END of
     boot, which is asynchronous, so it cannot be the guard for the file:
     a second evaluation would race straight past it. This one is set on the
     first synchronous pass. */
  if (window.IVDB.__loaded) return;
  window.IVDB.__loaded = true;


  var CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
  var DATA_KEY = 'involet.data.v4';

  var cfg = null;
  var sb = null;          // the supabase client
  var session = null;     // the auth session
  var me = null;          // profiles row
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

  /* ------------------------------------------------ this device, and its sign-in ---
   *
   * Every sign-in is recorded beside Supabase's own session row by
   * /api/session: which device, and the city and country the edge read. That
   * is what "Where you are signed in" lists, and what decides whether this
   * sign-in has to give a code (migration 0029, session_register).
   *
   * The device id is random and kept by this browser. It names the device so
   * a code passed here is remembered for thirty days; it proves nothing on its
   * own — the session row and the country do that on the server. */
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

  /* Tell the server about this session and learn whether it needs a code.
     Null when the server could not be asked — the database still enforces
     the rule on every read, so failing open here costs nothing. */
  async function registerSession(s) {
    var tok = s && s.access_token;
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

  async function sessionCall(action, body) {
    var tok = session && session.access_token;
    if (!tok) return { error: 'You are not signed in.' };
    try {
      var r = await fetch('/api/session?action=' + encodeURIComponent(action), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + tok },
        body: JSON.stringify(body || {}),
      });
      var out = await r.json().catch(function () { return {}; });
      if (!r.ok) return Object.assign({ error: out.error || 'That did not work. Try again.' }, out);
      return out;
    } catch (e) { return { error: 'Involets could not be reached. Try again.' }; }
  }

  /* Ten recovery codes, the shape IV2FA has always shown: XXXXX-XXXXX. */
  function freshRecoveryCodes() {
    var A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var out = [];
    for (var n = 0; n < 10; n += 1) {
      var b = new Uint8Array(10);
      window.crypto.getRandomValues(b);
      var c = '';
      for (var i = 0; i < 10; i += 1) c += A[b[i] % A.length];
      out.push(c.slice(0, 5) + '-' + c.slice(5));
    }
    return out;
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
      if (!cfg || !cfg.configured || !cfg.supabaseUrl || !cfg.supabaseKey) return false;
    } catch (e) {
      return false;
    }

    try {
      if (!window.supabase) await script(CDN);
      sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      });
    } catch (e) {
      return false;
    }

    var got = await sb.auth.getSession();
    session = got.data.session || null;
    /* Signed out, there is no account to wait for. */
    if (!session) window.IVDB.hydrated = true;

    /* Two ways to arrive holding a recovery session, and only one of them
       announces itself. Clicking the link in a reset email straight from
       Supabase fires PASSWORD_RECOVERY, handled below. Coming back from
       /confirm does not — that page already spent the token and merely
       navigated here, so the session restores as an ordinary one and the desk
       would open as if nothing had happened. The hash is what it left behind. */
    try {
      if (/(^|#)reset\b/.test(window.location.hash || '')) window.IVDB.recovering = true;
    } catch (e) { /* no location */ }

    sb.auth.onAuthStateChange(function (event, next) {
      session = next || null;
      if (event === 'SIGNED_OUT') { me = null; bump(); return; }

      /* A reset link does not sign you in to work — it hands over a session
         whose only purpose is choosing a new password. Without this the desk
         opened as if nothing had happened and the person was never asked,
         which is how a password reset silently does nothing. */
      if (event === 'PASSWORD_RECOVERY') { window.IVDB.recovering = true; }

      if (next) {
        /* A SESSION ARRIVING MEANS THE DESK MUST WAIT AGAIN.

           Signed out, boot() marks hydration done — correct, because nothing
           is coming. But that flag is what the document gates the desk on, so
           the moment signing in cleared the auth window the desk mounted
           immediately, on whatever window.IV still held: the SAMPLE. A first
           login on a new device opened Mira Alvarez's business, her clients
           and her invoices, and only a refresh — where a stored session makes
           the desk wait properly — showed the person their own work.

           Narrow on purpose. onAuthStateChange also fires for TOKEN_REFRESHED
           and INITIAL_SESSION, and blanking a working desk every time a token
           rolled over would be its own bug. Only an account that is not the
           one already loaded makes the desk wait. */
        var fresh = !me || me.id !== next.user.id;
        if (fresh) { window.IVDB.hydrated = false; bump(); }
        adopt(next).then(bump);
      }
    });

    if (cfg.env === 'staging') banner();

    install();
    if (session) await adopt(session);

    window.IVDB.online = true;
    watchForChangesElsewhere();
    /* "Active now" in Settings is only true if the desk says so now and
       then: every ten minutes, while the tab is open and signed in. */
    setInterval(function () {
      if (session && !window.IVDB.needs2fa && document.visibilityState !== 'hidden') registerSession(session);
    }, 10 * 60 * 1000);
    bump();
    return true;
  })().then(function (online) {
    /* Every false above means one thing: there is no backend, so nothing will
       ever arrive and the desk must not wait for it. Marking that per exit
       missed two of them — an unconfigured deployment answers 200 with
       configured:false, which is a SUPPORTED state, not a failure — and the
       document sat on "Waking up your workspace…" for good. One place, so the
       next exit added here cannot forget. */
    if (!online) window.IVDB.hydrated = true;
    return online;
  });

  /* The signed-in identity the desk reads is window.IV_SESSION ({name, email}).
     It is written here so the auth window, the console and the Support app all
     agree on who is at the desk. */
  async function adopt(s) {
    var q = await sb.from('profiles').select('id, email, name, role, avatar, avatar_photo, twofa_on, twofa_since, twofa_reset_at, onboarded_at, sections, root_owner').eq('id', s.user.id).maybeSingle();

    /* No profile row means the account is gone: the row is written by a
       trigger the moment auth.users gains one, so its absence is a deletion,
       not a race. The stored session outlives the account and would otherwise
       open an empty desk that silently fails every write — so end it here. */
    if (!q.data) {
      try { await sb.auth.signOut({ scope: 'local' }); } catch (e) { /* already gone */ }
      session = null; me = null;
      window.IV_SESSION = null;
      /* Nothing is coming now, so the desk must stop waiting for it — the
         flag was cleared on the way in and this is the path that never
         reaches pull(). */
      window.IVDB.hydrated = true;
      return null;
    }

    me = q.data;
    /* avatar: the picture is the ACCOUNT's, not the browser's. The toolbar
       extension and the Mac panel read it from the profile, so the desk has
       to as well or the three show three different faces. */
    window.IV_SESSION = { name: me.name || '', email: me.email, avatar: me.avatar || '', avatarPhoto: me.avatar_photo || '', staff: isStaffRole(me.role), role: me.role, sections: me.sections || null, rootOwner: !!me.root_owner };

    /* THE SECOND STEP, WHEN THIS SIGN-IN LOOKS UNUSUAL. The server decides
       (a device not verified in 30 days, or a country not seen in 90, on an
       account with 2FA on); the desk does not load the account's work until
       it is answered, and the database would refuse it anyway. */
    var gate = await registerSession(s);
    window.IVDB.needs2fa = gate && gate.needs2fa ? { factorId: gate.factorId, reason: gate.reason, place: gate.place } : null;
    if (window.IVDB.needs2fa) {
      window.IVDB.hydrated = true;
      bump();
      return me;
    }
    await pull();
    return me;
  }

  /* WHO COUNTS AS STAFF.

     This was role === 'staff' in four places. Migration 0017 gives the
     console real roles — owner, admin, support — and the first thing it does
     is turn the one existing staff row into an owner. Every one of those four
     comparisons would then have said false about the person who owns the
     console: no console, no staff console link, no staff side of Support.
     'staff' stays in the list because a row written before 0017 ran is still
     a staff row. */
  var STAFF_ROLES = ['owner', 'admin', 'support', 'staff'];
  function isStaffRole(role) { return STAFF_ROLES.indexOf(String(role || '')) !== -1; }

  function token() { return session && session.access_token; }

  async function api(path, body) {
    var r = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token() },
      body: JSON.stringify(body || {}),
    });
    var out = await r.json().catch(function () { return {}; });
    if (!r.ok) throw new Error(out.error || ('request failed: ' + r.status));
    return out;
  }

  /* Staging runs against production's database on purpose, so the only thing
     standing between a test and somebody's real invoice is knowing which one
     you are looking at. Drawn in the page rather than the design system: it
     has to survive a module failing to load, which is exactly when somebody
     is poking at staging. */
  function banner() {
    try {
      var bar = document.createElement('div');
      bar.setAttribute('role', 'status');
      bar.textContent = 'STAGING \u2014 this is the live database. Email goes to a test address, not to anybody.';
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
     IV.clients / IV.invoices, so the shapes here are the shapes they already
     expect — the column names are the only thing that differs, and they are
     mapped rather than leaked upward. */
  async function pull() {
    if (!sb || !session) return;
    var uid = session.user.id;

    var [clients, projects, entries, invoices, trash, biz, totals, ptotals] = await Promise.all([
      sb.from('clients').select('*').eq('user_id', uid),
      sb.from('projects').select('*').eq('user_id', uid),
      sb.from('entries').select('*').eq('user_id', uid),
      sb.from('invoices').select('*').eq('user_id', uid),
      sb.from('trash').select('*').eq('user_id', uid),
      sb.from('business_settings').select('*').eq('user_id', uid).maybeSingle(),
      sb.from('client_totals').select('*').eq('user_id', uid),
      sb.from('project_totals').select('*').eq('user_id', uid),
    ]);

    var IV = window.IV;
    if (!IV || !IV.__seeded) return;

    var tot = {};
    (totals.data || []).forEach(function (t) { tot[t.id] = t; });

    IV.clients = (clients.data || []).map(function (c) {
      var t = tot[c.id] || {};
      return {
        id: c.id, name: c.name, contact: c.contact, email: c.email, address: c.address,
        /* still derived, never stored — client_totals does the counting */
        outstanding: Number(t.outstanding || 0), unbilled: Number(t.unbilled || 0),
        projects: Number(t.projects || 0), overdue: !!t.overdue,
      };
    });

    var pt = {};
    (ptotals.data || []).forEach(function (t) { pt[t.id] = t; });

    /* What the account holds right now, which is what a later prune is
       allowed to delete from. */
    remember('clients', clients.data);
    remember('projects', projects.data);
    remember('entries', entries.data);
    remember('invoices', invoices.data);
    remember('trash', trash.data);

    IV.projectsAll = (projects.data || []).map(function (p) { return fromProjectRow(p, pt[p.id]); });
    IV.projects = IV.projectsAll.slice();
    IV.entries = (entries.data || []).map(fromEntryRow);
    /* A day key is usually one of the named ones, but anything outside the
       named week carries the ISO date instead — and so does everything the
       extension writes. IV.days is seeded with the named keys only, and a day
       with no row in that list is a day the Timesheet never draws, so those
       entries were simply absent. dayForIso either recognises the date as one
       of the named days or adds a day for it. */
    IV.entries.forEach(function (e) {
      if (IV.dayForIso && /^\d{4}-\d{2}-\d{2}$/.test(String(e.day || ""))) e.day = IV.dayForIso(e.day);
    });
    IV.invoices = (invoices.data || []).map(fromInvoiceRow);
    IV.trash = (trash.data || []).map(fromTrashRow);

    if (biz.data) {
      IV.business = fromBusinessRow(biz.data);
    } else {
      /* An account with no business_settings row yet kept whatever
         window.IV.business happened to hold — which, on a first sign-in, is
         the SAMPLE. The identity on the first invoice a new account exported
         was Mira Alvarez: her name, her Berlin address, and her IBAN in the
         payment block. Not a cosmetic leak; a stranger's bank details on a
         document going to a client.

         The account's own name and address are the only identity here, so
         everything that names somebody is cleared and only the neutral
         defaults — currency, tax label, numbering, the closing line — are
         kept. They are settings, not somebody. */
      IV.business = Object.assign({}, IV.business, {
        name: (me && me.name) || '',
        ownerName: (me && me.name) || '',
        occupation: '',
        contactName: '',
        contactTitle: '',
        address: '',
        phone: '',
        email: (me && me.email) || '',
        payment: '',
      });
    }

    /* Before the desk reads localStorage, not after. */
    await pullDeskState();
    await pullTwoFactor();
    watchDeskState();

    /* THE CRASH THIS FIXES.
       The seed also ships week, activity and revenue — a fortnight of sample
       rows naming Website Rewrite and Northgate Clinic. Replacing only
       projects/clients/entries/invoices left those three pointing at records
       that are no longer in the store, so the dashboard drew them and looking
       one up returned undefined: `undefined.trackedMinutes` on a project card,
       `undefined.contact` on a new invoice.

       IV.setData('empty') — the prototype's own empty desk — clears ten
       arrays, not five. This is that list, applied to a desk whose truth is
       now the server. None of the three has a table behind it yet, so they
       are emptied rather than filled with something invented; the screens
       already draw their own empty states. */
    IV.days = (IV.days && IV.days.length) ? IV.days : [{ key: 'today', label: 'Today', date: '' }];
    IV.week = { days: (IV.week && IV.week.days) || [], rows: [] };
    IV.activity = [];
    IV.revenue = [];

    /* The counts beside Projects, Clients and Invoices in the sidebar are
       seeded too, and read as the truth about a desk they know nothing about. */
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

    /* __empty meant one thing in the prototype: this is the fresh-account
       demo, so nothing it touches may overwrite the work saved from a real
       session. With a server there is no such hazard and the flag inverts
       into a bug — a new account's FIRST project would be refused by the very
       guard meant to protect it. Signed in, the server is the truth, an empty
       desk is just an empty desk, and every write belongs to somebody. */
    IV.__empty = false;

    if (typeof IV.recount === 'function') IV.recount();
    if (typeof IV.bump === 'function') IV.bump();

    /* The arrays are the account's now, so writing them back is safe. */
    hydrated = true;
    window.IVDB.hydrated = true;
    bump();
  }

  /* `totals` is the project_totals row, which is where tracked minutes come
     from — the view counts them, nothing stores them. Leaving trackedMinutes
     undefined here is what put `undefined.trackedMinutes` on screen. */
  function fromProjectRow(p, totals) {
    var t = totals || {};
    var tracked = Number(t.tracked_minutes || 0);
    var billedMinutes = p.billed_minutes || 0;
    return {
      id: p.id, name: p.name, clientId: p.client_id, tint: p.tint, model: p.model,
      rate: Number(p.rate), price: Number(p.price), billed: Number(p.billed),
      billedMinutes: billedMinutes, historyMinutes: p.history_minutes,
      trackedMinutes: tracked,
      /* recount() reads this to work out a project's opening figure; without
         it the first recount treats all of history as newly tracked. */
      baseMinutes: p.history_minutes || 0,
      /* Every screen that draws a project status reads it, and ProjectStatus
         renders nothing legible for undefined. */
      billing: (p.model === 'fixed'
        ? (Number(p.billed) >= Number(p.price) && Number(p.price) > 0)
        : (billedMinutes >= tracked && tracked > 0)) ? 'billed' : 'unbilled',
      archived: p.archived,
      client: (window.IV.clients.filter(function (c) { return c.id === p.client_id; })[0] || {}).name || '',
    };
  }
  function toProjectRow(p, uid) {
    return {
      user_id: uid, id: p.id, name: p.name || '', client_id: p.clientId || null,
      tint: p.tint || 'sky', model: p.model || 'hourly',
      rate: num(p.rate), price: num(p.price), billed: num(p.billed),
      billed_minutes: int(p.billedMinutes), history_minutes: int(p.historyMinutes),
      archived: !!p.archived,
    };
  }

  function fromEntryRow(e) {
    return {
      id: e.id, project: e.project_id, description: e.description, day: e.day,
      /* An old row may have no entry_date and an ISO `day`, and the loop in
         pull() is about to turn that day into a relative key so the Timesheet
         can draw it — which would throw away the only date the row had. Take
         it here, while it is still there. */
      date: e.entry_date || isoDate(e.day),
      start: e.start_time, minutes: e.minutes,
      billable: e.billable, billed: e.billed, running: e.running,
      note: e.note || undefined, share: e.share,
      startedAt: e.started_at || undefined,
    };
  }
  /* A trash item is { tid, kind, at, rec } plus whatever it holds —
     `projects` for a client, `entries` and `invoices` for a project, and
     `rolledBack` for an invoice. The row keeps the three it has columns for
     and everything else in payload, whole. */
  function toTrashRow(t, uid) {
    var payload = {};
    Object.keys(t).forEach(function (k) { if (k !== 'tid' && k !== 'kind' && k !== 'at') payload[k] = t[k]; });
    return {
      user_id: uid, id: String(t.tid || t.id), kind: t.kind || 'project', payload: payload,
      removed_at: new Date(Number(t.at) || Date.now()).toISOString(),
    };
  }
  function fromTrashRow(r) {
    var payload = r.payload || {};
    var t = Object.assign({}, payload, { tid: r.id, kind: r.kind, at: Date.parse(r.removed_at) || Date.now() });
    /* Nothing has written rows without a rec, but the Trash screen reads
       rec on every item, so one that lacks it is given its payload. */
    if (!t.rec) t.rec = payload;
    return t;
  }

  function toEntryRow(e, uid) {
    return {
      user_id: uid, id: e.id, project_id: e.project || null,
      description: e.description || '', day: e.day || 'today',
      /* The store carries a day KEY and, for rows outside the named week, no
         date at all — so this was writing null on every entry and the column
         has been empty since it was added. Resolving the key here is the only
         place that CAN: 'today' and 'thursday' mean something relative to the
         day the person is having, which the browser knows and the server does
         not. Anything reading these rows later gets a real date. */
      entry_date: isoDate(e.date) || isoDate(dayDate(e.day || 'today')),
      start_time: e.start || '',
      minutes: int(e.minutes), billable: e.billable !== false,
      billed: !!e.billed, running: !!e.running,
      note: e.note || null, share: !!e.share,
      /* Carried through rather than recomputed. Dropping it on a sync would
         reset the clock on a timer the extension started, and the entry would
         quietly bank the wrong figure when it stopped. */
      started_at: e.running ? (e.startedAt || new Date().toISOString()) : null,
    };
  }

  /* One spelling for both stamps on a document. They were written out
     separately and would have drifted the first time either was touched. */
  function stamp(at) {
    return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function fromInvoiceRow(i) {
    return {
      id: i.id, clientId: i.client_id, project: i.project, status: i.status,
      currency: i.currency, issued: i.issued, due: i.due,
      amount: Number(i.amount), subtotal: Number(i.subtotal),
      tax: Number(i.tax), total: Number(i.total),
      lines: i.lines || [], pay: i.pay || [],
      /* What it consumed, so rolling it back can put back exactly that —
         see migration 0031. Absent on an invoice raised before this. */
      projectId: i.project_id || '',
      entryIds: Array.isArray(i.entry_ids) ? i.entry_ids : [],
      posted: i.posted || undefined,
      sentAt: i.sent_at || undefined,
      sentOn: i.sent_at ? stamp(i.sent_at) : undefined,
      paidAt: i.paid_at || undefined,
      paidOn: i.paid_at ? stamp(i.paid_at) : undefined,
      client: (window.IV.clients.filter(function (c) { return c.id === i.client_id; })[0] || {}).name || '',
    };
  }
  function toInvoiceRow(i, uid) {
    return {
      user_id: uid, id: i.id, client_id: i.clientId || null, project: i.project || '',
      status: i.status || 'draft', currency: i.currency || 'USD',
      issued: iso(i.issued), due: iso(i.due),
      amount: num(i.amount), subtotal: num(i.subtotal), tax: num(i.tax), total: num(i.total),
      lines: i.lines || [], pay: i.pay || [],
      project_id: i.projectId || null,
      entry_ids: Array.isArray(i.entryIds) ? i.entryIds : [],
      posted: i.posted || null,
      /* Both moments, because both are facts about the document rather than
         opinions about it: when it went, and when it was settled. sent_at
         was missing, so the day an invoice was sent survived only as long as
         the tab was open. */
      sent_at: i.sentAt || null,
      paid_at: i.paidAt || null,
    };
  }

  function fromBusinessRow(b) {
    return {
      name: b.name, ownerName: b.owner_name || '', occupation: b.occupation || '',
      contactName: b.contact_name || '', contactTitle: b.contact_title || '',
      address: b.address, email: b.email, phone: b.phone,
      accent: b.accent, currency: b.currency, currencyCode: b.currency_code || '', taxLabel: b.tax_label,
      taxRate: Number(b.tax_rate), payment: b.payment, footer: b.footer,
      timeZone: b.time_zone || '',
      invoicePrefix: b.invoice_prefix || 'INV-',
      invoiceNext: Number(b.invoice_next) || 1,
      paymentTerms: b.payment_terms || '14 days',
    };
  }

  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function int(v) { var n = parseInt(v, 10); return isFinite(n) ? n : 0; }
  /* entry_date is a date column, so anything that is not one has to arrive as
     null — a stray key would fail the upsert and take the whole sync with it,
     not just the row. */
  function isoDate(v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : null; }
  /* Read off window at call time: this file is evaluated while the page is
     still assembling and the store's day map is not ours to snapshot. */
  function dayDate(key) {
    var IV = window.IV;
    return (IV && IV.isoForDay) ? IV.isoForDay(key) : null;
  }
  /* The screens carry dates as '12 Aug' as often as ISO; only a real date
     goes to a date column, and anything else stays null rather than throwing
     the whole sync away. */
  function iso(v) {
    if (!v) return null;
    if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
    var d = new Date(v);
    return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
  }

  /* One person's desk is dozens of rows, not thousands, so the write is a
     mirror rather than a change log: upsert what is here, delete what is not.
     That keeps IV.persist's contract — "the arrays are the truth" — instead of
     asking thirty screens to start reporting what they touched. */
  var writing = null;
  var pushing = false;
  /* Nothing may be written before the first read has finished.

     IV.persist() can fire from the desk mounting while pull() is still in
     flight, and at that moment window.IV is still the SAMPLE — so the first
     write uploaded Mira Alvarez's business record, her bank details and her
     projects into a real account, and every later read faithfully returned
     them. The database had "Mira Alvarez / mira@involets.com" under a real
     person's id because of this.

     One flag, and it is deliberately never reset on error: a failed pull must
     leave the account untouched rather than overwrite it with whatever the
     browser happens to be holding. */
  var hydrated = false;
  /* A write that arrived mid-push used to be DROPPED — `if (pushing) return`
     and nothing else. The arrays in memory still had it, so the desk looked
     right and the server never heard: a project created while an earlier push
     was in flight existed only in the tab that made it, until the NEXT write
     happened to carry it up. Making the same thing twice appeared to fix it,
     because the second push mirrors everything including the first.

     This is a whole-state mirror rather than a change log, so one extra run
     after the current one catches everything that arrived while it was busy. */
  var dirty = false;

  /* THE DESK ONLY EVER READ ONCE.

     pull() runs when the session is adopted and mirror() pushes from then on,
     so anything changed anywhere ELSE — the extension editing an entry, a
     second tab, another machine — stayed invisible here until the page was
     reloaded. Giving the extension a way to write entries is what made the
     gap something you can watch happen: edit a row in the popup, look at the
     Timesheet behind it, and it still says what it said before.

     Coming back to the tab is the moment to ask again. It is cheap, it is
     exactly when somebody is most likely to have just changed something
     somewhere else, and it cannot fight a local write because anything
     pending or in flight skips it — pulling on top of an edit that has not
     been pushed yet would undo the edit. */
  var lastPull = 0;
  async function refetch(force) {
    if (!sb || !session || !hydrated) return;
    if (pushing || dirty || writing) return;
    var now = Date.now();
    if (!force && now - lastPull < 4000) return;
    lastPull = now;
    try {
      await pull();
      bump();
    } catch (e) {
      /* Offline, or a request that failed: the desk keeps what it has rather
         than emptying itself over a bad connection. */
    }
  }
  window.IVDB.refetch = function () { return refetch(true); };

  function watchForChangesElsewhere() {
    try {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') refetch();
      });
      window.addEventListener('focus', function () { refetch(); });
    } catch (e) { /* no document to watch */ }
  }

  async function mirror() {
    if (!sb || !session) return;
    if (!hydrated) return;
    var IV = window.IV;
    if (!IV || !IV.__seeded) return;
    if (pushing) { dirty = true; return; }
    pushing = true;
    dirty = false;
    window.IVDB.syncing = true;
    bump();

    var uid = session.user.id;
    try {
      var clients = IV.clients.map(function (c) {
        return { user_id: uid, id: c.id, name: c.name || '', contact: c.contact || '', email: c.email || '', address: c.address || '' };
      });
      var projects = (IV.projectsAll || IV.projects).map(function (p) { return toProjectRow(p, uid); });
      var entries = IV.entries.map(function (e) { return toEntryRow(e, uid); });
      var invoices = IV.invoices.map(function (i) { return toInvoiceRow(i, uid); });
      var trash = (IV.trash || []).map(function (t) { return toTrashRow(t, uid); });

      /* Parents first, children after: entries point at projects and projects
         point at clients, and the foreign keys are real here. */
      if (clients.length) await sb.from('clients').upsert(clients, { onConflict: 'user_id,id' });
      if (projects.length) await sb.from('projects').upsert(projects, { onConflict: 'user_id,id' });
      if (entries.length) await sb.from('entries').upsert(entries, { onConflict: 'user_id,id' });
      if (invoices.length) await sb.from('invoices').upsert(invoices, { onConflict: 'user_id,id' });

      /* THE TRASH IS SAVED BEFORE ANYTHING IS DELETED, AND CHECKED.
         It was never written to the account at all: deleting an invoice
         pruned its row below while its only other copy sat in a trash that
         the next pull replaced with this empty table. The trash now holds
         whole projects' time and invoices too, so the order matters — if
         the trash cannot be saved, nothing that moved into it is deleted
         from where it was. */
      if (trash.length) {
        var saved = await sb.from('trash').upsert(trash, { onConflict: 'user_id,id' });
        if (saved.error) throw new Error('the trash could not be saved (' + saved.error.message + ')');
      }

      /* Deletes run children first, for the same reason in reverse. */
      await prune('entries', uid, entries);
      await prune('invoices', uid, invoices);
      await prune('projects', uid, projects);
      await prune('clients', uid, clients);
      await prune('trash', uid, trash);

      if (IV.business) {
        var b = IV.business;
        await sb.from('business_settings').upsert({
          user_id: uid, name: b.name || '', owner_name: b.ownerName || '', occupation: b.occupation || '',
          contact_name: b.contactName || '', contact_title: b.contactTitle || '',
          address: b.address || '', email: b.email || '',
          phone: b.phone || '', accent: b.accent || '#4F5CB2', currency: b.currency || '$',
          currency_code: b.currencyCode || null,
          tax_label: b.taxLabel || 'VAT', tax_rate: num(b.taxRate), payment: b.payment || '',
          footer: b.footer || '', time_zone: b.timeZone || '',
          invoice_prefix: b.invoicePrefix || 'INV-',
          invoice_next: Math.max(1, parseInt(b.invoiceNext, 10) || 1),
          payment_terms: b.paymentTerms || '14 days',
        }, { onConflict: 'user_id' });
      }
    } catch (e) {
      /* A failed sync must not take the desk down with it. The arrays in
         memory are still right; the next write tries again. */
      if (window.console) console.warn('Involets: could not sync this change —', e.message);
    } finally {
      pushing = false;
      if (dirty) {
        /* A new task rather than a direct call: this runs inside the finally
           of the push it is replacing, and however many writes land in a row
           the stack stays flat. */
        setTimeout(mirror, 0);
      } else {
        window.IVDB.syncing = false;
        bump();
      }
    }
  }

  /* WHAT THE DESK DELETES IS WHAT THE DESK DELETED.
   *
   * This used to be "delete everything that is not in my list", which is a
   * reasonable thing for the only writer to say and a catastrophic thing for
   * one writer among several. The desk reads once, at sign-in. Anything that
   * arrives afterwards from somewhere else -- the menu bar app, the
   * extension, a second tab -- is not in its list, has never been in its
   * list, and was therefore deleted by the next thing that saved here.
   *
   * A minute tracked on the Mac would appear in the database, and then
   * vanish the moment the desk wrote anything at all. That is what the
   * comment above refetch() half-predicted: giving the extension a way to
   * write entries made the gap something you can watch happen. It was worse
   * than a gap.
   *
   * So the rule is the honest one: a row is deleted only if the desk HAD it
   * and no longer does. `seen` is what came back from the last pull, brought
   * up to date after every successful push, so a row created here and then
   * removed here is still pruned — and a row the desk has never heard of is
   * left exactly alone. */
  var seen = {};

  function remember(table, rows) {
    seen[table] = (rows || []).map(function (r) { return r.id; });
  }

  async function prune(table, uid, keep) {
    var local = {};
    keep.forEach(function (r) { local[r.id] = true; });
    var gone = (seen[table] || []).filter(function (id) { return !local[id]; });
    remember(table, keep);
    if (!gone.length) return;
    await sb.from(table).delete().eq('user_id', uid).in('id', gone);
  }

  /* ------------------------------------------------- the desk's own state ---

     Two tables were created and never used, and everything they were for
     stayed in this browser: the brand and its logo, the payment methods an
     invoice snapshots, the profile photo, the wallpaper, which add-ons are
     installed, and where the windows sit.

     That is why an uploaded logo never reached an invoice, and why a real
     invoice carried Mira Alvarez's bank details — with nothing saved,
     payMethods falls back to the seed.

     The desk reads these keys from localStorage as it mounts, so the server
     copy is written there BEFORE it does, and mirrored back on every save. */

  var DESK_KEYS = {
    /* Versioned by the modules that own them — see CLAUDE.md on why the
       version is in the key. If either module bumps its key, bump it here in
       the same change or the desk silently stops syncing. */
    'involet.desktop.v7': { table: 'desktop_state', column: 'state' },
    'involet.store.meta.v1': { table: 'store_meta', column: 'meta' },
  };

  /* TWO-FACTOR WAS WRITTEN AND NEVER READ.
   *
   * enable2FA puts the secret and the recovery codes in two_factor and holds
   * a copy in ACC.__twofa for the rest of that page load. Nothing ever loaded
   * it back. So the moment you reloaded — let alone opened another browser —
   * __twofa was undefined, Settings said the authenticator was Off, and the
   * gate had no secret to check a code against. The row was there the whole
   * time; nobody asked for it.
   *
   * A TOTP secret has to be readable by the account it belongs to or it
   * cannot verify anything. two_factor is behind RLS, so only that account
   * can read this. */
  async function pullTwoFactor() {
    var ACC = window.IVACC;
    if (!sb || !session || !ACC) return;
    var r = await sb.from('two_factor').select('secret, codes, enabled_at')
      .eq('user_id', session.user.id).maybeSingle();
    if (r.error || !r.data || !r.data.secret) { ACC.__twofa = null; return; }
    var when = r.data.enabled_at ? new Date(r.data.enabled_at) : null;
    ACC.__twofa = {
      on: true,
      secret: r.data.secret,
      codes: r.data.codes || [],
      /* The same shape the local store writes, so the panel reads one thing. */
      since: when && !isNaN(when.getTime())
        ? when.getDate() + ' ' + (window.IV && window.IV.MONTHS_SHORT ? window.IV.MONTHS_SHORT[when.getMonth()] : (when.getMonth() + 1)) + ' ' + when.getFullYear()
        : '',
    };
  }

  async function pullDeskState() {
    if (!sb || !session) return;
    var uid = session.user.id;

    var rows = await Promise.all(Object.keys(DESK_KEYS).map(function (key) {
      var t = DESK_KEYS[key];
      return sb.from(t.table).select(t.column).eq('user_id', uid).maybeSingle();
    }));

    Object.keys(DESK_KEYS).forEach(function (key, i) {
      var t = DESK_KEYS[key];
      var value = rows[i] && rows[i].data ? rows[i].data[t.column] : null;
      /* The copy we started from. A push compares against this to work out
         which keys this browser actually changed. */
      deskBase[key] = value && Object.keys(value).length ? value : null;
      try {
        if (value && Object.keys(value).length) {
          /* THE PULL USED TO REPLACE, AND REPLACING DESTROYS.
           *
           * A push that has not gone out yet lives only in this browser, and
           * overwriting local storage with the server copy threw it away.
           * That is how a payment method added in one browser disappeared
           * from the browser that added it: the server had none, the next
           * pull wrote none over the top, and the desk then saved none back.
           *
           * So the pull rescues rather than replaces. It never overrides a
           * value the server actually has — a stale tab must not resurrect
           * old work — but where the server has nothing and this browser has
           * something, this browser's is kept.
           *
           * Only for state belonging to THIS account. An unstamped copy, or
           * one stamped with somebody else, is not ours to merge: the desk
           * answers a missing key with the sample, and that is how a
           * stranger's bank details reach a real invoice. */
          var mine = readLocal(key);
          var keep = mine && mine.__account && mine.__account === uid ? rescue(value, mine) : value;
          keep.__account = uid;
          deskBase[key] = keep;
          window.localStorage.setItem(key, JSON.stringify(keep));
        } else if (key === 'involet.desktop.v7') {
          /* Nothing saved yet. Write an empty desk rather than leaving the key
             absent: absent means "no saved state", and the desk answers that
             with the seed — which is how somebody else's IBAN ends up on a
             real invoice. */
          window.localStorage.setItem(key, JSON.stringify({ payMethods: [], brand: {}, installed: [] }));
        } else {
          window.localStorage.removeItem(key);
        }
      } catch (e) { /* storage blocked; the desk still runs, it just forgets */ }
    });
  }

  /* Saves come from inside the desk, which knows nothing about any of this and
     should not have to. Wrapping setItem keeps that true: the desk writes
     where it always wrote, and the write is forwarded. */
  var deskWrites = {};
  /* What the server held when this browser last read or wrote it, per key. */
  var deskBase = {};

  /* THE DESK IS ONE BLOB, AND TWO BROWSERS BOTH WRITE ALL OF IT.
   *
   * Every save sends the whole desk — windows, wallpaper, dock, payment
   * methods, the lot — and the last write won. So a second browser open at
   * the same time did not merely fail to see a payment method added in the
   * first: it wrote its own copy over the top, and the method was gone from
   * the account. The same for a pinned dock item. Nothing failed; the write
   * succeeded, carrying an older idea of the desk.
   *
   * A three-way merge fixes it at the granularity the state actually has,
   * which is its top-level keys. For each one:
   *
   *   changed here since we pulled  ->  ours
   *   otherwise                     ->  theirs
   *
   * So a browser that never touched payMethods cannot erase them, and one
   * that did — including emptying them deliberately — still wins. Windows and
   * geometry merge the same way, which is what keeps "carry my layout across
   * devices" true without it trampling everything else.
   *
   * Per-key and not per-field: two browsers editing the SAME key at the same
   * moment still resolve last-write-wins, and that is the honest limit of a
   * merge with no per-field clock behind it. */
  function readLocal(key) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  /* Empty enough that the server plainly does not have it: an absent key, a
     null, an empty list, an empty object, an empty string. Zero and false are
     answers, not absences. */
  function blank(v) {
    if (v === undefined || v === null || v === '') return true;
    if (Array.isArray(v)) return v.length === 0;
    if (typeof v === 'object') return Object.keys(v).length === 0;
    return false;
  }

  /* Server wins everywhere it has something to say; this browser fills the
     silences. */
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
      /* Either we changed it, or nobody on the server has it at all. */
      if (mine !== was || !Object.prototype.hasOwnProperty.call(theirs, k)) out[k] = ours[k];
    });
    /* A key we deleted, which the base had and we no longer do. */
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

    var native = window.localStorage.setItem.bind(window.localStorage);
    window.localStorage.setItem = function (key, value) {
      native(key, value);
      if (!DESK_KEYS[key] || !session) return;
      if (deskWrites[key]) clearTimeout(deskWrites[key]);
      /* The desk saves on every drag frame; a push per frame would be one
         request per pixel. */
      deskWrites[key] = setTimeout(function () {
        deskWrites[key] = null;
        var t = DESK_KEYS[key];
        var parsed;
        try { parsed = JSON.parse(value); } catch (e) { return; }
        sb.from(t.table).select(t.column).eq('user_id', session.user.id).maybeSingle()
          .then(function (got) {
            var theirs = got && got.data ? got.data[t.column] : null;
            var merged = mergeDesk(deskBase[key], theirs, parsed);
            /* Whose desk this is. The desk itself has no idea there are
               accounts, so it is stamped here, on the way past. */
            merged.__account = session.user.id;
            var row = { user_id: session.user.id };
            row[t.column] = merged;
            return sb.from(t.table).upsert(row, { onConflict: 'user_id' }).then(function (r) {
              if (r && r.error) {
                if (window.console) console.warn('Involets: could not save the desk —', r.error.message);
                return;
              }
              /* What the server now holds, and what the next push compares
                 against. Without this every push after the first would think
                 it had changed everything. */
              deskBase[key] = merged;
              /* Anything the merge brought back from the other browser has to
                 reach this one too, or it would be pushed away again on the
                 very next save. */
              if (JSON.stringify(merged) !== JSON.stringify(parsed)) {
                try { native(key, JSON.stringify(merged)); } catch (e) { /* storage blocked */ }
              }
            });
          });
      }, 800);
    };
  }

  /* ------------------------------------------------------------ install --- */

  /* The sample, in this browser.

     involets-accounts.js and involets-support-store.js seed themselves on
     load — two fake accounts, four support tickets belonging to Priya Raman
     and Mira Alvarez — because a prototype in one browser has nowhere else to
     get them. The adapters below replace the READ methods when there is a
     server, so none of it reaches the screen; but the rows are still sitting
     in this person's storage, and the moment a session drops the desk would
     fall back to showing somebody else's support tickets.

     Emptied rather than removed: these files re-seed when the key is absent,
     which is the leak again one reload later. Emptied only when online, so
     opening the document off disk still gets its sample. */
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

  /* IV.persist is the single funnel every write already goes through — thirty
     screens call it and none of them will need to change. */
  function installStore() {
    var IV = window.IV;
    /* __seeded says data.9.js has run. It does NOT say involets-store.jsx has,
       and that file defines IV.persist as part of its own install — so
       overriding on __seeded alone is a race this lost about half the time:
       the override went on, the store installed a moment later and replaced
       it, and every write after that went to local storage and nowhere else.
       Silently, because the desk looked identical either way.

       __store is the flag the store sets when it has finished. Wait for that. */
    if (!IV || !IV.__seeded || !IV.__store) { setTimeout(installStore, 30); return; }

    var localPersist = IV.persist;

    IV.persist = function () {
      if (!session) return localPersist && localPersist.call(IV);
      if (writing) clearTimeout(writing);
      writing = setTimeout(function () { writing = null; mirror(); }, 400);
    };

    /* Signing out must not leave one person's work in the next person's
       browser. The server copy is the real one now. */
    IV.forget = function () {
      try { window.localStorage.removeItem(DATA_KEY); } catch (e) {}
    };

    IV.reload = function () { return pull(); };
  }

  /* IVACC kept accounts, verification and the 2FA record in local storage.
     Auth and verification are Supabase's now; what stays here is the 2FA
     record, because IV2FA still does the arithmetic in the browser through
     crypto.subtle and only ever needed somewhere to keep the secret. */
  function installAccounts() {
    var ACC = window.IVACC;
    if (!ACC) { setTimeout(installAccounts, 30); return; }

    ACC.find = function (email) {
      if (!me) return null;
      if (String(email || '').toLowerCase() !== String(me.email).toLowerCase()) return null;
      return { email: me.email, name: me.name, verified: true, since: me.created_at, twofa: ACC.__twofa || null };
    };

    /* Supabase will not sign in an unconfirmed address at all, so by the time
       anything here can ask, the answer is yes. The gate screen is reached
       from the sign-in error instead — see IVDB.auth.signIn. */
    ACC.isVerified = function () { return true; };

    ACC.sendVerification = function (email) {
      return sb.auth.resend({ type: 'signup', email: String(email || '').trim().toLowerCase() });
    };

    ACC.twofa = function () { return ACC.__twofa || null; };

    ACC.enable2FA = function (email, secret, codes) {
      var record = {
        on: true, secret: secret, since: ACC.stamp(),
        codes: codes.map(function (c) { return { code: c, used: false }; }),
      };
      ACC.__twofa = record;
      sb.from('two_factor').upsert({
        user_id: session.user.id, secret: secret,
        codes: record.codes,
      }, { onConflict: 'user_id' }).then(function () {
        window.IVMAIL.send({
          to: me.email, name: me.name, kind: 'security',
          subject: 'Two-factor authentication is on',
          lines: [
            'An authenticator app was added to your account ' + record.since + '.',
            'If this was not you, change your password and remove the app in Settings.',
          ],
        });
      });
      return record;
    };

    ACC.disable2FA = function () {
      ACC.__twofa = null;
      sb.from('two_factor').delete().eq('user_id', session.user.id).then(function () {
        window.IVMAIL.send({
          to: me.email, name: me.name, kind: 'security',
          subject: 'Two-factor authentication is off',
          lines: ['The authenticator app was removed from your account. Only your password protects it now.'],
        });
      });
      return null;
    };

    ACC.spendRecoveryCode = function (email, code) {
      var rec = ACC.__twofa;
      if (!rec) return false;
      var want = String(code || '').replace(/[^a-z0-9]/gi, '').toLowerCase();
      var hit = rec.codes.filter(function (c) {
        return !c.used && c.code.replace(/-/g, '').toLowerCase() === want;
      })[0];
      if (!hit) return false;
      hit.used = true;
      /* Spent on the account, not just in this tab: the same code must not
         work again in another browser. */
      sb.from('two_factor').update({ codes: rec.codes }).eq('user_id', session.user.id)
        .then(function (r) {
          if (r && r.error && window.console) console.warn('Involets: a recovery code was spent but not recorded —', r.error.message);
        });
      sb.from('two_factor').update({ codes: rec.codes }).eq('user_id', session.user.id);
      return true;
    };

    ACC.replaceRecoveryCodes = function (email, codes) {
      var rec = ACC.__twofa;
      if (!rec) return null;
      rec.codes = codes.map(function (c) { return { code: c, used: false }; });
      sb.from('two_factor').update({ codes: rec.codes }).eq('user_id', session.user.id);
      return rec.codes;
    };
  }

  /* IVMAIL was an outbox that never sent. It sends now — the argument shape
     is untouched, so the eight call sites do not change — and the list the
     Support app and the console read is mail_log rather than local storage. */
  function installMail() {
    var MAIL = window.IVMAIL;
    if (!MAIL) { setTimeout(installMail, 30); return; }

    var cache = [];

    async function refresh() {
      if (!session) return;
      var q = await sb.from('mail_log').select('*').order('sent_at', { ascending: false }).limit(200);
      cache = (q.data || []).map(function (m) {
        return {
          id: m.id, to: m.to_address, name: m.name, subject: m.subject, kind: m.kind,
          lines: m.lines || [], action: m.action, ref: m.ref,
          when: new Date(m.sent_at).toLocaleString(), at: new Date(m.sent_at).getTime(),
          read: m.read, status: m.status,
        };
      });
      bump();
    }

    MAIL.all = function () { return cache.slice(); };
    MAIL.to = function (a) {
      var k = String(a || '').toLowerCase();
      return cache.filter(function (m) { return m.to === k; });
    };
    MAIL.unread = function (a) {
      var k = String(a || '').toLowerCase();
      return cache.filter(function (m) { return m.to === k && !m.read; }).length;
    };

    MAIL.send = function (m) {
      /* Optimistic: the desk says "sent" the moment the click lands, and the
         row is reconciled when the endpoint answers. A rejected send leaves a
         failed row in the outbox rather than nothing at all. */
      var local = {
        id: 'pending-' + Date.now(), to: String(m.to || '').toLowerCase(), name: m.name || '',
        subject: m.subject, kind: m.kind || 'notice', lines: m.lines || [],
        action: m.action || null, ref: m.ref || null,
        when: window.IVACC.stamp(), at: Date.now(), read: false, status: 'queued',
      };
      cache = [local].concat(cache);
      bump();

      api('/api/mail/send', m).then(refresh).catch(function (e) {
        local.status = 'failed';
        if (window.console) console.warn('Involets: the message was not sent —', e.message);
        bump();
      });
      return local;
    };

    MAIL.markRead = function (id) {
      cache = cache.map(function (m) { return m.id === id ? Object.assign({}, m, { read: true }) : m; });
      bump();
      api('/api/mail/read', { id: id }).catch(function () {});
    };

    MAIL.markAllRead = function () {
      cache = cache.map(function (m) { return Object.assign({}, m, { read: true }); });
      bump();
      api('/api/mail/read', {}).catch(function () {});
    };

    MAIL.refresh = refresh;
    window.IVDB.__refreshMail = refresh;
  }

  /* --------------------------------------------------------------- auth --- */

  window.IVDB.auth = {
    /* Sign-up does not open a desk: Supabase sends the confirmation and the
       account cannot sign in until the address is proved, which is the gate
       the prototype drew by hand. */
    signUp: async function (email, password, name) {
      await ready;
      var r = await sb.auth.signUp({
        email: String(email || '').trim().toLowerCase(),
        password: password,
        options: { data: { name: name || '' }, emailRedirectTo: (cfg.appUrl || location.origin) + '/#verified' },
      });
      if (r.error) {
        /* The cap is Supabase's protection for a new sending domain, not
           anything the person did. Saying "email rate limit exceeded" to
           somebody trying to sign up explains nothing they can act on. */
        if (/rate limit/i.test(r.error.message)) {
          throw new Error('We are sending more mail than usual just now. Try again in a few minutes.');
        }
        throw new Error(r.error.message);
      }
      return { pendingVerification: !r.data.session, email: email };
    },

    signIn: async function (email, password) {
      await ready;
      var r = await sb.auth.signInWithPassword({
        email: String(email || '').trim().toLowerCase(), password: password,
      });
      if (r.error) {
        /* The one error worth naming: a real account that never confirmed.
           Everything else stays deliberately vague. */
        if (/confirm/i.test(r.error.message)) {
          var e = new Error('Confirm your email address before signing in.');
          e.needsVerification = true;
          throw e;
        }
        throw new Error('That email and password do not match an account.');
      }
      session = r.data.session;
      await adopt(session);
      return me;
    },

    /* The typed code, for when the link is gone.

       Corporate mail scanners fetch every URL in an incoming message, which
       spends a one-time token before the person has read the email — they
       click and are told the link expired. The code in the same message is
       the way through, and this is what spends it.

       `type` is 'signup' for a confirmation and 'recovery' for a reset; both
       return a session, but a recovery session is only good for setting a
       password. */
    /* Null means setup never finished — which is what happens when somebody
       confirms by the link in the email instead of typing the code, because
       that route skips the last two steps entirely. */
    needsOnboarding: function () { return !!(me && !me.onboarded_at); },

    /* The address you SIGN IN with, which is not the address on your
       invoices. Settings read the business email for this and showed it under
       "Sign-in", so an account whose company address differs from its login —
       which is most of them — was told it signs in as somebody it does not. */
    email: function () { return (me && me.email) || (session && session.user && session.user.email) || ''; },

    /* When Supabase confirmed that address, as an ISO string, or '' if it
       cannot say. The screen printed a fixed date next to a Verified badge,
       which is a claim about somebody's account invented at design time. */
    emailConfirmedAt: function () {
      var u = session && session.user;
      return (u && (u.email_confirmed_at || u.confirmed_at)) || '';
    },

    /* ---- two-factor, enforced by Auth and the database (migration 0029) ---- */

    /* The code at sign-in, when the server asked for one. Auth checks it and
       raises the session to aal2; the server then trusts this device for 30
       days, and the account's work loads. */
    verify2fa: async function (code) {
      await ready;
      var gate = window.IVDB.needs2fa;
      if (!sb || !session || !gate) return { error: 'Nothing is waiting for a code.' };
      var factorId = gate.factorId;
      if (!factorId) {
        var lf = await sb.auth.mfa.listFactors();
        var f = lf.data && (lf.data.totp || []).filter(function (x) { return x.status === 'verified'; })[0];
        factorId = f && f.id;
      }
      if (!factorId) return { error: 'No authenticator is set up on this account.' };
      var r = await sb.auth.mfa.challengeAndVerify({ factorId: factorId, code: String(code || '').replace(/\s/g, '') });
      if (r.error) return { error: 'That code is not right. Codes change every thirty seconds.' };
      var got = await sb.auth.getSession();
      session = got.data.session || session;
      var again = await registerSession(session);
      if (again && again.needs2fa) return { error: 'That did not go through. Try the next code.' };
      window.IVDB.needs2fa = null;
      window.IVDB.hydrated = false;
      bump();
      await pull();
      bump();
      return { ok: true };
    },

    /* A recovery code instead, when the phone is gone. The server spends it
       and removes the lost authenticator; Settings then asks for a new one. */
    recover2fa: async function (code) {
      await ready;
      var out = await sessionCall('recover', { code: code });
      if (out.error) return out;
      if (me) me.twofa_reset_at = new Date().toISOString();
      window.IVDB.needs2fa = null;
      window.IVDB.hydrated = false;
      bump();
      await registerSession(session);
      await pull();
      bump();
      return { ok: true };
    },

    /* Where 2FA stands for this account and this session. */
    twofa: async function () {
      await ready;
      if (!sb || !session) return { on: false };
      var lf = await sb.auth.mfa.listFactors();
      var f = lf.data && (lf.data.totp || []).filter(function (x) { return x.status === 'verified'; })[0];
      var aal = await sb.auth.mfa.getAuthenticatorAssuranceLevel();
      var left = 0;
      if (f) {
        var rc = await sb.rpc('recovery_codes_left');
        left = rc.data || 0;
      }
      return {
        on: !!f,
        factorId: f ? f.id : null,
        since: f ? (f.created_at || f.updated_at) : null,
        left: left,
        aal: (aal.data && aal.data.currentLevel) || 'aal1',
        /* Browser-only 2FA was removed (0029), or a recovery code was used:
           either way the account wants an authenticator set up again. */
        resetPending: !f && !!(me && me.twofa_reset_at),
      };
    },

    /* Raise this session to aal2 with a code, for the acts that ask again. */
    stepUp: async function (code) {
      await ready;
      var st = await window.IVDB.auth.twofa();
      if (!st.factorId) return { ok: true };
      var r = await sb.auth.mfa.challengeAndVerify({ factorId: st.factorId, code: String(code || '').replace(/\s/g, '') });
      if (r.error) return { error: 'That code is not right. Codes change every thirty seconds.' };
      var got = await sb.auth.getSession();
      session = got.data.session || session;
      await registerSession(session);
      return { ok: true };
    },

    /* Setting it up: a new TOTP factor from Auth, whose secret only Auth keeps
       after this screen. Half-finished attempts from before are cleared, or
       Auth refuses a second factor with the same name. */
    enroll2fa: async function () {
      await ready;
      if (!sb || !session) return { error: 'You are not signed in.' };
      var lf = await sb.auth.mfa.listFactors();
      var stale = ((lf.data && lf.data.all) || []).filter(function (x) { return x.status !== 'verified'; });
      for (var i = 0; i < stale.length; i += 1) { await sb.auth.mfa.unenroll({ factorId: stale[i].id }); }
      var r = await sb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Involets ' + new Date().toISOString().slice(0, 10), issuer: 'Involets' });
      if (r.error) return { error: r.error.message };
      return { factorId: r.data.id, qr: r.data.totp.qr_code, secret: r.data.totp.secret, uri: r.data.totp.uri };
    },

    /* The first code proves the app was added. Then the recovery codes, made
       here and shown once; the server keeps only their hashes. */
    confirm2fa: async function (factorId, code) {
      await ready;
      var r = await sb.auth.mfa.challengeAndVerify({ factorId: factorId, code: String(code || '').replace(/\s/g, '') });
      if (r.error) return { error: 'That code is not right. Codes change every thirty seconds.' };
      var got = await sb.auth.getSession();
      session = got.data.session || session;
      var codes = freshRecoveryCodes();
      var set = await sb.rpc('set_recovery_codes', { p_codes: codes });
      if (set.error) return { error: set.error.message };
      await sb.rpc('refresh_twofa');
      if (me) { me.twofa_reset_at = null; me.twofa_on = true; }
      await registerSession(session);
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
      return { codes: codes };
    },

    newRecoveryCodes: async function () {
      await ready;
      var codes = freshRecoveryCodes();
      var r = await sb.rpc('set_recovery_codes', { p_codes: codes });
      if (r.error) return { error: r.error.code === '42501' ? 'stepup' : r.error.message };
      return { codes: codes };
    },

    /* Turning it off asks for a code first — Auth itself refuses to remove a
       verified factor from a session below aal2. */
    disable2fa: async function () {
      await ready;
      var lf = await sb.auth.mfa.listFactors();
      var all = (lf.data && lf.data.all) || [];
      for (var i = 0; i < all.length; i += 1) {
        var r = await sb.auth.mfa.unenroll({ factorId: all[i].id });
        if (r.error) return { error: /aal2|AAL2|assurance/.test(r.error.message) ? 'stepup' : r.error.message };
      }
      await sb.rpc('refresh_twofa');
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

    /* ---- where you are signed in: auth.sessions, as it really is ---- */
    sessions: async function () {
      await ready;
      if (!sb || !session) return [];
      var r = await sb.rpc('my_sessions');
      return r.error ? [] : (r.data || []);
    },
    endSession: async function (id) {
      await ready;
      var r = await sb.rpc('end_session', { p_session: id });
      return r.error ? { error: r.error.message } : { ok: true };
    },
    /* Supabase's own: every session of this account but this one. */
    endOtherSessions: async function () {
      await ready;
      var r = await sb.auth.signOut({ scope: 'others' });
      return r.error ? { error: r.error.message } : { ok: true };
    },

    /* Through the API, which refuses a 2FA account whose session has not
       just passed a code. */
    changePassword: async function (password) {
      await ready;
      var out = await sessionCall('password', { password: password });
      if (out.needs2fa) return { error: 'stepup' };
      return out;
    },

    /* Supabase emails the NEW address and only moves the login once that link
       is followed, so nothing here changes until the person proves they can
       read it. The button that used to sit above this said "Confirmation sent
       to your inbox" and sent nothing. */
    changeEmail: async function (next) {
      await ready;
      var want = String(next || '').trim().toLowerCase();
      if (!sb || !session) return { error: 'You are not signed in.' };
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(want)) return { error: 'That does not look like an email address.' };
      if (want === (window.IVDB.auth.email() || '').toLowerCase()) return { error: 'That is already your address.' };
      var r = await sb.auth.updateUser({ email: want }, { emailRedirectTo: (cfg.appUrl || location.origin) + '/#verified' });
      if (r.error) return { error: r.error.message || 'That could not be changed.' };
      return { sent: want };
    },

    /* The console's Users pane. Counts and dates only — admin_user_list is
       SECURITY DEFINER so it can count rows staff may not read, and refuses
       anybody who is not staff. */
    /* ---- who runs the console ----
     *
     * The console's role was a local useState('admin') in involets-adminpage
     * — a switch for looking at the prototype, not a fact about the account.
     * These four read and write the real thing, and every one of them is
     * refused by the database rather than by the screen: admin_set_role and
     * admin_set_sections raise unless auth.uid() belongs to an owner, and
     * both refuse to touch the permanent owner at all.
     */
    staffList: async function () {
      if (!sb || !session) return [];
      var r = await sb.rpc('admin_staff_list');
      if (r.error) throw new Error(r.error.message);
      return (r.data || []).map(function (u) {
        return {
          id: u.id, email: u.email, name: u.name || '(no name)',
          role: u.role, sections: u.sections || null,
          rootOwner: !!u.root_owner, joined: u.created_at,
        };
      });
    },
    /* An exact address, because you are adding somebody you already know.
       The function matches on the whole address for the same reason. */
    findAccount: async function (email) {
      if (!sb || !session) return null;
      var r = await sb.rpc('admin_find_account', { p_email: String(email || '') });
      if (r.error) throw new Error(r.error.message);
      var row = (r.data || [])[0];
      return row ? { id: row.id, email: row.email, name: row.name || '(no name)', role: row.role } : null;
    },
    setStaffRole: async function (id, role) {
      if (!sb || !session) return false;
      var r = await sb.rpc('admin_set_role', { p_id: id, p_role: role });
      if (r.error) throw new Error(r.error.message);
      return true;
    },
    setStaffSections: async function (id, sections) {
      if (!sb || !session) return false;
      var r = await sb.rpc('admin_set_sections', { p_id: id, p_sections: sections });
      if (r.error) throw new Error(r.error.message);
      return true;
    },

    userList: async function () {
      if (!sb || !session) return [];
      var r = await sb.rpc('admin_user_list');
      if (r.error) throw new Error(r.error.message);
      var now = Date.now();
      return (r.data || []).map(function (u) {
        var seen = u.last_activity ? new Date(u.last_activity).getTime() : null;
        return {
          /* The shape the console's table already reads. Fields the account
             genuinely does not carry are left empty rather than invented —
             an empty Country column is honest; a random one is not. */
          id: u.id,
          name: u.name || '(no name)',
          email: u.email,
          cc: '', country: '', currency: '',
          joined: u.created_at ? new Date(u.created_at).getFullYear() : '',
          projects: Number(u.project_count || 0),
          invoices: Number(u.invoice_count || 0),
          apps: 0,
          /* days since anything happened, which is what the column prints */
          lastSeen: seen == null ? 0 : Math.max(0, Math.round((now - seen) / 86400000)),
          /* The states the console knows. There is no suspension column, so
             nothing is ever reported as suspended — saying so would be a
             claim about a control that does not exist. */
          state: u.onboarded ? 'active' : 'pending',
          role: u.role,
          staff: isStaffRole(u.role),
          twofa: u.twofa_on,
          since: u.created_at,
        };
      });
    },

    /* Called when setup finishes. Writes what was chosen to the account
       rather than to a global that dies with the tab — currency, tax and the
       picture were collected and then dropped. */
    completeOnboarding: async function (setup) {
      if (!session) throw new Error('Sign in first');
      var uid = session.user.id;
      var s = setup || {};

      var biz = {
        user_id: uid,
        name: s.name || (me && me.name) || '',
        email: (me && me.email) || '',
      };
      if (s.currency) biz.currency = s.currency;
      if (s.currencyCode) biz.currency_code = s.currencyCode;
      if (s.taxLabel) biz.tax_label = s.taxLabel;
      if (s.taxRate != null) biz.tax_rate = Number(s.taxRate) || 0;
      if (s.timeZone) biz.time_zone = s.timeZone;

      await sb.from('business_settings').upsert(biz, { onConflict: 'user_id' });

      var prof = { onboarded_at: new Date().toISOString() };
      if (s.name) prof.name = s.name;
      if (s.avatar) prof.avatar = s.avatar;
      await sb.from('profiles').update(prof).eq('id', uid);

      if (me) { me.onboarded_at = prof.onboarded_at; if (s.name) me.name = s.name; }
      window.IV_SESSION = { name: (me && me.name) || '', email: (me && me.email) || '', staff: !!(me && isStaffRole(me.role)), role: me && me.role, sections: (me && me.sections) || null, rootOwner: !!(me && me.root_owner) };

      await pull();
      bump();
      return true;
    },

    /* ---- the console's own tables ---- */

    flags: async function () {
      var r = await sb.from('feature_flags').select('*').order('label');
      if (r.error) throw new Error(r.error.message);
      return (r.data || []).map(function (x) {
        return { id: x.key, key: x.key, name: x.label, label: x.label, note: x.description, state: x.state, pct: x.pct };
      });
    },
    setFlag: async function (key, patch) {
      var row = { key: key, updated_at: new Date().toISOString(), updated_by: (me && (me.name || me.email)) || '' };
      if (patch.state) row.state = patch.state;
      if (patch.pct != null) row.pct = Math.max(0, Math.min(100, Number(patch.pct) || 0));
      var r = await sb.from('feature_flags').update(row).eq('key', key);
      if (r.error) throw new Error(r.error.message);
      return true;
    },

    announcements: async function () {
      var r = await sb.from('announcements').select('*').order('posted_at', { ascending: false }).limit(50);
      if (r.error) throw new Error(r.error.message);
      return (r.data || []).map(function (a) {
        return { id: a.id, title: a.title, body: a.body, who: a.audience, when: a.posted_at, by: a.posted_by, state: a.live ? 'live' : 'draft' };
      });
    },
    postAnnouncement: async function (a) {
      var r = await sb.from('announcements').insert({
        title: String(a.title || '').slice(0, 160),
        body: String(a.body || '').slice(0, 4000),
        audience: a.who || 'Everyone',
        posted_by: (me && (me.name || me.email)) || '',
        live: a.state !== 'draft',
      }).select().single();
      if (r.error) throw new Error(r.error.message);
      return r.data;
    },

    audit: async function () {
      var r = await sb.from('audit_log').select('*').order('at', { ascending: false }).limit(100);
      if (r.error) throw new Error(r.error.message);
      return (r.data || []).map(function (x) {
        return { id: x.id, icon: x.icon, what: x.what, who: x.actor, role: x.actor_role, target: x.target, when: x.at };
      });
    },
    /* Append only — the table has no update or delete policy, so a line that
       is written cannot be quietly tidied up afterwards. */
    recordAudit: async function (entry) {
      if (!session) return false;
      var r = await sb.from('audit_log').insert({
        actor: (me && (me.name || me.email)) || 'unknown',
        actor_role: (me && me.role) || 'admin',
        icon: entry.icon || 'scroll-text',
        what: String(entry.what || '').slice(0, 300),
        target: entry.target ? String(entry.target).slice(0, 120) : null,
      });
      return !r.error;
    },

    /* The templates that actually send. They live in the repository and are
       pushed to Supabase by CI, so the console shows them and says where they
       are edited rather than offering a box that changes nothing. */
    emailTemplates: async function () {
      var names = [
        ['confirmation', 'Confirm your email address', 'Sent when somebody signs up.'],
        ['recovery', 'Reset your password', 'Sent when somebody asks to reset.'],
        ['email_change', 'Confirm your new email address', 'Sent to both addresses when one is changed.'],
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

    verifyCode: async function (email, token, type) {
      await ready;
      var r = await sb.auth.verifyOtp({
        email: String(email || '').trim().toLowerCase(),
        token: String(token || '').replace(/\D/g, ''),
        type: type || 'signup',
      });
      if (r.error) {
        /* Supabase answers "Token has expired or is invalid" for both cases and
           will not say which, so neither does this. Telling somebody who
           mistyped a digit to request a new code sends them round a loop that
           was never the problem. */
        if (/rate limit/i.test(r.error.message)) {
          throw new Error('Too many tries just now. Wait a minute and try again.');
        }
        throw new Error('That code is wrong, or it has expired. Check the message, or ask for a new one.');
      }
      session = r.data.session;
      if (type === 'recovery') window.IVDB.recovering = true;
      await adopt(session);
      return me;
    },

    /* Sending the code again. Supabase will not do this faster than
       auth.email.max_frequency, and says so rather than pretending. */
    resend: async function (email, type) {
      await ready;
      var r = await sb.auth.resend({
        type: type || 'signup',
        email: String(email || '').trim().toLowerCase(),
      });
      if (r.error) throw new Error(r.error.message);
      return true;
    },

    /* This browser only. supabase-js signs out GLOBALLY when not told
       otherwise — every session of the account, which took the Mac app and
       the toolbar extension with it each time somebody left the desk in a
       browser. Signing everywhere out is its own act, in Settings
       (endOtherSessions, and ending one device from the list). */
    signOut: async function () {
      await sb.auth.signOut({ scope: 'local' });
      session = null; me = null;
      hydrated = false;
      window.IVDB.hydrated = false;
      window.IVDB.recovering = false;
      window.IVDB.needs2fa = null;
      window.IV_SESSION = null;
      if (window.IV && window.IV.forget) window.IV.forget();
      bump();
    },

    resetPassword: async function (email) {
      await ready;
      var r = await sb.auth.resetPasswordForEmail(String(email || '').trim().toLowerCase(), {
        redirectTo: (cfg.appUrl || location.origin) + '/#reset',
      });
      if (r.error) throw new Error(r.error.message);
      return true;
    },

    setPassword: async function (password) {
      var r = await sb.auth.updateUser({ password: password });
      if (r.error) throw new Error(r.error.message);
      /* The recovery session has done its one job. */
      window.IVDB.recovering = false;
      return true;
    },

    /* The picture, written to the account. Choosing one in Settings used to
       change it in this browser only, so the extension — which reads the
       profile — went on showing the one picked at sign-up. */
    /* photo: an uploaded picture as a small data URL, or '' for none. The
       desk shrinks it first (profiles_avatar_photo_shape caps it). */
    setAvatar: async function (id, photo) {
      await ready;
      if (!me || !id) return false;
      var nextPhoto = photo ? String(photo) : null;
      if (me.avatar === id && (me.avatar_photo || null) === nextPhoto) return false;
      var r = await sb.from('profiles').update({ avatar: String(id), avatar_photo: nextPhoto }).eq('id', me.id);
      if (r.error) throw new Error(r.error.message);
      me.avatar = String(id);
      me.avatar_photo = nextPhoto;
      if (window.IV_SESSION) { window.IV_SESSION.avatar = me.avatar; window.IV_SESSION.avatarPhoto = nextPhoto || ''; }
      return true;
    },

    session: function () { return session; },
    me: function () { return me; },
    isStaff: function () { return !!(me && isStaffRole(me.role)); },
    /* What the console gates its sidebar on. */
    staffRole: function () { return (me && me.role) || null; },
    staffSections: function () { return (me && me.sections) || null; },
    isRootOwner: function () { return !!(me && me.root_owner); },
  };

  /* How many boxes the code screen draws. Supabase mints the code, so this
     has to match auth.email.otp_length in supabase/config.toml — the desk
     cannot ask the server, and a six-box row against an eight-digit code is a
     screen nobody can finish. Change both together. */
  window.IVDB.OTP_LENGTH = 8;

  /* Has the account finished arriving?
     The desk reads its whole state once, as it mounts: wallpaper, installed
     add-ons, payment methods, the brand. If it mounts before the server has
     answered it reads an empty store, fills the gaps from the sample, and then
     SAVES that over what arrives a moment later — which is why a wallpaper and
     an installed app went missing and somebody else's bank came back.
     The document waits for this before mounting the desk. */
  window.IVDB.hydrated = false;

  /* True while a push is in flight. The desk reads it to say a change has not
     landed yet: "saved" and "saving" are different states, and the product
     used to show only the first however long the second lasted. */
  window.IVDB.syncing = false;

  window.IVDB.ready = ready;
  window.IVDB.online = false;
  window.IVDB.pull = pull;
  window.IVDB.client = function () { return sb; };
  window.IVDB.subscribe = function (fn) {
    subs.push(fn);
    return function () { subs = subs.filter(function (f) { return f !== fn; }); };
  };
  /* A getter, like every other rev in this project: a subscriber reads it
     at call time rather than capturing a number that has since moved. */
  Object.defineProperty(window.IVDB, 'rev', { configurable: true, get: function () { return rev; } });
})();
