/* Involets — The App Store, both screens — window.IVSTORE.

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


/* ===== appstore.jsx =====
   The store. Two screens in one window — a catalog home and a product page —
   because that is how a software shop works: you browse, you open one thing,
   you go back.

   The screenshots on a product page are the REAL app, rendered at a third
   scale with pointer events off. That is deliberate: a mocked screenshot goes
   stale the moment the app changes, and this one cannot. */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const IVS = window.IVS;
const { Card, Button, IconButton, Icon, Badge, SearchField, SegmentedControl, EmptyState, Divider, Alert, Tag, Toggle } = DS;

const label = { fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' };

/* Anything reading the editable layer re-renders when it changes, so the
   badge, the version and a freshly duplicated listing arrive everywhere at
   once rather than on the next mount. */
function useMeta() {
  const [, force] = React.useReducer((x) => x + 1, 0);
  React.useEffect(() => window.IVMETA.subscribe(force), []);
  return window.IVMETA;
}

/* The whole store is new, so every listing says so. It is a badge rather than
   a colour: butter is the store's “not final yet”, and the word carries it. */
function BetaChip({ size }) {
  return <Badge tone="warning" style={size === 'sm' ? { height: 18, padding: '0 7px', fontSize: 11 } : null}>Beta</Badge>;
}

/* ---------- an app published from a brief ----------
   Publishing a listing and writing the build are two different jobs. The
   listing is real the moment it is published — it installs, it opens, it sits
   on the dock — and until the build is attached, the window it opens is the
   brief it was published with. Nothing here pretends to be a finished app. */
function briefLines(text) {
  return String(text || '')
    .split(/\r?\n|\u2022|;/)
    .map((l) => l.replace(/^[-*\d.\s]+/, '').trim())
    .filter((l) => l.length > 1);
}

function DraftApp({ listing }) {
  const lines = briefLines(listing.brief);
  const tint = listing.tint || 'lavender';
  return (
    <div style={{ height: '100%', overflowY: 'auto', background: 'var(--bg-page)' }}>
      <div style={{ maxWidth: 660, margin: '0 auto', padding: '26px 26px 36px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
          <window.IVICONS.AppIcon app={listing.id} icon={listing.icon} tint={tint} size={52} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--text-title)' }}>{listing.name}</span>
              <BetaChip size="sm" />
            </span>
            <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>
              {listing.tagline || 'Published from a brief'}
            </span>
          </span>
        </div>

        <Alert tone="info" title="The build is still to come" style={{ marginBottom: 18 }}>
          This listing is live in the store and installs like any other app. Until its build is
          attached, the window shows the brief it was published with.
        </Alert>

        <Card padding="md" style={{ marginBottom: 14 }}>
          <div style={Object.assign({}, label, { marginBottom: 9 })}>The brief</div>
          <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.7, color: 'var(--text-body)', textWrap: 'pretty', whiteSpace: 'pre-wrap' }}>
            {listing.brief || 'No brief was written for this app.'}
          </p>
        </Card>

        {lines.length > 1 ? (
          <Card padding="md" tint={tint}>
            <div style={Object.assign({}, label, { color: 'currentColor', opacity: .75, marginBottom: 10 })}>What it should do</div>
            <ul style={{ display: 'flex', flexDirection: 'column', gap: 8, margin: 0, padding: 0, listStyle: 'none' }}>
              {lines.map((l, i) => (
                <li key={i} style={{ display: 'flex', gap: 9, alignItems: 'flex-start' }}>
                  <Icon name="dot" size={16} color="currentColor" />
                  <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty' }}>{l}</span>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
      </div>
    </div>
  );
}

Object.assign(window.IVDRAFT, {
  entry: (e) => {
    const lines = briefLines(e.brief);
    const View = (props) => <DraftApp listing={e} {...props} />;
    return {
      id: e.id, name: e.name, tagline: e.tagline || 'Published from a brief',
      category: e.category || 'Utilities', icon: e.icon || 'sparkles', tint: e.tint || 'lavender',
      w: 780, h: 580, view: View, version: window.IVMETA.BASE_VERSION,
      publisher: e.publisher || 'Involets Labs', updated: e.created, size: 'Not built yet',
      blurb: e.tagline || lines[0] || 'A listing published from a brief.',
      overview: e.brief || 'No brief was written for this app yet.',
      features: [
        { icon: 'file-text', title: 'Published from a brief', body: lines[0] || 'The brief travels with the listing and opens inside the app.' },
        { icon: 'download', title: 'Installs like any other app', body: 'It appears in Installed, on the dock and in the app drawer.' },
        { icon: 'clock', title: 'Build pending', body: 'The window shows the brief until a build is attached to it.' },
      ],
      uses: [{ title: 'The brief it was published with', body: e.brief || 'No brief was given.' }],
      integration: ['Installs, opens and uninstalls like the rest of the catalog.', 'Reads none of your data yet, because the build is still to come.'],
      listing: e, draft: true,
    };
  },
});

/* ---------- install button, in every state the store can be in ---------- */
function InstallButton({ app, state, size, onInstall, onOpen, onUninstall, onUpdate, onRetry }) {
  const p = state && state.phase;
  /* Nobody is signed in: there is no desk to install onto, so the control is
     absent rather than offered and refused. The app's own page still opens. */
  if (p === 'locked') return null;
  if (p === 'installing') return <Button size={size || 'sm'} variant="secondary" disabled iconLeft="loader">Installing…</Button>;
  if (p === 'updating') return <Button size={size || 'sm'} variant="secondary" disabled iconLeft="loader">Updating…</Button>;
  if (p === 'uninstalling') return <Button size={size || 'sm'} variant="secondary" disabled>Removing…</Button>;
  if (p === 'failed') return <Button size={size || 'sm'} variant="secondary" iconLeft="rotate-ccw" onClick={onRetry}>Try again</Button>;
  if (p === 'unavailable') return <Button size={size || 'sm'} variant="secondary" disabled>Unavailable</Button>;
  if (p === 'installed') {
    return (
      <span style={{ display: 'inline-flex', gap: 6 }}>
        {state.update && onUpdate ? <Button size={size || 'sm'} iconLeft="circle-fading-arrow-up" onClick={() => onUpdate(app)}>Update</Button> : null}
        <Button size={size || 'sm'} variant={state.update ? 'secondary' : 'primary'} onClick={() => onOpen(app)}>Open</Button>
        {onUninstall && !app.bundled ? <IconButton icon="trash-2" label={'Uninstall ' + app.name} variant="ghost" size={size === 'md' ? 'md' : 'sm'} onClick={() => onUninstall(app)} /> : null}
      </span>
    );
  }
  return <Button size={size || 'sm'} variant="secondary" iconLeft="download" onClick={() => onInstall(app)}>Install</Button>;
}

/* ---------- the progress a real installer would show ---------- */
function InstallingCard({ app, pct, message, mode, failed, onRetry, onDismiss }) {
  if (failed) {
    /* A failure names what happened and reassures about the data first, then
       offers the one action that can help. */
    return (
      <Card padding="md" tint="coral" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14, flexWrap: 'wrap' }}>
          <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, flex: '0 0 auto', borderRadius: 'var(--radius-md)', background: 'var(--surface-paper)', color: 'var(--ink-coral)', border: '1px solid rgb(var(--shadow-ink) / .10)' }}>
            <Icon name="cloud-off" size={20} />
          </span>
          <span style={{ flex: '1 1 240px', minWidth: 0 }}>
            <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'currentColor' }}>
              We couldn't {mode === 'update' ? 'update' : 'install'} {app.name}
            </span>
            <span style={{ display: 'block', marginTop: 3, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>
              {message} Your projects and invoices are safe.
            </span>
          </span>
          <span style={{ display: 'flex', gap: 8, flex: '0 0 auto' }}>
            <Button size="sm" iconLeft="rotate-ccw" onClick={onRetry}>Try again</Button>
            <Button size="sm" variant="ghost" onClick={onDismiss}>Not now</Button>
          </span>
        </div>
      </Card>
    );
  }
  return (
    <Card padding="md" tint={app.tint} style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, flex: '0 0 auto', borderRadius: 'var(--radius-md)', background: 'var(--surface-paper)', color: 'var(--ink-' + app.tint + ')', border: '1px solid rgb(var(--shadow-ink) / .10)' }}>
          <Icon name={app.icon} size={20} />
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'currentColor' }}>{mode === 'update' ? 'Updating ' : 'Installing '}{app.name}</span>
          <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>{message}</span>
        </span>
        <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-secondary)' }}>{Math.round(pct)}%</span>
      </div>
      <span style={{ display: 'block', height: 8, marginTop: 14, borderRadius: 999, background: 'var(--bar-track)', boxShadow: 'var(--shadow-press)', overflow: 'hidden' }}>
        <span style={{ display: 'block', height: '100%', width: pct + '%', borderRadius: 999, background: 'var(--mount-' + app.tint + ')', transition: 'width var(--dur-slow) var(--ease-standard)' }} />
      </span>
    </Card>
  );
}

/* ---------- an app card in the catalog ---------- */
function AppCard({ app, state, onOpenDetails, onInstall, onOpen, onUpdate, onRetry, wide }) {
  const phone = window.usePhone ? window.usePhone() : false;
  const [hover, setHover] = React.useState(false);
  const installed = state && state.phase === 'installed';
  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{
        display: 'flex', flexDirection: 'column',
        background: 'var(--surface-card)',
        border: '1px solid ' + (installed ? 'var(--border-subtle)' : 'var(--border-hairline)'),
        borderRadius: 'var(--radius-card)',
        boxShadow: hover ? 'var(--highlight-soft), var(--shadow-md)' : 'var(--highlight-soft), var(--shadow-sm)',
        transform: hover ? 'translateY(-2px)' : 'none',
        transition: 'var(--t-tactile)',
        overflow: 'hidden',
      }}
    >
      <button
        type="button"
        onClick={() => onOpenDetails(app.id)}
        style={{ display: 'block', width: '100%', padding: 0, border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer' }}
      >
        {wide ? (
          /* the head is a light ground of the icon's own tile colour */
          <span style={{ display: 'block', position: 'relative', padding: '16px 18px 15px', background: ((window.IVICONS.tileOf && window.IVICONS.tileOf(app.art || app.id)) || {}).ground || 'var(--paper-' + app.tint + ')', overflow: 'hidden' }}>
            <span aria-hidden="true" style={{ position: 'absolute', inset: 0, opacity: .5, background: 'radial-gradient(120% 100% at 82% 12%, var(--surface-paper) 0%, rgba(255,253,249,0) 60%)' }} />
            <span style={{ position: 'relative', display: 'block', marginBottom: 15 }}>
              <window.IVICONS.AppIcon app={app.art || app.id} icon={app.icon} tint={app.tint} size={56} />
            </span>
            <span style={{ position: 'relative', display: 'block' }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--ink-' + app.tint + ')' }}>
                {app.name}{app.beta ? <BetaChip size="sm" /> : null}
              </span>
              <span style={{ display: 'block', marginTop: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>{app.tagline}</span>
            </span>
          </span>
        ) : (
          <span style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '14px 14px 8px' }}>
            <window.IVICONS.AppIcon app={app.art || app.id} icon={app.icon} tint={app.tint} size={44} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{app.name}</span>
                {installed ? <Icon name="circle-check" size={13} color="var(--status-paid)" /> : null}
                {app.beta ? <BetaChip size="sm" /> : null}
              </span>
              <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{app.category}</span>
            </span>
          </span>
        )}
        <span style={{ display: 'block', padding: wide ? '13px 18px 0' : '9px 14px 0', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-secondary)', textWrap: 'pretty' }}>{app.blurb}</span>
      </button>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: wide ? '14px 18px 16px' : '12px 14px 14px', marginTop: 'auto' }}>
        {app.bundled ? <Badge tone="success">Included</Badge> : installed ? <Badge tone="success">Installed</Badge> : app.widget && !phone ? <Badge tone="outline">Has widget</Badge> : <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-faint)' }}>{app.size}</span>}
        <span style={{ flex: 1 }} />
        <InstallButton app={app} state={state} onInstall={onInstall} onOpen={onOpen} onUpdate={onUpdate} onRetry={onRetry} />
      </div>
    </div>
  );
}

function AppRow({ app, state, onOpenDetails, onInstall, onOpen, onUpdate, onRetry, first }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', borderTop: first ? 'none' : '1px solid var(--border-hairline)' }}>
      <button type="button" onClick={() => onOpenDetails(app.id)} style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0, padding: 0, border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer' }}>
        <window.IVICONS.AppIcon app={app.art || app.id} icon={app.icon} tint={app.tint} size={36} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{app.name}</span>
            {state && state.phase === 'installed' ? <Icon name="circle-check" size={13} color="var(--status-paid)" /> : null}
            {app.beta ? <BetaChip size="sm" /> : null}
          </span>
          <span style={{ display: 'block', marginTop: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{app.blurb}</span>
        </span>
        <span style={{ flex: '0 0 auto', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-faint)' }}>{app.category}</span>
      </button>
      <InstallButton app={app} state={state} onInstall={onInstall} onOpen={onOpen} onUpdate={onUpdate} onRetry={onRetry} />
    </div>
  );
}

function AppGrid({ list, stateOf, onOpenDetails, onInstall, onOpen, onUpdate, onRetry }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(212px,1fr))', gap: 14 }}>
      {list.map((a) => <AppCard key={a.id} app={a} state={stateOf(a.id)} onOpenDetails={onOpenDetails} onInstall={onInstall} onOpen={onOpen} onUpdate={onUpdate} onRetry={onRetry} />)}
    </div>
  );
}

function Shelf({ title, sub, children, right }) {
  return (
    <div style={{ marginBottom: 28 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 14 }}>
        <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--text-title)' }}>{title}</span>
        {sub ? <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{sub}</span> : <span style={{ flex: 1 }} />}
        {right}
      </div>
      {children}
    </div>
  );
}

/* A preview is a live render of somebody else's app, so it is the one place
   the store cannot vouch for: if a view throws, the shot goes quiet instead of
   taking the window with it. */
class ShotBoundary extends React.Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() {}
  render() {
    if (this.state.failed) {
      return (
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, background: 'var(--surface-sunken)' }}>
          <Icon name="image-off" size={16} color="var(--text-faint)" />
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Preview unavailable</span>
        </div>
      );
    }
    return this.props.children;
  }
}

/* ---------- a live screenshot: the real app, scaled ---------- */
function LiveShot({ app, caption, ctx, dataFor, w, h, scale }) {
  const s = scale || 0.36;
  const View = app.view;
  return (
    <figure style={{ margin: 0, flex: '0 0 auto' }}>
      <div style={{ position: 'relative', width: w, height: h, borderRadius: 'var(--radius-md)', overflow: 'hidden', background: 'var(--bg-page)', border: '1px solid var(--border-subtle)', boxShadow: 'var(--highlight-soft), var(--shadow-sm)' }}>
        <div aria-hidden="true" style={{ position: 'absolute', top: 0, left: 0, width: w / s, height: h / s, transform: 'scale(' + s + ')', transformOrigin: 'top left', pointerEvents: 'none' }}>
          <ShotBoundary>
            <View data={dataFor(app.id) || app.demo} save={() => {}} ctx={ctx} />
          </ShotBoundary>
        </div>
      </div>
      {caption ? <figcaption style={{ marginTop: 8, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{caption}</figcaption> : null}
    </figure>
  );
}

function Gallery({ app, ctx, dataFor }) {
  const shots = [
    { caption: 'The app as it opens', w: 1.0, h: 1.0 },
    { caption: 'Working with your own data', w: 1.0, h: 1.0 },
  ];
  const [i, setI] = React.useState(0);
  const railRef = React.useRef(null);
  /* Two framings of one interface, because that is what it honestly has: the
     window as it opens, and the same window at a tighter crop. */
  const sizes = [[420, 264], [420, 264]];

  return (
    <div>
      <div ref={railRef} style={{ display: 'flex', gap: 14, overflowX: 'auto', paddingBottom: 6 }}>
        <LiveShot app={app} ctx={ctx} dataFor={dataFor} caption="The window as it opens" w={sizes[0][0]} h={sizes[0][1]} scale={0.34} />
        <LiveShot app={app} ctx={ctx} dataFor={dataFor} caption="Reading your real projects and clients" w={sizes[1][0]} h={sizes[1][1]} scale={0.52} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
        <IconButton icon="chevron-left" label="Previous screenshot" variant="ghost" size="sm" onClick={() => { setI(0); if (railRef.current) railRef.current.scrollLeft = 0; }} />
        <IconButton icon="chevron-right" label="Next screenshot" variant="ghost" size="sm" onClick={() => { setI(1); if (railRef.current) railRef.current.scrollLeft = railRef.current.scrollWidth; }} />
        <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>Live preview of the actual app</span>
      </div>
    </div>
  );
}

/* ---------- the product page ---------- */
function Details({ app, stateOf, ctx, dataFor, onBack, onOpenDetails, onInstall, onOpen, onUninstall, installing, online, onUpdate, onRetry, onDismissFailure }) {
  const phone = window.usePhone ? window.usePhone() : false;
  const st = stateOf(app.id);
  const related = window.IVADD.CATALOG.filter((a) => a.id !== app.id && (a.category === app.category || a.featured)).slice(0, 4);
  const META = window.IVADD.CATEGORY_META[app.category] || { icon: 'circle', tint: 'cream' };

  return (
    <IVS.Scroll width={900}>
      {installing && installing.id === app.id ? <InstallingCard app={app} pct={installing.pct} message={installing.message} mode={installing.mode} failed={installing.phase === 'failed'} onRetry={onRetry} onDismiss={onDismissFailure} /> : null}

      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 20, flexWrap: 'wrap', marginBottom: 24 }}>
        <window.IVICONS.AppIcon app={app.art || app.id} icon={app.icon} tint={app.tint} size={92} />
        <div style={{ flex: '1 1 240px', minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 4, flexWrap: 'wrap' }}>
            <span style={label}>{app.category}</span>
            {app.beta ? <BetaChip /> : null}
            {app.bundled ? <Badge tone="success">Included with Involets</Badge> : st.phase === 'installed' ? <Badge tone="success">Installed</Badge> : null}
            {st.update ? <Badge tone="info">Update available</Badge> : null}
            {st.phase === 'unavailable' ? <Badge tone="neutral">Not yet available</Badge> : null}
            {app.widget && !phone ? <Badge tone="outline">Widget</Badge> : null}
          </div>
          <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-display-sm)', fontWeight: 'var(--fw-regular)', lineHeight: 1.15, color: 'var(--text-title)', margin: 0 }}>{app.name}</h1>
          <p style={{ marginTop: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-lg)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>{app.tagline}</p>
        </div>
        <div style={{ flex: '0 0 auto' }}>
          <InstallButton app={app} state={st} size="md" onInstall={onInstall} onOpen={onOpen} onUninstall={onUninstall} onUpdate={onUpdate} onRetry={onRetry} />
        </div>
      </div>

      {app.unavailable ? (
        <Alert tone="info" title="Not available yet" style={{ marginBottom: 22 }}>{app.unavailable}</Alert>
      ) : null}

      {st.update ? (
        <Card padding="md" tint={app.tint} style={{ marginBottom: 22 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
            <span style={Object.assign({}, label, { color: 'currentColor' })}>What's new in {st.update.version}</span>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>{st.update.updated}</span>
            <span style={{ flex: 1 }} />
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-secondary)' }}>You have {st.version}</span>
          </div>
          <ul style={{ display: 'flex', flexDirection: 'column', gap: 7, margin: 0, padding: 0, listStyle: 'none' }}>
            {st.update.notes.map((n) => (
              <li key={n} style={{ display: 'flex', gap: 9, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-body)', textWrap: 'pretty' }}>
                <Icon name="dot" size={16} color="currentColor" />
                <span style={{ flex: 1, minWidth: 0 }}>{n}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {app.view ? (
        <div style={{ marginBottom: 26 }}>
          <div style={Object.assign({}, label, { marginBottom: 12 })}>Screenshots</div>
          <Gallery app={app} ctx={ctx} dataFor={dataFor} />
        </div>
      ) : null}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(280px,1fr))', gap: 22, alignItems: 'start', marginBottom: 26 }}>
        <div>
          <div style={Object.assign({}, label, { marginBottom: 10 })}>What it does</div>
          <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.7, color: 'var(--text-body)', textWrap: 'pretty' }}>{app.overview}</p>

          <div style={Object.assign({}, label, { margin: '22px 0 12px' })}>Features</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {app.features.map((f) => (
              <div key={f.title} style={{ display: 'flex', gap: 12 }}>
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, flex: '0 0 auto', borderRadius: 'var(--radius-sm)', background: 'var(--paper-' + app.tint + ')', color: 'var(--ink-' + app.tint + ')' }}>
                  <Icon name={f.icon} size={15} />
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{f.title}</span>
                  <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty' }}>{f.body}</span>
                </span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card padding="md">
            <div style={Object.assign({}, label, { marginBottom: 12 })}>For example</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {app.uses.map((u) => (
                <div key={u.title}>
                  <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{u.title}</div>
                  <div style={{ marginTop: 3, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty' }}>{u.body}</div>
                </div>
              ))}
            </div>
          </Card>

          <Card padding="md" tint={app.tint}>
            <div style={Object.assign({}, label, { color: 'currentColor', opacity: .75, marginBottom: 10 })}>Works with Involets</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {app.integration.map((line) => (
                <div key={line} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <Icon name="check" size={14} color="currentColor" />
                  <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.55, color: 'var(--text-secondary)', textWrap: 'pretty' }}>{line}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* The listing, as opposed to the app: what this entry in the store
              says about itself, and the two things you can change about it
              without touching the build it points at. */}
          <Card padding="md">
            <div style={Object.assign({}, label, { marginBottom: 12 })}>Listing</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingBottom: 12, borderBottom: '1px solid var(--border-hairline)' }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <label htmlFor={'beta-' + app.id} style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>Beta badge</label>
                <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>Shown on the card, the list and this page.</span>
              </span>
              <Toggle id={'beta-' + app.id} checked={!!app.beta} onChange={() => window.IVMETA.setBeta(app.id, !app.beta)} />
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', paddingTop: 12 }}>
              <Button size="sm" variant="secondary" iconLeft="copy" onClick={() => onOpenDetails(window.IVMETA.duplicate(app))}>Duplicate</Button>
              {app.listing ? (
                <Button size="sm" variant="ghost" iconLeft="trash-2" onClick={() => { window.IVMETA.remove(app.id); onBack(); }}>Remove listing</Button>
              ) : null}
            </div>
            <div style={{ marginTop: 10, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-muted)', textWrap: 'pretty' }}>
              {app.copyOf ? 'A copy of another listing, pointing at the same build. Its version and badge are its own.' : 'A copy is a listing of its own: change its version and badge without touching this one.'}
            </div>
          </Card>

          <Card padding="md">
            <div style={Object.assign({}, label, { marginBottom: 10 })}>Information</div>
            {[['Version', st.phase === 'installed' ? st.version + (st.update ? ' · ' + st.update.version + ' available' : '') : app.version], ['Last updated', (st.update || app).updated], ['Size', (st.update || app).size], ['Publisher', app.publisher], ['Compatibility', 'Involets 2.x, desktop and mobile'], ['Category', app.category]].map(([k, v]) => (
              <div key={k} style={{ display: 'flex', alignItems: 'baseline', gap: 12, padding: '7px 0', borderTop: '1px solid var(--border-hairline)' }}>
                <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{k}</span>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', textAlign: 'right' }}>{v}</span>
              </div>
            ))}
          </Card>
        </div>
      </div>

      <Shelf title="You might also like">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(196px,1fr))', gap: 14 }}>
          {related.map((a) => (
            <AppCard key={a.id} app={a} state={stateOf(a.id)} onOpenDetails={onOpenDetails} onInstall={onInstall} onOpen={onOpen} onUpdate={onUpdate} onRetry={onRetry} />
          ))}
        </div>
      </Shelf>
    </IVS.Scroll>
  );
}

/* ---------- the catalog home ---------- */
function Home({ stateOf, ctx, onOpenDetails, onInstall, onOpen, onUninstall, installing, online, onUpdate, onRetry, onDismissFailure, cat, setCat, q, setQ }) {
  const CATALOG = window.IVADD.CATALOG;
  const CATEGORIES = window.IVADD.CATEGORIES;
  const META = window.IVADD.CATEGORY_META;

  const installed = CATALOG.filter((a) => stateOf(a.id).phase === 'installed');
  const searching = q.trim().length > 0;
  const hits = CATALOG.filter((a) => (a.name + ' ' + a.tagline + ' ' + a.category + ' ' + a.blurb).toLowerCase().indexOf(q.trim().toLowerCase()) !== -1);
  const inCat = CATALOG.filter((a) => a.category === cat);

  if (searching) {
    return (
      <IVS.Scroll width={900}>
        {installing ? <InstallingCard app={window.IVADD.byId(installing.id)} pct={installing.pct} message={installing.message} mode={installing.mode} failed={installing.phase === 'failed'} onRetry={onRetry} onDismiss={onDismissFailure} /> : null}
        <Shelf title={hits.length + (hits.length === 1 ? ' result' : ' results')} sub={'for \u201c' + q.trim() + '\u201d'} right={<Button size="sm" variant="ghost" onClick={() => setQ('')}>Clear</Button>}>
          {hits.length === 0 ? (
            <EmptyState icon="search" tint="cream" title="Nothing matches that" description="Try a shorter word, or browse the shelves instead." action={<Button variant="secondary" onClick={() => { setQ(''); setCat('home'); }}>Back to the store</Button>} />
          ) : (
            <AppGrid onUpdate={onUpdate} onRetry={onRetry} list={hits} stateOf={stateOf} onOpenDetails={onOpenDetails} onInstall={onInstall} onOpen={onOpen} onUpdate={onUpdate} onRetry={onRetry} />
          )}
        </Shelf>
      </IVS.Scroll>
    );
  }

  if (cat === 'all' || cat === 'installed') {
    const list = (cat === 'all' ? CATALOG.slice() : CATALOG.filter((a) => stateOf(a.id).phase === 'installed'))
      .sort((a, b) => a.name.localeCompare(b.name));
    return (
      <IVS.Scroll width={900}>
        {installing ? <InstallingCard app={window.IVADD.byId(installing.id)} pct={installing.pct} message={installing.message} mode={installing.mode} failed={installing.phase === 'failed'} onRetry={onRetry} onDismiss={onDismissFailure} /> : null}
        <Shelf title={cat === 'all' ? 'All apps' : 'Installed'} sub={cat === 'all' ? 'Everything in the store, A to Z' : (list.length ? list.length + ' on this desk' : undefined)}>
          {list.length === 0 ? (
            <EmptyState icon="package-open" tint="cream" title="Nothing here yet" description="Your software shelf is waiting for something new. Install an app and it appears in your App Drawer." action={<Button variant="secondary" onClick={() => setCat('home')}>Browse the store</Button>} />
          ) : (
            <AppGrid onUpdate={onUpdate} onRetry={onRetry} list={list} stateOf={stateOf} onOpenDetails={onOpenDetails} onInstall={onInstall} onOpen={onOpen} onUpdate={onUpdate} onRetry={onRetry} />
          )}
        </Shelf>
      </IVS.Scroll>
    );
  }

  if (cat && cat !== 'home') {
    return (
      <IVS.Scroll width={900}>
        {installing ? <InstallingCard app={window.IVADD.byId(installing.id)} pct={installing.pct} message={installing.message} mode={installing.mode} failed={installing.phase === 'failed'} onRetry={onRetry} onDismiss={onDismissFailure} /> : null}
        <Shelf title={cat} sub={inCat.length + (inCat.length === 1 ? ' app' : ' apps')}>
          {inCat.length === 0 ? (
            <EmptyState icon={(META[cat] || {}).icon || 'circle'} tint={(META[cat] || {}).tint || 'cream'} title="Nothing here yet" description="Your software shelf is waiting for something new. More apps arrive in this category soon." action={<Button variant="secondary" onClick={() => setCat('all')}>Browse everything</Button>} />
          ) : (
            <AppGrid onUpdate={onUpdate} onRetry={onRetry} list={inCat} stateOf={stateOf} onOpenDetails={onOpenDetails} onInstall={onInstall} onOpen={onOpen} onUpdate={onUpdate} onRetry={onRetry} />
          )}
        </Shelf>
      </IVS.Scroll>
    );
  }

  const featured = CATALOG.filter((a) => a.featured);
  const fresh = CATALOG.slice().sort((a, b) => new Date(b.updated) - new Date(a.updated));
  const popular = CATALOG.filter((a) => a.popular);
  const pendingUpdates = CATALOG.filter((a) => { const st = stateOf(a.id); return st.phase === 'installed' && st.update; });

  return (
    <IVS.Scroll width={900}>
      {installing ? <InstallingCard app={window.IVADD.byId(installing.id)} pct={installing.pct} message={installing.message} mode={installing.mode} failed={installing.phase === 'failed'} onRetry={onRetry} onDismiss={onDismissFailure} /> : null}

      {pendingUpdates.length ? (
        <Shelf title={pendingUpdates.length === 1 ? 'One update available' : pendingUpdates.length + ' updates available'} sub="Installed apps with a newer version">
          <Card padding="none" style={{ overflow: 'hidden' }}>
            {pendingUpdates.map((a, i) => {
              const st = stateOf(a.id);
              return (
                <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '13px 16px', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
                  <button type="button" onClick={() => onOpenDetails(a.id)} style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0, padding: 0, border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer' }}>
                    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34, flex: '0 0 auto', borderRadius: 'var(--radius-sm)', background: 'var(--paper-' + a.tint + ')', color: 'var(--ink-' + a.tint + ')', border: '1px solid rgb(var(--shadow-ink) / .10)' }}>
                      <Icon name={a.icon} size={17} />
                    </span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{a.name}</span>
                      <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {st.version} → {a.update.version} · {a.update.notes[0]}
                      </span>
                    </span>
                  </button>
                  <InstallButton app={a} state={st} onInstall={onInstall} onOpen={onOpen} onUpdate={onUpdate} onRetry={onRetry} />
                </div>
              );
            })}
          </Card>
        </Shelf>
      ) : null}

      <Shelf title="Featured" sub="Hand-picked for freelancers and small companies">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(264px,1fr))', gap: 16 }}>
          {featured.map((a) => <AppCard key={a.id} app={a} state={stateOf(a.id)} onOpenDetails={onOpenDetails} onInstall={onInstall} onOpen={onOpen} onUpdate={onUpdate} onRetry={onRetry} wide />)}
        </div>
      </Shelf>


      <Shelf title="Popular" sub="What most freelancers install first">
        <AppGrid onUpdate={onUpdate} onRetry={onRetry} list={popular} stateOf={stateOf} onOpenDetails={onOpenDetails} onInstall={onInstall} onOpen={onOpen} onUpdate={onUpdate} onRetry={onRetry} />
      </Shelf>

      <Shelf title="Recently updated" sub="Newest changes first">
        <Card padding="none" style={{ overflow: 'hidden' }}>
          {fresh.slice(0, 5).map((a, i) => (
            <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
              <button type="button" onClick={() => onOpenDetails(a.id)} style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0, padding: 0, border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer' }}>
                <window.IVICONS.AppIcon app={a.id} size={36} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{a.name}</span>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Version {a.version} · {a.updated}</span>
                </span>
              </button>
              <InstallButton app={a} state={stateOf(a.id)} onInstall={onInstall} onOpen={onOpen} onUpdate={onUpdate} onRetry={onRetry} />
            </div>
          ))}
        </Card>
      </Shelf>

    </IVS.Scroll>
  );
}

/* ---------- the window ---------- */
function StoreRail({ cat, setCat, counts, installedCount, q, setQ }) {
  const META = window.IVADD.CATEGORY_META;
  const row = (id, label, icon, tint, count, on) => (
    <button
      key={id}
      type="button"
      onClick={() => setCat(id)}
      aria-current={on ? 'page' : undefined}
      style={{
        display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 36, padding: '6px 10px', marginBottom: 2,
        border: 'none', borderRadius: 'var(--radius-md)',
        background: on ? 'var(--surface-card)' : 'transparent',
        boxShadow: on ? 'var(--highlight-soft), var(--shadow-xs)' : 'none',
        textAlign: 'left', cursor: 'pointer',
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 24, height: 24, flex: '0 0 auto', borderRadius: 'var(--radius-sm)', background: 'var(--paper-' + tint + ')', color: 'var(--ink-' + tint + ')' }}>
        <Icon name={icon} size={13} />
      </span>
      <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: on ? 'var(--fw-medium)' : 'var(--fw-regular)', color: on ? 'var(--text-title)' : 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</span>
      {count != null ? <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, fontVariantNumeric: 'tabular-nums', color: 'var(--text-faint)' }}>{count}</span> : null}
    </button>
  );
  /* On a phone the rail is a bar across the top: the search, then every
     section as a chip in one row that scrolls sideways. */
  const phone = window.usePhone ? window.usePhone() : false;
  if (phone) {
    const chip = (id, label, count, on) => (
      <button key={id} type="button" onClick={() => setCat(id)} aria-current={on ? 'page' : undefined}
        style={{ flex: '0 0 auto', display: 'inline-flex', alignItems: 'center', gap: 6, height: 36, padding: '0 14px', border: '1px solid ' + (on ? 'transparent' : 'var(--border-subtle)'), borderRadius: 999, background: on ? 'var(--p-black)' : 'var(--surface-card)', color: on ? 'var(--p-white)' : 'var(--text-title)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', cursor: 'pointer', whiteSpace: 'nowrap' }}>
        {label}{count != null ? <span style={{ opacity: 0.6, fontVariantNumeric: 'tabular-nums' }}>{count}</span> : null}
      </button>
    );
    return (
      <nav aria-label="App Store sections" style={{ flex: '0 0 auto', padding: '12px 0 8px' }}>
        <div style={{ padding: '0 16px 10px' }}>
          <SearchField value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder="Search apps" style={{ width: '100%' }} />
        </div>
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '0 16px 4px', scrollbarWidth: 'none' }}>
          {chip('home', 'Home', null, cat === 'home')}
          {chip('all', 'All apps', window.IVADD.CATALOG.length, cat === 'all')}
          {chip('installed', 'Installed', installedCount, cat === 'installed')}
          {window.IVADD.CATEGORIES.map((c) => chip(c, c, counts[c] || 0, cat === c))}
        </div>
      </nav>
    );
  }
  return (
    <nav aria-label="App Store sections" style={{ flex: '0 0 auto', width: 196, background: 'var(--surface-sunken)', padding: 12, overflowY: 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '4px 8px 14px' }}>
        <window.IVICONS.AppIcon app="appstore" size={34} />
        <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>App Store</span>
      </div>
      <div style={{ padding: '0 2px 12px' }}>
        <SearchField value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder="Search apps" style={{ width: '100%' }} />
      </div>

      {row('home', 'Home', 'house', 'lavender', null, cat === 'home')}
      {row('all', 'All apps', 'grid-2x2', 'sky', window.IVADD.CATALOG.length, cat === 'all')}
      {row('installed', 'Installed', 'circle-check', 'sage', installedCount, cat === 'installed')}
      <div style={{ margin: '14px 0 8px 10px', fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>Categories</div>
      {window.IVADD.CATEGORIES.map((c) => {
        const m = META[c] || { icon: 'circle', tint: 'cream' };
        return row(c, c, m.icon, m.tint, counts[c] || 0, cat === c);
      })}
    </nav>
  );
}

function AppStoreScreen({ view, onView, stateOf, ctx, dataFor, onInstall, onOpen, onUninstall, installing, online, onUpdate, onRetry, onDismissFailure }) {
  useMeta();
  const [q, setQ] = React.useState('');
  const [cat, setCat] = React.useState('home');
  const app = view && view.id ? window.IVADD.byId(view.id) : null;
  const installedCount = window.IVADD.CATALOG.filter((a) => stateOf(a.id).phase === 'installed').length;
  const counts = window.IVADD.CATEGORIES.reduce((m, c) => { m[c] = window.IVADD.CATALOG.filter((a) => a.category === c).length; return m; }, {});

  return (
    <React.Fragment>
      {app ? (
        <IVS.ScreenHeader
          title={app.name}
          onBack={() => onView(null)}
          backLabel="Back to the App Store"
          keepBack
        />
      ) : null}
      {online === false ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 36px', flex: '0 0 auto', background: 'var(--paper-butter)', color: 'var(--ink-butter)', borderBottom: '1px solid var(--edge-butter)' }}>
          <Icon name="cloud-off" size={16} />
          <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', textWrap: 'pretty' }}>
            You are offline. You can browse the store and open what you have already installed; installing needs a connection.
          </span>
        </div>
      ) : null}
      <div style={{ position: 'relative', display: 'flex', flexDirection: window.usePhone && window.usePhone() ? 'column' : 'row', flex: 1, minHeight: 0 }}>
        {app ? null : <StoreRail cat={q.trim() ? null : cat} setCat={(c) => { setCat(c); setQ(''); }} counts={counts} installedCount={installedCount} q={q} setQ={setQ} />}
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      {app ? (
        <Details
          app={app}
          stateOf={stateOf}
          ctx={ctx}
          dataFor={dataFor}
          onBack={() => onView(null)}
          onOpenDetails={(id) => onView({ id: id })}
          onInstall={onInstall}
          onOpen={onOpen}
          onUninstall={onUninstall}
          installing={installing}
          online={online}
          onUpdate={onUpdate}
          onRetry={onRetry}
          onDismissFailure={onDismissFailure}
        />
      ) : (
        <Home
          stateOf={stateOf}
          ctx={ctx}
          onOpenDetails={(id) => onView({ id: id })}
          onInstall={onInstall}
          onOpen={onOpen}
          onUninstall={onUninstall}
          installing={installing}
          online={online}
          onUpdate={onUpdate}
          onRetry={onRetry}
          onDismissFailure={onDismissFailure}
          cat={cat}
          setCat={setCat}
          q={q}
          setQ={setQ}
        />
      )}
        </div>
      </div>
    </React.Fragment>
  );
}

Object.assign(window.IVS, { AppStoreScreen: AppStoreScreen });
Object.assign(window.IVSTORE, { AppStoreScreen: AppStoreScreen, InstallButton: InstallButton, useMeta: useMeta, BetaChip: BetaChip });
})();
