/* ===== workbench.jsx =====
   The console's app workbench.

   Clicking an app in the staff console's App Store list opens it here: one
   window over the list, with the real app running inside it. Four things live
   in this window, and the split between them is the point:

   · PREVIEW runs the actual view component against the app's own demo data, at
     any of the sizes the product ships into — including the 226px widget
     column, where the app's widget renders on real wallpaper.
   · LISTING edits what the store says about the app. That edit takes effect
     immediately, because it is held in the store's editable layer (IVMETA).
   · CHANGES is a queue written in words. The browser cannot edit the
     repository, so a change request is recorded here and carried out in Claude
     Code — which is what the HAND OFF tab is for: a copy-ready instruction
     block naming the file, the entry, the spec and every pending request.
   · PUBLISH is the one moment all of it becomes a release: a version step, a
     store state, the badge coming off, release notes, today's date, and a line
     in the audit log. */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const { Card, Button, IconButton, Icon, Badge, Tag, Input, Textarea, Select, Toggle, Alert, SegmentedControl, EmptyState } = DS;

const label = {
  fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)',
  textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)',
};
const mono = { fontVariantNumeric: 'tabular-nums' };
const SPEC_DIR = 'app/apps/';

/* Which file an app actually lives in. The single 1,092 KB module was split
   into one file per IIFE, so the store's apps are now in three places and a
   handoff that named the old file would send somebody to a deleted path. */
function sourceOf(app) {
  const id = app && app.id;
  if (window.IVGAMES && (window.IVGAMES.CATALOG || []).some((g) => g.id === id)) return 'app/involets-games.jsx';
  if ((window.IVADD2 || []).some((a) => a.id === id)) return 'app/involets-addons2.jsx';
  return 'app/involets-addons.jsx';
}

/* Every size the product actually ships into, plus the widget column. A free
   handle on the preview covers everything in between. */
const SIZES = [
  { id: 'published', label: 'As published' },
  { id: 'sm', label: 'Small', w: 600, h: 420 },
  { id: 'lg', label: 'Large', w: 1200, h: 800 },
  { id: 'tablet', label: 'Tablet', w: 834, h: 1112 },
  { id: 'phone', label: 'Phone', w: 390, h: 844 },
  { id: 'column', label: 'Widget column', w: 226, h: 520 },
];

const TABS = ['Preview', 'Listing', 'Changes', 'Publish', 'Claude Code'];

function useMeta() {
  const [, force] = React.useReducer((x) => x + 1, 0);
  React.useEffect(() => window.IVMETA.subscribe(force), []);
  return window.IVMETA;
}

/* The host contract, read-only: the workbench is for looking at an app, not
   for editing somebody's books through it. */
function benchCtx() {
  const noop = () => {};
  const IV = window.IV || {};
  return {
    get projects() { return (window.IV && window.IV.projects) || []; },
    get clients() { return (window.IV && window.IV.clients) || []; },
    get invoices() { return (window.IV && window.IV.invoices) || []; },
    currency: (IV.business && IV.business.currency) || '$',
    today: '2026-09-09',
    now: Date.now(),
    running: true, minutes: 137,
    openClient: noop, openProject: noop, openInvoice: noop, newInvoice: noop,
    toast: noop, open: noop, toggleTimer: noop,
    get IV() { return window.IV; },
  };
}

/* ---------- the preview ---------- */
function Stage({ app, size, custom, onCustom }) {
  const box = React.useRef(null);
  const [avail, setAvail] = React.useState({ w: 900, h: 520 });
  const [data, setData] = React.useState(() => app.demo);
  React.useEffect(() => setData(app.demo), [app.id]);

  const attach = React.useCallback((el) => {
    box.current = el;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => setAvail({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setAvail({ w: el.clientWidth, h: el.clientHeight });
  }, []);

  const pick = SIZES.filter((s) => s.id === size)[0] || SIZES[0];
  const w = custom ? custom.w : (pick.w || app.w || 820);
  const h = custom ? custom.h : (pick.h || app.h || 600);
  /* The window is shown whole rather than cropped: a preview that clips is a
     preview of the wrong thing. */
  const scale = Math.min(1, (avail.w - 4) / w, (avail.h - 40) / h) || 1;

  const drag = React.useRef(null);
  const down = (e) => {
    drag.current = { x: e.clientX, y: e.clientY, w: w, h: h };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  /* The floor used to be the widget column, 226×200 — the narrowest surface
     the desk actually renders an app at. That is the right floor for a
     PRESET and the wrong one for the free handle: half the reason to drag a
     corner is to find where a layout gives up, and a layout that has never
     been below its intended minimum has never been asked. So the handle goes
     on past the smallest real surface into the sizes nobody ships but
     everybody should have seen: half the height, and width narrower still,
     because it is the horizontal squeeze that breaks a layout — a toolbar
     runs out of room long before a page runs out of depth. */
  const MIN_W = 68, MIN_H = 100;
  const move = (e) => {
    if (!drag.current) return;
    onCustom({
      w: Math.max(MIN_W, Math.round(drag.current.w + (e.clientX - drag.current.x) / scale)),
      h: Math.max(MIN_H, Math.round(drag.current.h + (e.clientY - drag.current.y) / scale)),
    });
  };
  const up = (e) => {
    drag.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const View = app.view;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0, flex: 1 }}>
      <div ref={attach} style={{ flex: '1 1 0', height: 0, minHeight: 160, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', padding: 12, background: 'var(--surface-sunken)', borderRadius: 'var(--radius-card)', overflow: 'hidden' }}>
        <div style={{ width: w * scale, height: h * scale + 30, flex: '0 0 auto' }}>
          <div style={{ position: 'relative', width: w, height: h + 30, transform: 'scale(' + scale + ')', transformOrigin: 'top left' }}>
            {/* the window it opens in, at the size being tested */}
            <div style={{ display: 'flex', flexDirection: 'column', width: w, height: h + 30, background: 'var(--surface-paper)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-float)', overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 30, flex: '0 0 auto', padding: '0 10px', background: 'var(--surface-paper)', borderBottom: '1px solid var(--border-hairline)' }}>
                <span style={{ display: 'flex', gap: 5 }}>
                  {['coral', 'butter', 'sage'].map((t) => <span key={t} style={{ width: 9, height: 9, borderRadius: 999, background: 'var(--mount-' + t + ')' }} />)}
                </span>
                <span style={{ flex: 1, textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>{app.name}</span>
                <span style={Object.assign({ fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-faint)' }, mono)}>{w}×{h}</span>
              </div>
              <div style={{ flex: 1, minHeight: 0, overflow: 'hidden' }}>
                {View ? <View data={data} save={setData} ctx={benchCtx()} /> : null}
              </div>
            </div>
            {/* the free handle: anything between the named sizes */}
            <span
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={up}
              onPointerCancel={up}
              title="Drag to resize the preview"
              style={{ position: 'absolute', right: -6, bottom: -6, width: 22, height: 22, borderRadius: 6, background: 'var(--accent)', border: '2px solid var(--surface-paper)', cursor: 'nwse-resize' }}
            />
          </div>
        </div>
      </div>
      {custom ? (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
            Dragged to {custom.w}×{custom.h}. Published size is {app.w}×{app.h}.
          </span>
          <Button size="sm" variant="ghost" onClick={() => onCustom(null)}>Reset</Button>
        </div>
      ) : null}
    </div>
  );
}

/* ---------- the widget, on real wallpaper ---------- */
function WidgetStage({ app }) {
  const C = window.IVC;
  const S = window.IVS;
  const W = app.widget;
  const [data, setData] = React.useState(() => app.demo);
  const wall = ((S && S.WALLPAPERS) || []).filter((w) => w.isDefault)[0] || ((S && S.WALLPAPERS) || [])[0];
  if (!W) return null;
  return (
    <div style={{ flex: '0 0 auto', width: 262 }}>
      <div style={Object.assign({}, label, { marginBottom: 8 })}>Widget · 226px column</div>
      <div style={{ position: 'relative', minHeight: Math.max(180, (app.widgetH || 150) + 40), padding: 18, borderRadius: 'var(--radius-card)', overflow: 'hidden', border: '1px solid var(--border-subtle)' }}>
        {S && S.WallLayers && wall ? <S.WallLayers w={wall} /> : <span style={{ position: 'absolute', inset: 0, background: 'var(--mount-lavender)' }} />}
        <div style={{ position: 'relative', height: Math.max(140, (app.widgetH || 150)) }}>
          {C && C.DesktopWidget2 ? (
            <C.DesktopWidget2
              title={app.widgetTitle || app.name}
              icon={app.widgetIcon || app.icon}
              tint={app.tint}
              pos={{ x: 0, y: 0 }}
              width={226}
              grid={24}
              bounds={{ w: 226, h: 600 }}
              zIndex={1}
              onMove={() => {}}
            >
              <W data={data} save={setData} ctx={benchCtx()} />
            </C.DesktopWidget2>
          ) : null}
        </div>
      </div>
      <div style={{ marginTop: 9, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-muted)', textWrap: 'pretty' }}>
        Declared height {window.IVADD.widgetHeight(app, app.demo)}px{typeof app.widgetH === 'function' ? ', for this data, since it follows the content' : ''}. The widget reads the same demo data as the app.
      </div>
    </div>
  );
}

/* ---------- listing ---------- */
const ICONS = ['sparkles', 'calculator', 'list-checks', 'bell', 'chart-no-axes-column', 'folder', 'file-text', 'clock', 'globe', 'bookmark', 'coins', 'target', 'receipt-text', 'timer', 'terminal', 'spade', 'bomb', 'ruler', 'landmark', 'notebook-pen', 'sticky-note', 'calendar-days', 'building-2'];
const TINTS = ['lavender', 'sky', 'sage', 'butter', 'peach', 'coral', 'cream'];

function Listing({ app, meta, onAudit }) {
  const spec = app.spec || {};
  const [f, setF] = React.useState({
    name: app.name, tagline: app.tagline, category: app.category,
    icon: app.icon, tint: app.tint, brief: spec.brief || '',
  });
  React.useEffect(() => setF({
    name: app.name, tagline: app.tagline, category: app.category,
    icon: app.icon, tint: app.tint, brief: (app.spec || {}).brief || '',
  }), [app.id]);

  const set = (k) => (e) => setF((p) => Object.assign({}, p, { [k]: e.target.value }));
  const cats = (window.IVADD && window.IVADD.CATEGORIES) || [];
  const dirty = ['name', 'tagline', 'category', 'icon', 'tint'].some((k) => f[k] !== app[k]) || f.brief !== (spec.brief || '');
  const edited = Object.keys(spec).filter((k) => k !== 'notes' && k !== 'updated');

  const apply = () => {
    const base = app.base || {};
    const patch = {};
    ['name', 'tagline', 'category', 'icon', 'tint'].forEach((k) => {
      const v = typeof f[k] === 'string' ? f[k].trim() : f[k];
      /* only the difference is stored: edited back to the published value and
         the override disappears rather than shadowing it forever */
      patch[k] = v && v !== base[k] ? v : '';
    });
    patch.brief = f.brief.trim();
    meta.setSpec(app.id, patch);
    onAudit({ icon: 'pencil', what: (f.name.trim() || app.name) + ' listing edited in the workbench', target: app.id });
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 300px', gap: 18, alignItems: 'start' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Input id="wb-name" label="Name" value={f.name} onChange={set('name')} />
        <Input id="wb-tag" label="Tagline" hint="One line, under the name in the store" value={f.tagline} onChange={set('tagline')} />
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 12 }}>
          <Select id="wb-cat" label="Category" value={f.category} onChange={set('category')} options={cats.map((c) => ({ value: c, label: c }))} />
          <Select id="wb-tint" label="Stationery" value={f.tint} onChange={set('tint')} options={TINTS.map((t) => ({ value: t, label: t }))} />
        </div>
        <Select id="wb-icon" label="Icon" hint="Used wherever the app has no drawn tile" value={f.icon} onChange={set('icon')} options={ICONS.map((i) => ({ value: i, label: i.replace(/-/g, ' ') }))} />
        <Textarea id="wb-brief" label="Brief" rows={5} hint="What this app is for, and what should change about it. One thought per line." value={f.brief} onChange={set('brief')} />
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Button disabled={!dirty} onClick={apply}>Save to the listing</Button>
          {edited.length ? (
            <Button variant="ghost" onClick={() => { meta.clearSpec(app.id); onAudit({ icon: 'rotate-ccw', what: app.name + ' listing reset to the published copy', target: app.id }); }}>
              Reset to published
            </Button>
          ) : null}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Card padding="md">
          <div style={Object.assign({}, label, { marginBottom: 10 })}>In the store</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
            <window.IVICONS.AppIcon app={app.art || app.id} icon={f.icon} tint={f.tint} size={44} />
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{f.name || 'Untitled app'}</span>
                {app.beta ? <Badge tone="warning" style={{ height: 18, padding: '0 7px', fontSize: 11 }}>Beta</Badge> : null}
              </span>
              <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{f.category} · v{app.version}</span>
            </span>
          </div>
        </Card>

        <Card padding="md">
          <div style={Object.assign({}, label, { marginBottom: 10 })}>Where it lives</div>
          {[
            ['Entry', app.id],
            ['Source', app.draft ? 'published in-product' : sourceOf(app)],
            ['Spec file', SPEC_DIR + app.id + '.spec.json'],
            ['Window', (app.w || 820) + '×' + (app.h || 600)],
            ['Widget', app.widget ? (app.widgetTitle || app.name) + ' · ' + (app.widgetH || 140) + 'px' : 'none'],
          ].map(([k, v]) => (
            <div key={k} style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '7px 0', borderTop: '1px solid var(--border-hairline)' }}>
              <span style={{ flex: '0 0 auto', width: 74, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{k}</span>
              <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', overflowWrap: 'anywhere' }}>{v}</span>
            </div>
          ))}
        </Card>

        {edited.length ? (
          <Alert tone="info" title="The store and the source disagree">
            {edited.join(', ')} {edited.length === 1 ? 'is' : 'are'} edited here but not in the
            repository. The hand-off tab has the block that fixes that.
          </Alert>
        ) : null}
      </div>
    </div>
  );
}

/* ---------- change requests ---------- */
function Changes({ app, meta, onAudit }) {
  const [text, setText] = React.useState('');
  const queue = meta.queueOf(app.id);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: 18, alignItems: 'start' }}>
      <div>
        <Textarea
          id="wb-req"
          label="What should change about this app?"
          rows={5}
          hint="Written the way you would say it. Claude Code changes THIS app. The id above is what keeps it from touching another one."
          placeholder={'Group the expense list by month, newest first.\nAdd a total row that follows the filter.'}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <Button
            disabled={text.trim().length < 3}
            iconLeft="plus"
            onClick={() => { meta.addRequest(app.id, text); onAudit({ icon: 'plus', what: 'Change queued for ' + app.name, target: app.id }); setText(''); }}
          >
            Queue this change
          </Button>
          {queue.length ? <Button variant="ghost" onClick={() => meta.clearQueue(app.id)}>Clear the queue</Button> : null}
        </div>

        <div style={{ marginTop: 20 }}>
          <div style={Object.assign({}, label, { marginBottom: 10 })}>Queued · {queue.length}</div>
          {queue.length === 0 ? (
            <Card padding="md">
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-muted)' }}>Nothing queued for this app.</span>
            </Card>
          ) : (
            <Card padding="none" style={{ overflow: 'hidden' }}>
              {queue.map((r, i) => (
                <div key={r.id} style={{ display: 'flex', gap: 12, padding: '12px 14px', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.55, color: 'var(--text-body)', textWrap: 'pretty', whiteSpace: 'pre-wrap' }}>{r.text}</span>
                    <span style={{ display: 'block', marginTop: 4, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Queued {r.when}</span>
                  </span>
                  <IconButton icon="check" label="Mark as done and remove" variant="ghost" size="sm" onClick={() => meta.dropRequest(app.id, r.id)} />
                </div>
              ))}
            </Card>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
      <Card padding="md">
        <div style={Object.assign({}, label, { marginBottom: 10 })}>Version history</div>
        <window.IVBUILD.History id={app.id} />
      </Card>

      <Card padding="md">
        <div style={Object.assign({}, label, { marginBottom: 10 })}>How this reaches the code</div>
        <ol style={{ display: 'flex', flexDirection: 'column', gap: 10, margin: 0, paddingLeft: 18, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.55, color: 'var(--text-secondary)' }}>
          <li>Queue the change in words.</li>
          <li>Open the hand-off tab and copy the block.</li>
          <li>Paste it into Claude Code; it names the file, the entry and the spec.</li>
          <li>Tick the request off here once it is in.</li>
        </ol>
      </Card>
      </div>
    </div>
  );
}

/* ---------- publish ---------- */
const LIFECYCLE = ['draft', 'testing', 'ready', 'unlisted', 'archived'];

function Publish({ app, meta, state, onState, onAudit, onDone }) {
  const [step, setStep] = React.useState('Patch');
  const [custom, setCustom] = React.useState('');
  const [st, setSt] = React.useState(state);
  const [confirm, setConfirm] = React.useState(false);
  const B = window.IVBUILD;
  /* Off by default: taking an app out of beta is a decision made on purpose,
     not something a publish carries along with it. */
  const [outOfBeta, setOutOfBeta] = React.useState(false);
  const [notes, setNotes] = React.useState(() => (app.releaseNotes || []).join('\n'));
  React.useEffect(() => { setSt(state); setOutOfBeta(false); setCustom(''); setNotes((app.releaseNotes || []).join('\n')); }, [app.id]);

  const next = step === 'None'
    ? app.version
    : step === 'Custom'
      ? (custom.trim() || app.version)
      : meta.step(app.version, step.toLowerCase());
  const lines = notes.split('\n').map((l) => l.replace(/^[-*\s]+/, '').trim()).filter(Boolean);

  const commit = (published) => {
    if (step !== 'None') meta.setVersion(app.id, next);
    if (outOfBeta) meta.setBeta(app.id, false);
    meta.setSpec(app.id, { notes: lines, updated: meta.today() });
    const target = published ? 'published' : st;
    if (target !== state) onState(app.id, target);
    meta.addHistory(app.id, {
      v: next,
      note: lines.length ? lines[0] : (published ? 'Published' : 'Saved as ' + (B.STATUS[target] || [])[0]),
      kind: 'admin',
    });
    onAudit({
      icon: 'store',
      what: app.name + ' v' + next + ': ' + (published ? 'published' : 'set to ' + ((B.STATUS[target] || [])[0] || target).toLowerCase()),
      target: app.id,
    });
    setConfirm(false);
    onDone();
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 320px', gap: 18, alignItems: 'start' }}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Card padding="md">
          <div style={Object.assign({}, label, { marginBottom: 10 })}>Version</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <SegmentedControl size="sm" value={step} onChange={setStep} options={['Patch', 'Minor', 'Major', 'Custom', 'None']} />
            {step === 'Custom' ? (
              <span style={{ width: 110 }}>
                <Input id="wb-cust" size="sm" value={custom} placeholder={app.version} aria-label="Custom version number" onChange={(e) => setCustom(e.target.value)} />
              </span>
            ) : null}
            <span style={Object.assign({ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }, mono)}>
              {app.version} → <strong style={{ color: 'var(--text-title)' }}>{next}</strong>
            </span>
          </div>
        </Card>

        <Card padding="md">
          <div style={Object.assign({}, label, { marginBottom: 10 })}>Where it sits</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <span style={{ width: 190 }}>
              <Select
                id="wb-state"
                size="sm"
                value={st}
                onChange={(e) => setSt(e.target.value)}
                /* A published app says so here too: the contradiction of
                   reading “Unlisted” under a Published chip is worse than an
                   option that only the publish button can set. */
                options={(state === 'published' ? ['published'].concat(LIFECYCLE) : LIFECYCLE)
                  .map((v) => ({ value: v, label: (B.STATUS[v] || [])[0] }))}
              />
            </span>
            <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
              {(B.STATUS[st] || [])[2]}
            </span>
          </div>
          {state === 'published' && st === 'published' ? (
            <div style={{ marginTop: 10, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-muted)', textWrap: 'pretty' }}>
              Pick another state and save to take it back out of the store.
            </div>
          ) : null}
        </Card>

        <Card padding="md">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <label htmlFor="wb-beta" style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>Take it out of beta</label>
              <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>
                {app.beta ? 'The badge comes off when you publish.' : 'This app already carries no beta badge.'}
              </span>
            </span>
            <Toggle id="wb-beta" checked={outOfBeta} onChange={() => setOutOfBeta(!outOfBeta)} />
          </div>
        </Card>

        <Textarea
          id="wb-notes"
          label="Release notes"
          rows={5}
          hint="One per line. These are the lines shown as “What’s new” on the product page."
          placeholder={'Expenses group by month.\nThe total follows the filter.'}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <Card padding="md">
        <div style={Object.assign({}, label, { marginBottom: 12 })}>Publishing will</div>
        <ul style={{ display: 'flex', flexDirection: 'column', gap: 9, margin: 0, padding: 0, listStyle: 'none' }}>
          {[
            step === 'None' ? 'Leave the version at ' + app.version : 'Set the version to ' + next,
            outOfBeta ? 'Remove the beta badge' : 'Leave the beta badge as it is',
            lines.length ? 'Save ' + lines.length + (lines.length === 1 ? ' release note' : ' release notes') : 'Save no release notes',
            'Set last updated to ' + meta.today(),
            'Add a line to the version history and the audit log',
          ].map((t) => (
            <li key={t} style={{ display: 'flex', gap: 9, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
              <Icon name="check" size={14} color="currentColor" />
              <span style={{ flex: 1, minWidth: 0 }}>{t}</span>
            </li>
          ))}
        </ul>
        <Button fullWidth style={{ marginTop: 14 }} iconLeft="store" onClick={() => setConfirm(true)}>
          {state === 'published' ? 'Publish the update' : 'Publish app'}
        </Button>
        <Button fullWidth variant="secondary" style={{ marginTop: 8 }} onClick={() => commit(false)}>
          Save without publishing
        </Button>
        <div style={{ marginTop: 10, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-muted)', textWrap: 'pretty' }}>
          Publishing is yours alone: a build can reach unlisted by itself and no further. The app's
          code changes in the repository, and the hand-off block carries what you have queued.
        </div>
      </Card>

      {confirm ? (
        <B.PublishDialog app={app} version={next} onCancel={() => setConfirm(false)} onConfirm={() => commit(true)} />
      ) : null}
    </div>
  );
}

/* ---------- hand off ---------- */
function specJson(app, meta) {
  const spec = app.spec || {};
  return JSON.stringify({
    id: app.id,
    name: app.name,
    tagline: app.tagline,
    category: app.category,
    icon: app.icon,
    tint: app.tint,
    version: app.version,
    beta: !!app.beta,
    window: { w: app.w || 820, h: app.h || 600 },
    widget: app.widget ? { title: app.widgetTitle || app.name, icon: app.widgetIcon || app.icon, height: app.widgetH || 140 } : null,
    updated: spec.updated || app.updated,
    releaseNotes: app.releaseNotes || [],
    brief: spec.brief || '',
    requests: meta.queueOf(app.id).map((r) => ({ when: r.when, text: r.text })),
  }, null, 2);
}

function block(app, meta, state, prompt) {
  const spec = app.spec || {};
  const edits = ['name', 'tagline', 'category', 'icon', 'tint'].filter((k) => spec[k]);
  const queue = meta.queueOf(app.id);
  const L = [];
  /* An instruction, not a report: what to do comes first, and the facts that
     let Claude Code find the right app come underneath it. */
  L.push('Update one app in the Involets App Store.');
  L.push('');
  if (String(prompt || '').trim()) {
    L.push('What I want changed');
    L.push('');
    String(prompt).trim().split('\n').filter((l) => l.trim()).forEach((l) => L.push('  ' + l.trim()));
    L.push('');
  }
  L.push('Which app');
  L.push('');
  L.push('App:        ' + app.name + '  (catalog id: ' + app.id + ')');
  L.push('Source:     ' + (app.draft ? 'published in-product, no build yet' : sourceOf(app) + ', catalog entry `' + app.id + '`'));
  L.push('Spec file:  ' + SPEC_DIR + app.id + '.spec.json');
  L.push('Version:    ' + app.version + (app.beta ? '  (beta)' : ''));
  L.push('Store state: ' + ((window.IVBUILD.STATUS[state] || [])[0] || 'Unlisted'));
  L.push('App id:     ' + meta.identOf(app.id) + '   (permanent: use this, not the name)');
  L.push('');
  if (edits.length) {
    L.push('Listing edits made in the console that the source does not have yet:');
    edits.forEach((k) => L.push('  ' + k + ': ' + spec[k]));
    L.push('');
  }
  if (spec.brief) {
    L.push('Brief:');
    spec.brief.split('\n').filter(Boolean).forEach((l) => L.push('  ' + l.trim()));
    L.push('');
  }
  if (queue.length) {
    L.push('Changes requested:');
    queue.forEach((r, i) => {
      const parts = r.text.split('\n').filter(Boolean);
      L.push('  ' + (i + 1) + '. ' + parts[0].trim() + '   [' + r.when + ']');
      parts.slice(1).forEach((p) => L.push('     ' + p.trim()));
    });
    L.push('');
  }
  if ((app.releaseNotes || []).length) {
    L.push('Release notes for v' + app.version + ':');
    app.releaseNotes.forEach((n) => L.push('  - ' + n));
    L.push('');
  }
  L.push('How to apply it');
  L.push('');
  L.push('  1. Edit the catalog entry and its `view` in ' + sourceOf(app) + '.');
  L.push('  2. Write ' + SPEC_DIR + app.id + '.spec.json with the JSON below, so the');
  L.push('     repository records what the store is showing.');
  L.push('  3. Fold any listing edits above into the catalog entry itself. Then the');
  L.push('     IVMETA.spec override is redundant and I can press "Reset to published".');
  L.push('  4. Keep to the conventions in CLAUDE.md: inline styles, design-system');
  L.push('     components and tokens, no new stylesheets, no emoji.');
  L.push('');
  L.push('  Do not publish. A build may reach `unlisted` and no further. The move to');
  L.push('  `published` happens in the console, behind the publish dialog.');
  L.push('');
  L.push('Spec to write: ' + SPEC_DIR + app.id + '.spec.json');
  L.push('');
  L.push(specJson(app, meta));
  return L.join('\n');
}

/* Starting points, because the blank box is the slow part. Each one is a
   sentence a person would actually say about an app on this desk. */
const OPENERS = [
  ['Make it responsive', 'Make the app work at the widget column width and on a phone, without losing the totals row.'],
  ['Add a widget', 'Give this app a desk widget: the one figure that matters, at 140px, reading the same data as the app.'],
  ['Empty state', 'Write a proper empty state: what the app is for, and the one action that fills it.'],
  ['Tighten the copy', 'Go through every string: sentence case, second person, present tense, nothing longer than it needs to be.'],
  ['Currency and dates', 'Route every figure through Money and Duration, and every date through the store helper.'],
];

function Handoff({ app, meta, state, onAudit }) {
  const [prompt, setPrompt] = React.useState('');
  const [copied, setCopied] = React.useState(null);
  const area = React.useRef(null);
  const text = block(app, meta, state, prompt);

  const fallback = () => {
    if (!area.current) return false;
    area.current.select();
    try { return document.execCommand('copy'); } catch (e) { return false; }
  };
  const write = () => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(fallback);
      return;
    }
    fallback();
  };
  const flash = (what) => { setCopied(what); setTimeout(() => setCopied(null), 1900); };
  const copy = () => { write(); flash('copy'); };
  /* Copying and forgetting is how a request goes missing, so this records it
     on the app too — and records it FIRST, because in a sandboxed frame the
     clipboard write can reject and the request would go with it. */
  const copyAndQueue = () => {
    const t = prompt.trim();
    if (t) {
      meta.addRequest(app.id, t);
      if (onAudit) onAudit({ icon: 'sparkles', what: 'Change requested for ' + app.name, target: app.id });
    }
    write();
    if (t) setPrompt('');
    flash('queue');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div>
        <Textarea
          id="wb-prompt"
          label="What should Claude Code change?"
          rows={4}
          hint="Plain words. It goes to the top of the instruction below, with everything needed to find this app."
          placeholder={'Make the timer larger, add a dark mode, and let people save their own presets.'}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginTop: 10 }}>
          {OPENERS.map(([name, body]) => (
            <Tag key={name} onClick={() => setPrompt((p) => (p.trim() ? p.replace(/\s*$/, '') + '\n' + body : body))}>{name}</Tag>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        <Button iconLeft={copied ? 'check' : 'copy'} onClick={copy}>{copied === 'copy' ? 'Copied' : 'Copy for Claude Code'}</Button>
        <Button variant="secondary" iconLeft={copied === 'queue' ? 'check' : 'list-plus'} disabled={!prompt.trim()} onClick={copyAndQueue}>
          {copied === 'queue' ? 'Copied and queued' : 'Copy and queue it'}
        </Button>
        <span style={{ flex: 1, minWidth: 180, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-muted)', textWrap: 'pretty' }}>
          {meta.queueOf(app.id).length
            ? meta.queueOf(app.id).length + ' request' + (meta.queueOf(app.id).length === 1 ? '' : 's') + ' already queued travel with it.'
            : 'Nothing queued yet. The instruction still carries the app id, the file and the spec.'}
        </span>
      </div>

      <div>
        <div style={Object.assign({}, label, { marginBottom: 8 })}>The instruction, as it will be pasted</div>
        <textarea
          ref={area}
          readOnly
          value={text}
          spellCheck="false"
          aria-label="Instruction for Claude Code"
          style={{
            width: '100%', minHeight: 300, padding: '14px 16px', resize: 'vertical',
            background: 'var(--surface-sunken)', color: 'var(--text-body)',
            border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)',
            fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.65,
            fontVariantNumeric: 'tabular-nums', whiteSpace: 'pre', overflowWrap: 'normal',
          }}
        />
      </div>
    </div>
  );
}

/* ---------- the window ----------
   Its own frame over the console, so the app list stays where it was: drag by
   the title bar, resize from the corner, Escape closes. */
function Workbench({ id, onAudit, onToast, onClose }) {
  const meta = useMeta();
  const app = window.IVADD.byId(id);
  const B = window.IVBUILD;
  const [tab, setTab] = React.useState('Preview');
  const [size, setSize] = React.useState('published');
  const [custom, setCustom] = React.useState(null);
  const [geo, setGeo] = React.useState(() => {
    /* The window has to fit the room it opens into: a floor measured in pixels
       rather than against the viewport is what pushed the frame — and its
       resize grip — off the bottom of a short console. */
    const w = Math.min(1120, Math.max(560, window.innerWidth - 40));
    const h = Math.min(820, Math.max(360, window.innerHeight - 88));
    return {
      x: Math.max(8, Math.round((window.innerWidth - w) / 2)),
      y: Math.max(8, Math.min(44, window.innerHeight - h - 8)),
      w: w, h: h,
    };
  });

  /* A console resized under an open workbench must not leave it half
     off-screen, so the frame is re-clamped rather than left where it was. */
  React.useEffect(() => {
    const fit = () => setGeo((g) => {
      const w = Math.min(g.w, Math.max(320, window.innerWidth - 16));
      const h = Math.min(g.h, Math.max(240, window.innerHeight - 16));
      return {
        w: w, h: h,
        x: Math.max(8, Math.min(g.x, window.innerWidth - w - 8)),
        y: Math.max(8, Math.min(g.y, window.innerHeight - h - 8)),
      };
    });
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  React.useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onClose]);

  const drag = React.useRef(null);
  const startDrag = (e) => {
    if (e.target.closest('button')) return;
    drag.current = { x: e.clientX - geo.x, y: e.clientY - geo.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onDrag = (e) => {
    if (!drag.current) return;
    setGeo((g) => Object.assign({}, g, {
      x: Math.max(8, Math.min(Math.max(8, window.innerWidth - g.w - 8), e.clientX - drag.current.x)),
      /* the grip is on the bottom edge, so the bottom edge stays on screen */
      y: Math.max(8, Math.min(Math.max(8, window.innerHeight - g.h - 8), e.clientY - drag.current.y)),
    }));
  };
  const endDrag = (e) => {
    drag.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const rs = React.useRef(null);
  const startResize = (e) => {
    rs.current = { x: e.clientX, y: e.clientY, w: geo.w, h: geo.h };
    e.currentTarget.setPointerCapture(e.pointerId);
    e.preventDefault();
  };
  const onResize = (e) => {
    if (!rs.current) return;
    setGeo((g) => Object.assign({}, g, {
      w: Math.min(window.innerWidth - g.x - 8, Math.max(560, rs.current.w + (e.clientX - rs.current.x))),
      h: Math.min(window.innerHeight - g.y - 8, Math.max(360, rs.current.h + (e.clientY - rs.current.y))),
    }));
  };
  const endResize = (e) => {
    rs.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  if (!app) return null;
  const state = meta.stateOf(app.id, !!app.listing);
  const setState = (appId, next) => meta.setState(appId, next);
  const queued = meta.queueOf(app.id).length;

  return (
    <React.Fragment>
      {/* The list behind stays readable: a scrim would hide the thing this
          window is about. */}
      <div
        role="dialog"
        aria-modal="false"
        aria-label={app.name + ' workbench'}
        style={{
          position: 'fixed', left: geo.x, top: geo.y, width: geo.w, height: geo.h, zIndex: 4200,
          display: 'flex', flexDirection: 'column',
          background: 'var(--bg-page)', color: 'var(--text-body)',
          border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-card)',
          boxShadow: 'var(--shadow-float)', overflow: 'hidden',
        }}
      >
        <div
          onPointerDown={startDrag}
          onPointerMove={onDrag}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          style={{ display: 'flex', alignItems: 'center', gap: 11, flex: '0 0 auto', padding: '11px 12px', background: 'var(--surface-paper)', borderBottom: '1px solid var(--border-hairline)', cursor: 'grab', touchAction: 'none', userSelect: 'none' }}
        >
          <window.IVICONS.AppIcon app={app.art || app.id} icon={app.icon} tint={app.tint} size={30} />
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>{app.name}</span>
              <B.StatusChip state={state} size="sm" />
              {app.beta ? <Badge tone="warning" style={{ height: 18, padding: '0 7px', fontSize: 11 }}>Beta</Badge> : null}
              <span style={Object.assign({ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }, mono)}>v{app.version}</span>
            </span>
            <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {app.category} · {meta.identOf(app.id)}{queued ? ' · ' + queued + ' queued' : ''}
            </span>
          </span>
          {/* The app itself, at the size it ships at: reviewing means using it. */}
          <Button size="sm" variant="secondary" iconLeft="external-link" onClick={() => { setTab('Preview'); setSize('published'); setCustom(null); }}>Open app</Button>
          <IconButton icon="x" label="Close the workbench" variant="ghost" size="sm" onClick={onClose} />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', flex: '0 0 auto', padding: '10px 12px', borderBottom: '1px solid var(--border-hairline)' }}>
          <SegmentedControl size="sm" value={tab} onChange={setTab} options={TABS} />
          <span style={{ flex: 1 }} />
          {tab === 'Preview' ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
              {SIZES.map((s) => (
                <Button
                  key={s.id}
                  size="sm"
                  variant={!custom && size === s.id ? 'primary' : 'secondary'}
                  onClick={() => { setSize(s.id); setCustom(null); }}
                >
                  {s.label}
                </Button>
              ))}
            </span>
          ) : null}
        </div>

        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 14 }}>
          {tab === 'Preview' ? (
            app.view ? (
              <div style={{ display: 'flex', gap: 16, alignItems: 'stretch', height: '100%', minHeight: 240, flexWrap: 'wrap' }}>
                <Stage app={app} size={size} custom={custom} onCustom={setCustom} />
                <WidgetStage app={app} />
              </div>
            ) : (
              <EmptyState icon="image-off" title="No build to preview" body="This listing has no view component yet." />
            )
          ) : null}
          {tab === 'Listing' ? <Listing app={app} meta={meta} onAudit={onAudit} /> : null}
          {tab === 'Changes' ? <Changes app={app} meta={meta} onAudit={onAudit} /> : null}
          {tab === 'Publish' ? <Publish app={app} meta={meta} state={state} onState={setState} onAudit={onAudit} onDone={() => setTab('Claude Code')} /> : null}
          {tab === 'Claude Code' ? <Handoff app={app} meta={meta} state={state} onAudit={onAudit} /> : null}
        </div>

        <span
          onPointerDown={startResize}
          onPointerMove={onResize}
          onPointerUp={endResize}
          onPointerCancel={endResize}
          title="Drag to resize the workbench"
          style={{ position: 'absolute', right: 2, bottom: 2, width: 18, height: 18, cursor: 'nwse-resize', borderRight: '2px solid var(--border-strong)', borderBottom: '2px solid var(--border-strong)', borderBottomRightRadius: 6, touchAction: 'none' }}
        />
      </div>
    </React.Fragment>
  );
}

window.IVWB = { Workbench: Workbench, Loader: () => null };
})();
