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

    const projects = (snap.projects || []).map((p) => ({
      id: p.id, name: p.name, client: p.client || '', clientId: p.client || '',
      model: 'hourly', rate: 0, trackedMinutes: 0, billedMinutes: 0, billing: 'unbilled',
    }));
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
  function openApp() { openTab(SITE + '/'); }

  /* ---- the screen ---- */

  function App() {
    const [snap, setSnap] = React.useState(null);
    const [phase, setPhase] = React.useState('loading');
    const [saved, setSaved] = React.useState(null);

    const load = React.useCallback(async () => {
      const s = await ask('snapshot');
      if (!s) { setPhase('signedout'); return; }
      if (!s.connected) { setPhase('signedout'); return; }
      if (s.offline) { setSnap(s); setPhase('offline'); return; }
      fill(s);
      setSnap(s);
      setPhase((s.entries || []).some((e) => e.running) ? 'running' : 'idle');
    }, []);

    React.useEffect(() => { load(); }, [load]);

    /* A minute is the panel's unit, so it is also the refresh rate: asking
       the worker again is cheaper than counting here and cannot disagree
       with the badge. */
    React.useEffect(() => {
      if (phase !== 'running') return undefined;
      const t = setInterval(load, 60000);
      return () => clearInterval(t);
    }, [phase, load]);

    const act = async (type, body) => {
      const before = (snap && snap.entries || []).filter((e) => e.running)[0] || null;
      await ask(type, body);
      if (type === 'stop' && before) {
        const p = (snap.projects || []).filter((x) => x.id === before.project)[0];
        setSaved({ minutes: before.minutes, project: before.project, what: before.description, name: (p && p.name) || 'that project' });
      } else {
        setSaved(null);
      }
      await load();
    };

    if (phase === 'loading') return null;

    if (phase === 'signedout' || !EXT || !EXT.Popup) {
      if (!EXT || !EXT.Popup) {
        return React.createElement('div', { style: { padding: 16 } }, 'Open Involets and sign in.');
      }
      return React.createElement(EXT.Popup, {
        state: 'signedout',
        width: 380,
        onState: function () {},
        onConnect: connect,
        onOpenApp: openApp,
        onClose: function () { window.close(); },
      });
    }

    return React.createElement(EXT.Popup, {
      width: 380,
      live: true,
      today: snap && snap.today,
      state: phase,
      saved: saved,
      away: snap && snap.awaySince ? { since: snap.awaySince, kind: snap.awayKind } : null,
      onState: (next) => { if (next === 'running') act('start'); else if (next === 'idle') act('stop'); },
      onTrim: (minutes) => act('trim', { minutes }),
      onClearAway: () => ask('clearAway').then(load),
      onUndo: () => { const s = saved; setSaved(null); if (s) act('start', { project: s.project, description: s.what }); },
      onOpenApp: openApp,
      onClose: () => window.close(),
    });
  }

  const root = document.getElementById('root');
  ReactDOM.createRoot(root).render(React.createElement(App));
})();
