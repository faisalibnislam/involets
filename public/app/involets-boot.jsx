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


/* ===== boot.jsx =====
   The desk assembles itself. There is no progress bar and no checklist,
   because the desk arriving IS the progress: wallpaper, then the menu bar,
   then the widgets, then the first window, then the dock, then the duck.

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

/* ---------- shared: a modest confetti burst ----------
   Sixteen pieces of stationery-coloured paper, thrown once, cleaned up by the
   caller's unmount. Deliberately small: this is a nod, not a party. */
const CONFETTI_TINTS = ['sky', 'lavender', 'butter', 'peach', 'sage', 'coral'];

function Confetti({ count, spread }) {
  const pieces = React.useMemo(() => {
    const n = count || 16;
    const w = spread || 240;
    return Array.from({ length: n }, (unused, i) => ({
      i: i,
      x: (Math.random() - 0.5) * w,
      rise: 70 + Math.random() * 90,
      rot: (Math.random() - 0.5) * 260,
      delay: Math.random() * 220,
      dur: 900 + Math.random() * 600,
      tint: CONFETTI_TINTS[i % CONFETTI_TINTS.length],
      w: 5 + Math.random() * 5,
      h: 7 + Math.random() * 6,
    }));
  }, [count, spread]);

  return (
    <span aria-hidden="true" style={{ position: 'absolute', left: '50%', top: '52%', width: 0, height: 0, pointerEvents: 'none' }}>
      {pieces.map((p) => (
        <span
          key={p.i}
          style={{
            position: 'absolute',
            width: p.w, height: p.h,
            borderRadius: 1.5,
            background: 'var(--mount-' + p.tint + ')',
            animation: 'iv-confetti ' + p.dur + 'ms var(--ease-standard) ' + p.delay + 'ms both',
            ['--cx']: p.x + 'px',
            ['--cy']: -p.rise + 'px',
            ['--cr']: p.rot + 'deg',
          }}
        />
      ))}
    </span>
  );
}

/* ---------- celebration ----------
   One card, centred over the desk, with a little paper thrown. Used for the
   three genuine firsts: a first invoice, a first payment, a month that beat
   every month before it. It dismisses itself, and clicking anywhere ends it
   early — a celebration you have to close is not a celebration. */
function Celebration({ title, body, icon, tint, onDone, ms }) {
  React.useEffect(() => {
    const t = setTimeout(onDone, ms || 3600);
    return () => clearTimeout(t);
  }, [onDone, ms]);

  return (
    <div
      onPointerDown={onDone}
      style={{ position: 'absolute', inset: 0, zIndex: 1400, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'auto', background: 'transparent' }}
    >
      <div style={{ position: 'relative' }}>
        <Confetti count={22} spread={300} />
        <div
          style={{
            position: 'relative', width: 'min(88vw, 372px)', padding: '22px 24px 24px',
            background: 'var(--surface-raised)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-sheet)',
            boxShadow: 'var(--highlight-soft), var(--shadow-float)',
            textAlign: 'center',
            animation: 'iv-celebrate var(--dur-slow) var(--ease-out-soft) both',
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 54, height: 54, marginBottom: 14, borderRadius: 'var(--radius-lg)', background: 'var(--paper-' + (tint || 'butter') + ')', color: 'var(--ink-' + (tint || 'butter') + ')', border: '1px solid rgb(var(--shadow-ink) / .10)', boxShadow: 'var(--highlight-soft)' }}>
            <Icon name={icon || 'party-popper'} size={26} />
          </span>
          <div style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>{title}</div>
          <div style={{ marginTop: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.6, color: 'var(--text-secondary)', textWrap: 'pretty' }}>{body}</div>
        </div>
      </div>
    </div>
  );
}

/* ---------- cha-ching ----------
   Three coins arc off the invoice and drop into a wallet at the corner of the
   desk. A second and a half, bottom right, over the dock — near where money
   already lives in this app, so it reads as the figure moving rather than as a
   notification appearing. */
function ChaChing({ amount, currency, onDone }) {
  React.useEffect(() => {
    const t = setTimeout(onDone, 1700);
    return () => clearTimeout(t);
  }, [onDone]);

  const coins = [0, 1, 2];
  return (
    <div aria-hidden="true" style={{ position: 'absolute', right: 34, bottom: 118, zIndex: 1350, pointerEvents: 'none' }}>
      <div style={{ position: 'relative', width: 132, height: 92 }}>
        {/* the shout, set in the display serif so it belongs to this product */}
        <span style={{ position: 'absolute', left: 0, top: 0, fontFamily: 'var(--font-serif)', fontSize: 21, letterSpacing: '-.01em', color: 'var(--ink-sage)', whiteSpace: 'nowrap', animation: 'iv-chaching-word 1.7s var(--ease-out-soft) both' }}>
          CHA-CHING!
        </span>
        {coins.map((i) => (
          <span
            key={i}
            style={{
              position: 'absolute', left: 14 + i * 9, top: 30,
              width: 20, height: 20, borderRadius: '50%',
              background: 'radial-gradient(circle at 34% 28%, #F6E3AE 0%, #E8C889 46%, #C99F52 100%)',
              boxShadow: 'inset 0 -1px 0 rgb(120 88 30 / .4), 0 1px 2px rgb(0 0 0 / .3)',
              animation: 'iv-coin 1.15s var(--ease-standard) ' + (i * 130) + 'ms both',
            }}
          />
        ))}
        {/* the wallet they land in */}
        <span style={{ position: 'absolute', right: 4, bottom: 0, width: 60, height: 40, borderRadius: 7, background: 'linear-gradient(180deg, #6E4B32 0%, #513524 100%)', boxShadow: 'var(--shadow-sm)' }}>
          <span style={{ position: 'absolute', left: 0, right: 0, top: 11, height: 5, background: 'rgb(0 0 0 / .34)', borderRadius: 3 }} />
          <span style={{ position: 'absolute', right: 9, bottom: 8, width: 16, height: 10, borderRadius: 2, background: '#E8C889' }} />
        </span>
        {amount ? (
          <span style={{ position: 'absolute', right: 2, bottom: 44, fontFamily: 'var(--font-sans)', fontSize: 13, fontWeight: 'var(--fw-semibold)', fontVariantNumeric: 'tabular-nums', color: 'var(--ink-sage)', animation: 'iv-chaching-word 1.7s var(--ease-out-soft) 120ms both' }}>
            +{currency || '$'}{Math.round(amount).toLocaleString('en-US')}
          </span>
        ) : null}
      </div>
    </div>
  );
}

/* ---------- the printer ----------
   Exporting a PDF is instant, which is why it is worth showing: a document
   leaving the building should feel like it left. A small printer sits at the
   corner of the desk, walks through four stages, and pushes a sheet out of its
   slot. It never blocks the window behind it, and the real export runs when
   the sheet is out. */
const PRINT_STAGES = ['Preparing document…', 'Formatting…', 'Adding numbers…', 'Feeding paper…'];

function Printer({ invoiceId, onDone }) {
  const [stage, setStage] = React.useState(0);
  const [out, setOut] = React.useState(false);

  React.useEffect(() => {
    /* four stages across 4.4s, then a beat with the sheet fully out */
    const per = 1100;
    const timers = PRINT_STAGES.map((unused, i) => setTimeout(() => setStage(i), i * per));
    const emerge = setTimeout(() => setOut(true), per * 3.1);
    const finish = setTimeout(onDone, per * 4 + 700);
    return () => { timers.forEach(clearTimeout); clearTimeout(emerge); clearTimeout(finish); };
  }, [onDone]);

  const done = stage >= PRINT_STAGES.length - 1 && out;
  return (
    <div style={{ position: 'absolute', right: 26, bottom: 112, zIndex: 1350, pointerEvents: 'none', animation: 'iv-toast-in var(--dur-base) var(--ease-out-soft) both' }}>
      <div style={{ width: 236, padding: 14, background: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', boxShadow: 'var(--highlight-soft), var(--shadow-float)' }}>
        {/* the machine */}
        <div style={{ position: 'relative', height: 96, marginBottom: 12 }}>
          {/* the sheet, rising out of the slot */}
          <span
            style={{
              position: 'absolute', left: '50%', marginLeft: -38, bottom: 44, width: 76, height: 96,
              background: 'var(--surface-paper)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '2px 2px 0 0',
              boxShadow: '0 -2px 6px rgb(var(--shadow-ink) / .12)',
              transform: 'translateY(' + (out ? '-42px' : '46px') + ')',
              transition: 'transform 1.5s var(--ease-out-soft)',
            }}
          >
            {/* printed lines appear as it emerges */}
            <span style={{ position: 'absolute', left: 8, top: 10, width: 34, height: 4, borderRadius: 1, background: 'var(--warm-300)' }} />
            <span style={{ position: 'absolute', left: 8, top: 20, width: 52, height: 3, borderRadius: 1, background: 'var(--warm-200)' }} />
            <span style={{ position: 'absolute', left: 8, top: 27, width: 44, height: 3, borderRadius: 1, background: 'var(--warm-200)' }} />
            <span style={{ position: 'absolute', left: 8, bottom: 12, width: 30, height: 5, borderRadius: 1, background: 'var(--mount-sage)', opacity: out ? 1 : 0, transition: 'opacity var(--dur-slow)' }} />
          </span>
          {/* the body, drawn over the sheet so paper comes from behind it */}
          <span style={{ position: 'absolute', left: '50%', marginLeft: -50, bottom: 6, width: 100, height: 46, borderRadius: '6px 6px 8px 8px', background: 'linear-gradient(180deg, var(--warm-200) 0%, var(--warm-300) 100%)', boxShadow: 'inset 0 1px 0 rgb(255 255 255 / .5), var(--shadow-sm)' }}>
            <span style={{ position: 'absolute', left: 12, top: -2, right: 12, height: 4, borderRadius: 2, background: 'var(--warm-500)', opacity: .5 }} />
            <span style={{ position: 'absolute', left: 12, bottom: 10, width: 7, height: 7, borderRadius: '50%', background: done ? 'var(--mount-sage)' : 'var(--mount-lavender)', animation: done ? 'none' : 'iv-pulse 1.1s ease-in-out infinite' }} />
            <span style={{ position: 'absolute', left: 26, bottom: 12, right: 12, height: 3, borderRadius: 2, background: 'rgb(var(--shadow-ink) / .16)' }} />
          </span>
        </div>
        <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: done ? 'var(--fw-semibold)' : 'var(--fw-regular)', color: done ? 'var(--text-title)' : 'var(--text-secondary)', textAlign: 'center', minHeight: 20 }}>
          {done ? invoiceId + ' is ready' : PRINT_STAGES[stage]}
        </div>
      </div>
    </div>
  );
}

/* ---------- the shredder ----------
   Deleting an invoice is destructive and irreversible, so it still asks — but
   it asks with the object in view rather than as a line of text. The sheet
   hangs over the shredder's mouth while you decide; Shred feeds it through and
   the strips fall out below. */
function Shredder({ invoice, onCancel, onShred }) {
  const [phase, setPhase] = React.useState('asking');

  const go = () => {
    setPhase('shredding');
    setTimeout(() => setPhase('done'), 1500);
    setTimeout(onShred, 2200);
  };

  React.useEffect(() => {
    const key = (e) => { if (e.key === 'Escape' && phase === 'asking') { e.preventDefault(); onCancel(); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [phase, onCancel]);

  const feeding = phase !== 'asking';
  const strips = [0, 1, 2, 3, 4, 5, 6];

  return (
    <React.Fragment>
      <div onPointerDown={phase === 'asking' ? onCancel : undefined} style={{ position: 'absolute', inset: 0, zIndex: 1300, background: 'var(--scrim, rgb(var(--shadow-ink) / .26))', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', animation: 'iv-fade var(--dur-fast) var(--ease-standard) both' }} />
      <div style={{ position: 'absolute', inset: 0, zIndex: 1301, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', padding: 32 }}>
        <div
          role="dialog"
          aria-modal="true"
          aria-label={'Throw away ' + invoice.id + '?'}
          style={{ width: 'min(92%, 392px)', padding: '24px 24px 20px', pointerEvents: 'auto', background: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sheet)', boxShadow: 'var(--highlight-soft), var(--shadow-float)', textAlign: 'center', animation: 'iv-sheet-in var(--dur-base) var(--ease-out-soft) both' }}
        >
          {/* the scene: sheet above, machine below, strips beneath */}
          <div style={{ position: 'relative', height: 168, marginBottom: 6 }}>
            <span
              style={{
                position: 'absolute', left: '50%', top: 4, marginLeft: -47, width: 94, height: 112,
                background: 'var(--surface-paper)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 3,
                boxShadow: 'var(--shadow-sm)',
                transformOrigin: '50% 100%',
                transform: feeding ? 'translateY(74px) scaleY(.06)' : 'rotate(-3deg)',
                opacity: feeding ? 0 : 1,
                transition: 'transform 1.3s var(--ease-standard), opacity 1.3s var(--ease-standard) .5s',
              }}
            >
              <span style={{ position: 'absolute', left: 10, top: 12, width: 40, height: 5, borderRadius: 1, background: 'var(--warm-400)' }} />
              <span style={{ position: 'absolute', left: 10, top: 26, width: 62, height: 3, borderRadius: 1, background: 'var(--warm-200)' }} />
              <span style={{ position: 'absolute', left: 10, top: 34, width: 54, height: 3, borderRadius: 1, background: 'var(--warm-200)' }} />
              <span style={{ position: 'absolute', left: 10, bottom: 12, fontFamily: 'var(--font-sans)', fontSize: 10, fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>{invoice.id}</span>
            </span>

            {/* the machine */}
            <span
              style={{
                position: 'absolute', left: '50%', top: 100, marginLeft: -68, width: 136, height: 40,
                borderRadius: '7px 7px 4px 4px',
                background: 'linear-gradient(180deg, var(--warm-300) 0%, var(--warm-400) 100%)',
                boxShadow: 'inset 0 1px 0 rgb(255 255 255 / .34), var(--shadow-md)',
                animation: phase === 'shredding' ? 'iv-shake 90ms linear 12' : 'none',
              }}
            >
              <span style={{ position: 'absolute', left: 16, top: 8, right: 16, height: 5, borderRadius: 3, background: 'var(--warm-900)', opacity: .74 }} />
              <span style={{ position: 'absolute', left: 16, bottom: 9, width: 8, height: 8, borderRadius: '50%', background: phase === 'shredding' ? 'var(--mount-coral)' : 'var(--warm-500)' }} />
              <span style={{ position: 'absolute', left: 30, bottom: 11, right: 16, height: 4, borderRadius: 2, background: 'rgb(var(--shadow-ink) / .2)' }} />
            </span>

            {/* strips, only once it is running */}
            {phase !== 'asking' ? strips.map((i) => (
              <span
                key={i}
                aria-hidden="true"
                style={{
                  position: 'absolute', left: '50%', top: 138,
                  marginLeft: -56 + i * 16,
                  width: 9, height: 26,
                  background: 'var(--surface-paper)',
                  border: '1px solid var(--border-hairline)',
                  animation: 'iv-strip 900ms var(--ease-standard) ' + (350 + i * 55) + 'ms both',
                }}
              />
            )) : null}
          </div>

          {phase === 'done' ? (
            <React.Fragment>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>Gone.</div>
              <div style={{ marginTop: 5, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>{invoice.id} has been shredded.</div>
            </React.Fragment>
          ) : phase === 'shredding' ? (
            <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-lg)', letterSpacing: '.14em', fontWeight: 'var(--fw-semibold)', color: 'var(--ink-coral)' }}>BRRRRRRRT</div>
          ) : (
            <React.Fragment>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>Throw it away?</div>
              <div style={{ marginTop: 5, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>
                {/* It does not go for good — it goes to the trash, and has
                    since this dialog was written. Saying otherwise made the
                    one recoverable delete in the product read as the one
                    irreversible one. */}
                {invoice.id} for {invoice.client} moves to the trash. Its time entries stay on the project.
              </div>
              <div style={{ display: 'flex', gap: 9, justifyContent: 'center', marginTop: 18 }}>
                <Button size="md" variant="secondary" onClick={onCancel}>Cancel</Button>
                <Button size="md" tone="danger" iconLeft="trash-2" onClick={go}>Delete</Button>
              </div>
            </React.Fragment>
          )}
        </div>
      </div>
    </React.Fragment>
  );
}

/* ---------- status stamps ----------
   A rubber stamp on the sheet, in the status vocabulary the rest of the app
   already uses: sage paid, warm grey draft, coral overdue. Ink sits at 82% so
   the ruled lines of the document show through, and the whole thing is a
   decoration on the preview — the exported document never carries it. */
const STAMPS = {
  paid: { word: 'PAID', tick: true, ink: 'var(--ink-sage)', edge: 'var(--mount-sage)', rot: -9 },
  draft: { word: 'DRAFT', tick: false, ink: 'var(--warm-600)', edge: 'var(--warm-400)', rot: -6 },
  overdue: { word: 'OVERDUE', tick: false, ink: 'var(--ink-coral)', edge: 'var(--mount-coral)', rot: -11 },
};

function StatusStamp({ status, note, fresh }) {
  const s = STAMPS[status];
  if (!s) return null;
  return (
    <span
      aria-hidden="true"
      data-stamp={status}
      style={{
        position: 'absolute', right: '11%', top: '30%', zIndex: 3,
        display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 2,
        padding: '9px 18px 7px',
        border: '3px solid ' + s.edge,
        borderRadius: 6,
        color: s.ink,
        opacity: .82,
        transform: 'rotate(' + s.rot + 'deg)',
        animation: fresh ? 'iv-stamp 620ms var(--ease-out-soft) both' : 'none',
        pointerEvents: 'none',
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'var(--font-sans)', fontSize: 25, fontWeight: 'var(--fw-bold)', letterSpacing: '.08em', lineHeight: 1 }}>
        {s.word}{s.tick ? <Icon name="check" size={21} /> : null}
      </span>
      {note ? <span style={{ fontFamily: 'var(--font-sans)', fontSize: 10, letterSpacing: '.14em', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)' }}>{note}</span> : null}
    </span>
  );
}

/* ---------- playful empty states ----------
   The design system's EmptyState with this product's voice. Kept here rather
   than inline in each screen so the tone stays consistent and a change of
   wording is one edit, not five. */
const EMPTY = {
  invoices: { icon: 'file-text', tint: 'sky', title: 'No invoices yet', body: 'Your desk is suspiciously clean.', action: 'Create your first invoice' },
  projects: { icon: 'folder', tint: 'peach', title: 'No projects yet', body: 'Nothing is on the drawing board.', action: 'Create your first project' },
  clients: { icon: 'building-2', tint: 'lavender', title: 'Nobody here yet', body: 'It is peaceful, though.', action: 'Add your first client' },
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
  Confetti: Confetti,
  Celebration: Celebration,
  ChaChing: ChaChing,
  Printer: Printer,
  Shredder: Shredder,
  StatusStamp: StatusStamp,
  PlayfulEmpty: PlayfulEmpty,
  EMPTY: EMPTY,
});
})();
