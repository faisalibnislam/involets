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

/* WHOSE WEEK THIS IS.
 *
 * The popup is a window onto one account and used to say so nowhere. Somebody
 * signed into two of them — their own and a client's — had no way to tell
 * which one the toolbar was counting for, and no way to leave the wrong one
 * without going to the desk.
 *
 * Name over address, then the picture, reading order left to right: the words
 * answer "which account" and the face is the thing the eye finds first on the
 * way back. The address is the half of it that actually disambiguates two
 * Miras, so it is on screen rather than hidden in a tooltip — quieter and
 * smaller, because it is the answer to a question you only sometimes ask.
 *
 * The picture is the button. Two things belong behind it — going to the desk
 * and leaving — and neither deserves its own icon in a 380px head. */
function Who({ who, onSignOut, onOpen }) {
  const [open, setOpen] = React.useState(false);
  const [hot, setHot] = React.useState(false);
  const [hotItem, setHotItem] = React.useState(null);
  const ref = React.useRef(null);

  React.useEffect(() => {
    if (!open) { setHotItem(null); return undefined; }
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away, true);
      window.removeEventListener('keydown', key);
    };
  }, [open]);

  if (!who || !(who.name || who.email)) return null;
  const first = String(who.name || '').trim().split(' ')[0] || String(who.email || '').split('@')[0];
  const AV = window.IVAV && window.IVAV.UserAvatar;

  /* Lit the way MenuItems lights a row on the desk — same accent mix, same
     radius, same coral for the one that ends something — so the two menus in
     this product are recognisably one menu. Tracked in state for the same
     reason the block above is: the popup has no stylesheet to put :hover in. */
  const item = (i, icon, label, onSelect, danger) => (
    <button
      key={label}
      type="button"
      role="menuitem"
      onClick={() => { setOpen(false); if (onSelect) onSelect(); }}
      onPointerEnter={() => setHotItem(i)}
      onPointerLeave={() => setHotItem((cur) => (cur === i ? null : cur))}
      onFocus={() => setHotItem(i)}
      onBlur={() => setHotItem((cur) => (cur === i ? null : cur))}
      style={{
        display: 'flex', alignItems: 'center', gap: 9, width: '100%',
        minHeight: 32, padding: '0 10px', border: 'none', borderRadius: 'var(--radius-xs)',
        background: hotItem === i ? 'color-mix(in oklab, var(--accent) 16%, transparent)' : 'transparent',
        textAlign: 'left', cursor: 'pointer',
        fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)',
        color: danger ? 'var(--ink-coral)' : 'var(--text-body)',
      }}
    >
      <span style={{ display: 'flex', width: 16, flex: '0 0 auto', color: danger ? 'var(--ink-coral)' : 'var(--text-muted)' }}>
        <Icon name={icon} size={14} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>{label}</span>
    </button>
  );

  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', minWidth: 0 }}>
      {/* THE WHOLE BLOCK IS THE BUTTON, not the picture inside it. A 26px
         target beside two lines of text that plainly belong to it is a target
         somebody misses; the name, the address and the face are one thing and
         answer one question, so they press as one.

         Hover in state rather than in CSS, because this component is drawn in
         two places that do not share a stylesheet: the desk's own document,
         whose overrides live in index.html, and the extension popup, which
         carries popup.css and none of that. The same is true of the focus
         ring — keyboard focus lights the same way the pointer does. */}
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open ? 'true' : 'false'}
        aria-label={'Account: ' + (who.email || first)}
        title={who.email || first}
        onClick={() => setOpen((v) => !v)}
        onPointerEnter={() => setHot(true)}
        onPointerLeave={() => setHot(false)}
        onFocus={() => setHot(true)}
        onBlur={() => setHot(false)}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0,
          padding: '3px 3px 3px 9px', border: 'none', borderRadius: 'var(--radius-sm)',
          background: (hot || open) ? 'var(--surface-sunken)' : 'transparent',
          cursor: 'pointer', textAlign: 'right',
          transition: 'background var(--dur-fast) var(--ease-standard)',
        }}
      >
        <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', minWidth: 0, lineHeight: 1.25 }}>
          <span style={{ maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>
            {first}
          </span>
          {who.email ? (
            <span style={{ maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-faint)' }}>
              {who.email}
            </span>
          ) : null}
        </span>
        {AV ? <AV round id={who.avatar || undefined} size={26} /> : <Icon name="user" size={16} />}
      </button>
      {open ? (
        <span
          role="menu"
          style={{
            position: 'absolute', top: 34, right: 0, zIndex: 40, width: 172, padding: 5,
            background: 'var(--surface-raised)', border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)', boxShadow: 'var(--highlight-soft), var(--shadow-float)',
            display: 'flex', flexDirection: 'column', gap: 1,
          }}
        >
          {item(0, 'external-link', 'Open Involets', onOpen)}
          {item(1, 'log-out', 'Log out', onSignOut, true)}
        </span>
      ) : null}
    </span>
  );
}

function Head({ right, onClose, who, onSignOut, onOpenApp }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '0 0 auto', padding: '11px 12px', borderBottom: '1px solid var(--border-hairline)' }}>
      <span style={{ display: 'inline-flex', color: 'var(--text-title)' }}>
        {window.IVC && window.IVC.Wordmark
          ? <window.IVC.Wordmark height={16} />
          : <Logo variant="full" height={16} base="_ds/involet-design-system-8d248931-c2e9-49d0-b437-b8acca6e310d/assets/logo/" />}
      </span>
      <span style={{ flex: 1 }} />
      <Who who={who} onSignOut={onSignOut} onOpen={onOpenApp} />
      {right}
      {/* No "open the site" icon here. Every screen already offers the way
         out where it belongs: Open Timesheet and New project in the footer of
         the week, and a full-width Open Involets on the signed-out and empty
         screens. A fourth control in a 380px head was the one that said the
         least. */}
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
  const C = window.IVC || {};
  const [v, setV] = React.useState(draft);
  const [durText, setDurText] = React.useState(draft.minutes ? Math.floor(draft.minutes / 60) + ':' + String(draft.minutes % 60).padStart(2, '0') : '');
  const options = (window.IV && (window.IV.timeProjectOptions || window.IV.projectOptions)) || [];
  const mins = parseDur(durText);
  /* ONE SHEET, and the duration field says which of its two jobs it is
     doing — the desk's reading of itself, borrowed rather than repeated so
     the popup and the menu bar cannot answer this differently. Empty means
     the work has not happened: start the clock. A length means it has. */
  const intent = C.sheetIntent
    ? C.sheetIntent({ id: v.id, minutes: mins, date: v.date })
    : (v.id ? 'save' : mins > 0 ? 'add' : 'start');
  const starting = intent === 'start';
  const ready = !!v.project && (starting || mins > 0);
  const tracks = C.canTrackTime ? C.canTrackTime() : options.length > 0;
  const shut = !tracks && !v.id;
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
          <span style={{ display: 'block', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>{shut ? 'Track time' : starting ? 'Start a timer' : v.id ? 'Edit time entry' : 'Add time'}</span>
          {shut ? null : (
            <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
              {starting ? 'The clock starts now — or give it a length.' : v.id ? 'The entry keeps its place in the day.' : 'Work you have already done.'}
            </span>
          )}
        </span>
        <IconButton icon="x" label="Cancel" variant="ghost" size="sm" onClick={onCancel} />
      </div>

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '12px 12px 14px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {shut && C.NoHourlyProject ? <C.NoHourlyProject compact /> : (
          <React.Fragment>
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
            {/* The day, which the popup could not say before: every entry it
                wrote landed on whichever day the strip was showing, and there
                was no way to disagree with it. Same field as the desk's. */}
            {C.DateField ? (
              <C.DateField id="ext-add-date" size="sm" label="Date" value={v.date} onChange={(x) => set({ date: x })} />
            ) : null}
            <DurationInput
              id="ext-add-dur"
              size="sm"
              label="How long"
              hint={starting ? 'Leave it empty to start the clock' : '1:30, 1h 30m or 1.5'}
              value={durText}
              onChange={(e) => setDurText(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && ready) { e.preventDefault(); onSubmit(Object.assign({}, v, { minutes: starting ? 0 : mins, mode: intent === 'start' ? 'start' : v.mode })); } }}
            />
            <Toggle id="ext-add-bill" checked={v.billable !== false} onChange={(b) => set({ billable: b })} label="Billable" />
          </React.Fragment>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '0 0 auto', padding: '10px 12px', borderTop: '1px solid var(--border-hairline)', background: 'var(--surface-sunken)' }}>
        <span style={{ flex: 1 }} />
        <Button size="sm" variant="ghost" onClick={onCancel}>{shut ? 'Close' : 'Cancel'}</Button>
        {shut ? null : (
          <Button size="sm" iconLeft={starting ? 'play' : undefined} disabled={!ready} onClick={() => onSubmit(Object.assign({}, v, { minutes: starting ? 0 : mins, mode: intent === 'start' ? 'start' : v.mode }))}>{starting ? 'Start' : v.id ? 'Save' : 'Add entry'}</Button>
        )}
      </div>
    </div>
  );
}

/* ---------- the popup, in any of its states ---------- */
function Popup({ state, offline, onState, width, live, onClose, today, saved: savedProp, onOpenApp, onConnect, onStart, onSaveEntry, onDeleteEntry, flush, who, onSignOut }) {
  const IV = window.IV;
  const C = window.IVC;
  /* The day a sheet opens on when nothing more specific is known. The panel
     hands its own selected day to Add time; a timer can only start today. */
  const dayISO = () => (IV && IV.isoForDay ? IV.isoForDay(today || 'today') : null);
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
  /* Being offline and being on the clock are two facts, and folding them
     into one state made the panel lie as soon as you pressed Stop with no
     connection: the act was taken, and the panel went on showing a running
     timer because 'offline' was the only thing it had been told. `offline`
     now says whether the connection is there and `state` says what the timer
     is doing. A caller that still passes 'offline' as the state gets the old
     reading -- offline and running -- which is what it always meant. */
  const off = !!offline || state === 'offline';
  const phase = state === 'offline' ? 'running' : state;
  const running = phase === 'running';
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
  /* The one action in this popup that handed its result nowhere. In the
     installed extension go('idle') reaches the worker, which writes the entry
     down and hands back a fresh snapshot; with no host there is nobody doing
     that, so the panel announced twelve minutes saved and then showed a week
     that had never heard of them -- on the very page that promises "the same
     figures, and nowhere for a second set of numbers to appear". The id comes
     back so Undo can take the entry out again. */
  const stop = () => {
    const e = entryNow();
    let back = null;
    if (!onSaveEntry && IV && IV.commitTimer) {
      /* commitTimer, not addEntry: the store already knows that stopping
         finishes the entry on the clock when there is one and only writes a
         new one when there is not. Adding unconditionally put a second copy
         of the same sitting in the week on any desk whose seed arrives with
         a timer already running -- which the shipped seed does, so it showed
         up live and not on a localhost that had been saved over. What undo
         has to do differs between those two cases, so it is decided here,
         where the difference is still visible. */
      const live = ((IV.entries) || []).filter((x) => x.running)[0];
      const n = ((IV.entries) || []).length;
      IV.commitTimer(e.project, e.minutes, e.what);
      const rows = (IV.entries) || [];
      if (live) back = { resume: live.id };
      else if (rows.length > n) back = { remove: rows[rows.length - 1].id };
    }
    setSaved(Object.assign({}, e, { back: back }));
    setMins(0);
    go('idle');
  };
  /* `entry` is the sitting being PICKED UP, when there is one. Without it
     /timer/start can only insert, so pressing play on a row that already had
     time on it wrote a second row for the same work. */
  const start = (id, description, entry) => {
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
    if (onStart) { onStart(id || project, description || '', entry || null); return; }
    go('running');
  };
  const undo = () => {
    /* Whatever stop() did, undo undoes -- put the clock back on the entry it
       came off, or take away the one it wrote. Nothing to do when a host took
       the entry instead: resuming tells it, and it owns the record. */
    const back = saved && saved.back;
    if (back && IV) {
      if (back.resume && IV.resumeEntry) IV.resumeEntry(back.resume);
      else if (back.remove && IV.deleteEntry) IV.deleteEntry(back.remove);
      if (IV.bump) IV.bump();
    }
    setProject(saved.project);
    setWhat(saved.what);
    setMins(saved.minutes);
    setSaved(null);
    go('running');
  };

  if (phase === 'signedout') {
    return (
      <Shell width={width} flush={flush}>
        {/* Nobody to name here, and nowhere to sign out of. */}
        <Head onClose={onClose} />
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
        <Head onClose={onClose} who={who} onSignOut={onSignOut} onOpenApp={() => app()} />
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
      <Head onClose={onClose} who={who} onSignOut={onSignOut} onOpenApp={() => app()} right={off ? <Badge tone="warning" icon="cloud-off" style={{ height: 20 }}>Offline</Badge> : null} />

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

      {off ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: '0 0 auto', padding: '8px 12px', background: 'var(--paper-butter)', borderBottom: '1px solid var(--edge-butter)', fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-secondary)' }}>
          <Icon name="cloud-off" size={12} />
          {running ? 'The clock keeps running. The entry syncs when you are back.' : 'Kept here, and sent the moment you are back.'}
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
            /* The day the sheet was asked about, not the day the strip
               happens to be showing. They are the same until somebody uses
               the date field, which is the whole point of having one. */
            const on = v.date || ((IV && IV.isoForDay) ? IV.isoForDay(today || 'today') : null);
            if (IV) {
              if (v.id && IV.updateEntry) IV.updateEntry(v.id, { project: v.project, description: v.description, minutes: v.minutes, billable: v.billable !== false, date: on });
              else if (IV.addEntry) IV.addEntry({ project: v.project, description: v.description, minutes: v.minutes, billable: v.billable !== false, date: on, day: on || 'today' });
              if (IV.bump) IV.bump();
            }
            if (onSaveEntry) {
              onSaveEntry({
                id: v.id || null, project: v.project, description: v.description,
                minutes: v.minutes, billable: v.billable !== false,
                day: on,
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
            onPick={(id) => setSheet({ mode: 'start', id: null, project: id || project, description: '', minutes: 0, billable: true, date: dayISO() })}
            onResume={(entry) => start(entry.project, entry.description, entry.id)}
            onEdit={(row) => setSheet({
              id: row && row.target ? row.target.id : null,
              project: (row && row.target ? row.target.project : null) || project,
              description: (row && row.target ? row.target.description : '') || '',
              minutes: row && row.target ? row.target.minutes : 0,
              billable: !(row && row.target) || row.target.billable !== false,
              date: (row && row.target && row.target.day) || dayISO(),
            })}
            onAdd={(pid, on) => setSheet({ id: null, project: pid || project, description: '', minutes: 0, billable: true, date: on || dayISO() })}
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

/* STATES and KEEPS_OUT went with the design review they existed for: the
   five-popup gallery under "Every state" and the list of things the popup
   will not do, spelled out as a sentence of bullet points. The page says both
   of those in prose now, and this file is carried whole into the extension —
   so what is not used here is dead weight in the popup too. */

/* What the toolbar shows: the entry on the clock if the data has one, else the
   fresh entry the popup starts with. */
function badgeMinutes() {
  const IV = window.IV;
  const live = ((IV && IV.entries) || []).filter((e) => e.day === 'today' && e.running)[0];
  return live ? live.minutes : 12;
}

/* The preview is a picture of a 380px popup, and a phone is 375px wide, so
   on a narrow screen the popup ran out of its own browser frame — the
   wordmark was cut off mid-word. It is scaled to fit rather than clipped: a
   transform does not change layout height, so the height the scaled copy
   actually occupies is measured and given to the box around it, or the page
   would keep a gap the size of the unscaled one. */
function FitWidth({ min, children }) {
  const box = React.useRef(null);
  const inner = React.useRef(null);
  const [scale, setScale] = React.useState(1);
  const [height, setHeight] = React.useState(null);

  React.useEffect(() => {
    const outer = box.current;
    if (!outer) return undefined;
    const measure = () => {
      const avail = outer.clientWidth;
      const next = avail && avail < min ? avail / min : 1;
      setScale(next);
      const el = inner.current;
      if (el) setHeight(next < 1 ? el.offsetHeight * next : null);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(outer);
    if (inner.current) ro.observe(inner.current);
    return () => ro.disconnect();
  }, [min]);

  return (
    <div ref={box} style={{ width: '100%', height: height || undefined, overflow: scale < 1 ? 'hidden' : undefined }}>
      <div
        ref={inner}
        style={scale < 1
          ? { width: min, transformOrigin: 'top left', transform: 'scale(' + scale + ')' }
          : { width: '100%' }}
      >
        {children}
      </div>
    </div>
  );
}

/* A step in the install list. Numbered, because the order matters and
   because "turn on Developer mode" before "Load unpacked" is the whole
   difficulty of doing this by hand. */
function Step({ n, title, children }) {
  return (
    <li style={{ display: 'flex', gap: 14, padding: '14px 0', borderTop: n === 1 ? 'none' : '1px solid var(--border-hairline)' }}>
      <span
        aria-hidden="true"
        style={{
          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          width: 26, height: 26, flex: '0 0 auto', borderRadius: 999,
          background: 'var(--accent-surface)', color: 'var(--accent-ink)',
          border: '1px solid var(--accent-edge)',
          fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: 'var(--fw-semibold)',
        }}
      >{n}</span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{title}</span>
        <span style={{ display: 'block', marginTop: 3, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.6, color: 'var(--text-secondary)', textWrap: 'pretty' }}>{children}</span>
      </span>
    </li>
  );
}

/* Something you are meant to type or click, set apart from the prose around
   it so chrome://extensions is not mistaken for a sentence. */
function Key({ children }) {
  return (
    <code style={{
      padding: '1px 6px', borderRadius: 'var(--radius-xs)',
      background: 'var(--surface-sunken)', border: '1px solid var(--border-hairline)',
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.92em',
      color: 'var(--text-title)', whiteSpace: 'nowrap',
    }}>{children}</code>
  );
}

/* THE PAGE SOMEBODY ARRIVES ON WANTING THE EXTENSION.
 *
 * It used to be a design review of one: a switcher labelled "Try the design",
 * the same popup drawn five times under "Every state", and a closing note
 * explaining that packaging it as an extension was still ahead — written
 * before the extension existed, and still there after it shipped, directly
 * beneath the button that downloads it.
 *
 * What a person needs here is three things: what it is, the file, and how to
 * install something that is not on the Web Store yet. The live popup stays,
 * because pressing Start on it is a better description than a paragraph. */
function Extension() {
  const [state, setState] = React.useState('running');
  const [open, setOpen] = React.useState(true);

  /* Everything on this page is a demonstration -- pressing Stop in the hero
     is not work. Said before the first render can reach the store, because
     the popup here is the real component writing to the real one. */
  React.useMemo(() => { if (window.IV && window.IV.demoOnly) window.IV.demoOnly(); }, []);

  /* The signed-out pages' blue, and the wash behind them, read from the
     module that owns both. Without it this page kept its own warm ground and
     the product looked like two products either side of a link. */
  const P = window.IVPAGES || {};
  const wash = P.PAGE_WASH || 'var(--accent-surface)';
  const blue = P.deskBlue ? P.deskBlue() : null;

  return (
    <div style={Object.assign({ minHeight: '100vh', background: wash, color: 'var(--text-body)' }, blue)}>
      {/* The page had no header at all, which is what made it read as
          something internal: no way to tell whose it is, and no way back. */}
      <header
        style={{
          display: 'flex', alignItems: 'center', gap: 14,
          padding: '0 22px', height: 62,
          position: 'sticky', top: 0, zIndex: 20,
          background: 'var(--surface-glass)', backdropFilter: 'blur(18px)',
          borderBottom: '1px solid var(--border-hairline)',
        }}
      >
        <a href="/" aria-label="Involets" style={{ display: 'inline-flex', alignItems: 'center', color: 'var(--text-title)' }}>
          {window.IVC && window.IVC.Wordmark
            ? <window.IVC.Wordmark height={19} />
            : <Logo variant="full" height={19} base="app/logo/" />}
        </a>
        <span style={{ flex: 1 }} />
        <a href="/support" style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>Support</a>
        <Button size="sm" variant="secondary" iconRight="arrow-right" onClick={() => { window.location.href = '/'; }}>Open Involets</Button>
      </header>

      <div style={{ padding: '38px 22px 64px' }}>
        <div style={{ maxWidth: 1080, margin: '0 auto' }}>

          {/* ---- what it is, and the file ---- */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(330px, 1fr))', gap: 40, alignItems: 'start', marginBottom: 46 }}>
            <div style={{ minWidth: 0 }}>
              <span style={Object.assign({}, label, { display: 'block', marginBottom: 8, color: 'var(--text-secondary)' })}>Involets for Chrome</span>
              <h1 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: 'clamp(28px, 4vw, 40px)', fontWeight: 'var(--fw-regular)', letterSpacing: '-0.02em', lineHeight: 1.12, color: 'var(--text-title)' }}>
                Your timer, one click from any tab.
              </h1>
              <p style={{ margin: '14px 0 0', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-lg)', lineHeight: 1.6, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
                Start and stop the clock without leaving what you are doing, and see what today
                comes to. It is the same timer as the one on your desk — the same projects, the
                same figures — so there is nothing new to learn and nowhere for a second set of
                numbers to appear.
              </p>

              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 22 }}>
                <Button iconLeft="download" onClick={() => { window.location.href = '/involets-extension.zip'; }}>
                  Download for Chrome
                </Button>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                  Free, and works in Chrome, Edge and Brave.
                </span>
              </div>

              <p style={{ margin: '16px 0 0', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.6, color: 'var(--text-muted)', textWrap: 'pretty' }}>
                You will need an Involets account, and the extension picks up the one you are
                already signed in to — it never asks for your password a second time.
              </p>
            </div>

            {/* Pressing Start on this is a better description than a
                paragraph about it would be. */}
            <div style={{ minWidth: 0 }}>
              {/* 430 is the frame with the 380px popup inside it and room to
                  breathe; under that it scales rather than clips. */}
              <FitWidth min={430}>
                <Browser
                  badge={state === 'running' || state === 'offline' ? badgeMinutes() : null}
                  open={open}
                  onToggle={() => setOpen((v) => !v)}
                >
                  {/* The account block is half of what this popup now looks
                      like, and the mock was drawing the popup without one —
                      a picture of an older product. The sample persona is
                      the same Mira the live demo runs on. */}
                  {open ? (
                    <Popup
                      live
                      state={state}
                      onState={setState}
                      who={{ name: 'Mira Alvarez', email: 'mira@studio.com', avatar: 'av-07' }}
                      onSignOut={() => setState('signedout')}
                      onClose={() => setOpen(false)}
                    />
                  ) : null}
                </Browser>
              </FitWidth>
              <p style={{ margin: '12px 2px 0', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
                This one is live — press the toolbar button, then Start. The account block
                opens a menu, and logging out of it here is real too: Connect brings it back.
              </p>
            </div>
          </div>

          {/* ---- installing it ---- */}
          <div
            style={{
              padding: '24px 26px 10px', marginBottom: 46,
              background: 'var(--surface-paper)', border: '1px solid var(--border-hairline)',
              borderRadius: 'var(--radius-card)', boxShadow: 'var(--highlight-soft), var(--shadow-sm)',
            }}
          >
            <h2 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>
              Installing it takes about a minute
            </h2>
            <p style={{ margin: '8px 0 4px', maxWidth: 620, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.6, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
              Involets is not on the Chrome Web Store yet, so it installs the way developers install
              extensions — from a folder on your computer. Chrome calls this <strong>unpacked</strong>.
              It is a normal, supported thing to do; it just takes four steps instead of one.
            </p>

            <ol style={{ margin: '14px 0 0', padding: 0, listStyle: 'none' }}>
              <Step n={1} title="Download and unzip it">
                Put the folder somewhere you will not delete by accident — Chrome reads the
                extension from that folder every time it starts, so it has to stay put.
              </Step>
              <Step n={2} title="Open Chrome's extensions page">
                Go to <Key>chrome://extensions</Key> and turn on <strong>Developer mode</strong> with
                the switch at the top right.
              </Step>
              <Step n={3} title="Load unpacked">
                Press <strong>Load unpacked</strong>, then choose the folder you just unzipped.
                Involets appears in your toolbar — pin it if it is hiding under the puzzle piece.
              </Step>
              <Step n={4} title="Press Connect">
                Open the popup and press <strong>Connect</strong>. It takes the session from the desk
                you are already signed in to, so there is no second password to set.
              </Step>
            </ol>

            <p style={{ margin: '4px 0 18px', paddingTop: 14, borderTop: '1px solid var(--border-hairline)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.6, color: 'var(--text-muted)', textWrap: 'pretty' }}>
              Chrome may remind you about developer-mode extensions each time it opens. That notice
              is about where the extension came from, not about what it does — and it will go once
              Involets is on the Web Store.
            </p>
          </div>

          {/* ---- what it does, and what it will not ---- */}
          <h2 style={{ margin: '0 0 6px', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>
            What it does
          </h2>
          <p style={{ margin: '0 0 20px', maxWidth: 620, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>
            One job, done properly, and a short list of things it deliberately leaves to the desk.
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18, marginBottom: 40 }}>
            <Note icon="keyboard" title="A shortcut, not a hunt" body="Alt+Shift+T opens the popup with the field focused, and the same keys stop a running timer." />
            <Note icon="badge-check" title="The toolbar wears the clock" body="While something is running the button carries the elapsed time, so whatever tab you are on is enough to see it." />
            <Note icon="cloud-off" title="Offline is normal" body="The clock keeps going. An entry made offline lands on the desk when the connection comes back." />
            <Note icon="folder" title="It never invents a project" body="You start from work already on your desk. There is no way to make a project, a client or an invoice from here." />
            <Note icon="user" title="It says whose desk it is" body="Your name, your address and your picture sit in the head, so two accounts are never mistaken for one. Press them to open the desk, or to log out — which leaves nothing of yours in the browser." />
            <Note icon="bell-off" title="It does not interrupt" body="No notifications, no nudges, no prompts about idle time. The one thing it will do is keep counting." />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', paddingTop: 22, borderTop: '1px solid var(--border-hairline)' }}>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
              Something not working?
            </span>
            <a href="/support" style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)' }}>Get help</a>
            <span style={{ flex: 1 }} />
            <a href="/privacy" style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Privacy</a>
            <a href="/terms" style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Terms</a>
          </div>
        </div>
      </div>
    </div>
  );
}

window.IVEXT = { Extension: Extension, Popup: Popup, Loader: () => null };
})();
