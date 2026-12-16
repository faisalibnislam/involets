/* Involets — Boot, and the delight layer — window.IVBOOT, window.IVDELIGHT.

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


/* ===== boot.jsx =====
   The desk assembles itself. There is no progress bar and no checklist,
   because the desk arriving IS the progress: wallpaper, then the menu bar,
   then the widgets, then the first window, then the dock.

   Two clocks are at work and they are deliberately separate. Readiness is a
   real question — is the design-system bundle here, are the fonts resolved,
   has the desk been measured — and the sequence does not begin until the
   answer is yes. Once it begins, the stages run on their own short timings,
   because an assembly whose pace depended on network luck would stutter.
   If everything is ready on the first frame, the whole thing is 2.4 seconds;
   if the bundle is slow, the desk simply waits before starting to build. */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const { Logo } = DS;

/* Which stage each piece of furniture belongs to lives in the DC's stylesheet,
   keyed on data-boot — this file only advances the number. */
const STAGES = [
  { at: 0, line: 'Waking up your workspace…' },
  { at: 200, line: 'Waking up your workspace…' },
  { at: 520, line: 'Finding your projects…' },
  { at: 1020, line: 'Checking your invoices…' },
  { at: 1520, line: 'Counting your hours…' },
  { at: 1980, line: null },
];
const DONE_AT = 2400;

/* Everything the desk needs before it is worth showing. Each is a fact about
   the window, not a timer. */
function ready() {
  if (!window.DaylineDesignSystem_8d2489) return false;
  if (!window.IV || !window.IV.invoices) return false;
  if (!window.IVADD || !window.IVADD.CATALOG || !window.IVADD.CATALOG.length) return false;
  if (document.fonts && document.fonts.status !== 'loaded') return false;
  return true;
}

const FAILSAFE = 1600;

/* The hook the desktop uses: it returns the stage to publish on the root, and
   calls back once the sequence has finished. It starts the sequence exactly
   once — from a ref, not from state — so nothing can restart it mid-build. */
function useBootStage(onDone) {
  const [stage, setStage] = React.useState(0);
  const started = React.useRef(false);

  React.useEffect(() => {
    let timers = [];
    const begin = () => {
      if (started.current) return;
      started.current = true;
      timers = STAGES.map((s, i) => setTimeout(() => setStage(i), s.at));
      timers.push(setTimeout(onDone, DONE_AT));
    };
    if (ready()) { begin(); return () => timers.forEach(clearTimeout); }
    const poll = setInterval(() => { if (ready()) { clearInterval(poll); begin(); } }, 80);
    /* and start regardless if something never resolves */
    const failsafe = setTimeout(() => { clearInterval(poll); begin(); }, FAILSAFE);
    return () => { clearInterval(poll); clearTimeout(failsafe); timers.forEach(clearTimeout); };
  }, []);

  return stage;
}

/* The one piece of chrome the boot adds: a line of type, low and centred,
   sitting on the desk while it builds. It carries the Involets mark until the
   window arrives — after that the window's own "Good afternoon, Mira." is the
   greeting, so nothing needs to say it twice. */
/* Built once at module scope: the caption re-renders as the line changes, and
   a fresh Logo element each time would re-run its asset probe. */
const MARK = React.createElement(Logo, { variant: 'mark', height: 30, base: '_ds/involet-design-system-8d248931-c2e9-49d0-b437-b8acca6e310d/assets/logo/' });

function BootCaption({ stage }) {
  const line = (STAGES[stage] || {}).line;
  return (
    <div
      data-part="boot-caption"
      style={{
        position: 'absolute', left: 0, right: 0, top: '50%', zIndex: 3000,
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14,
        transform: 'translateY(-50%)',
        pointerEvents: 'none',
        opacity: line ? 1 : 0,
        transition: 'opacity var(--dur-slow) var(--ease-standard)',
      }}
    >
      <span style={{ opacity: stage < 3 ? 1 : 0, transform: stage < 3 ? 'none' : 'translateY(-6px) scale(.94)', transition: 'opacity var(--dur-slow) var(--ease-standard), transform var(--dur-slow) var(--ease-out-soft)' }}>
        {MARK}
      </span>
      <span
        key={line}
        style={{
          fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)',
          color: 'var(--text-muted)',
          animation: 'iv-boot-line var(--dur-base) var(--ease-out-soft) both',
        }}
      >
        {line || '\u00a0'}
      </span>
    </div>
  );
}

Object.assign(window, { BootCaption });
Object.assign(window.IVBOOT, { BootCaption: BootCaption, useBootStage: useBootStage, DONE_AT: DONE_AT });
})();

/* ===== delight.jsx =====
   The app's personality layer: the moments where Involets stops being a form and
   behaves like an object on a desk. Everything here is presentation — none of
   it owns data, none of it blocks a workflow, and every piece is either
   self-dismissing or has a visible way out.

   Rules these all obey:
     · short — nothing outlasts the action that caused it
     · non-blocking — you can keep working behind it, except the one dialog
       that is genuinely asking a question
     · quiet by default — no full-screen confetti, no sound, no emoji in the
       app's own copy
     · reduced motion — every animation here degrades to a fade, because the
       tokens do; nothing depends on movement to be understood */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const { Icon, Button, Card } = DS;

/* The printer, the cha-ching, the shredder, the celebrations and the status
   stamps were removed in October 2026 at the owner's request: exporting,
   getting paid and deleting are plain now. The printer was also why exports
   hung, since its timers restarted on every redraw of the desk. */

/* ---------- playful empty states ----------
   The design system's EmptyState with this product's voice. Kept here rather
   than inline in each screen so the tone stays consistent and a change of
   wording is one edit, not five. */
const EMPTY = {
  invoices: { icon: 'file-text', tint: 'sky', title: 'No invoices yet', body: 'Your desk is suspiciously clean.', action: 'Create your first invoice' },
  projects: { icon: 'folder', tint: 'peach', title: 'No projects yet', body: 'Nothing is on the drawing board.', action: 'Create your first project' },
  clients: { icon: 'building-2', tint: 'lavender', title: 'Nobody here yet', body: 'Your clients and what they owe you show up here.', action: 'Add your first client' },
  time: { icon: 'clock', tint: 'butter', title: 'The time machine is empty', body: 'Start the timer when you are ready.', action: 'Start timer' },
  timeFirst: { icon: 'folder-plus', tint: 'lavender', title: 'No projects yet', body: 'Time is tracked against a project, so that is where to start.', action: 'New project' },
  unpaid: { icon: 'circle-check', tint: 'sage', title: 'Nothing to chase', body: 'Everyone has paid.', settled: true },
};

/* A settled ledger is an achievement, not an absence, so it gets a tinted
   sheet and a tick rather than the muted empty-state treatment. */
function PlayfulEmpty({ kind, onAction }) {
  const e = EMPTY[kind];
  if (!e) return null;
  if (e.settled) {
    return (
      <Card padding="lg" tint="sage" style={{ textAlign: 'center' }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 48, height: 48, marginBottom: 12, borderRadius: 'var(--radius-lg)', background: 'var(--surface-paper)', color: 'var(--ink-sage)', border: '1px solid rgb(var(--shadow-ink) / .1)' }}>
          <Icon name={e.icon} size={24} />
        </span>
        <div style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'currentColor' }}>{e.title}</div>
        <div style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>{e.body}</div>
      </Card>
    );
  }
  return (
    <DS.EmptyState
      icon={e.icon}
      tint={e.tint}
      title={e.title}
      description={e.body}
      action={onAction ? <Button variant="secondary" onClick={onAction}>{e.action}</Button> : null}
    />
  );
}

Object.assign(window.IVDELIGHT, {
  PlayfulEmpty: PlayfulEmpty,
  EMPTY: EMPTY,
});
})();
