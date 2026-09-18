/* The store's editable layer.

   The catalog compiled into the app is the PUBLISHED source: what Involets
   ships. Everything a person can change about a listing — its version number,
   whether it carries a beta badge, and any copy or brief they published
   themselves — lives here instead, in local storage, so the two are never
   confused and a rebuild of the bundle never silently reverts an edit.

   Two surfaces read this: the App Store (badge on, badge off, duplicate) and
   the staff console (version, publish, edit, remove). One store, so a change
   made in either is the same change. */
(function () {
  /* One store per page: a second copy of this script would hand out a second
     state object, and whichever module captured the first would stop seeing
     changes made through the other. */
  if (window.IVMETA) return;
  var KEY = 'involet.store.meta.v1';
  /* Every app in the catalog reads 1.0 until somebody sets a version on it:
     the bundle's own numbers were sample data, and one starting point for the
     whole store is easier to reason about than thirty. */
  var BASE_VERSION = '1.0';

  var state = { beta: {}, version: {}, extra: [], spec: {}, queue: {}, ident: {}, state: {}, history: {} };
  try {
    var raw = window.localStorage.getItem(KEY);
    if (raw) {
      var o = JSON.parse(raw) || {};
      state = {
        beta: o.beta || {}, version: o.version || {}, extra: o.extra || [],
        spec: o.spec || {}, queue: o.queue || {},
        ident: o.ident || {}, state: o.state || {}, history: o.history || {},
      };
    }
  } catch (e) { /* a private window, or a corrupt value: start clean */ }

  var subs = [];
  var rev = 0;

  function save() {
    rev += 1;
    try { window.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
    subs.slice().forEach(function (fn) { try { fn(rev); } catch (e) {} });
  }

  function slug(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
  }

  function taken(id) {
    if (state.extra.filter(function (x) { return x.id === id; }).length) return true;
    var C = (window.IVADD && window.IVADD.CATALOG) || [];
    return C.filter(function (a) { return a.id === id; }).length > 0;
  }

  function unique(base) {
    var id = base || 'app';
    var n = 2;
    while (taken(id)) { id = base + '-' + n; n += 1; }
    return id;
  }

  /* A version with an update waiting reads one minor step ahead of whatever
     the listing itself says, so the two numbers always agree with each other. */
  function bump(v) {
    var parts = String(v || BASE_VERSION).split('.');
    var minor = parseInt(parts[1], 10);
    parts[1] = String((isNaN(minor) ? 0 : minor) + 1);
    return parts.slice(0, Math.max(2, parts.length)).join('.');
  }

  function today() {
    var d = new Date();
    var M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return d.getDate() + ' ' + M[d.getMonth()] + ' ' + d.getFullYear();
  }

  window.IVMETA = {
    BASE_VERSION: BASE_VERSION,
    get rev() { return rev; },
    get: function () { return state; },
    subscribe: function (fn) {
      subs.push(fn);
      return function () { subs = subs.filter(function (f) { return f !== fn; }); };
    },

    versionOf: function (id) { return state.version[id] || BASE_VERSION; },
    setVersion: function (id, v) {
      var t = String(v == null ? '' : v).trim();
      if (!t || t === BASE_VERSION) delete state.version[id]; else state.version[id] = t;
      save();
    },
    bump: bump,

    /* Beta is the default, not the exception: the whole store is new. */
    betaOf: function (id) { return state.beta[id] !== false; },
    setBeta: function (id, on) { state.beta[id] = !!on; save(); },

    extras: function () { return state.extra; },
    listingOf: function (id) { return state.extra.filter(function (x) { return x.id === id; })[0] || null; },

    /* A copy is a listing of its own pointing at the same build, so its
       version, badge and name can move without touching the original. */
    duplicate: function (app) {
      var id = unique(slug(app.name) + '-copy');
      state.extra.push({
        kind: 'copy',
        id: id,
        from: app.copyOf || app.id,
        name: app.name + ' copy',
        tagline: app.tagline,
        category: app.category,
        publisher: app.publisher,
        created: today(),
      });
      state.version[id] = this.versionOf(app.id);
      state.beta[id] = true;
      save();
      return id;
    },

    publish: function (form) {
      var id = unique(slug(form.name) || 'app');
      state.extra.push({
        kind: 'new',
        id: id,
        name: String(form.name || 'Untitled app').trim(),
        tagline: String(form.tagline || '').trim(),
        category: form.category || 'Utilities',
        icon: form.icon || 'sparkles',
        tint: form.tint || 'lavender',
        publisher: String(form.publisher || 'Involets Labs').trim(),
        brief: String(form.brief || '').trim(),
        plan: form.plan || null,
        builtBy: form.builtBy || 'admin',
        created: today(),
      });
      state.version[id] = String(form.version || BASE_VERSION).trim() || BASE_VERSION;
      state.beta[id] = form.beta === false ? false : true;
      /* Nothing arrives published. A build lands unlisted and an administrator
         decides, later and deliberately, whether the store shows it. */
      state.state[id] = form.state || 'unlisted';
      this.identOf(id);
      state.history[id] = [{
        v: state.version[id],
        note: form.firstNote || 'Initial build',
        kind: form.builtBy === 'ai' ? 'ai' : 'admin',
        when: today(),
      }];
      save();
      return id;
    },

    patch: function (id, patch) {
      state.extra = state.extra.map(function (x) { return x.id === id ? Object.assign({}, x, patch) : x; });
      save();
    },

    /* ---- the lifecycle ----
       Seven states, and the only transition a build may make on its own is
       into `unlisted`. Publishing is an administrator's act, which is why it
       is a separate call with its own confirmation upstream. */
    STATES: ['generating', 'draft', 'testing', 'ready', 'published', 'unlisted', 'archived'],
    stateOf: function (id, isExtra) {
      if (state.state[id]) return state.state[id];
      /* what Involets shipped is already in the store; anything made here
          starts out of sight */
      return isExtra ? 'unlisted' : 'published';
    },
    setState: function (id, next) {
      state.state[id] = next;
      save();
      return next;
    },

    /* ---- the permanent identifier ----
       A name is copy and changes; this does not. Everything that has to find
       the app again — its code, its listing, its assets, a later change
       request — hangs off this. */
    identOf: function (id) {
      if (!state.ident[id]) {
        var rand = '';
        var chars = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
        var bytes = new Uint8Array(16);
        (window.crypto || {}).getRandomValues ? window.crypto.getRandomValues(bytes) : bytes.forEach(function () {});
        for (var i = 0; i < 16; i += 1) rand += chars[(bytes[i] || Math.floor(Math.random() * 32)) % 32];
        state.ident[id] = 'app_' + Date.now().toString(32).toUpperCase() + rand.slice(0, 10);
        save();
      }
      return state.ident[id];
    },

    historyOf: function (id) { return state.history[id] || []; },
    addHistory: function (id, entry) {
      state.history[id] = (state.history[id] || []).concat([Object.assign({ when: today() }, entry)]);
      save();
    },

    remove: function (id) {
      state.extra = state.extra.filter(function (x) { return x.id !== id; });
      delete state.version[id];
      delete state.beta[id];
      delete state.spec[id];
      delete state.queue[id];
      save();
    },

    /* ---- the spec: what the workbench says a listing should read ----
       Every app has one, shipped or not. Editing it changes the store now; the
       instruction block the workbench hands to Claude Code is what makes the
       same change in the source. */
    specOf: function (id) { return state.spec[id] || {}; },
    setSpec: function (id, patch) {
      state.spec[id] = Object.assign({}, state.spec[id], patch);
      Object.keys(state.spec[id]).forEach(function (k) {
        var v = state.spec[id][k];
        if (v === '' || v === null || v === undefined) delete state.spec[id][k];
      });
      if (!Object.keys(state.spec[id]).length) delete state.spec[id];
      save();
    },
    clearSpec: function (id) { delete state.spec[id]; save(); },

    /* ---- queued change requests ----
       Written in words here, read out of the instruction block there. The
       browser cannot edit the repository, so this is a queue, not a build. */
    queueOf: function (id) { return state.queue[id] || []; },
    addRequest: function (id, text) {
      var t = String(text || '').trim();
      if (!t) return;
      state.queue[id] = (state.queue[id] || []).concat([{ id: 'r' + Date.now(), text: t, when: today() }]);
      save();
    },
    dropRequest: function (id, rid) {
      state.queue[id] = (state.queue[id] || []).filter(function (r) { return r.id !== rid; });
      if (!state.queue[id].length) delete state.queue[id];
      save();
    },
    clearQueue: function (id) { delete state.queue[id]; save(); },

    /* A version moves one step at a time, and which step is a decision about
       what changed — so the caller names it rather than typing a number. */
    step: function (v, kind) {
      var p = String(v || BASE_VERSION).split('.').map(function (n) { return parseInt(n, 10) || 0; });
      while (p.length < 3) p.push(0);
      if (kind === 'major') { p[0] += 1; p[1] = 0; p[2] = 0; }
      else if (kind === 'minor') { p[1] += 1; p[2] = 0; }
      else { p[2] += 1; }
      return p[2] ? p.join('.') : p[0] + '.' + p[1];
    },
    today: today,
  };
})();
