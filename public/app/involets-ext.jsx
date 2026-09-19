/* The Chrome extension.

   One job, done from the toolbar: what am I on, start it, stop it, and what
   has today added up to. Everything else is a link into the desk — an
   extension that grows a second invoicing product is how people end up with
   two sets of figures.

   It is deliberately the same object as the menu bar's timer panel: the same
   380px column, the same tinted running panel, the same day list with a
   resume on each row. Someone who uses the desk has already learnt this.

   window.IVEXT */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const { Button, IconButton, Icon, Badge, Duration, Combobox, Input, DurationInput, Toggle, Link, Logo, Alert } = DS;

const label = {
  fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)',
  textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)',
};
const W = 380;

/* ---------- the popup's furniture ---------- */
/* `flush` is the installed extension; without it this is the illustration of
   one on the /extension page.

   Chrome draws the toolbar popup's own window, and that window has square
   corners. A rounded card inside it does not round the window — it just
   insets the paper, leaving four corners of whatever is behind it and a
   border drawn a pixel inside the real edge. The frame belongs to Chrome
   there, so the app gives it up: no radius, no border, no shadow, and no
   height cap, because the window is already sized to the content.

   On the page it stays a card, because there it genuinely is one. */
function Shell({ children, footer, width, flush }) {
  return (
    <div
      style={Object.assign(
        {
          position: 'relative',
          display: 'flex', flexDirection: 'column', width: width || W,
          background: 'var(--surface-paper)', overflow: 'hidden',
        },
        flush ? { maxHeight: 'none' } : {
          maxHeight: 560,
          border: '1px solid var(--border-subtle)',
          borderRadius: 12,
          boxShadow: 'var(--highlight-top), var(--shadow-float)',
        }
      )}
    >
      {children}
      {footer}
    </div>
  );
}

function Head({ right, onClose, onOpen }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '0 0 auto', padding: '11px 12px', borderBottom: '1px solid var(--border-hairline)' }}>
      <span style={{ display: 'inline-flex', color: 'var(--text-title)' }}>
        {window.IVC && window.IVC.Wordmark
          ? <window.IVC.Wordmark height={16} />
          : <Logo variant="full" height={16} base="_ds/involet-design-system-8d248931-c2e9-49d0-b437-b8acca6e310d/assets/logo/" />}
      </span>
      <span style={{ flex: 1 }} />
      {right}
      {/* A real link on the desk, where "/" IS the desk. Inside the extension
          it is not: "/" there is chrome-extension://<id>/, which is nothing,
          and following it navigates the popup itself rather than opening the
          site. So when a handler is given, it wins. */}
      <a
        href="/"
        onClick={(ev) => { if (onOpen) { ev.preventDefault(); onOpen(); } }}
        aria-label="Open Involets"
        title="Open Involets"
        style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, flex: '0 0 auto', borderRadius: 'var(--radius-sm)', color: 'var(--text-secondary)' }}
      >
        <Icon name="external-link" size={16} />
      </a>
      {onClose ? <IconButton icon="x" label="Close" variant="ghost" size="sm" onClick={onClose} /> : null}
    </div>
  );
}

/* ---------- adding time, without leaving the toolbar ----------
   The same three questions the desk's own sheet asks — which project, what
   the work was, how long — in a panel that fits a 380px popup. It writes
   through IV.addEntry, so the entry lands in the day list behind it. */
function parseDur(text) {
  const t = String(text || '').trim();
  if (!t) return 0;
  let mins = 0;
  if (t.indexOf(':') !== -1) {
    const bits = t.split(':');
    mins = (parseInt(bits[0], 10) || 0) * 60 + (parseInt(bits[1], 10) || 0);
  } else {
    const h = t.match(/(\d+(?:\.\d+)?)\s*h/i);
    const m = t.match(/(\d+)\s*m/i);
    if (h || m) mins = Math.round((h ? parseFloat(h[1]) * 60 : 0) + (m ? parseInt(m[1], 10) : 0));
    else { const num = parseFloat(t); mins = isNaN(num) ? 0 : Math.round(num * 60); }
  }
  return Math.max(0, Math.min(1439, mins));
}

function AddSheet({ draft, onCancel, onSubmit }) {
  const [v, setV] = React.useState(draft);
  const [durText, setDurText] = React.useState(draft.minutes ? Math.floor(draft.minutes / 60) + ':' + String(draft.minutes % 60).padStart(2, '0') : '');
  const options = (window.IV && window.IV.projectOptions) || [];
  const mins = parseDur(durText);
  /* Starting a timer asks the same first question as adding time — which
     project, and what is the work — and then stops. There is no duration to
     give for something that has not happened yet, so the field is absent and
     a project alone is enough to go on. */
  const starting = v.mode === 'start';
  const ready = !!v.project && (starting || mins > 0);
  React.useEffect(() => {
    const key = (e) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onCancel]);
  const set = (patch) => setV((p) => Object.assign({}, p, patch));

  return (
    <div
      style={{ position: 'absolute', inset: 0, zIndex: 5, display: 'flex', flexDirection: 'column', background: 'var(--surface-paper)' }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '0 0 auto', padding: '11px 12px', borderBottom: '1px solid var(--border-hairline)' }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>{starting ? 'Start a timer' : v.id ? 'Edit time entry' : 'Add time'}</span>
          <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
            {starting ? 'Pick the project and say what the work is.' : v.id ? 'The entry keeps its place in the day.' : 'Work you have already done.'}
          </span>
        </span>
        <IconButton icon="x" label="Cancel" variant="ghost" size="sm" onClick={onCancel} />
      </div>

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '12px 12px 14px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Combobox
          id="ext-add-project"
          size="sm"
          label="Project"
          value={v.project}
          onChange={(id) => set({ project: id })}
          options={options}
          placeholder="Choose a project"
        />
        <Input id="ext-add-what" size="sm" label="What was the work?" value={v.description} placeholder="Homepage copy rewrite" onChange={(e) => set({ description: e.target.value })} />
        {starting ? null : (
          <DurationInput
            id="ext-add-dur"
            size="sm"
            label="How long"
            hint="1:30, 1h 30m or 1.5"
            value={durText}
            onChange={(e) => setDurText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && ready) { e.preventDefault(); onSubmit(Object.assign({}, v, { minutes: mins })); } }}
          />
        )}
        <Toggle id="ext-add-bill" checked={v.billable !== false} onChange={(b) => set({ billable: b })} label="Billable" />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '0 0 auto', padding: '10px 12px', borderTop: '1px solid var(--border-hairline)', background: 'var(--surface-sunken)' }}>
        <span style={{ flex: 1 }} />
        <Button size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
        <Button size="sm" iconLeft={starting ? 'play' : undefined} disabled={!ready} onClick={() => onSubmit(Object.assign({}, v, { minutes: starting ? 0 : mins }))}>{starting ? 'Start' : v.id ? 'Save' : 'Add entry'}</Button>
      </div>
    </div>
  );
}

/* ---------- the popup, in any of its states ---------- */
function Popup({ state, onState, width, live, onClose, today, saved: savedProp, onOpenApp, onConnect, onStart, onSaveEntry, onDeleteEntry, flush }) {
  const IV = window.IV;
  const C = window.IVC;
  /* One entry can be running at a time — entries_one_running is a unique index
     — so the clock is found by that fact rather than by the day it is filed
     under. Matching on the literal key 'today' was right for the sample, whose
     days are named, and wrong for a live store, whose days are dates: the
     extension opened on a running timer and showed twelve minutes. */
  const onClock = ((IV && IV.entries) || []).filter((e) => e.running)[0];
  const lastToday = onClock || ((IV && IV.entries) || [])[0];
  const [mins, setMins] = React.useState(onClock ? onClock.minutes : 12);
  const [project, setProject] = React.useState((onClock || lastToday || {}).project || 'wr');
  const [what, setWhat] = React.useState(onClock ? onClock.description : '');
  const [saved, setSaved] = React.useState(null);
  const [sheet, setSheet] = React.useState(null);
  const phase = state;
  const running = phase === 'running' || phase === 'offline';
  const go = (next) => onState && onState(next);
  /* Optionally WHICH app. Open Timesheet opened the desk and stopped there,
     which is half of what it offers to do. */
  const app = (which) => {
    if (onOpenApp) { onOpenApp(which); return; }
    try { window.location.href = which ? '/?app=' + encodeURIComponent(which) : '/'; } catch (e) { /* no location */ }
  };

  React.useEffect(() => {
    if (!live || !running) return undefined;
    const t = setInterval(() => setMins((m) => m + 1), 60000);
    return () => clearInterval(t);
  }, [live, running]);

  const entryNow = () => ({
    minutes: mins,
    project: project,
    what: what,
    name: ((IV && IV.projectById(project)) || {}).name || 'that project',
  });
  const stop = () => { setSaved(entryNow()); setMins(0); go('idle'); };
  const start = (id, description) => {
    /* Switching projects is a stop and a start, in that order: the whole
       entry on the clock is written down — project, description and all —
       before the next one begins, which is what makes Undo truthful. */
    if (running) setSaved(entryNow());
    else setSaved(null);
    if (id) setProject(id);
    setWhat(description || '');
    setMins(0);
    /* go('running') is a state name and nothing more — it cannot say WHICH
       project, which is fine for the prototype and useless to a real backend.
       A host that needs to know is told directly. */
    if (onStart) { onStart(id || project, description || ''); return; }
    go('running');
  };
  const undo = () => {
    setProject(saved.project);
    setWhat(saved.what);
    setMins(saved.minutes);
    setSaved(null);
    go('running');
  };

  if (phase === 'signedout') {
    return (
      <Shell width={width} flush={flush}>
        <Head onClose={onClose} onOpen={() => app()} />
        <div style={{ padding: '22px 16px 20px', textAlign: 'center' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, marginBottom: 12, borderRadius: 'var(--radius-md)', background: 'var(--paper-lavender)', color: 'var(--ink-lavender)', transform: 'rotate(-4deg)' }}>
            <Icon name="clock" size={19} />
          </span>
          <span style={{ display: 'block', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>Sign in to track time</span>
          <span style={{ display: 'block', marginTop: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
            The extension tracks against the projects on your desk, so it needs to know whose desk it is.
          </span>
          {/* These called go('idle') — the prototype's own state flip, which
              is exactly right in the design document and does nothing at all
              in an installed extension. There is no password to type here:
              the desk is where you are already signed in, so both buttons open
              the connect page, which hands the session over. */}
          <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
            <Button size="sm" fullWidth onClick={() => (onConnect ? onConnect() : go('idle'))}>Connect</Button>
            <Button size="sm" variant="secondary" fullWidth onClick={() => (onOpenApp ? onOpenApp() : go('idle'))}>Open Involets</Button>
          </div>
          <div style={{ marginTop: 12, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
            Signed in on the desk already? Connect picks that up.
          </div>
        </div>
      </Shell>
    );
  }

  if (phase === 'empty') {
    return (
      <Shell width={width} flush={flush}>
        <Head onClose={onClose} onOpen={() => app()} />
        <div style={{ padding: '22px 16px 20px', textAlign: 'center' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, marginBottom: 12, borderRadius: 'var(--radius-md)', background: 'var(--paper-butter)', color: 'var(--ink-butter)', transform: 'rotate(-4deg)' }}>
            <Icon name="folder-plus" size={19} />
          </span>
          <span style={{ display: 'block', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>No projects yet</span>
          <span style={{ display: 'block', marginTop: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
            Time is tracked against a project, so that is where to start. The desk takes a minute.
          </span>
          <Button size="sm" variant="secondary" iconLeft="external-link" style={{ marginTop: 16 }} onClick={() => app()}>Open Involets</Button>
        </div>
      </Shell>
    );
  }

  return (
    <Shell width={width} flush={flush}>
      <Head onClose={onClose} onOpen={() => app()} right={phase === 'offline' ? <Badge tone="warning" icon="cloud-off" style={{ height: 20 }}>Offline</Badge> : null} />

      {saved ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '0 0 auto', padding: '9px 12px', background: 'var(--paper-sage)', borderBottom: '1px solid var(--edge-sage)' }}>
          <Icon name="circle-check" size={15} color="var(--ink-sage)" />
          <span style={{ display: 'flex', alignItems: 'baseline', gap: 6, flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-body)', textWrap: 'pretty' }}>
            <Duration minutes={saved.minutes} size="sm" /> {saved.added ? 'added to' : 'saved to'} {saved.name}
          </span>
          {saved.added
            ? <Button size="sm" variant="ghost" onClick={() => setSaved(null)}>Done</Button>
            : <Button size="sm" variant="ghost" onClick={undo}>Undo</Button>}
        </div>
      ) : null}

      {phase === 'offline' ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '0 0 auto', padding: '8px 12px', background: 'var(--paper-butter)', borderBottom: '1px solid var(--edge-butter)', fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-secondary)' }}>
          <Icon name="cloud-off" size={12} />The clock keeps running. The entry syncs when you are back.
        </div>
      ) : null}

      {/* The desk's own timer panel, unchanged: the week strip, the day's
          entries with a play and a ⋯ on each, and Add time / Open Timesheet
          along the foot. Anyone who uses the menu bar already knows it. */}
      {sheet ? (
        <AddSheet
          draft={sheet}
          onCancel={() => setSheet(null)}
          onSubmit={(v) => {
            if (v.mode === 'start') {
              setSheet(null);
              start(v.project, v.description);
              return;
            }
            /* The store is updated either way, so the row redraws under the
               sheet at once. On the desk that IS the save — IVDB mirrors it.
               In the extension the store is a view with no persistence, so
               the change has to be handed on as well or it lives exactly as
               long as the window does. */
            if (IV) {
              if (v.id && IV.updateEntry) IV.updateEntry(v.id, { project: v.project, description: v.description, minutes: v.minutes, billable: v.billable !== false });
              else if (IV.addEntry) IV.addEntry({ project: v.project, description: v.description, minutes: v.minutes, billable: v.billable !== false, day: 'today' });
              if (IV.bump) IV.bump();
            }
            if (onSaveEntry) {
              onSaveEntry({
                id: v.id || null, project: v.project, description: v.description,
                minutes: v.minutes, billable: v.billable !== false,
                day: (IV && IV.isoForDay) ? IV.isoForDay(today || 'today') : null,
              });
            }
            setSheet(null);
            setSaved({ minutes: v.minutes, project: v.project, what: v.description, name: ((IV && IV.projectById(v.project)) || {}).name || 'that project', added: true });
          }}
        />
      ) : null}

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '12px 14px 14px' }}>
        {C && C.TimerPanel ? (
          <C.TimerPanel
            today={today}
            running={running}
            minutes={mins}
            project={project}
            what={what}
            onToggle={() => (running ? stop() : start(project, what))}
            /* Was start(id, '') — which started immediately on whatever
               project the panel happened to guess, and in the extension that
               guess was a sample id that did not exist on the account. It asks
               now, which is what the button says it will do. */
            onPick={(id) => setSheet({ mode: 'start', id: null, project: id || project, description: '', minutes: 0, billable: true })}
            onResume={(entry) => start(entry.project, entry.description)}
            onEdit={(row) => setSheet({
              id: row && row.target ? row.target.id : null,
              project: (row && row.target ? row.target.project : null) || project,
              description: (row && row.target ? row.target.description : '') || '',
              minutes: row && row.target ? row.target.minutes : 0,
              billable: !(row && row.target) || row.target.billable !== false,
            })}
            onAdd={(pid) => setSheet({ id: null, project: pid || project, description: '', minutes: 0, billable: true })}
            /* The row menu has offered Delete all along; nothing was passed
               to catch it, so the item did nothing at all. */
            onDeleteEntry={(target) => {
              if (!target) return;
              if (IV && IV.removeEntry) IV.removeEntry(target.id);
              else if (IV && IV.deleteEntry) IV.deleteEntry(target.id);
              if (IV && IV.bump) IV.bump();
              if (onDeleteEntry) onDeleteEntry(target.id);
            }}
            onOpenTime={() => app('time')}
            onNewProject={() => app('projects')}
          />
        ) : (
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Opening…</span>
        )}
      </div>
    </Shell>
  );
}

/* ---------- the browser, only as much as is needed ----------
   The design system's extension kit frames its popup in a small browser: a
   bar with three lights and the toolbar the popup hangs from. Same shape
   here, plus the extension's own button, because the badge on it is part of
   the design. */
function Browser({ children, badge, onToggle, open }) {
  return (
    <div style={{ width: '100%', maxWidth: 880, borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-float)', background: 'var(--surface-sunken)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 42, padding: '0 12px', background: 'var(--warm-200)', borderBottom: '1px solid var(--border-subtle)' }}>
        <span style={{ display: 'flex', gap: 6 }}>
          {['coral', 'butter', 'sage'].map((t) => <span key={t} style={{ width: 9, height: 9, borderRadius: '50%', background: 'var(--mount-' + t + ')' }} />)}
        </span>
        <span style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, height: 26, padding: '0 12px', borderRadius: 'var(--radius-pill)', background: 'var(--surface-paper)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
          <Icon name="lock" size={11} />northgateclinic.com/brief
        </span>
        {/* the extension's own button, wearing the elapsed time */}
        <span style={{ position: 'relative', display: 'inline-flex' }}>
          <button
            type="button"
            onClick={onToggle}
            aria-pressed={!!open}
            aria-label={open ? 'Close the Involets popup' : 'Open the Involets popup'}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, padding: 0, borderRadius: 'var(--radius-sm)', background: open ? 'var(--accent-surface)' : 'var(--surface-paper)', border: '1px solid ' + (open ? 'var(--accent-edge)' : 'var(--border-subtle)'), color: 'var(--accent)', cursor: 'pointer' }}
          >
            <Icon name="clock" size={15} />
          </button>
          {badge ? (
            <span style={{ position: 'absolute', bottom: -4, right: -8, padding: '0 5px', height: 16, display: 'flex', alignItems: 'center', borderRadius: 999, background: 'var(--status-running)', color: 'var(--surface-paper)', fontSize: 11 }}>
              <Duration minutes={badge} size="sm" format="clock" tone="inherit" style={{ fontSize: 11, fontWeight: 'var(--fw-semibold)' }} />
            </span>
          ) : null}
        </span>
      </div>
      <div style={{ position: 'relative', minHeight: 580, padding: 18, background: 'var(--bg-page)' }}>
        {/* the page behind, in outline only: the popup is the subject */}
        <div style={{ maxWidth: 420, opacity: 0.55 }}>
          <div style={{ height: 13, width: '62%', borderRadius: 4, background: 'var(--border-subtle)', marginBottom: 12 }} />
          {[92, 86, 74, 88, 52].map((w, i) => (
            <div key={i} style={{ height: 8, width: w + '%', borderRadius: 4, background: 'var(--border-hairline)', marginBottom: 9 }} />
          ))}
        </div>
        <div style={{ position: 'absolute', top: 10, right: 14 }}>{children}</div>
      </div>
    </div>
  );
}

function Note({ icon, title, body }) {
  return (
    <div style={{ display: 'flex', gap: 11, alignItems: 'flex-start' }}>
      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, flex: '0 0 auto', borderRadius: 'var(--radius-sm)', background: 'var(--surface-sunken)', color: 'var(--text-secondary)' }}>
        <Icon name={icon} size={14} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{title}</span>
        <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty' }}>{body}</span>
      </span>
    </div>
  );
}

const STATES = [
  ['running', 'Running', 'The running row turns and the clock counts, the same as in the menu bar.'],
  ['idle', 'Nothing running', 'The week, the day\u2019s entries, and a play on each row — the desk\u2019s panel exactly.'],
  ['offline', 'Offline', 'The clock keeps running. The entry syncs when the connection is back.'],
  ['signedout', 'Signed out', 'Nothing is tracked until it knows whose desk this is.'],
  ['empty', 'No projects yet', 'Time belongs to a project, so the extension sends you to make one.'],
];

const KEEPS_OUT = [
  'writing time after the fact',
  'editing or deleting an entry',
  'projects, clients and invoices',
  'reports and figures beyond today',
];

/* What the toolbar shows: the entry on the clock if the data has one, else the
   fresh entry the popup starts with. */
function badgeMinutes() {
  const IV = window.IV;
  const live = ((IV && IV.entries) || []).filter((e) => e.day === 'today' && e.running)[0];
  return live ? live.minutes : 12;
}

function Extension() {
  const [state, setState] = React.useState('running');
  const [open, setOpen] = React.useState(true);
  return (
    <div style={{ minHeight: '100vh', padding: '30px 22px 56px', background: 'var(--bg-page-deep)' }}>
      <div style={{ maxWidth: 1080, margin: '0 auto' }}>
        <div style={{ marginBottom: 22 }}>
          {/* --text-muted is tuned against --bg-page, and this one sits on the
              deeper ground, so it steps up a role — as the labels below it
              already do. */}
          <span style={Object.assign({}, label, { display: 'block', marginBottom: 6, color: 'var(--text-secondary)' })}>Involets for Chrome</span>
          <h1 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: 'clamp(26px, 3.6vw, 36px)', fontWeight: 'var(--fw-regular)', letterSpacing: '-0.02em', color: 'var(--text-title)' }}>
            The timer, one click from any tab.
          </h1>
          <p style={{ margin: '10px 0 0', maxWidth: 560, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-lg)', lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
            A 380px popup that does one job: what you are on, start, stop, and what today comes to.
            It is the desk's own timer panel, so there is nothing new to learn and nowhere for a
            second set of figures to appear.
          </p>
        </div>

        {/* the live one: press the buttons */}
        <Browser
          badge={state === 'running' || state === 'offline' ? badgeMinutes() : null}
          open={open}
          onToggle={() => setOpen((v) => !v)}
        >
          {open ? <Popup live state={state} onState={setState} onClose={() => setOpen(false)} /> : null}
        </Browser>

        {/* The page used to be the whole of it: a drawing of a popup, with no
            way to get the thing itself. This is the extension. */}
        <div style={{ margin: '18px 0 8px', padding: '16px 18px', background: 'var(--surface-paper)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-card)', boxShadow: 'var(--highlight-soft), var(--shadow-sm)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Button size="sm" iconLeft="download" onClick={() => { window.location.href = '/involets-extension.zip'; }}>
              Download the extension
            </Button>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
              Chrome, Edge or Brave. Not on the Web Store yet, so it installs unpacked.
            </span>
          </div>
          <ol style={{ margin: '13px 0 0', paddingLeft: 19, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.7, color: 'var(--text-secondary)' }}>
            <li>Unzip it somewhere you will not delete by accident.</li>
            <li>Open <strong>chrome://extensions</strong> and turn on <strong>Developer mode</strong>, top right.</li>
            <li><strong>Load unpacked</strong>, and choose the folder you unzipped.</li>
            <li>Open the popup and press <strong>Connect</strong> \u2014 it hands the extension your session from the desk, so there is no second password.</li>
          </ol>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 9, margin: '14px 0 34px', flexWrap: 'wrap' }}>
          <span style={Object.assign({}, label, { color: 'var(--text-secondary)' })}>Try the design</span>
          {STATES.map(([id, name]) => (
            <Button key={id} size="sm" variant={state === id ? 'primary' : 'secondary'} onClick={() => { setState(id); setOpen(true); }}>{name}</Button>
          ))}
        </div>

        <div style={{ marginBottom: 14 }}>
          <span style={{ display: 'block', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--text-title)' }}>Every state</span>
          <span style={{ display: 'block', marginTop: 4, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>
            The same column, five things it can be.
          </span>
        </div>

        <div style={{ display: 'flex', gap: 20, overflowX: 'auto', paddingBottom: 12, marginBottom: 36 }}>
          {STATES.map(([id, name, note]) => (
            <div key={id} style={{ flex: '0 0 auto', width: W }}>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 9 }}>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{name}</span>
              </div>
              <Popup state={id} onState={() => {}} />
              <p style={{ margin: '10px 0 0', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty' }}>{note}</p>
            </div>
          ))}
        </div>

        <div style={{ marginBottom: 14 }}>
          <span style={{ display: 'block', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--text-title)' }}>How it behaves</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18, marginBottom: 30 }}>
          <Note icon="keyboard" title="A shortcut, not a hunt" body="Alt+Shift+T opens the popup with the field focused; the same keys stop a running timer." />
          <Note icon="badge-check" title="The toolbar wears the clock" body="While something is running the button carries the elapsed time, so the tab you are on is enough to see it." />
          <Note icon="cloud-off" title="Offline is normal" body="The clock is local. An entry written offline is queued and lands on the desk when the connection comes back." />
          <Note icon="folder" title="It never invents a project" body="You start from work already on the desk — there is no project picker here, and no way to make a project, a client or an invoice." />
          <Note icon="minus" title="What it deliberately cannot do" body={KEEPS_OUT.join(' · ') + '. The popup is a clock, not a second product.'} />
          <Note icon="bell-off" title="It does not interrupt" body="No notifications, no nudges, no idle-time prompts. The one thing it will do is keep counting." />
          <Note icon="shield" title="One desk at a time" body="Signing out of Involets signs the extension out with it, and nothing is kept in the browser afterwards." />
        </div>

        <Alert tone="info" title="What this prototype is">
          The popup and its states are real and clickable here. Packaging it as an extension is a
          manifest, a background worker for the badge and the queue, and a build step — none of
          which a browser page can carry.
        </Alert>
      </div>
    </div>
  );
}

window.IVEXT = { Extension: Extension, Popup: Popup, Loader: () => null };
})();
