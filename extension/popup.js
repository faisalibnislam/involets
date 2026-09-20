/* The popup, wired to the worker.
 *
 * Two jobs and no more:
 *
 *   1. Fill window.IV with the account's real work, so IVC.TimerPanel — the
 *      desk's own panel, unchanged — draws this person's week rather than the
 *      sample it ships with. The store is the same store; only its contents
 *      are replaced, exactly the way involets-backend.js replaces them on the
 *      desk. Nothing here re-implements a timer.
 *
 *   2. Ask background.js what is true, and tell it what changed. The popup
 *      holds no token, reaches into no storage, and counts no minutes: it is
 *      shut most of the time, so anything it remembered would be stale before
 *      it was read again.
 */
(function () {
  const IV = window.IV;

  /* The store persists itself on every change — that is right on the desk,
     which owns the saved session, and wrong here. The popup is a VIEW of the
     account: it fills the store from the server each time it opens and has
     nothing worth writing down. Left alone it would snapshot this borrowed
     copy over whatever the desk had saved, which is exactly what happened the
     first time this was served from the app's own origin. */
  IV.persist = function () {};
  const EXT = window.IVEXT;
  /* Past this, the last answer is history rather than a head start. */
  const STALE_MS = 12 * 60 * 60 * 1000;

  /* Read straight from storage rather than through the worker: this is the
     first paint, and waking a service worker to ask it something it has
     already written down is the wait we are trying to remove. */
  const cached = () => new Promise((resolve) => {
    try { chrome.storage.local.get('snapshotCache', (o) => resolve((o && o.snapshotCache) || null)); }
    catch (e) { resolve(null); }
  });
  const ask = (type, body) => new Promise((resolve) => {
    try { chrome.runtime.sendMessage(Object.assign({ type }, body ? { body } : null), (r) => resolve(r || null)); }
    catch (e) { resolve(null); }
  });

  /* ---- the account's work, in the shape the panel already reads ---- */

  /* The panel files entries under a day KEY and looks their date up; the
     server answers in ISO dates. This is the same translation the desk makes,
     kept in one place so a row can never land on a day the strip is not
     drawing. */
  function fill(snap) {
    if (!snap || !snap.week) return;
    /* The ISO date IS the key. The panel files a day under whatever key the
       store uses and looks its date back up through IV.isoForDay; leaving the
       two the same means there is no third spelling to keep in step. */
    const keyOf = (iso) => iso;

    IV.days = snap.week.map((d) => ({
      key: keyOf(d.day),
      label: d.day === snap.today ? 'Today' : new Date(d.day + 'T00:00:00Z').toLocaleDateString(undefined, { weekday: 'long', timeZone: 'UTC' }),
      date: IV.shortDate ? IV.shortDate(d.day) : d.day,
    }));

    /* The same shape involets-backend.js builds for the desk. It used to be
       written out here with model:'hourly' and rate:0 hard-coded, which is why
       every project in the toolbar was priced at $0/h however it really bills:
       the popup was not reading the rate, and the endpoint was not sending it.

       tracked minutes come from the week's entries plus whatever history the
       project carried in, the way recount() derives them on the desk. */
    const minutesFor = (id) => (snap.entries || [])
      .filter((e) => e.project === id)
      .reduce((a, e) => a + (e.minutes || 0), 0);

    const projects = (snap.projects || []).map((p) => {
      const tracked = (p.historyMinutes || 0) + minutesFor(p.id);
      const billedMinutes = p.billedMinutes || 0;
      return {
        id: p.id,
        name: p.name,
        client: p.client || '',
        clientId: p.clientId || '',
        tint: p.tint || 'sky',
        model: p.model === 'fixed' ? 'fixed' : 'hourly',
        rate: Number(p.rate) || 0,
        price: Number(p.price) || 0,
        billed: Number(p.billed) || 0,
        billedMinutes: billedMinutes,
        historyMinutes: p.historyMinutes || 0,
        baseMinutes: p.historyMinutes || 0,
        trackedMinutes: tracked,
        /* ProjectStatus renders nothing legible for undefined. */
        billing: (p.model === 'fixed'
          ? (Number(p.billed) >= Number(p.price) && Number(p.price) > 0)
          : (billedMinutes >= tracked && tracked > 0)) ? 'billed' : 'unbilled',
        archived: false,
      };
    });
    IV.projectsAll = projects;
    IV.projects = projects;

    IV.entries = (snap.entries || []).map((e) => ({
      id: e.id, day: keyOf(e.day), project: e.project, description: e.description,
      minutes: e.minutes, billable: e.billable !== false, running: !!e.running,
      start: '', billed: false,
    }));

    /* Derived, never stored — so the totals the strip shows cannot drift from
       the rows underneath them. */
    if (IV.recount) IV.recount();
    if (IV.bump) IV.bump();
  }

  /* Where the person is sent to sign the extension in.

     There is no password field in this popup on purpose: the desk is already
     signed in, so the connect page hands the session over instead of asking
     for it twice. It needs this extension's own id — an unpacked extension is
     given one at load time, so it cannot be written into the page. */
  var SITE = 'https://www.involets.com';
  function openTab(url) {
    try { chrome.tabs.create({ url: url }); window.close(); }
    catch (e) { /* no tabs permission: nothing sensible to fall back to */ }
  }
  function connect() {
    var id = '';
    try { id = chrome.runtime.id || ''; } catch (e) { /* not an extension */ }
    /* `ext`, not `id`. connect.html reads q.get('ext') and refuses anything
       else with "this page has to be opened from the extension itself" — which
       is the correct refusal, aimed at the wrong caller. */
    openTab(SITE + '/connect' + (id ? '?ext=' + encodeURIComponent(id) : ''));
  }
  /* The desk reads ?app= and opens it (see involets-desktop.jsx). Without
     the parameter Open Timesheet just landed on the desk. */
  function openApp(which) {
    openTab(SITE + (which ? '/?app=' + encodeURIComponent(which) : '/'));
  }

  /* ---- the screen ---- */

  function App() {
    /* Declared before load(), which sets it, and read by the cache effect
       below — a plain ref rather than state, because nothing should re-render
       when it flips. */
    const arrivedRef = React.useRef(false);
    const [snap, setSnap] = React.useState(null);
    const [phase, setPhase] = React.useState('loading');
    /* Separate from the phase, because being offline and being on the clock
       are two facts -- see Popup in involets-ext.jsx. */
    const [offline, setOffline] = React.useState(false);
    const [saved, setSaved] = React.useState(null);

    const load = React.useCallback(async () => {
      const s = await ask('snapshot');
      arrivedRef.current = true;
      if (!s) { setPhase('signedout'); return; }
      if (!s.connected) { setPhase('signedout'); return; }
      if (s.offline) {
        setSnap(s);
        setOffline(true);
        /* What the timer is doing is a local question -- the worker keeps the
           running entry in storage and a queued Start or Stop updates it --
           so the panel can still answer it with no connection. Without this
           the panel showed a running timer after you had stopped one. */
        const local = await ask('state');
        setPhase(local && local.entry ? 'running' : 'idle');
        return;
      }
      setOffline(false);
      fill(s);
      setSnap(s);
      /* The endpoint reports the running entry on its own, and that is what
         decides the screen. Looking for it among the week's rows meant a
         timer started before midnight read as stopped the moment the week
         rolled over — and, while /api/extension was dropping named days,
         read as stopped always, with the badge still counting beside it. */
      setPhase(s.running || (s.entries || []).some((e) => e.running) ? 'running' : 'idle');
    }, []);

    /* Two sources for one panel, and the FRESH one always wins: the cache
       paints immediately, the request replaces it a moment later, and if the
       request happens to get there first the cache is dropped on the floor
       rather than painted over it.

       Old enough and it is not worth showing at all — a week from a fortnight
       ago is not a faster answer, it is a wrong one. */
    React.useEffect(() => {
      cached().then((c) => {
        if (arrivedRef.current || !c || !c.payload || !c.payload.connected || c.payload.offline) return;
        if (!c.at || Date.now() - c.at > STALE_MS) return;
        const s = c.payload;
        fill(s);
        setSnap(s);
        setPhase(s.running || (s.entries || []).some((e) => e.running) ? 'running' : 'idle');
      });
      load();
    }, [load]);

    /* A minute is the panel's unit, so it is also the refresh rate: asking
       the worker again is cheaper than counting here and cannot disagree
       with the badge. */
    React.useEffect(() => {
      if (phase !== 'running') return undefined;
      const t = setInterval(load, 60000);
      return () => clearInterval(t);
    }, [phase, load]);

    const act = async (type, body) => {
      const before = (snap && snap.running) || (snap && snap.entries || []).filter((e) => e.running)[0] || null;
      /* Switching projects is a stop and a start, IN THAT ORDER.
         /api/timer/start refuses while a timer is already running -- one
         person, one clock, enforced by a unique index -- and answers
         "A timer is already running" rather than switching. Nothing read
         that answer, so pressing play on a second project while the first
         was going did nothing at all, quietly, on both surfaces. */
      if (type === 'start' && before) await ask('stop');
      await ask(type, body);
      if (type === 'stop' && before) {
        const p = (snap.projects || []).filter((x) => x.id === before.project)[0];
        setSaved({ minutes: before.minutes, project: before.project, what: before.description, name: (p && p.name) || 'that project' });
      } else {
        setSaved(null);
      }
      await load();
    };

    if (phase === 'loading') {
      /* Not null. Chrome has already opened a 380px window by this point, and
         returning nothing leaves it blank until the worker wakes and a
         request comes back — which is the several seconds this used to take
         before anything appeared at all. */
      return React.createElement('div', {
        style: {
          width: 380, minHeight: 168, boxSizing: 'border-box', padding: '18px 20px',
          background: 'var(--bg-page, #F0EBE1)', color: 'var(--text-muted, #7A736A)',
          font: '13px/1.5 var(--font-sans, system-ui, sans-serif)',
        },
      }, 'One moment\u2026');
    }

    if (phase === 'signedout' || !EXT || !EXT.Popup) {
      if (!EXT || !EXT.Popup) {
        return React.createElement('div', { style: { padding: 16 } }, 'Open Involets and sign in.');
      }
      return React.createElement(window.IVPANEL_VIEW || EXT.Popup, {
        state: 'signedout',
        width: 380,
        flush: true,
        onState: function () {},
        onConnect: connect,
        onOpenApp: openApp,
        onClose: function () { window.close(); },
      });
    }

    /* Leaving. The worker holds the token, so it is the only thing that can
       let go of it — `disconnect` drops the session, the cached snapshot and
       the badge together. Nothing is asked for confirmation because nothing
       is lost: the desk is still signed in, and Connect takes the session
       back in one click without a password. */
    const signOut = async () => {
      await ask('disconnect');
      setSnap(null);
      setSaved(null);
      setPhase('signedout');
    };

    /* One seam, for one reason: the Mac app draws its own frame around the
       same panel (macos/Sources/Involets/Resources/mac-panel.jsx) and is
       wired by this file rather than by a second copy of it that would drift.
       Nothing sets this in Chrome, where EXT.Popup is the view. */
    const View = window.IVPANEL_VIEW || EXT.Popup;
    return React.createElement(View, {
      width: 380,
      /* Whose week this is, and the way out of it. */
      who: snap && snap.who,
      onSignOut: signOut,
      /* Chrome owns this window's corners; see Shell in involets-ext.jsx. */
      flush: true,
      live: true,
      today: snap && snap.today,
      state: phase,
      offline: offline,
      saved: saved,
      away: snap && snap.awaySince ? { since: snap.awaySince, kind: snap.awayKind } : null,
      onState: (next) => { if (next === 'running') act('start'); else if (next === 'idle') act('stop'); },
      /* The project and the description the person actually chose, rather than
         a bare "start" the server has to guess the subject of. */
      onStart: (project, description, entry) => act('start', { project: project, description: description, entry: entry || null }),
      onTrim: (minutes) => act('trim', { minutes }),
      onClearAway: () => ask('clearAway').then(load),
      onUndo: () => { const s = saved; setSaved(null); if (s) act('start', { project: s.project, description: s.what }); },
      /* Written through the worker, which holds the token, and then read
         back: the figure on screen after a save is the one the server kept,
         not the one this page guessed. */
      onSaveEntry: (entry) => ask('saveEntry', entry).then(load),
      onDeleteEntry: (id) => ask('deleteEntry', { id: id }).then(load),
      onOpenApp: openApp,
      onClose: () => window.close(),
    });
  }

  const root = document.getElementById('root');
  ReactDOM.createRoot(root).render(React.createElement(App));
})();
