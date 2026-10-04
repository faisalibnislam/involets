/* Involets — The working store: window.IV, and every write to it.

   Split out of the single 1,092 KB involets-app.113.jsx on 18 September 2026.
   Each of these files is one of that file’s own IIFEs, unchanged: they never
   shared a lexical scope, only window globals, which is what made the split
   safe. The guard below is the one addition — several files assign into
   window.IVS at module scope and only one of them used to create it, so with
   separate files the order they load in would otherwise matter. */
/* Every namespace these files share is pre-created here, and each defining
   file fills its own IN PLACE rather than assigning a fresh object. That is
   what makes seventeen files loaded in parallel safe: a module that captures
   `window.IVC` at evaluation time holds the same object the chrome file will
   fill a moment later, so the order the fetches settle in cannot matter.
   Replacing one of these with `window.IVC = {…}` reintroduces the race. */
window.IVC = window.IVC || {};
window.IVCUR = window.IVCUR || {};
window.IVS = window.IVS || {};
window.IVICONS = window.IVICONS || {};
window.IVAV = window.IVAV || {};
window.IVBOOT = window.IVBOOT || {};
window.IVDELIGHT = window.IVDELIGHT || {};
window.IVGAMES = window.IVGAMES || {};
window.IVWIDGETS = window.IVWIDGETS || {};
window.IVPAY = window.IVPAY || {};
window.IVADD = window.IVADD || {};
window.IVADD2W = window.IVADD2W || {};
window.IVSTORE = window.IVSTORE || {};
window.IVDRAFT = window.IVDRAFT || {};
window.IVADMIN = window.IVADMIN || {};
window.IVADMINPAGE = window.IVADMINPAGE || {};
/* The 0×0 mount a DC uses to force this file to load. */
window.IVS.Loader = window.IVS.Loader || (() => null);

/* Involets — the working store.

   The sample data in data.js is a snapshot; this turns it into something the
   prototype can actually change. Everything still lives on window.IV, so no
   screen has to be rewritten: they read the same arrays they always did. What
   changes is that the arrays are now written to, derived figures are
   recomputed from them, and anyone rendering gets told.

   One rule throughout: nothing is stored that can be counted. A project's
   tracked minutes, a client's project count and a client's unbilled value are
   all derived from the entries and invoices, so they can never drift. */
(function () {
  /* The host loads helmet scripts in parallel, so this file can win the race
     against the data it decorates. Wait for it rather than bailing — and wait
     for the RIGHT object: the design-system bundle ships its own sample
     window.IV, which the app's seed then replaces wholesale. Installing onto
     that first one silently throws the whole store away, so nothing installs
     until the seed has announced itself with __seeded. */
  function boot() {
    /* The bundle's assignment can land after the seed's, so put the seed back
       before installing. IV_SEED is the same object the seed built, so the
       live arrays and anything already holding a reference survive. */
    if (window.IV_SEED && (!window.IV || !window.IV.__seeded)) window.IV = window.IV_SEED;
    var IV = window.IV;
    if (!IV || !IV.__seeded) { setTimeout(boot, 0); return; }
    if (IV.__store) return;
    IV.__store = true;
    install(IV);
  }

  function install(IV) {
  /* ---------- notification ---------- */
  var subs = [];
  IV.subscribe = function (fn) {
    subs.push(fn);
    return function () { subs = subs.filter(function (f) { return f !== fn; }); };
  };
  IV.rev = 0;
  IV.bump = function () {
    IV.rev += 1;
    subs.slice().forEach(function (f) { try { f(IV.rev); } catch (e) { /* a bad listener must not stop the rest */ } });
  };

  /* ---------- ids ----------
     A COUNTER CANNOT MINT AN ID HERE, and it took losing a project to see it.

     This was `var n = 100` and `prefix + (n += 1)`, which is only unique
     within one page load. The counter went back to 100 on every reload, so
     the first project made in any sitting was always p101 — and an account
     that already had a p101 got a second one. The id is half the primary key
     in Postgres (user_id, id), so the new row and the old row were the same
     row: it appeared on the desk wearing the other project's hours, and the
     next pull replaced it with the project that was already there. Entries
     cascade from projects, so the same collision on a delete would have taken
     the hours with it.

     Time plus a little randomness instead, which is what IVSUP has always
     minted (involets-support-store.js) and what the trash uses for its own
     ids. It is unique across reloads and across devices — the desk, the Mac
     app and the phone all write to one account, and a counter each is three
     ways to make the same p101. */
  function uid(prefix) { return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 5); }
  IV.uid = uid;

  /* ---------- persistence ----------
     The desktop already remembers where its windows are; this remembers the
     work. data.js re-seeds window.IV on every boot, so without a writer of its
     own everything the store owns — a project you made, an hour you logged, an
     invoice you sent, anything in the trash — is discarded on reload, and the
     prototype cannot be used for more than one sitting.

     What is written is the MASTER project list, never the filtered view: the
     view has deleted projects removed, and restoring from it would lose them
     the same way rebuilding from it did. */
  /* v3: the sample data was rewritten to span professions rather than one
     trade, and a saved v2 copy would shadow the new seed forever. The version
     in the key is how a seed change reaches a desk that already has one. */
  var DATA_KEY = 'involet.data.v4';
  var writing = null;
  /* Failures already reported, so a broken save says so once and not sixty
     times a minute. */
  var said = {};

  function snapshot() {
    return {
      v: 2,
      seq: n,
      projectsAll: IV.projectsAll,
      entries: IV.entries,
      clients: IV.clients,
      invoices: IV.invoices,
      trash: IV.trash,
      days: IV.days,
      /* Deliberately NOT business. It looks like the one thing the store owns
         and does not write down, and it is not: the desk keeps its own copy
         under `biz` in involet.desktop.v7, applies it over IV.business on
         mount, and that is what survives a reload on a desk with no account.
         Writing a second copy here would not add persistence, only a rival —
         one that always loses to the desk's and is free to disagree with it
         in the meantime. Measured before believing it: with a probe value in
         this snapshot and the real one in the desk's biz, the desk's won. */
    };
  }

  /* The marketing pages run the REAL screens against this store, which is what
     makes their figures add up while you press things -- a mock that cannot be
     pressed is a screenshot. None of it is work, though, and on a browser that
     is signed in this store holds the person's own data, so a page that says so
     here keeps everything it does in memory and never lets it reach the disk.
     One way only: a page cannot un-say it and start writing. */
  var demo = false;
  IV.demoOnly = function () { demo = true; };

  IV.persist = function () {
    /* A first-run session is a view, not a state: nothing it touches may
       overwrite the work saved from a real one. The same is true of a page
       that only shows the product working. */
    if (IV.__empty || demo) return;
    if (writing) clearTimeout(writing);
    writing = setTimeout(function () {
      writing = null;
      try {
        window.localStorage.setItem(DATA_KEY, JSON.stringify(snapshot()));
      } catch (e) {
        /* This catch used to say nothing at all, and the desk's identical one
           hid a ReferenceError for weeks: a name in the payload outlived the
           thing it named, every save threw before writing a byte, and the only
           symptom was work not being there after a reload. A full disk and a
           private window are real and the store is meant to survive both —
           but silently is not the same as gracefully. Said once per distinct
           failure, because this runs behind a 300ms debounce and a flooded
           console is a console nobody reads. */
        var msg = String((e && e.name) || 'Error') + ': ' + String((e && e.message) || e);
        if (!said[msg] && window.console) { said[msg] = true; console.warn('Involets: could not save your work.', e); }
      }
    }, 300);
  };

  IV.forget = function () {
    try { window.localStorage.removeItem(DATA_KEY); } catch (e) { /* blocked */ }
  };

  function rehydrate() {
    var raw = null;
    try { raw = window.localStorage.getItem(DATA_KEY); } catch (e) { return; }
    if (!raw) return;
    var d;
    try { d = JSON.parse(raw); } catch (e) { return; }
    if (!d || d.v !== 2 || !Array.isArray(d.projectsAll) || !d.projectsAll.length) return;
    IV.projectsAll = d.projectsAll;
    /* older folder colours onto the palette (IVC.paletteTint) */
    if (window.IVC && window.IVC.paletteTint) IV.projectsAll.forEach(function (p) { if (p && p.tint) p.tint = window.IVC.paletteTint(p.tint); });
    IV.projects = d.projectsAll.slice();
    if (Array.isArray(d.entries)) IV.entries = d.entries;
    if (Array.isArray(d.clients) && d.clients.length) IV.clients = d.clients;
    if (Array.isArray(d.invoices)) IV.invoices = d.invoices;
    if (Array.isArray(d.trash)) IV.trash = d.trash;
    if (Array.isArray(d.days) && d.days.length) IV.days = d.days;
    /* the counter has to clear every id already in use, or a new project
       takes the id of a saved one and the two become the same record */
    var high = Number(d.seq) || 100;
    [].concat(IV.projectsAll, IV.entries, IV.clients).forEach(function (r) {
      var m = r && typeof r.id === 'string' ? r.id.match(/(\d+)$/) : null;
      if (m) high = Math.max(high, parseInt(m[1], 10));
    });
    n = high;
  }

  /* ---------- lookups ---------- */
  IV.clientById = function (id) {
    for (var i = 0; i < IV.clients.length; i += 1) if (IV.clients[i].id === id) return IV.clients[i];
    return null;
  };
  IV.entryById = function (id) {
    for (var i = 0; i < IV.entries.length; i += 1) if (IV.entries[i].id === id) return IV.entries[i];
    return null;
  };

  /* projectOptions was a snapshot taken at load, so a project created later
     never reached a picker. It is a view of the list now. */
  try {
    delete IV.projectOptions;
    Object.defineProperty(IV, 'projectOptions', {
      configurable: true,
      get: function () {
        return IV.projects.map(function (p) {
          return {
            value: p.id, label: p.name, sub: p.client, tint: p.tint,
            meta: p.model === 'hourly' ? ((IV.business && IV.business.currency) || '$') + p.rate + '/h' : (p.model === 'recurring' ? 'Recurring' : 'Fixed'),
          };
        });
      },
    });
  } catch (e) { /* older engines keep the snapshot */ }

  /* The same list, minus the projects that do not track time.
   *
   * A fixed-price project bills against its value, so an hour logged to one
   * changed nothing and the project screen had to say so in a notice. The
   * honest version is not to offer it: the timer, the add-time sheet, the
   * extension and the phone all pick from this instead.
   *
   * NOT used by the invoice picker, which must still show every project —
   * fixed ones are exactly the ones you invoice by value — and not used by
   * the Timesheet filter, so time already logged against a fixed project
   * stays reachable rather than being hidden along with the option. */
  try {
    delete IV.timeProjectOptions;
    Object.defineProperty(IV, 'timeProjectOptions', {
      configurable: true,
      get: function () {
        return IV.projectOptions.filter(function (o) {
          var p = IV.projectById(o.value);
          return !p || p.model === 'hourly';
        });
      },
    });
  } catch (e) { /* older engines: the unfiltered list is the fallback */ }

  /* ---------- recurring projects ----------
     A recurring project bills a set amount on a schedule (convex/recurring.ts)
     and tracks no time. Its schedule arrives with the desk's rows as
     IV.schedules and is changed only through IVDB.recurring; what it has
     billed is the sum of its invoices, never a running figure on the project. */
  IV.schedules = IV.schedules || [];
  IV.scheduleOf = function (projectId) {
    return (IV.schedules || []).filter(function (s) { return s.project === projectId; })[0] || null;
  };
  IV.recurringBilled = function (p) {
    if (!p) return 0;
    return (IV.invoices || []).filter(function (i) { return i.projectId === p.id && i.status !== 'void'; })
      .reduce(function (s, i) { return s + (Number(i.subtotal) || 0); }, 0);
  };
  IV.everyLabel = function (s) {
    if (!s) return '';
    if (s.every === 'week') return 'Weekly';
    if (s.every === 'month') return 'Monthly';
    return 'Every ' + (s.days || 30) + ' days';
  };
  /* The period a recurring draft bills, as words: the month for a monthly
     one, the dates otherwise. */
  IV.invoicePeriod = function (inv) {
    var sc = inv && inv.schedule;
    if (!sc || !sc.period) return '';
    var M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    var days = (Date.parse(sc.until + 'T00:00:00Z') - Date.parse(sc.period + 'T00:00:00Z')) / 864e5;
    if (days >= 27 && days <= 31) return M[Number(sc.period.slice(5, 7)) - 1] + ' ' + sc.period.slice(0, 4);
    return IV.shortDate ? IV.shortDate(sc.period) + ' \u2013 ' + IV.shortDate(sc.until) : sc.period + ' \u2013 ' + sc.until;
  };
  /* What an invoice row says under the client: the project, and for a
     recurring draft the period it bills. */
  /* ARCHIVED CLIENTS (October 2026). A client's `archived` is the record;
     its projects count as archived while it is (the desk folds this into
     each project's flag, involets-desktop.jsx) and its invoices are archived
     with it. Nothing is removed: Reports still count every invoice. */
  IV.clientArchived = function (clientId) {
    if (!clientId) return false;
    var c = (IV.clients || []).filter(function (x) { return x.id === clientId; })[0];
    return !!(c && c.archived);
  };
  IV.invoiceArchived = function (inv) { return !!inv && IV.clientArchived(inv.clientId); };
  IV.setClientArchived = function (id, on) {
    var c = (IV.clients || []).filter(function (x) { return x.id === id; })[0];
    if (!c) return null;
    if (on) c.archived = true; else delete c.archived;
    if (IV.bump) IV.bump();
    return c;
  };

  /* THE INVOICE'S PAPER: a custom brand's background colour, behind the
     sheet on screen and the whole page of the PDF. Always very light: a
     colour darker than that is mixed toward white until it is, so the words
     on it stay readable whatever is typed. Null when there is none, and the
     sheet and the PDF stay as they were. */
  IV.paperOf = function (brand) {
    var b = brand || {};
    if (b.mode !== 'custom' || !b.paper) return null;
    var m = /^#?([0-9a-f]{6})$/i.exec(String(b.paper).trim());
    if (!m) return null;
    var n = parseInt(m[1], 16);
    var c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    var lum = function (v) {
      var l = v.map(function (x) { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
      return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
    };
    for (var i = 0; i < 20 && lum(c) < 0.88; i += 1) c = c.map(function (x) { return Math.round(x + (255 - x) * 0.15); });
    return '#' + c.map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join('').toUpperCase();
  };

  /* The letterhead's last lines: the website, then the tax ID and the
     registration number on one line. Empty ones print nothing. The sheet,
     the Brand preview and the PDF all read them here. */
  IV.letterExtra = function (b) {
    b = b || {};
    var ids = [b.taxId ? 'Tax ID ' + String(b.taxId).trim() : '', b.regNumber ? 'Reg. no. ' + String(b.regNumber).trim() : ''].filter(Boolean).join(' \u00b7 ');
    return [String(b.website || '').trim(), ids].filter(Boolean);
  };
  IV.invoiceProjectLine = function (inv) {
    var when = IV.invoicePeriod(inv);
    return when ? (inv.project || '') + ' \u00b7 ' + when : (inv.project || '');
  };

  /* What a project card says about one. */
  IV.recurringCard = function (p) {
    var s = IV.scheduleOf(p.id);
    var cur = (IV.business && IV.business.currency) || '$';
    if (!s) return { chip: 'Recurring', next: 'Not set up', billed: IV.recurringBilled(p), state: null };
    return {
      chip: IV.everyLabel(s) + ' \u00b7 ' + cur + Number(s.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      next: s.done ? 'Finished' : (s.paused ? 'Paused' : (s.next && IV.shortDate ? IV.shortDate(s.next) : s.next)),
      billed: IV.recurringBilled(p),
      state: s.done ? 'Finished' : (s.paused ? 'Paused' : null),
    };
  };

  /* ---------- deleted projects ----------

     WHICH PROJECTS ARE DELETED USED TO BE KNOWN ONLY TO THE DESK. It kept
     the list in its own state and filtered IV.projects when that list
     CHANGED — so every other writer of IV.projects put the deleted ones
     straight back: the account's pull, a restore from local storage. After
     any reload a deleted project was hidden from the Projects list and
     counted in everything else: Reports, the Unbilled card, the dashboard.

     And while it was filtered, the recount below dropped every entry whose
     project was not in the filtered list — so deleting a project, which
     promised its time "stays on file", erased its time, and the next sync
     erased it from the account too.

     So the list lives here. The desk still owns it (it is part of the saved
     desk, synced with it) and hands it over; the store applies it on every
     recount, which runs after every load, restore and edit. A project that
     is deleted takes its time entries and its invoices into its trash item
     with it — out of every figure, back with it when it is restored, gone
     with it when it is deleted for good. */
  IV.deletedProjects = IV.deletedProjects || [];
  function isDeleted(id) { return IV.deletedProjects.indexOf(id) !== -1; }

  /* The desk's list, as it stands. Called by the desk whenever it changes. */
  IV.setDeletedProjects = function (ids) {
    IV.deletedProjects = (ids || []).slice();
    IV.recount();
    IV.bump();
  };

  /* Deleted now, from a delete the person just made: the trash item is
     already there, so the sweep puts the project's records into it. */
  IV.deleteProjects = function (ids) {
    (ids || []).forEach(function (id) { if (!isDeleted(id)) IV.deletedProjects.push(id); });
    IV.recount();
    IV.bump();
  };

  /* Restored, with whatever the trash item was holding. Off the list FIRST:
     put back while the project was still listed as deleted, the sweep would
     carry everything straight back into the trash. */
  IV.restoreProjects = function (ids, held) {
    IV.deletedProjects = IV.deletedProjects.filter(function (id) { return (ids || []).indexOf(id) === -1; });
    if (held) {
      var haveE = {}; IV.entries.forEach(function (e) { haveE[e.id] = true; });
      (held.entries || []).forEach(function (e) { if (!haveE[e.id]) IV.entries.push(e); });
      var haveI = {}; IV.invoices.forEach(function (i) { haveI[i.id] = true; });
      (held.invoices || []).forEach(function (i) { if (!haveI[i.id]) IV.invoices.unshift(i); });
    }
    IV.recount();
    IV.bump();
  };

  /* Which project an invoice belongs to. By id when the invoice kept one;
     by name only when exactly one project has that name, because a deleted
     project and a live one can share a name and the live one's invoice must
     never be swept into the trash with the other's. */
  function projectOfInvoice(inv) {
    if (inv.projectId) return inv.projectId;
    var named = (IV.projectsAll || IV.projects || []).filter(function (p) { return p.name === inv.project; });
    return named.length === 1 ? named[0].id : null;
  }

  /* The trash item a deleted project's records belong in: its own, or the
     client's it was deleted with. A deleted project with neither — the trash
     was never saved to the account before, so a reload emptied it — is given
     its own again, so it can be found and put back. */
  function trashFor(id) {
    var t = (IV.trash || []).filter(function (x) {
      return (x.kind === 'project' && x.rec && x.rec.id === id)
        || (x.kind === 'client' && (x.projects || []).indexOf(id) !== -1);
    })[0];
    if (t || !IV.trashAdd) return t || null;
    var p = (IV.projectsAll || []).filter(function (x) { return x.id === id; })[0];
    if (!p) return null;
    return IV.trashAdd('project', { id: p.id, name: p.name, client: p.client }, null, true);
  }

  /* Live records of deleted projects, into the trash item they belong in. */
  function sweepDeleted() {
    if (!IV.deletedProjects.length) return;
    IV.deletedProjects.forEach(function (id) { trashFor(id); });
    var keepE = [];
    IV.entries.forEach(function (e) {
      var pid = idOf(e.project);
      var t = isDeleted(pid) ? trashFor(pid) : null;
      if (t) (t.entries = t.entries || []).push(e); else keepE.push(e);
    });
    IV.entries = keepE;
    var keepI = [];
    IV.invoices.forEach(function (inv) {
      var pid = projectOfInvoice(inv);
      var t = pid && isDeleted(pid) ? trashFor(pid) : null;
      if (t) (t.invoices = t.invoices || []).push(inv); else keepI.push(inv);
    });
    IV.invoices = keepI;
  }

  /* AN ENTRY'S DAY KEY FOLLOWS ITS DATE.

     The date is the fact — resolved once, when the entry is made (addEntry)
     and kept in entry_date on the account. The key is what every list on the
     desk matches on, and a key like 'today' is only true on the day it was
     written. It was being stored and read back as it was: an entry tracked on
     Monday came back on Wednesday still saying 'today', and was counted in
     Wednesday's total and listed under it. Billed entries are hidden from
     those lists, which is why it showed the moment an invoice was rolled
     back and they were unbilled again. So the key is worked out from the
     date again on every recount. An entry with no date keeps its key: the
     sample's entries are written relative to today on purpose. */
  function redate() {
    if (typeof IV.dayForIso !== 'function') return;
    IV.entries.forEach(function (e) {
      var d = String(e.date || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
      var key = IV.dayForIso(d);
      if (e.day !== key) e.day = key;
    });
  }

  /* ---------- derivation ---------- */
  IV.recount = function () {
    if (IV.projectsAll) IV.projects = IV.projectsAll.filter(function (p) { return !isDeleted(p.id); });
    sweepDeleted();
    redate();
    /* An entry goes only when its project is gone for good. Checked against
       the master list: the filtered one drops deleted projects, and this line
       was how a delete erased their time. */
    var exists = {};
    (IV.projectsAll || IV.projects).forEach(function (p) { exists[p.id] = true; });
    IV.entries = IV.entries.filter(function (e) { return !!exists[idOf(e.project)]; });
    IV.projects.forEach(function (p) {
      var mins = 0;
      IV.entries.forEach(function (e) { if (e.project === p.id) mins += e.minutes || 0; });
      /* seeded projects carry history the entry list does not describe, so
         their opening figure is kept and only tracked time is added to it */
      if (p.baseMinutes == null) p.baseMinutes = Math.max(0, (p.trackedMinutes || 0) - mins);
      p.trackedMinutes = p.baseMinutes + mins;
      IV.reconcileBilled(p);
    });
    IV.clients.forEach(function (c) {
      var own = IV.projects.filter(function (p) { return p.clientId === c.id; });
      c.projects = own.length;
      c.unbilled = own.reduce(function (s, p) { return s + IV.unbilledValue(p); }, 0);
    });
    IV.rebuildWeek();
    IV.rebuildDays();
    IV.sortDays();
    IV.refreshOverdue();
  };

  /* NEWEST FIRST, ALWAYS, BY DATE.
     Every list of days on the desk — a project's Time tab, the phone's
     timesheet — draws IV.days in the order it is held, and that order was
     an accident of history: dayForIso sorted when it added a day, but a desk
     restored from local storage kept whatever order it was saved in, so one
     browser showed Sunday the 13th above today and a fresh sign-in did not.
     Sorted here, in the one routine that runs after every load, restore and
     edit, so nothing that reads the list has to remember to. A day whose
     date cannot be worked out goes last rather than first. */
  IV.sortDays = function () {
    if (!Array.isArray(IV.days) || typeof IV.isoForDay !== 'function') return;
    IV.days.sort(function (a, b) {
      return (IV.isoForDay(b.key) || '').localeCompare(IV.isoForDay(a.key) || '');
    });
  };

  /* ---------- overdue is not a state anybody chooses ----------

     An invoice has three states, and you put it into each of them yourself:
     draft while you are writing it, sent once it has gone, paid once the
     money has. Overdue is none of those. It is what a SENT invoice becomes
     when its due date passes, and nothing but the calendar decides it.

     Until now nothing decided it at all: 'overdue' appeared in the seed and
     could be reached in no other way, so a real invoice sailed past its due
     date and went on saying "Due in 3d" for ever. The figure on the
     Invoices screen that counts overdue money counted the sample's.

     It runs with every other derived figure, so the answer cannot be stale
     while the desk is open, and it is reversible: move a due date forward
     and the invoice is merely sent again. Dates the sample writes as "26
     Aug" are left alone -- a day and a month with no year is not a date to
     compute with. */
  IV.refreshOverdue = function () {
    var today = new Date();
    today.setHours(0, 0, 0, 0);
    IV.invoices.forEach(function (inv) {
      if (inv.status !== 'sent' && inv.status !== 'overdue') return;
      var due = /^\d{4}-\d{2}-\d{2}$/.test(String(inv.due || ''))
        ? new Date(String(inv.due) + 'T00:00:00')
        : null;
      if (!due || isNaN(due.getTime())) return;
      var days = Math.round((today - due) / 86400000);
      if (days > 0) {
        inv.status = 'overdue';
        inv.daysOverdue = days;
        delete inv.dueInDays;
      } else {
        inv.status = 'sent';
        inv.daysOverdue = 0;
        /* What the status pill reads to say "Due in 3d" or "Due today". */
        inv.dueInDays = -days;
      }
    });
  };

  /* The day rows keep the sample's labels — "Today · Mon 7 Sep", "Sunday ·
     6 Sep" — because they are data, not a view. On an account they are
     relabelled from the real clock, so today's entries stop being filed
     under a Monday eleven days ago. */
  IV.rebuildDays = function () {
    if (!liveAccount()) return;
    var m = isoMap();
    IV.days.forEach(function (d) {
      var when = m[d.key];
      if (!when) return; /* an iso-keyed day already labels itself */
      var dt = new Date(when + 'T00:00:00');
      if (isNaN(dt.getTime())) return;
      if (d.key === 'today') {
        d.label = 'Today';
        d.date = dt.toLocaleDateString('en-GB', { weekday: 'short' }) + ' ' + IV.shortDate(when);
      } else {
        d.label = dt.toLocaleDateString('en-GB', { weekday: 'long' });
        d.date = IV.shortDate(when);
      }
    });
  };

  /* The week strip is a view of the entries, not a table of its own. The
     sample ships one because its week is fixed; an account's was emptied by
     the first pull and never refilled, so "This week" read 0m on a desk that
     had just logged 2h 30m today.

     MONDAY TO SUNDAY, the week the card's caption names and the week the
     timer's strip and the Timesheet draw. It was the seven days ending
     today, so on a Wednesday the card counted last Thursday to Sunday —
     time the strip beside it does not show — and two figures a glance apart
     could not be made to agree. Days still to come are in it, empty. */
  IV.rebuildWeek = function () {
    if (!liveAccount()) return;
    var noon = function () { var d = new Date(); d.setHours(12, 0, 0, 0); return d; };
    var monday = noon();
    var sinceMonday = (monday.getDay() + 6) % 7;
    monday.setDate(monday.getDate() - sinceMonday);
    var days = [];
    var keys = [];
    for (var i = 0; i < 7; i += 1) {
      var d = new Date(monday); d.setDate(monday.getDate() + i);
      keys.push(iso(d));
      days.push({
        label: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()],
        date: String(d.getDate()),
        today: i === sinceMonday,
      });
    }
    /* Last week UP TO THE SAME DAY, so the card can say whether this week is
       ahead instead of always claiming "+3h" — and so a Monday morning is not
       measured against the whole of last week and told it is 30 hours down. */
    var prevKeys = [];
    for (var j = 0; j <= sinceMonday; j += 1) {
      var pd = new Date(monday); pd.setDate(monday.getDate() - 7 + j);
      prevKeys.push(iso(pd));
    }
    var prevMinutes = 0;
    IV.entries.forEach(function (e) {
      if (prevKeys.indexOf(IV.entryIso(e)) !== -1) prevMinutes += e.minutes || 0;
    });
    var byProject = {};
    IV.entries.forEach(function (e) {
      var at = keys.indexOf(IV.entryIso(e));
      if (at === -1) return;
      var p = IV.projectById(idOf(e.project));
      if (!p) return;
      if (!byProject[p.id]) {
        byProject[p.id] = { name: p.name, client: p.client, tint: p.tint, minutes: [0, 0, 0, 0, 0, 0, 0] };
      }
      byProject[p.id].minutes[at] += e.minutes || 0;
    });
    var rows = Object.keys(byProject).map(function (k) { return byProject[k]; })
      .filter(function (r) { return r.minutes.some(function (m) { return m > 0; }); });
    IV.week = { days: days, rows: rows, prevMinutes: prevMinutes };
  };

  /* ---------- projects ---------- */
  IV.addProject = function (spec) {
    /* No client chosen means no client. This fell through to IV.clients[0],
       so a project created without one was quietly filed under whoever
       happened to be first in the list. */
    var client = IV.clientById(idOf(spec.clientId)) || null;
    var p = {
      id: uid('p'),
      name: spec.name || 'Untitled project',
      client: client ? client.name : '',
      clientId: client ? client.id : '',
      tint: spec.tint || 'sky',
      model: spec.model === 'fixed' || spec.model === 'recurring' ? spec.model : 'hourly',
      rate: Number(spec.rate) || 0,
      price: Number(spec.price) || 0,
      trackedMinutes: 0,
      baseMinutes: 0,
      billedMinutes: 0,
      billed: 0,
      billing: 'unbilled',
      archived: false,
      /* in a team's space: the member who owns it */
      owner: spec.owner || '',
    };
    IV.projects.push(p);
    if (IV.projectsAll && IV.projectsAll !== IV.projects) IV.projectsAll.push(p);
    IV.recount();
    IV.bump();
    return p;
  };

  IV.updateProject = function (id, patch) {
    var p = IV.projectById(id);
    if (!p) return null;
    Object.keys(patch).forEach(function (k) { if (patch[k] !== undefined) p[k] = patch[k]; });
    if (patch.clientId) {
      var c = IV.clientById(patch.clientId);
      if (c) p.client = c.name;
    }
    if (patch.rate != null) p.rate = Number(patch.rate) || 0;
    if (patch.price != null) p.price = Number(patch.price) || 0;
    IV.recount();
    IV.bump();
    return p;
  };

  IV.removeProject = function (id) { IV.purgeProject(id); };

  /* ---------- clients ---------- */
  IV.addClient = function (spec) {
    var c = {
      id: uid('c'),
      name: spec.name || 'New client',
      contact: spec.contact || '',
      email: spec.email || '',
      address: spec.address || '',
      phone: spec.phone || '',
      website: spec.website || '',
      logo: spec.logo || '',
      currency: spec.currency,
      outstanding: 0,
      unbilled: 0,
      projects: 0,
    };
    IV.clients.push(c);
    IV.bump();
    return c;
  };

  IV.updateClient = function (id, patch) {
    var c = IV.clientById(id);
    if (!c) return null;
    Object.keys(patch).forEach(function (k) { if (patch[k] !== undefined) c[k] = patch[k]; });
    /* a renamed client renames itself on every project that belongs to it */
    IV.projects.forEach(function (p) { if (p.clientId === id) p.client = c.name; });
    IV.bump();
    return c;
  };

  /* ---------- days ---------- */
  /* The sample's week is pinned so its screenshots, its invoice dates and its
     "18h 38m tracked" all agree with each other. An ACCOUNT's week is this
     week — the add-time sheet opened on 18 September and offered to file the
     entry on the 7th, because the sample's Monday was standing in for today
     on a desk that had never seen the sample. */
  var SAMPLE_ISO = {
    today: '2026-09-07', yesterday: '2026-09-06', friday: '2026-09-04',
    thursday: '2026-09-03', wednesday: '2026-09-02', tuesday: '2026-09-01',
    lastfri: '2026-08-28',
  };
  function iso(d) {
    return d.getFullYear() + '-'
      + String(d.getMonth() + 1).padStart(2, '0') + '-'
      + String(d.getDate()).padStart(2, '0');
  }
  function daysBack(n) { var d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; }
  /* Weekday keys mean the most recent one that has already happened, which is
     what "thursday" means to somebody filing time on a Friday. */
  function lastWeekday(target, atLeast) {
    for (var i = atLeast || 1; i < 14; i += 1) {
      var d = daysBack(i);
      if (d.getDay() === target) return d;
    }
    return daysBack(1);
  }
  function realIso() {
    return {
      today: iso(daysBack(0)),
      yesterday: iso(daysBack(1)),
      friday: iso(lastWeekday(5)),
      thursday: iso(lastWeekday(4)),
      wednesday: iso(lastWeekday(3)),
      tuesday: iso(lastWeekday(2)),
      lastfri: iso(lastWeekday(5, 8)),
    };
  }
  /* Read at call time, not at load: the session arrives after this file. */
  function liveAccount() {
    var db = window.IVDB;
    return !!(db && db.online && db.auth && db.auth.session && db.auth.session());
  }
  function isoMap() { return liveAccount() ? realIso() : SAMPLE_ISO; }
  IV.isoForDay = function (key) { var m = isoMap(); return m[key] || key; };
  /* THE DAY THE PERSON IS HAVING.
   *
   * Not new Date().toISOString().slice(0, 10), which is the day UTC is
   * having. Anybody far enough east spends the end of every evening in
   * yesterday by that measure: an invoice marked paid at ten at night in
   * Dhaka was stamped with the day before, on the document that goes to the
   * client. The desk already had this right for entries -- iso() reads the
   * local clock -- and the invoice stamps were reaching past it. */
  IV.todayISO = function () { return iso(new Date()); };
  /* WHAT DATE AN ENTRY IS ON — and why it is not isoForDay(e.day).
   *
   * A day key is RELATIVE. 'today' is whichever day you are having, and
   * 'thursday' is the most recent Thursday as of now. That is the right thing
   * for a column heading and the wrong thing for a stored fact, and an entry
   * carried nothing else: every read resolved the key again against the
   * current clock, and the sync sent that result to entry_date. So an hour
   * filed on a Friday as 'today' came back on Saturday dated Saturday, and a
   * 'thursday' walked forward seven days once a week had passed. On the data
   * an invoice is made of.
   *
   * The date is stamped on the entry when it is made, and from then on it is
   * the answer. The key stays, because the timesheet's columns are relative
   * and should be. The fallback below is for rows written before this: they
   * resolve the way they always did, and they stop moving the first time the
   * account syncs, because the server sends a real date back. */
  IV.entryIso = function (e) {
    if (!e) return '';
    var d = String(e.date || '');
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
    return IV.isoForDay(e.day);
  };
  /* Whether an entry is TODAY's, by its date. The one test for it: the desk
     had three — a day key, the first row of IV.days, the date — and they
     disagreed. IV.days is sorted newest first, so its first row is today
     only until an entry is dated later than today (another time zone, a
     typo), and then the Today widget counted that day instead. */
  IV.onToday = function (e) { return IV.entryIso(e) === IV.isoForDay('today'); };
  /* toLocaleString gives "Sept" for September under current ICU, while every
     fixed date in the app reads "Sep". A date on a client's invoice may not
     disagree with the one in the menu bar, so the list is the source. */
  IV.MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  IV.shortDate = function (isoDate) {
    var dt = new Date(String(isoDate) + 'T00:00:00');
    if (isNaN(dt.getTime())) return '';
    return dt.getDate() + ' ' + IV.MONTHS_SHORT[dt.getMonth()];
  };
  /* A date the sample week does not cover becomes a day of its own, so time
     logged against it has somewhere to appear. */
  /* ONE NAME PER DATE.

     The named days overlap. On a Wednesday, 'yesterday' and 'tuesday' are
     both the day before; on a Friday, 'yesterday' and 'thursday' are. The
     store filed an entry under the FIRST name that fitted and the Timesheet
     and the timer's strip each built their own table in which the LAST one
     won — so the column for that day asked for 'tuesday', every entry on it
     said 'yesterday', and the day read 0:00 while its time sat safely on the
     account. Monday has no name of its own, which is why it was the one day
     that always showed. Everything that turns a date into a key asks here. */
  IV.keyForIso = function (iso) {
    if (!iso) return 'today';
    var m = isoMap();
    return Object.keys(m).filter(function (k) { return m[k] === iso; })[0] || iso;
  };
  IV.dayForIso = function (iso) {
    if (!iso) return 'today';
    var hit = IV.keyForIso(iso);
    if (hit !== iso) return hit;
    var known = IV.days.filter(function (d) { return d.key === iso; })[0];
    if (!known) {
      var dt = new Date(iso + 'T00:00:00');
      var label = isNaN(dt) ? iso : dt.toLocaleDateString('en-GB', { weekday: 'long' });
      var date = IV.shortDate(iso);
      IV.days.push({ key: iso, label: label, date: date });
      IV.days.sort(function (a, b) { return (IV.isoForDay(b.key) || '').localeCompare(IV.isoForDay(a.key) || ''); });
    }
    return iso;
  };

  /* ---------- time entries ---------- */
  function idOf(v) {
    if (!v) return v;
    if (typeof v === 'string') return v;
    return v.id || v.value || String(v);
  }
  IV.idOf = idOf;

  IV.addEntry = function (spec) {
    var day = spec.day || IV.dayForIso(spec.date);
    var e = {
      id: uid('e'),
      day: day,
      /* Resolved once, now, and never recomputed — see IV.entryIso. */
      date: IV.isoForDay(day),
      project: idOf(spec.project),
      description: spec.description || '',
      minutes: Math.max(0, Math.round(Number(spec.minutes) || 0)),
      billable: spec.billable !== false,
      billed: false,
    };
    IV.entries.push(e);
    IV.recount();
    IV.bump();
    return e;
  };

  IV.updateEntry = function (id, patch) {
    var e = IV.entryById(id);
    if (!e) return null;
    if (patch.date) patch.day = IV.dayForIso(patch.date);
    if (patch.project) patch.project = idOf(patch.project);
    Object.keys(patch).forEach(function (k) {
      if (k === 'date') return;
      if (patch[k] !== undefined) e[k] = patch[k];
    });
    if (patch.minutes != null) e.minutes = Math.max(0, Math.round(Number(patch.minutes) || 0));
    /* Moving an entry to another day is the one thing that may change its
       date. Editing its minutes or its description is not, so an entry that
       predates the stamp is left without one rather than being resolved at
       some unrelated later moment — the sync will hand it a real date. */
    if (patch.date || patch.day) e.date = IV.isoForDay(e.day);
    IV.recount();
    IV.bump();
    return e;
  };

  IV.deleteEntry = function (id) {
    IV.entries = IV.entries.filter(function (x) { return x.id !== id; });
    IV.recount();
    IV.bump();
  };

  /* Stopping the timer is the one action that creates time without a form:
     the running entry stops running and keeps the minutes it reached. */
  IV.commitTimer = function (projectId, minutes, what) {
    var live = IV.entries.filter(function (e) { return e.running; })[0];
    if (live) {
      live.running = false;
      live.minutes = Math.max(0, Math.round(minutes || live.minutes));
      if (what) live.description = what;
    } else if (projectId && minutes > 0) {
      IV.addEntry({ project: projectId, minutes: minutes, description: what, day: 'today' });
      return;
    }
    IV.recount();
    IV.bump();
  };

  /* Pressing play on a sitting that already exists picks THAT one back up.
     Starting a new one is a different action with a different button.

     BUT ONLY TODAY'S. Play on an entry from another day picked that one up
     too, and every minute tracked went onto the old entry and its old date:
     the invoice counted the time, and the Timesheet, the timer, the widget
     and the Mac app — all of which look for it on the day it was tracked —
     never saw it. It hit hardest while stale day keys were listing older
     entries under Today, where play looked like the obvious button. The
     server's own timer (api/timer/start) has always refused this; the desk
     now does what it does: a new sitting today on the same project, with the
     same description. Returns the entry that is running. */
  IV.resumeEntry = function (id) {
    var e = IV.entryById(id);
    if (!e) return null;
    if (!IV.onToday(e)) {
      var fresh = IV.startTimer(idOf(e.project), e.description || '');
      if (e.billable === false) fresh.billable = false;
      return fresh;
    }
    IV.entries.forEach(function (x) { x.running = false; });
    e.running = true;
    IV.bump();
    return e;
  };
  IV.stopTimer = function () {
    IV.entries.forEach(function (x) { x.running = false; });
    IV.bump();
  };

  IV.startTimer = function (projectId, what) {
    IV.entries.forEach(function (e) { e.running = false; });
    var e = IV.addEntry({ project: projectId, minutes: 0, description: what || '', day: 'today' });
    e.running = true;
    IV.bump();
    return e;
  };

  /* ---------- what an invoice took, and putting it back ----------
   *
   * Two facts have to agree: the entries marked billed, and the figure the
   * project carries as billed. An invoice sets both, and rolling it back has
   * to unset both.
   *
   * It could not always. entryIds — the record of WHICH entries an invoice
   * billed — lived only in the browser that raised it and was never written
   * to the account, so after a reload rolling one back returned the
   * project's value (the lines still say what was charged) and left every
   * entry marked billed. The project then read as unbilled while the invoice
   * builder offered nothing but time tracked since.
   *
   * The record is written to the account now. These two put right what was
   * raised before it was, and anything else that leaves the two disagreeing. */

  /* The project's billed entries, newest first — the order an invoice
     billed them in is the order to give them back. */
  function billedEntriesOf(p) {
    return IV.entries
      .filter(function (e) { return e.project === p.id && e.billed; })
      .sort(function (a, b) { return String(IV.entryIso(b)).localeCompare(String(IV.entryIso(a))); });
  }

  /* Unmark billed entries, newest first, until `minutes` have been given
     back. Used when an invoice does not say which entries it billed. */
  IV.unbillMinutes = function (p, minutes) {
    var left = Math.max(0, Math.round(minutes || 0));
    var given = 0;
    billedEntriesOf(p).forEach(function (e) {
      if (left <= 0) return;
      delete e.billed;
      left -= e.minutes || 0;
      given += e.minutes || 0;
    });
    return given;
  };

  /* An entry marked billed that the project does not count as billed is a
     leftover — from a rollback that could not name its entries, or an
     invoice deleted elsewhere. The project's figure is the one the invoices
     agree on, so the entries are brought back to it: the newest billed
     entries beyond it stop being billed. Nothing is ever marked billed
     here — a mark can only be removed. */
  IV.reconcileBilled = function (p) {
    if (!p) return;
    var billed = billedEntriesOf(p);
    if (!billed.length) return;
    if (p.model !== 'hourly') {
      /* A fixed-price project bills value, not time: with nothing billed on
         it, nothing of its time is spoken for. */
      if (!(Number(p.billed) > 0)) billed.forEach(function (e) { delete e.billed; });
      return;
    }
    var claimed = billed.reduce(function (s, e) { return s + (e.minutes || 0); }, 0);
    var excess = claimed - Math.max(0, p.billedMinutes || 0);
    if (excess <= 0) return;
    billed.forEach(function (e) {
      if (excess <= 0) return;
      delete e.billed;
      excess -= e.minutes || 0;
    });
  };

  /* ---------- invoices ---------- */
  IV.addInvoice = function (spec) {
    var p = IV.projectById(spec.projectId) || IV.projects[0];
    var client = p ? IV.clientById(p.clientId) : null;
    var inv = {
      id: spec.number || (window.IVINV ? window.IVINV.nextNumber() : 'INV-0001'),
      client: client ? client.name : (spec.client || ''),
      clientId: client ? client.id : '',
      project: p ? p.name : '',
      status: spec.status || 'draft',
      /* The code the invoice is billed in. It was never carried, so the PDF
         fell back to "USD" on the copy that goes to the client — whatever
         currency the account works in. */
      currency: spec.currency || (IV.business && IV.business.currencyCode) || 'USD',
      issued: spec.issued,
      due: spec.due,
      dueInDays: 14,
      lines: spec.lines || [],
      subtotal: Number(spec.subtotal) || 0,
      tax: Number(spec.tax) || 0,
      total: Number(spec.total) || 0,
      pay: spec.pay || [],
      /* What this invoice actually consumed. Without it an invoice is a
         one-way door: the entries it billed and the project it billed them
         against are knowable at this moment and nowhere afterwards, so
         rolling one back could only ever guess. */
      projectId: p ? p.id : '',
      entryIds: (spec.entryIds || []).slice(),
    };
    /* The note written on the New invoice screen, the same field the Notes
       block in the preview edits. */
    if (spec.notes && String(spec.notes).trim()) inv.notes = String(spec.notes).trim();
    /* in a company: the person it names as its contact, a copy */
    if (spec.contact && spec.contact.id) inv.contact = Object.assign({}, spec.contact);
    IV.invoices.unshift(inv);
    /* the time it bills stops being unbilled */
    (spec.entryIds || []).forEach(function (id) {
      var e = IV.entryById(id);
      if (e) e.billed = true;
    });
    if (p) {
      var billedMins = (spec.entryIds || []).reduce(function (s, id) {
        var e = IV.entryById(id);
        return s + (e ? e.minutes : 0);
      }, 0);
      if (p.model === 'hourly') p.billedMinutes = (p.billedMinutes || 0) + billedMins;
      else p.billed = (p.billed || 0) + inv.subtotal;
      /* What this invoice took OFF the project, so rolling it back can put
         back exactly that and never a figure re-derived from the lines — the
         lines say what was charged, which is not always what was consumed. */
      inv.posted = { minutes: billedMins, amount: Number(inv.subtotal) || 0 };
    }
    IV.recount();
    IV.bump();
    return inv;
  };

  /* ---------- the three states, and the way back out of each ----------

     Draft, sent, paid. Each act has its reverse, because each can be done by
     mistake: a document marked sent that never went, a payment that has not
     cleared. The states are a line and you can walk it in both directions --
     what you cannot do is skip backwards over a fact, so unmarking a payment
     returns the invoice to sent if it was ever sent, and to draft if it was
     not. */
  IV.sendInvoice = function (id) {
    var inv = IV.invoices.filter(function (i) { return i.id === id; })[0];
    if (!inv || inv.status !== 'draft') return null;
    inv.status = 'sent';
    /* The day it actually went. This was the string '14 Sep 2026', written
       into every invoice anybody ever sent -- the same fault paidOn had, and
       the same answer: the only honest date is the one on the clock, and the
       only checkable one is the timestamp beside it. */
    /* The moment, and the day. The timestamp is UTC because a moment has no
       nationality; the stamp on the document is the local calendar date,
       because that is the day the person sending it is having. */
    inv.sentAt = new Date().toISOString();
    inv.sentOn = IV.shortDate ? IV.shortDate(IV.todayISO()) : IV.todayISO();
    IV.refreshOverdue();
    IV.bump();
    return inv;
  };

  /* Sent by mistake, or to a stale address: back to a draft, with no record
     of a sending that did not happen. */
  IV.unmarkSent = function (id) {
    var inv = IV.invoices.filter(function (i) { return i.id === id; })[0];
    if (!inv || (inv.status !== 'sent' && inv.status !== 'overdue')) return null;
    inv.status = 'draft';
    delete inv.sentOn;
    delete inv.sentAt;
    delete inv.daysOverdue;
    delete inv.dueInDays;
    IV.bump();
    return inv;
  };

  /* Marking paid can be a mistake, or a payment can be reversed, so the
     document can go back to the state it was in before. */
  IV.unmarkPaid = function (id) {
    var inv = IV.invoices.filter(function (i) { return i.id === id; })[0];
    if (!inv || inv.status !== 'paid') return null;
    /* Back to where it came from. A payment recorded against a document that
       was never sent -- cash in hand, an invoice raised after the fact --
       returns to a draft, not to a sent state it was never in. */
    inv.status = inv.sentAt ? 'sent' : 'draft';
    delete inv.paidOn;
    delete inv.paidAt;
    IV.refreshOverdue();
    IV.bump();
    return inv;
  };

  /* ---------- rolling one back ----------

     Void cancels the document but leaves the work billed — the hours stay
     spent and the project stays paid down, because a cancelled invoice is
     usually reissued. Rolling back is the other answer: the invoice should
     never have existed, so the work goes back to being unbilled and the
     project gets its value returned.

     Exactly reverses addInvoice, which is why addInvoice now records what it
     took. An invoice written before that (or seeded) has no entryIds, so the
     hours it billed are read back off its own lines instead — those carry the
     quantity that was charged. */
  IV.rollbackInvoice = function (id) {
    var inv = IV.invoices.filter(function (i) { return i.id === id; })[0];
    if (!inv) return null;

    /* The entries this document billed stop being billed. */
    var named = 0;
    (inv.entryIds || []).forEach(function (eid) {
      var e = IV.entryById(eid);
      if (e && e.billed) { delete e.billed; named += 1; }
    });

    /* Two cases:
         posted present — reverse exactly what was taken
         posted absent  — seeded, so its charge is inside the project's opening
                          figure and the lines are the only record of it
       An invoice that posted nothing states it, rather than leaving the field
       off: absent has to keep meaning "written before any of this existed". */
    var minutes = 0, amount = 0;
    if (inv.posted) {
      minutes = inv.posted.minutes || 0;
      amount = inv.posted.amount || 0;
    } else {
      /* quantity is in hours on an invoice line; minutes are the stored unit */
      (inv.lines || []).forEach(function (l) {
        if (l.quantity != null) minutes += Math.round(Number(l.quantity) * 60);
      });
      amount = Number(inv.subtotal) || 0;
    }

    var p = IV.projectById(inv.projectId) || IV.projectsAll.filter(function (x) { return x.name === inv.project; })[0];
    if (p && (minutes || amount)) {
      if (p.model === 'hourly') p.billedMinutes = Math.max(0, (p.billedMinutes || 0) - minutes);
      else p.billed = Math.max(0, (p.billed || 0) - amount);
      /* An invoice that never recorded its entries — raised before that was
         written to the account, or seeded — still has to give the time back,
         or the project reads as unbilled while the builder offers none of it.
         The newest billed entries are the ones it took. */
      if (!named) {
        if (p.model === 'hourly') IV.unbillMinutes(p, minutes);
        else if (!(Number(p.billed) > 0)) billedEntriesOf(p).forEach(function (e) { delete e.billed; });
      }
      /* Value came back, so the project is owed for again. */
      if (IV.unbilledValue && IV.unbilledValue(p) > 0) p.billing = 'unbilled';
    }

    /* To the trash, not out of existence: rolling back is a bigger undo than
       voiding, so it gets the same second chance every other delete here has. */
    if (IV.trashAdd) IV.trashAdd('invoice', inv, { rolledBack: true });
    IV.invoices = IV.invoices.filter(function (i) { return i.id !== id; });
    IV.recount();
    IV.bump();
    return { invoice: inv, project: p || null, minutes: minutes };
  };

  /* A line of context that goes ON the document — what the work covered, a
     reference the client's accounts team needs, a thank-you. Written while
     reviewing the invoice, before it goes out, and printed in the Notes block
     the sheet already draws above the payment details. */
  IV.setInvoiceNotes = function (id, text) {
    var inv = IV.invoices.filter(function (i) { return i.id === id; })[0];
    if (!inv) return null;
    var next = String(text == null ? '' : text);
    if (next) inv.notes = next; else delete inv.notes;
    IV.bump();
    return inv;
  };

  /* The contact a company's draft names, changed from its page. Only a
     draft: once it has gone out, it says what the client was sent. */
  IV.setInvoiceContact = function (id, contact) {
    var inv = IV.invoices.filter(function (i) { return i.id === id; })[0];
    if (!inv || inv.status !== 'draft' || !contact || !contact.id) return null;
    inv.contact = Object.assign({}, contact);
    IV.bump();
    return inv;
  };

  IV.markInvoicePaid = function (id) {
    var inv = IV.invoices.filter(function (i) { return i.id === id; })[0];
    if (!inv) return;
    inv.status = 'paid';
    inv.daysOverdue = 0;
    /* The stamp on the document reads this. It was set by the desk to a fixed
       '9 Sep 2026'; the day it was actually paid is the only honest answer,
       and the only one a later reader can check. */
    inv.paidOn = IV.shortDate ? IV.shortDate(IV.todayISO()) : IV.todayISO();
    inv.paidAt = new Date().toISOString();
    IV.bump();
    return inv;
  };

  IV.deleteInvoice = function (id) {
    IV.invoices = IV.invoices.filter(function (i) { return i.id !== id; });
    IV.bump();
  };

    /* ---------- trash ----------
     Deleting is a decision people change their mind about, so nothing here
     leaves the building on the first ask: it moves to a list that remembers
     what it was and where it came from, and stays there until someone says
     the second, harder no. */
  /* THE MASTER LIST. IV.projects is a derived, filtered view (deleted
     projects removed), so it must never be the source anything is rebuilt
     from — doing that drops the deleted ones permanently and there is then no
     route back from the trash. projectsAll is created once here, from the
     seed, and only ever mutated in place. */
  if (!IV.projectsAll) IV.projectsAll = IV.projects.slice();

  IV.purgeProject = function (id) {
    /* gone for good: a recurring project's schedule goes with it */
    if (IV.scheduleOf && IV.scheduleOf(id) && window.IVDB && window.IVDB.recurring) {
      window.IVDB.recurring.remove(id).catch(function () {});
    }
    var at = -1;
    IV.projectsAll.forEach(function (p, n) { if (p.id === id) at = n; });
    if (at !== -1) IV.projectsAll.splice(at, 1);
    IV.projects = IV.projects.filter(function (p) { return p.id !== id; });
    IV.entries = IV.entries.filter(function (e) { return e.project !== id; });
    /* Its own trash item held its time and invoices; for good means those
       too. A client's item is left — it holds that client's other projects. */
    IV.trash = (IV.trash || []).filter(function (t) { return !(t.kind === 'project' && t.rec && t.rec.id === id); });
    IV.deletedProjects = IV.deletedProjects.filter(function (x) { return x !== id; });
    IV.recount();
    IV.bump();
  };

  IV.trash = IV.trash || [];
  var tseq = 0;
  /* `quiet` is for the sweep in recount, which files a deleted project the
     trash lost and must not set off another round of saving from inside a
     recount; whoever called recount bumps afterwards. */
  IV.trashAdd = function (kind, rec, extra, quiet) {
    tseq += 1;
    var e = { tid: 't' + Date.now() + '-' + tseq, kind: kind, at: Date.now(), rec: rec };
    if (extra) Object.keys(extra).forEach(function (k) { e[k] = extra[k]; });
    IV.trash.unshift(e);
    if (!quiet) IV.bump();
    return e;
  };
  IV.trashTake = function (tid) {
    var hit = IV.trash.filter(function (x) { return x.tid === tid; })[0];
    IV.trash = IV.trash.filter(function (x) { return x.tid !== tid; });
    return hit || null;
  };
  IV.trashPurge = function (tid) {
    IV.trash = IV.trash.filter(function (x) { return x.tid !== tid; });
    IV.bump();
  };
  IV.trashEmpty = function () { IV.trash = []; IV.bump(); };

  /* ---------- the empty desk ----------
     A new user has no data, and every screen reads the same arrays — so the
     first-run state is not a mode the screens know about, it is the same
     screens with nothing in them. The seed is set aside rather than rebuilt,
     so switching costs nothing and loses nothing, and persistence is
     suspended for as long as the empty desk is on. */
  var stash = null;
  IV.setData = function (mode) {
    var want = mode === 'empty';
    if (want === !!IV.__empty) return;
    if (want) {
      stash = {
        projects: IV.projects, projectsAll: IV.projectsAll, entries: IV.entries,
        clients: IV.clients, invoices: IV.invoices, trash: IV.trash, days: IV.days,
        activity: IV.activity, revenue: IV.revenue, week: IV.week,
      };
      IV.__empty = true;
      IV.projects = []; IV.projectsAll = []; IV.entries = [];
      IV.clients = []; IV.invoices = []; IV.trash = [];
      /* one day, so everything that asks "what is today" still has an answer */
      IV.days = [{ key: 'today', label: 'Today', date: IV.shortDate(IV.isoForDay('today')) }];
      IV.activity = [];
      IV.revenue = [];
      IV.week = { days: stash.week.days, rows: [] };
    } else {
      if (!stash) return;
      IV.projects = stash.projects; IV.projectsAll = stash.projectsAll; IV.entries = stash.entries;
      IV.clients = stash.clients; IV.invoices = stash.invoices; IV.trash = stash.trash;
      IV.days = stash.days; IV.activity = stash.activity; IV.revenue = stash.revenue;
      IV.week = stash.week;
      IV.__empty = false;
      stash = null;
    }
    IV.recount();
  };

  /* Whoever just signed up, written onto the business.

     setData swaps the arrays but not the business -- a name and a currency
     are not data the way a project is -- so the profile is applied over a
     kept copy of the sample's, and that copy goes back the moment a seeded
     desk mounts. This lived inside the desk, which is where it was needed
     until the phone gained a sign-in and needed exactly the same thing. Two
     copies of a rule about somebody's own name is one too many.

     Call it right after setData, before anything reads IV.business. */
  IV.adoptAccount = function (blank) {
    var p = blank && window.IV_NEWACCOUNT;
    if (p) {
      IV.__bizStash = IV.__bizStash || Object.assign({}, IV.business);
      if (p.name) { IV.business.ownerName = p.name; IV.business.name = p.name; }
      if (p.email) IV.business.email = p.email;
      if (p.currencyCode && window.IVCUR) {
        IV.business.currencyCode = p.currencyCode;
        IV.business.currency = window.IVCUR.symbol(p.currencyCode);
      }
      if (p.taxLabel) IV.business.taxLabel = p.taxLabel;
      if (p.taxRate != null) IV.business.taxRate = p.taxRate;
    } else if (!blank && IV.__bizStash) {
      Object.assign(IV.business, IV.__bizStash);
    }
    return !!blank;
  };

  /* ---------- export ----------

     The three buttons under Settings -> Account used to raise a toast saying
     the work had been exported and do nothing else. These build the files.

     Shaping lives here rather than in the screen because this is the layer
     that knows what a record IS — which minutes are billed, which project an
     entry belongs to, what an invoice actually totalled. The screen only has
     to hand the result to the browser. */

  /* RFC 4180: quote anything containing a comma, quote or newline, and double
     an embedded quote. A leading =, +, - or @ is prefixed with a quote and a
     tab, because a spreadsheet treats those as a formula — that is CSV
     injection, and an exported description is somebody else's text. */
  function cell(v) {
    var s = v == null ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return /["\n\r,]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  function table(cols, rows) {
    /* A BOM, so Excel reads it as UTF-8 rather than mangling every accent —
       the sample alone has Oranienstraße and Schönhauser Allee in it. */
    return '\ufeff' + [cols.join(',')]
      .concat(rows.map(function (r) { return r.map(cell).join(','); }))
      .join('\r\n') + '\r\n';
  }
  /* Minutes are the stored truth; hours are what an accountant wants to see,
     so both go in and neither has to be trusted over the other. */
  function hours(min) { return (Math.round((Number(min) || 0) / 0.6) / 100).toFixed(2); }
  function money(n) { return (Number(n) || 0).toFixed(2); }

  var EXPORTS = {
    entries: function () {
      var byId = {};
      (IV.projectsAll || IV.projects || []).forEach(function (p) { byId[p.id] = p; });
      var rows = (IV.entries || []).map(function (e) {
        var p = byId[e.project] || {};
        return [
          e.id, IV.entryIso(e), e.start || '', p.name || e.project || '', p.client || '',
          e.description || '', e.minutes || 0, hours(e.minutes),
          e.billable === false ? 'no' : 'yes', e.billed ? 'yes' : 'no',
          e.running ? 'yes' : 'no', e.note || '',
        ];
      });
      return { name: 'involets-time-entries.csv', text: table(
        ['id', 'date', 'start', 'project', 'client', 'description', 'minutes', 'hours', 'billable', 'billed', 'running', 'note'],
        rows) };
    },

    invoices: function () {
      var rows = (IV.invoices || []).map(function (i) {
        return [
          i.id, i.status || '', i.client || '', i.project || '',
          i.issued || '', i.due || '', i.paidOn || '',
          i.currency || (IV.business && IV.business.currencyCode) || '',
          money(i.subtotal), money(i.tax), money(i.total),
        ];
      });
      return { name: 'involets-invoices.csv', text: table(
        ['id', 'status', 'client', 'project', 'issued', 'due', 'paid_on', 'currency', 'subtotal', 'tax', 'total'],
        rows) };
    },

    /* One row per line of every invoice, which is the shape a bookkeeper
       actually reconciles against — the invoice table above says what was
       charged, this says what for. */
    invoiceLines: function () {
      var rows = [];
      (IV.invoices || []).forEach(function (i) {
        (i.lines || []).forEach(function (l, n) {
          rows.push([
            i.id, n + 1, i.client || '', i.status || '',
            l.description || '', l.detail || '',
            l.quantity == null ? '' : l.quantity,
            l.rate == null ? '' : money(l.rate),
            money(l.amount),
          ]);
        });
      });
      return { name: 'involets-invoice-lines.csv', text: table(
        ['invoice', 'line', 'client', 'status', 'description', 'detail', 'quantity', 'rate', 'amount'],
        rows) };
    },

    projects: function () {
      var rows = (IV.projectsAll || IV.projects || []).map(function (p) {
        return [
          p.id, p.name || '', p.client || '', p.model || '',
          p.model === 'hourly' ? money(p.rate) : '',
          p.model === 'hourly' ? '' : money(p.price),
          p.trackedMinutes || 0, hours(p.trackedMinutes),
          p.billedMinutes || 0, hours(p.billedMinutes),
          p.model === 'hourly' ? '' : money(p.billed),
          p.billing || '', p.archived ? 'yes' : 'no',
        ];
      });
      return { name: 'involets-projects.csv', text: table(
        ['id', 'name', 'client', 'model', 'rate', 'price', 'tracked_minutes', 'tracked_hours', 'billed_minutes', 'billed_hours', 'billed_amount', 'billing', 'archived'],
        rows) };
    },

    clients: function () {
      var rows = (IV.clients || []).map(function (c) {
        return [c.id, c.name || '', c.contact || '', c.email || '', (c.address || '').replace(/\n/g, ', '),
          money(c.outstanding), money(c.unbilled), c.projects || 0, c.overdue ? 'yes' : 'no'];
      });
      return { name: 'involets-clients.csv', text: table(
        ['id', 'name', 'contact', 'email', 'address', 'outstanding', 'unbilled', 'projects', 'overdue'],
        rows) };
    },
  };

  /* The same quoting and the same BOM for a table built elsewhere: the
     Reports window's Export CSV writes the By project table with it. */
  IV.csvTable = table;

  /* Returns FILES, not a file: "everything" is five tables with five different
     shapes, and flattening them into one sheet would make every column wrong
     for four of them. Each one opens cleanly on its own. */
  IV.exportFiles = function (kind) {
    if (kind === 'entries') return [EXPORTS.entries()];
    if (kind === 'invoices') return [EXPORTS.invoices(), EXPORTS.invoiceLines()];
    return [EXPORTS.entries(), EXPORTS.invoices(), EXPORTS.invoiceLines(), EXPORTS.projects(), EXPORTS.clients()];
  };

  rehydrate();
  IV.recount();
  IV.subscribe(function () { IV.persist(); });
  /* keys the version bumps orphaned are dead weight once their successor is in use */
  try {
    window.localStorage.removeItem('involet.desktop.v6');
    window.localStorage.removeItem('involet.data.v1');
  } catch (e) { /* blocked */ }
  }
  boot();
})();
