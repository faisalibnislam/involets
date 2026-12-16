/* The popup, wired to the worker.
 *
 * IVEXT.Popup is the desk's own timer panel and sheet, answering with the
 * desk's own handlers against window.IV. This file is the HOST behind it, and
 * it has three jobs and no more:
 *
 *   1. Fill window.IV with the account's real work, in the shape the panel
 *      already reads, so the week drawn is this person's and not the sample.
 *
 *   2. Carry every act the panel takes to background.js — start, stop,
 *      resume, save, delete, another week — and then fill the store again
 *      from what the server kept. The figure left on screen is the account's,
 *      not this page's guess.
 *
 *   3. Sign in and out. The worker holds the session and the password never
 *      stays anywhere; the popup only carries it in the one message.
 *
 * The popup holds no token, reaches into no storage beyond the cached week,
 * and counts no minutes: it is shut most of the time, and anything it
 * counted would be wrong by the time it opened again.
 */
(function () {
  var IV = window.IV;
  var EXT = window.IVEXT;
  var SITE = 'https://www.involets.com';
  /* Past this, the last answer is history rather than a head start. */
  var STALE_MS = 12 * 60 * 60 * 1000;

  /* The store persists itself on every change — right on the desk, which
     owns the saved session, and wrong here. The popup is a VIEW of the
     account: left alone it would write this borrowed copy over whatever the
     desk had saved on the same origin. */
  IV.persist = function () {};

  var ask = function (type, body) {
    return new Promise(function (resolve) {
      try {
        chrome.runtime.sendMessage(Object.assign({ type: type }, body ? { body: body } : null), function (r) {
          /* Reading lastError is what stops Chrome logging "Unchecked
             runtime.lastError" when the worker is asleep or gone. */
          if (chrome.runtime.lastError) { resolve(null); return; }
          resolve(r || null);
        });
      } catch (e) { resolve(null); }
    });
  };
  /* Straight from storage rather than through the worker: this is the first
     paint, and waking a service worker to ask it something it has already
     written down is the wait being removed. */
  var cached = function () {
    return new Promise(function (resolve) {
      try { chrome.storage.local.get('snapshotCache', function (o) { resolve((o && o.snapshotCache) || null); }); }
      catch (e) { resolve(null); }
    });
  };

  /* ---- the account's work, in the shape the panel reads ---- */

  /* Weeks other than this one, once looked at. A refill after an act
     replaces this week's rows; without these the week somebody had stepped
     back to would empty under them. */
  var otherWeeks = {};
  /* Whether the store holds this account's work yet, rather than the sample
     it is loaded with. */
  var filled = false;
  /* WHAT IS ON SCREEN AFTER A PRESS IS THE PRESS. The popup changes the
     store at once and sends the act; a snapshot already on its way was
     answered before the act reached the account, and filling from it put
     the old state back for a second — Start, then Stop again. Every act
     bumps `generation` and counts itself pending, and a snapshot is only
     used if nothing was pressed since it was asked for and nothing is still
     on its way. The act's own load, after the account answers, trues it up.
     The Mac panel keeps the same rule (PanelModel.refresh). */
  var generation = 0;
  var pending = 0;

  function entryOf(e, at) {
    var row = {
      id: e.id, day: e.day, date: e.day, project: e.project,
      description: e.description || '', minutes: e.minutes || 0,
      billable: e.billable !== false, running: !!e.running,
      start: '', billed: false,
    };
    /* The anchor: the moment this sitting's clock read zero, from the
       server's figure and the moment the figure was true. The panel's
       elapsed time is derived from it, never counted. */
    if (row.running) row.anchor = at - row.minutes * 60000;
    return row;
  }

  function mondayOf(iso) {
    var d = new Date(iso + 'T00:00:00');
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function fill(snap, at) {
    if (!snap || !snap.week) return;
    var today = snap.today;

    /* The ISO date IS the key. The panel files a day under whatever key the
       store uses and looks its date back up through IV.isoForDay; keeping
       the two the same leaves no third spelling to keep in step. */
    IV.days = snap.week.map(function (d) {
      return {
        key: d.day,
        label: d.day === today ? 'Today' : new Date(d.day + 'T00:00:00').toLocaleDateString('en-GB', { weekday: 'long' }),
        date: IV.shortDate ? IV.shortDate(d.day) : d.day,
      };
    });

    var rows = (snap.entries || []).map(function (e) { return entryOf(e, at); });
    /* The running sitting is reported on its own too: one started before
       Monday is still on the clock, and the panel must not decide it has
       stopped because its week has rolled over. */
    /* The running sitting counts from the same anchor the badge does —
       banked minutes plus whole minutes since it started — so the popup
       and the toolbar button never show different figures. */
    if (snap.running && snap.running.startedAt && snap.running.banked != null) {
      var anchor = Date.parse(snap.running.startedAt) - Number(snap.running.banked) * 60000;
      rows.forEach(function (r) { if (r.id === snap.running.id && isFinite(anchor)) r.anchor = anchor; });
    }
    if (snap.running && !rows.some(function (r) { return r.id === snap.running.id; })) {
      rows.push(entryOf({
        id: snap.running.id, day: snap.running.day, project: snap.running.project,
        description: snap.running.description, minutes: snap.running.minutes, running: true,
      }, at));
      var last = rows[rows.length - 1];
      if (snap.running.startedAt && snap.running.banked != null) {
        var a2 = Date.parse(snap.running.startedAt) - Number(snap.running.banked) * 60000;
        if (isFinite(a2)) last.anchor = a2;
      }
    }
    var thisMonday = mondayOf(today);
    Object.keys(otherWeeks).forEach(function (m) {
      if (m === thisMonday) return;
      otherWeeks[m].forEach(function (r) { if (!rows.some(function (x) { return x.id === r.id; })) rows.push(r); });
    });

    /* Tracked minutes from the week plus whatever history the project
       carried in, the way recount() derives them on the desk; how it bills
       and at what rate, so nothing here is priced at $0/h. */
    var minutesFor = function (id) {
      return (snap.entries || []).filter(function (e) { return e.project === id; })
        .reduce(function (a, e) { return a + (e.minutes || 0); }, 0);
    };
    var projects = (snap.projects || []).map(function (p) {
      var tracked = (p.historyMinutes || 0) + minutesFor(p.id);
      var billedMinutes = p.billedMinutes || 0;
      return {
        id: p.id, name: p.name, client: p.client || '', clientId: p.clientId || '',
        tint: p.tint || 'sky',
        model: p.model === 'fixed' ? 'fixed' : 'hourly',
        rate: Number(p.rate) || 0, price: Number(p.price) || 0, billed: Number(p.billed) || 0,
        billedMinutes: billedMinutes, historyMinutes: p.historyMinutes || 0,
        baseMinutes: p.historyMinutes || 0, trackedMinutes: tracked,
        billing: (p.model === 'fixed'
          ? (Number(p.billed) >= Number(p.price) && Number(p.price) > 0)
          : (billedMinutes >= tracked && tracked > 0)) ? 'billed' : 'unbilled',
        archived: false,
      };
    });
    IV.projectsAll = projects;
    IV.projects = projects;
    IV.entries = rows;

    /* Derived, never stored — so the strip's totals cannot drift from the
       rows underneath them. bump() is what redraws the popup. */
    if (IV.recount) IV.recount();
    if (IV.bump) IV.bump();
  }

  /* ---- leaving the popup for the site ---- */

  function openTab(url) {
    try { chrome.tabs.create({ url: url }); window.close(); }
    catch (e) { /* no tabs API: nothing sensible to fall back to */ }
  }
  /* The desk reads ?app= and opens that app (see involets-desktop.jsx). */
  function openApp(which) {
    openTab(SITE + '/app' + (which ? '?app=' + encodeURIComponent(which) : ''));
  }
  /* Connect hands the desk's session over. The parameter is `ext` —
     connect.html reads q.get('ext') and refuses anything else, which is the
     correct refusal aimed at the wrong caller. The id is this extension's
     own, assigned at load time for an unpacked copy. */
  function connect() {
    var id = '';
    try { id = chrome.runtime.id || ''; } catch (e) { /* not an extension */ }
    openTab(SITE + '/connect' + (id ? '?ext=' + encodeURIComponent(id) : ''));
  }

  /* ---- the screen ---- */

  function App() {
    var arrivedRef = React.useRef(false);
    var s1 = React.useState('loading'); var phase = s1[0]; var setPhase = s1[1];
    var s2 = React.useState(null); var snap = s2[0]; var setSnap = s2[1];
    var s3 = React.useState(false); var offline = s3[0]; var setOffline = s3[1];
    /* Why the server wants a code for this sign-in, when it does. */
    var s4 = React.useState(null); var twofa = s4[0]; var setTwofa = s4[1];

    var load = React.useCallback(function () {
      var asked = generation;
      /* Asked while another act was still on its way, the answer may
         describe the account between the two — a stop landed, the next start
         not yet. Only a snapshot asked with nothing pending is believed. */
      var askedClean = pending === 0;
      /* NO ANSWER IS NOT SIGNED OUT. A worker that was asleep, or restarted
         by Chrome mid-message, answers nothing at all; that used to put the
         sign-in screen over a browser that is connected. Asked once more,
         and if there is still nothing, what is on screen stays. */
      var snapshot = function () {
        return ask('snapshot').then(function (s) {
          return s || new Promise(function (r) { setTimeout(r, 400); }).then(function () { return ask('snapshot'); });
        });
      };
      return snapshot().then(function (s) {
        if (!askedClean || asked !== generation || pending > 0) return;
        if (!s && filled) { setOffline(true); return; }
        arrivedRef.current = true;
        if (!s || !s.connected) { setPhase('signedout'); return; }
        if (s.needs2fa) {
          setTwofa({ reason: s.reason, place: s.place });
          setPhase('twofa');
          return;
        }
        if (s.offline) {
          /* Offline is not signed out: the clock kept running, and the
             store keeps what it last drew. Acts taken now are queued by the
             worker and sent when the connection returns. */
          setOffline(true);
          setSnap(function (prev) { return prev || s; });
          if (filled) { setPhase('ready'); return; }
          /* Nothing drawn yet. The store still holds the sample week it ships
             with, and showing somebody Mira's clients because the wifi
             dropped is worse than showing nothing: the last week this
             account was seen with, however old, or an empty one. */
          return cached().then(function (c) {
            if (c && c.payload && c.payload.week) { fill(c.payload, c.at || Date.now()); }
            else { IV.entries = []; IV.projects = []; IV.projectsAll = []; if (IV.bump) IV.bump(); }
            filled = true;
            setPhase('ready');
          });
        }
        setOffline(false);
        filled = true;
        fill(s, Date.now());
        setSnap(s);
        setPhase('ready');
      });
    }, []);

    /* Two sources for one panel, and the FRESH one always wins: the cache
       paints at once, the request replaces it a moment later, and if the
       request gets there first the cache is dropped rather than painted over
       it. Too old and it is not a head start but a wrong answer. */
    React.useEffect(function () {
      cached().then(function (c) {
        if (arrivedRef.current || !c || !c.payload || !c.payload.connected || c.payload.offline) return;
        if (!c.at || Date.now() - c.at > STALE_MS) return;
        filled = true;
        fill(c.payload, c.at);
        setSnap(c.payload);
        setPhase('ready');
      });
      load();
    }, [load]);

    /* The server's answer every minute while the popup is open, so a timer
       started from the desk or the Mac panel shows here without reopening. */
    React.useEffect(function () {
      if (phase !== 'ready') return undefined;
      var t = setInterval(load, 60000);
      return function () { clearInterval(t); };
    }, [phase, load]);

    /* What the panel's acts become. Each answers {ok, error}; the popup has
       already changed the store, and the refill that follows replaces its
       guess with what the account kept. */
    var then = function (r) {
      pending = Math.max(0, pending - 1);
      /* This week comes back with the snapshot; any other week that has
         been looked at is asked for again, or an entry added to it — or
         moved into it — would vanish under the copy taken before the act. */
      return load().then(function () {
        return Promise.all(Object.keys(otherWeeks).map(function (m) { return host.week(m); }));
      }).then(function () {
        if (!r) return { ok: false, error: 'The extension didn\'t respond. Try again.' };
        if (r.ok === false) return { ok: false, error: r.error ? 'We couldn\'t save that: ' + r.error : 'We couldn\'t save that. Try again.' };
        return { ok: true };
      });
    };
    var host = {
      start: function (b) { generation += 1; pending += 1; return ask('start', b).then(then); },
      stop: function () { generation += 1; pending += 1; return ask('stop').then(then); },
      saveEntry: function (e) { generation += 1; pending += 1; return ask('saveEntry', e).then(then); },
      deleteEntry: function (id) { generation += 1; pending += 1; return ask('deleteEntry', { id: id }).then(then); },
      /* Another week. Its rows join the store beside this week's, and stay
         for as long as the popup is open. */
      week: function (monday) {
        return ask('week', { day: monday }).then(function (w) {
          if (!w || !w.connected || w.offline || !w.entries) return;
          var at = Date.now();
          otherWeeks[monday] = w.entries.map(function (e) { return entryOf(e, at); });
          var keep = (IV.entries || []).filter(function (e) {
            return !(e.day >= w.week[0].day && e.day <= w.week[6].day) || e.running;
          });
          otherWeeks[monday].forEach(function (r) { if (!keep.some(function (x) { return x.id === r.id; })) keep.push(r); });
          IV.entries = keep;
          if (IV.recount) IV.recount();
          if (IV.bump) IV.bump();
        });
      },
    };

    var signIn = function (email, password) {
      return ask('signIn', { email: email, password: password }).then(function (r) {
        if (!r) return { ok: false, error: 'The extension didn\'t respond. Try again.' };
        if (!r.ok) return r;
        if (r.needs2fa) {
          setTwofa({ reason: r.reason, place: r.place });
          setPhase('twofa');
          return { ok: true };
        }
        setPhase('loading');
        return load().then(function () { return { ok: true }; });
      });
    };

    var verify2fa = function (code) {
      return ask('verify2fa', { code: code }).then(function (r) {
        if (!r) return { ok: false, error: 'The extension didn\'t respond. Try again.' };
        if (!r.ok) return r;
        setTwofa(null);
        setPhase('loading');
        return load().then(function () { return { ok: true }; });
      });
    };

    /* Leaving. The worker holds the session, so it is the only thing that
       can let go of it — the session, the cached week and the badge go
       together, and nothing of the account is left in the browser. */
    var signOut = function () {
      return ask('disconnect').then(function () {
        otherWeeks = {};
        filled = false;
        IV.entries = [];
        IV.projects = [];
        IV.projectsAll = [];
        if (IV.bump) IV.bump();
        setSnap(null);
        setOffline(false);
        setPhase('signedout');
      });
    };

    /* Another space: the worker remembers it, the weeks from the last one
       go, and the panel is asked for again in the new one. */
    var switchSpace = function (team) {
      generation += 1;
      return ask('space', { team: team }).then(function () {
        otherWeeks = {};
        setSnap(function (prev) { return prev ? Object.assign({}, prev, { space: team, elsewhere: null }) : prev; });
        return load();
      });
    };

    if (!EXT || !EXT.Popup) {
      return React.createElement('div', { style: { padding: 16 } }, 'Open Involets and sign in.');
    }
    return React.createElement(EXT.Popup, {
      flush: true,
      state: phase,
      offline: offline,
      who: snap && snap.who,
      spaces: snap ? { teams: snap.teams || [], space: snap.space || '', elsewhere: snap.elsewhere || null } : null,
      onSpace: switchSpace,
      today: snap && snap.today,
      host: host,
      onSignIn: signIn,
      twofa: twofa,
      onVerify2fa: verify2fa,
      onConnect: connect,
      onSignOut: signOut,
      onOpenApp: openApp,
    });
  }

  ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(App));
})();
