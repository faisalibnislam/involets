/* Involets — The widget gallery — window.IVWIDGETS.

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
window.IVASSIST = window.IVASSIST || {};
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


/* ===== widgets.jsx =====
   The Widget Manager: every widget the desk can hold, in one place.

   It is deliberately not a window. A window is for working inside; this is a
   gallery you open, arrange your desk from, and close — so it takes the whole
   screen over the wallpaper, the way the window overview does.

   Widgets are grouped by the app that provides them, because that is how a
   person looks for one ("the timer is part of Time"). Each card shows the
   widget at its real size, drawn from live data, with one button that adds it
   to the desk or takes it off. Nothing here can be added twice. */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const { Button, IconButton, Icon, Badge, SearchField, Duration, Money, TimerButton } = DS;

const label = { fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' };

/* A widget shown at rest: the same paper, tint and lip the desk gives it, so
   what you pick is what you get. Pointer events are off — this is a portrait
   of a widget, not a working copy. */
function Preview({ tint, title, icon, height, children }) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: 'relative', height: height || 150, padding: 14, overflow: 'hidden',
        borderRadius: 'var(--radius-card)',
        background: 'var(--paper-' + (tint || 'cream') + ')',
        color: 'var(--ink-' + (tint || 'cream') + ')',
        border: '1px solid rgb(var(--shadow-ink) / .10)',
        boxShadow: 'var(--highlight-top), var(--shadow-sm)',
        pointerEvents: 'none',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 10 }}>
        <Icon name={icon} size={13} />
        <span style={Object.assign({}, label, { color: 'currentColor' })}>{title}</span>
      </div>
      {children}
    </div>
  );
}

/* One gallery card: a portrait, a name, a line about what it tells you, and
   the single action that matters. */
function Tile({ w, on, onAdd, onRemove, blocked }) {
  const [hover, setHover] = React.useState(false);
  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: 'flex', flexDirection: 'column',
        padding: 12,
        borderRadius: 'var(--radius-sheet)',
        background: 'var(--surface-card)',
        border: '1px solid ' + (on ? 'var(--border-subtle)' : 'var(--border-hairline)'),
        boxShadow: hover ? 'var(--highlight-soft), var(--shadow-md)' : 'var(--highlight-soft), var(--shadow-xs)',
        transform: hover ? 'translateY(-2px)' : 'none',
        transition: 'var(--t-tactile)',
      }}
    >
      {w.preview}
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
        <span style={{ flex: '1 1 120px', minWidth: 0 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{w.name}</span>
            {on ? <Icon name="circle-check" size={13} color="var(--status-paid)" /> : null}
          </span>
          <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>{w.about}</span>
        </span>
        {on ? (
          <Button size="sm" variant="ghost" iconLeft="minus" onClick={() => onRemove(w)}>Remove</Button>
        ) : (
          <Button size="sm" variant="secondary" iconLeft="plus" disabled={blocked} onClick={() => onAdd(w)}>Add to desktop</Button>
        )}
      </div>
    </div>
  );
}

function WidgetManager({ groups, onDesk, onAdd, onRemove, onClose, onStore, full }) {
  const [q, setQ] = React.useState('');
  React.useEffect(() => {
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);

  const term = q.trim().toLowerCase();
  const shown = groups
    .map((g) => Object.assign({}, g, {
      widgets: g.widgets.filter((w) => !term || (w.name + ' ' + w.about + ' ' + g.app).toLowerCase().indexOf(term) !== -1),
    }))
    .filter((g) => g.widgets.length);

  const total = groups.reduce((n, g) => n + g.widgets.length, 0);
  const count = onDesk.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Widgets"
      style={{
        position: 'fixed', inset: 0, zIndex: 1200,
        display: 'flex', flexDirection: 'column',
        background: 'var(--scrim, rgb(var(--shadow-ink) / .30))',
        backdropFilter: 'blur(26px) saturate(1.3)',
        WebkitBackdropFilter: 'blur(26px) saturate(1.3)',
        animation: 'iv-fade var(--dur-base) var(--ease-standard) both',
      }}
    >
      {/* the gallery's own bar: it is full screen, so it carries its own chrome */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12, flex: '0 0 auto',
        padding: '14px 20px', flexWrap: 'wrap',
        background: 'var(--surface-glass-strong)',
        backdropFilter: 'blur(var(--blur-glass))', WebkitBackdropFilter: 'blur(var(--blur-glass))',
        borderBottom: '1px solid var(--border-glass)',
      }}>
        {window.IVICONS && window.IVICONS.hasIcon('widgets') ? <window.IVICONS.AppIcon lift app="widgets" size={34} /> : null}
        <span style={{ flex: '1 1 200px', minWidth: 0 }}>
          <span style={{ display: 'block', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--text-title)' }}>Widgets</span>
          <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
            {count} of {total} on your desk
          </span>
        </span>
        <SearchField value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder="Find a widget" style={{ width: 200 }} />
        {onStore ? <Button size="sm" variant="secondary" iconLeft="store" onClick={onStore}>Get more</Button> : null}
        <IconButton icon="x" label="Close widgets" variant="secondary" size="md" onClick={onClose} />
      </div>

      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '26px 20px 56px' }}>
        <div style={{ maxWidth: 1180, margin: '0 auto' }}>
          {!full ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: 14, marginBottom: 24, borderRadius: 'var(--radius-md)', background: 'var(--paper-butter)', color: 'var(--ink-butter)', border: '1px solid var(--edge-butter)' }}>
              <Icon name="triangle-alert" size={17} />
              <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', textWrap: 'pretty' }}>
                The desk is too narrow for widgets at the moment. You can still arrange them here, and they will appear when there is room.
              </span>
            </div>
          ) : null}

          {shown.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: '70px 20px', textAlign: 'center' }}>
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 46, height: 46, borderRadius: 'var(--radius-md)', background: 'var(--paper-cream)', color: 'var(--ink-cream)', transform: 'rotate(-4deg)' }}>
                <Icon name="layout-grid" size={22} />
              </span>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>No widget matches that</span>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Try a different word, or clear the search.</span>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 30, alignItems: 'start' }}>
            {shown.map((g) => (
            <section key={g.app}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 11, marginBottom: 14 }}>
                {window.IVICONS && window.IVICONS.hasIcon(g.iconApp) ? (
                  <window.IVICONS.AppIcon lift app={g.iconApp} size={30} />
                ) : (
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, borderRadius: 'var(--radius-sm)', background: 'var(--paper-' + (g.tint || 'cream') + ')', color: 'var(--ink-' + (g.tint || 'cream') + ')' }}>
                    <Icon name={g.icon || 'circle'} size={15} />
                  </span>
                )}
                <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>{g.app}</span>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>
                  {g.widgets.length} {g.widgets.length === 1 ? 'widget' : 'widgets'}
                </span>
                {g.store ? <Badge tone="outline">From the App Store</Badge> : null}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                {g.widgets.map((x) => (
                  <Tile key={x.id} w={x} on={onDesk.indexOf(x.id) !== -1} onAdd={onAdd} onRemove={onRemove} />
                ))}
              </div>
            </section>
            ))}
            </div>
          )}

          {onStore ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 34, padding: 18, borderRadius: 'var(--radius-sheet)', background: 'var(--surface-card)', border: '1px dashed rgb(var(--shadow-ink) / .20)' }}>
              <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, flex: '0 0 auto', borderRadius: 'var(--radius-md)', background: 'var(--paper-sky)', color: 'var(--ink-sky)', transform: 'rotate(-4deg)' }}>
                <Icon name="package-open" size={20} />
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>More widgets come with apps</span>
                <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
                  Install an app from the store and its widget appears here.
                </span>
              </span>
              <Button size="sm" variant="secondary" iconRight="arrow-right" onClick={onStore}>App Store</Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

Object.assign(window.IVWIDGETS, { WidgetManager: WidgetManager, Preview: Preview });
})();
