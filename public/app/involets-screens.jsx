/* Involets — The seven core screens, the shell they share, and Settings.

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
window.IV2FA = window.IV2FA || {};
/* A HOOK CANNOT BE ASKED FOR CONDITIONALLY.
 *
 * Settings called `window.IV2FA ? window.IV2FA.useGate() : { … }`, which made
 * the number of hooks that render used depend on whether a sibling module had
 * finished evaluating. Seventeen files load in parallel here, so that is a
 * question with two answers on the same component — and React counts hooks by
 * call order, not by name. One render with the object missing and the next
 * with it there, and every piece of state in Settings shifts along by one.
 *
 * It cannot simply be made unconditional either: admin.html and
 * extension.html load this file WITHOUT involets-2fa.jsx, so for them there
 * genuinely is no gate, and asking for a code they cannot produce would lock
 * the screen rather than protect it.
 *
 * So the namespace is pre-created like every other one, with a stand-in that
 * lets the act through — and calls the same single useState the real gate
 * does, so the hook order is identical whichever one answers. involets-2fa.jsx
 * fills this in place a moment later wherever it is loaded at all. */
if (!window.IV2FA.useGate) {
  window.IV2FA.useGate = function () {
    /* Not decoration. The real useGate holds one piece of state, and this has
       to spend the same slot or swapping them mid-life would shift it. */
    React.useState(null);
    return { request: (what, run) => run(), node: null };
  };
}
/* The 0×0 mount a DC uses to force this file to load. */
window.IVS.Loader = window.IVS.Loader || (() => null);


window.IVS = window.IVS || {};

/* Involets app — the design system's app kit, assembled into one module.
   Each source file is wrapped in an IIFE: the kit publishes its screens on
   window (Object.assign at the end of each file), and cross-file references
   resolve through the global scope at render time. */

/* ===== shell.jsx ===== */
(function(){
const IVS = window.IVS;
const { Sidebar, MobileNav, IconButton, Button, Toast, Avatar, Tooltip, Icon } = window.DaylineDesignSystem_8d2489;

/* The components' documented minimum widths, from readme.md. Layout decisions
   are derived from these, never from hand-picked viewport numbers. */
const MIN = {
  /* InvoiceRow measures itself and picks full/compact, so these two are for
     laying out around it, not for choosing its mode. Both include gaps,
     padding and the client cell's avatar + gap — omitting those is what made
     the earlier figures (682, 476, 484) wrong. */
  invoiceRow: 836,        /* 586 fixed + 84 gaps + 24 padding + 142 client */
  invoiceRowCompact: 540, /* 316 fixed + 40 gaps + 20 padding + 142 client */
  projectCard: 250,
  activityList: 260,
};

/* Viewport is the right basis for the sidebar rail — it is chrome, and its
   width does not depend on content. Everything inside the content column uses
   useFold() instead. */
function useViewport() {
  const [w, setW] = React.useState(typeof window === 'undefined' ? 1440 : window.innerWidth);
  React.useEffect(() => {
    const on = () => setW(window.innerWidth);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return { width: w, railed: w < 1024 };
}

/* Whether the desk is laid out as a phone: at or under PHONE_MAX (560px,
   involets-desktop.jsx), where every screen is full screen under the phone's
   own header. Screens use it to drop what that header already shows (their
   title, their back button) and to stack what a 341px column cannot hold
   side by side. */
const PHONE_QUERY = '(max-width: 560px)';
function usePhone() {
  const read = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(PHONE_QUERY).matches : false);
  const [on, setOn] = React.useState(read);
  React.useEffect(() => {
    const on2 = () => setOn(read());
    window.addEventListener('resize', on2);
    return () => window.removeEventListener('resize', on2);
  }, []);
  return on;
}

/* Measures a container and answers whether a given column share clears a
   component's minimum. This is the fix for deriving folds from viewport width:
   the binding constraint is the column the component actually lands in, which
   depends on the sidebar, gutters, max-width and the grid ratio — so measure it
   rather than guessing a breakpoint.

     const [ref, fits] = useFold();
     const twoCol = fits(MIN.invoiceRowCompact, 0.6, 26);

   Measures synchronously in useLayoutEffect, before paint, and reports
   `measured: false` until it has — because the unmeasured default has to be the
   SAFE one. Assuming "it fits" paints an oversized first frame that then snaps;
   assuming it does not paints a narrower layout that always fits. */
function useFold() {
  const ref = React.useRef(null);
  const [box, setBox] = React.useState({ w: 0, h: 0, measured: false });
  React.useLayoutEffect(() => {
    if (!ref.current) return;
    const read = () => {
      if (!ref.current) return;
      const r = ref.current.getBoundingClientRect();
      setBox({ w: r.width, h: r.height, measured: true });
    };
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(read);
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  /* share = this column's fraction of the grid, gap = the grid's gap in px.
     Unmeasured answers false: a folded column fits wherever an unfolded one does. */
  const fits = (min, share, gap) => (box.measured ? (box.w - (gap || 0)) * share >= min : false);
  return [ref, fits, box.w, box.h, box.measured];
}

/* The footer of the rail on every screen. It introduced the freelancer to
   themselves as "Mira Alvarez · Freelance · Berlin" — the sample's name, on
   an account that had its own. */
function AccountRow({ onSettings, compact }) {
  const biz = (window.IV && window.IV.business) || {};
  const who = biz.ownerName || biz.name || (window.IV_SESSION && (window.IV_SESSION.name || window.IV_SESSION.email)) || '';
  const where = [biz.email || (window.IV_SESSION && window.IV_SESSION.email) || ''].filter(Boolean).join(' · ');
  if (compact) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: '8px 0' }}>
        <Avatar name={who} size="sm" shape="circle" tint="lavender" />
      </div>
    );
  }
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 6px' }}>
      <Avatar name={who} size="sm" shape="circle" tint="lavender" />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{who}</span>
        <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-faint)' }}>{where}</span>
      </span>
      <Tooltip label="Settings">
        <IconButton icon="settings" label="Settings" variant="ghost" size="sm" onClick={onSettings} />
      </Tooltip>
    </div>
  );
}

function AppShell({ view, onView, timer, toast, onToastClose, children }) {
  const vp = useViewport();
  return (
    <div style={{ position: 'relative', display: 'flex', height: '100%', minHeight: 0, background: 'var(--bg-page)', overflow: 'hidden' }}>
      <Sidebar
        brand="Involets"
        items={window.IV.nav}
        activeId={view}
        onSelect={onView}
        collapsed={vp.railed}
        slot={vp.railed ? null : timer}
        footer={<AccountRow compact={vp.railed} onSettings={() => onView && onView('settings')} />}
        style={{ height: '100%' }}
      />
      <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* on the icon rail the timer has nowhere to live, so it takes the top */}
        {vp.railed && timer ? <div style={{ padding: '12px 20px 0' }}>{React.cloneElement(timer, { variant: 'bar', style: { borderRadius: 'var(--radius-md)', border: '1px solid var(--border-hairline)' } })}</div> : null}
        {children}
      </main>
      {toast ? <Toast tone={toast.tone} message={toast.message} actionLabel={toast.actionLabel} onDismiss={onToastClose} position="absolute" /> : null}
    </div>
  );
}

/* `titleAside` sits on the title's own line, beside it: what the whole screen
   is filtered by (the member picker in a team), as opposed to the actions,
   which act on it. On a phone, where the title is in the phone's header, it
   leads the actions row instead. */
function ScreenHeader({ eyebrow, title, titleAside, actions, primary, children, tight, above, onBack, backLabel, flows, style, keepBack }) {
  const phone = usePhone();
  if (phone) {
    /* The phone's header already names the screen and has Back: what is
       left is the eyebrow and the actions, in one row that wraps. */
    return (
      <header style={Object.assign({ padding: '14px var(--screen-gutter, 16px) 12px', background: 'transparent' }, style)}>
        {/* A back that the phone's header does not know about (the App
            Store's own pages) stays, as a link. */}
        {keepBack && onBack ? (
          <button type="button" onClick={onBack} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginBottom: 10, padding: 0, border: 'none', background: 'transparent', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <Icon name="chevron-left" size={16} />{backLabel || 'Back'}
          </button>
        ) : null}
        {keepBack && title ? <h1 style={{ margin: '0 0 8px', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>{title}</h1> : null}
        {above ? <div style={{ marginBottom: 10 }}>{above}</div> : null}
        {eyebrow ? <div style={{ marginBottom: 8, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>{eyebrow}</div> : null}
        {primary || actions || titleAside ? (
          <div data-phone-actions="" style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {titleAside}{primary}{actions}
          </div>
        ) : null}
        {children}
      </header>
    );
  }
  return (
    <header style={Object.assign(
      { padding: tight ? '22px var(--screen-gutter, 36px) 14px' : '26px var(--screen-gutter, 36px) 18px', borderBottom: '1px solid var(--border-hairline)' },
      flows
        ? { background: 'transparent', borderBottom: 'none' }
        /* Opaque, not glass. A sticky glass header works over the page it
           scrolls; inside a window manager the thing behind it is another
           window, and 72% paper let that window's own title and breadcrumb
           read straight through this one's. */
        /* A faint tint, not plain paper. --accent-wash is the brand's sky a
           whisker off white (app/skin.css), so the header reads as a separate
           surface from the screen below instead of one unbroken white field.
           It falls back to paper where the skin is not loaded. */
        : { background: 'var(--accent-wash, var(--surface-paper))' },
      /* Last, so a screen can trim one edge without restating the rest. The
         same escape hatch Card and Alert already take. */
      style
    )}>
      {above ? <div style={{ marginBottom: 10 }}>{above}</div> : null}
      <div style={{ display: 'flex', alignItems: 'flex-end', gap: 20, flexWrap: 'wrap', rowGap: 12 }}>
        {onBack ? (
          <span style={{ flex: '0 0 auto', marginBottom: 4 }}>
            <IconButton icon="chevron-left" label={backLabel || 'Back'} variant="secondary" size="md" onClick={onBack} />
          </span>
        ) : null}
        {/* a primary action belongs on the title's line, at its far right */}
        <div style={{ flex: primary ? '1 1 100%' : '1 1 260px', minWidth: 0, display: 'flex', alignItems: 'flex-end', gap: 16 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            {eyebrow ? <div style={{ marginBottom: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>{eyebrow}</div> : null}
            {titleAside ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', rowGap: 8 }}>
                <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-lg)', lineHeight: 'var(--lh-title-lg)', letterSpacing: 'var(--ls-title-lg)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>{title}</h1>
                {titleAside}
              </div>
            ) : (
              <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-lg)', lineHeight: 'var(--lh-title-lg)', letterSpacing: 'var(--ls-title-lg)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>{title}</h1>
            )}
          </div>
          {primary ? <span style={{ flex: '0 0 auto', marginBottom: 2 }}>{primary}</span> : null}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, flexWrap: 'wrap' }}>{actions}</div>
      </div>
      {children}
    </header>
  );
}

function Scroll({ children, width = 1080, pad = '24px var(--screen-gutter, 36px) 56px', header, float }) {
  return (
    <div style={{ position: 'relative', flex: 1, minHeight: 0, overflowY: 'auto' }}>
      {header}
      <div style={{ padding: pad }}>
        <div style={{ maxWidth: width, margin: '0 auto' }}>{children}</div>
      </div>
      {float}
    </div>
  );
}

function SectionHead({ title, action }) {
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 14 }}>
      <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>{title}</h2>
      <span style={{ flex: 1 }} />
      {action}
    </div>
  );
}

Object.assign(window, { AppShell, AccountRow, ScreenHeader, Scroll, SectionHead, useViewport, useFold, usePhone, MIN });
/* And into IVS directly: the design system publishes template screens
   under these same global names, so nothing may snapshot window.* later. */
Object.assign(window.IVS, { ScreenHeader, Scroll, usePhone });

})();

/* ===== dashboard.jsx ===== */
(function(){
const IVS = window.IVS;
const { Avatar, KpiCard, Money, Duration, Card, Button, Alert, ActivityList, ProjectCard, InvoiceRow, Link, Icon } = window.DaylineDesignSystem_8d2489;

/* ---------- the first run ----------
   A desk with nothing on it is not a dashboard full of zeroes. Until the
   three things that make this product work have each happened once — a
   project exists, time is tracked against it, an invoice bills it — the
   screen carries the sequence instead of the summary.

   Every step is DERIVED from the data rather than remembered, so the
   checklist can never disagree with what is actually on the desk, and it
   ticks itself off as the work happens. Exactly one step is ever offering a
   button: the next one. */

function StepChip({ n, done, current, size }) {
  const d = size || 28;
  return (
    <span style={{
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      width: d, height: d, flex: '0 0 auto', borderRadius: '50%',
      background: done ? 'var(--paper-sage)' : current ? 'var(--accent-surface)' : 'var(--surface-sunken)',
      border: '1px solid ' + (done ? 'var(--edge-sage)' : current ? 'var(--accent-edge)' : 'var(--border-hairline)'),
      boxShadow: current ? 'var(--highlight-soft), var(--shadow-xs)' : 'none',
      color: done ? 'var(--ink-sage)' : current ? 'var(--accent)' : 'var(--text-muted)',
      fontFamily: 'var(--font-sans)', fontSize: d > 24 ? 12 : 11,
      fontWeight: 'var(--fw-semibold)', fontVariantNumeric: 'tabular-nums',
    }}>
      {done ? <Icon name="check" size={d > 24 ? 14 : 12} /> : n}
    </span>
  );
}

/* The full checklist, for a desk with nothing on it at all. */
function SetupSteps({ steps, next }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {steps.map((s, n) => {
        const current = !!next && next.key === s.key;
        const last = n === steps.length - 1;
        return (
          <div key={s.key} style={{ display: 'grid', gridTemplateColumns: '28px minmax(0,1fr) auto', columnGap: 14, alignItems: 'start' }}>
            {/* the chip, and the spine that ties it to the next one */}
            <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', alignSelf: 'stretch' }}>
              <StepChip n={n + 1} done={s.done} current={current} />
              {last ? null : <span aria-hidden="true" style={{ flex: 1, width: 1, minHeight: 16, background: 'var(--border-hairline)' }} />}
            </span>
            <span style={{ display: 'block', paddingTop: 3, paddingBottom: last ? 0 : 22 }}>
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-semibold)', color: s.done ? 'var(--text-secondary)' : 'var(--text-title)' }}>{s.title}</span>
              <span style={{ display: 'block', marginTop: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 'var(--lh-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>{s.done ? s.doneBody : s.body}</span>
            </span>
            <span style={{ display: 'flex', alignItems: 'center', minHeight: 28 }}>
              {s.done ? (
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--ink-sage)' }}>Done</span>
              ) : current ? (
                <Button size="sm" onClick={s.onAction}>{s.label}</Button>
              ) : null}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/* The same three steps once the desk has something on it: one quiet row above
   the real dashboard, gone for good when the third is done. */
function SetupStrip({ steps, next, done }) {
  /* On a phone the three steps are a list, one a line, and the next
     action spans the card. */
  const phone = window.usePhone ? window.usePhone() : false;
  if (phone) {
    return (
      <Card padding="md" style={{ marginBottom: 18 }}>
        <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>Getting started · {done} of 3 done</span>
        <span style={{ display: 'flex', flexDirection: 'column', gap: 10, margin: '12px 0 14px' }}>
          {steps.map((s, n) => (
            <span key={s.key} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <StepChip n={n + 1} done={s.done} current={!!next && next.key === s.key} size={24} />
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: s.done ? 'var(--text-faint)' : 'var(--text-title)', textDecoration: s.done ? 'line-through' : 'none' }}>{s.title}</span>
            </span>
          ))}
        </span>
        {next ? <Button fullWidth onClick={next.onAction}>{next.label}</Button> : null}
      </Card>
    );
  }
  return (
    <Card padding="md" style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap', marginBottom: 22 }}>
      <span style={{ display: 'block' }}>
        <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>Getting started</span>
        <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-semibold)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-title)' }}>{done} of 3 done</span>
      </span>
      <span style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap', flex: 1, minWidth: 0 }}>
        {steps.map((s, n) => (
          <span key={s.key} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <StepChip n={n + 1} done={s.done} current={!!next && next.key === s.key} size={22} />
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: s.done ? 'var(--text-faint)' : 'var(--text-secondary)', textDecoration: s.done ? 'line-through' : 'none' }}>{s.title}</span>
          </span>
        ))}
      </span>
      {next ? <Button size="sm" onClick={next.onAction}>{next.label}</Button> : null}
    </Card>
  );
}

/* The greeting used to need its own space below it because a tinted band
   ended there. With the band gone it sits on the same paper as the page, and
   Scroll already brings 24px of its own — so the header's 18px was a second
   gap doing the first one's job twice. */
const GREETING_PAD = { paddingBottom: 4 };

function DashboardScreen({ timerMinutes, running, timerProject, onView, onOpenProject, onOpenInvoice, onNewProject, onStartTimer, onAddTime, avatar, avatarPhoto, onOpenInNewWindow, onProjectMenu, onArchiveProject, onToast }) {
  const IV = window.IV;
  const MIN = window.MIN;
  const [gridRef, fits, gridW] = window.useFold();
  /* Two columns only while the left one still clears InvoiceRow's compact
     floor — at vw 1100 a viewport-based rule left it 78px wide. */
  const twoCol = fits(MIN.invoiceRowCompact, 0.6, 26);
  const wideKpis = gridW === 0 || gridW >= 720;
  /* A ticking entry's stored minutes are stale, so the live clock stands in
     for them — adding both counted one sitting twice, and on an empty desk it
     invented time for a timer with nothing under it. */
  /* By the entry's DATE, like the caption under it and the week beside it.
     This read the day key, which a stored entry could carry long after the
     day it named: the card said 1h 56m over "nothing tracked yet", and
     This week said 0m beside it. */
  const isToday = IV.onToday;
  const ticking = running && IV.entries.some((e) => isToday(e) && e.running);
  const todayMinutes = IV.entries.filter(isToday).reduce((s, e) => s + (e.running && running ? timerMinutes : e.minutes), 0);
  const weekMinutes = IV.week.rows.reduce((s, r) => s + r.minutes.reduce((a, b) => a + b, 0), 0);
  /* Against last week up to the same day. The sample says "+3h" because
     its week is fixed; an account gets the real comparison, or none at all
     when there is no earlier week to compare with. */
  const weekTrend = (() => {
    const prev = IV.week.prevMinutes;
    if (prev == null || (!prev && !weekMinutes)) return undefined;
    const diff = weekMinutes - prev;
    if (!diff) return { direction: 'up', label: 'level with last week' };
    const h = Math.floor(Math.abs(diff) / 60);
    const m = Math.abs(diff) % 60;
    const said = (h ? h + 'h' : '') + (h && m ? ' ' : '') + (m || !h ? m + 'm' : '');
    return { direction: diff > 0 ? 'up' : 'down', label: (diff > 0 ? '+' : '−') + said };
  })();
  const unbilled = IV.projects.reduce((s, p) => s + IV.unbilledValue(p), 0);
  /* Overview leaves out an archived client's invoices, as the lists do */
  const liveInvs = IV.invoices.filter((i) => !(IV.invoiceArchived && IV.invoiceArchived(i)));
  const outstanding = liveInvs.filter((i) => i.status === 'sent' || i.status === 'overdue').reduce((s, i) => s + i.total, 0);
  const overdue = liveInvs.filter((i) => i.status === 'overdue');
  const needsAttention = liveInvs.filter((i) => i.status === 'overdue' || i.status === 'sent');
  const todayProjects = IV.entries
    .filter(isToday)
    .reduce((keys, e) => (keys.indexOf(e.project) === -1 ? keys.concat([e.project]) : keys), []).length;
  const todayCaption = todayProjects
    ? 'across ' + todayProjects + (todayProjects === 1 ? ' project' : ' projects')
    : 'nothing tracked yet';

  const firstName = String(IV.business.ownerName || IV.business.name || '').trim().split(' ')[0] || 'there';
  /* Read off IV.business rather than taken as a prop, the same way firstName
     is: the desk republishes the edited copy there on every change, so both
     follow the field as it is typed. */
  const occupation = String(IV.business.occupation || '').trim();
  const trackedAll = IV.entries.reduce((s, e) => s + (e.minutes || 0), 0);
  const hm = (m) => (m >= 60 ? Math.floor(m / 60) + 'h ' : '') + (m % 60) + 'm';

  /* IV.ACTIVITY IS A SEED ARRAY, AND THE BACKEND EMPTIES IT.

     Three hand-written days in data.9.js, and involets-backend.js sets
     IV.activity = [] the moment a real account is adopted, because there is
     no table behind it. The section is drawn only when it has rows, so
     Recent activity simply was not there for anybody signed in — the same
     shape of bug as Reports reading IV.revenue.

     Built from what the desk already knows instead: the time that was
     tracked, and what happened to the invoices. */
  const activity = (() => {
    /* Ten lines, counted across the days rather than per day. A day is cut
       short instead of dropped whole, so what you see is always the newest
       ten and never a day that half-happened. */
    const capped = (groups) => {
      let left = 10;
      const out = [];
      groups.forEach((g) => {
        if (left <= 0) return;
        const items = (g.items || []).slice(0, left);
        if (!items.length) return;
        left -= items.length;
        out.push(Object.assign({}, g, { items: items }));
      });
      return out;
    };
    if (IV.activity && IV.activity.length) return capped(IV.activity);

    const todayIso = IV.isoForDay ? IV.isoForDay('today') : '';
    const dayOf = (v) => {
      const raw = String(v || '');
      if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
      const d = new Date(raw);
      return isNaN(d.getTime()) ? '' : d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    };
    const shift = (n) => {
      const d = new Date(todayIso + 'T00:00:00');
      d.setDate(d.getDate() - n);
      return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    };
    const labelFor = (iso) => (iso === todayIso ? 'Today' : iso === shift(1) ? 'Yesterday' : (IV.shortDate ? IV.shortDate(iso) : iso));

    const bucket = {};
    const put = (iso, item) => {
      if (!iso) return;
      (bucket[iso] = bucket[iso] || []).push(item);
    };

    (IV.entries || []).forEach((e) => {
      const iso = dayOf(IV.entryIso ? IV.entryIso(e) : e.day);
      const project = IV.projectById ? IV.projectById(e.project) : null;
      const name = (project && project.name) || 'a project';
      put(iso, e.running
        ? { kind: 'timer', text: 'Tracking ' + (e.description || name), detail: name, time: e.start || '' }
        : { kind: 'time', text: 'Added ' + hm(e.minutes || 0) + ' to ' + name, detail: e.description || '', time: e.start || '' });
    });

    (IV.invoices || []).forEach((inv) => {
      const who = inv.client || '';
      const amount = IV.business.currency + Number(inv.total || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      if (inv.paidAt) put(dayOf(inv.paidAt), { kind: 'paid', text: inv.id + ' was paid', detail: who, amount: amount, time: '' });
      if (inv.status === 'draft') return;
      put(dayOf(inv.issued), {
        kind: inv.status === 'overdue' ? 'overdue' : 'invoice',
        text: inv.id + (inv.status === 'overdue' ? ' became overdue' : ' was sent'),
        detail: who, amount: amount, time: '',
      });
    });

    /* Newest first, and only the last fortnight: a feed that scrolls back
       through the whole account is not a recent anything. */
    const cutoff = shift(14);
    return capped(Object.keys(bucket)
      .filter((iso) => iso >= cutoff && iso <= todayIso)
      .sort((a, b) => (a < b ? 1 : -1))
      .map((iso) => ({
        label: labelFor(iso),
        items: bucket[iso].sort((a, b) => String(b.time || '').localeCompare(String(a.time || ''))),
      })));
  })();

  const has = { project: IV.projects.length > 0, time: IV.entries.length > 0, invoice: IV.invoices.length > 0 };
  const done = (has.project ? 1 : 0) + (has.time ? 1 : 0) + (has.invoice ? 1 : 0);
  /* One project is unambiguous, so the button starts it. More than one is a
     choice, and the timesheet is where choices are made. */
  const startTime = () => {
    if (IV.projects.length === 1 && onStartTimer) onStartTimer(IV.projects[0].id);
    else onView('time');
  };
  const steps = [
    { key: 'project', title: 'Create a project',
      body: 'A project carries its client, its rate, and the time you track against it.',
      doneBody: IV.projects.length + (IV.projects.length === 1 ? ' project' : ' projects') + ' on the desk',
      done: has.project, label: 'New project', onAction: onNewProject },
    { key: 'time', title: 'Track some time',
      body: 'Start the timer, or add time you already worked.',
      doneBody: hm(trackedAll) + ' tracked',
      done: has.time, label: IV.projects.length === 1 ? 'Start timer' : 'Add time', onAction: startTime },
    { key: 'invoice', title: 'Send an invoice',
      body: 'Bill part or all of a project, then send it as a PDF.',
      doneBody: IV.invoices.length + (IV.invoices.length === 1 ? ' invoice' : ' invoices') + ' made',
      done: has.invoice, label: 'New invoice', onAction: () => onView('create-invoice') },
  ];
  const next = steps.filter((s) => !s.done)[0];

  if (!done) {
    return (
      <React.Fragment>
        {/* Inside Scroll for the same reason as the greeting below: a header
            that is a sibling of the scroll area never moves. */}
        <IVS.Scroll
          header={
            <IVS.ScreenHeader
              flows
              style={GREETING_PAD}
              title={
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
                  <window.IVAV.UserAvatar round id={avatar} photo={avatarPhoto} size={38} />
                  Welcome, {firstName}
                </span>
              }
              actions={<Button size="sm" iconLeft="plus" onClick={onNewProject}>New project</Button>}
            />
          }
        >
          <div style={{ display: 'flex', justifyContent: 'center', padding: '14px 0 44px' }}>
            <div style={{ width: '100%', maxWidth: 560 }}>
              <span style={{ display: 'block', marginBottom: 12, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>Nothing here yet</span>
              <h1 style={{ margin: 0, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-display-sm)', lineHeight: 'var(--lh-display-sm)', letterSpacing: 'var(--ls-display-sm)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', textWrap: 'pretty' }}>
                Three steps to your first invoice
              </h1>
              <div style={{ marginTop: 26 }}>
                <Card padding="lg">
                  <SetupSteps steps={steps} next={next} />
                </Card>
              </div>
              <p style={{ margin: '20px 0 0 2px', fontFamily: 'var(--font-script)', fontSize: 'var(--fs-script-md)', lineHeight: 'var(--lh-script)', fontWeight: 'var(--fw-script)', color: 'var(--text-secondary)' }}>
                Start with one project. The rest hangs off it.
              </p>
            </div>
          </div>
        </IVS.Scroll>
      </React.Fragment>
    );
  }

  return (
    <React.Fragment>
      {/* Inside Scroll, not above it. A header that is a sibling of the scroll
          area never moves, and a greeting that follows you down a page is a
          toolbar pretending to be a welcome. Timesheet, Invoices, Projects,
          Clients and Reports already pass theirs in as `header`; this one was
          the odd screen out.

          No `actions`. Overview is where you look at the week, not where you
          start work: the timer widget adds time, the Unbilled card leads to an
          invoice, and Timesheet and Invoices each carry their own button for
          it. Two more up here only said the same thing a third time.

          No occupation line under the greeting either. You know what you do;
          the header is for the greeting and nothing else. It still belongs to
          the account and still prints on invoices — Settings → Profile. */}
      <IVS.Scroll
        header={
          <IVS.ScreenHeader
            flows
            style={GREETING_PAD}
            title={
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 12 }}>
                <window.IVAV.UserAvatar round id={avatar} photo={avatarPhoto} size={38} />
                Good afternoon, {firstName}
              </span>
            }
          />
        }
      >
        {overdue.length ? (
          <Alert
            tone="warning"
            title={overdue.length === 1 ? 'One invoice is overdue' : overdue.length + ' invoices are overdue'}
            actionLabel="Review"
            onAction={() => onView('invoices')}
            style={{ marginBottom: 20 }}
          >
            {overdue.map((i) => i.id).join(' and ')} passed the due date.
          </Alert>
        ) : null}
        {/* Drafts a recurring project made, waiting to be read and sent. */}
        {(() => {
          const drafts = IV.invoices.filter((i) => i.schedule && i.status === 'draft');
          if (!drafts.length) return null;
          return (
            <Alert
              tone="info"
              title={drafts.length === 1 ? 'A recurring invoice is ready to review' : drafts.length + ' recurring invoices are ready to review'}
              actionLabel="Review"
              onAction={() => (drafts.length === 1 && onOpenInvoice ? onOpenInvoice(drafts[0]) : onView('invoices'))}
              style={{ marginBottom: 20 }}
            >
              {drafts.slice(0, 3).map((i) => i.id + ' (' + (IV.invoicePeriod ? IV.invoicePeriod(i) : i.project) + ')').join(', ')}{drafts.length > 3 ? ' and ' + (drafts.length - 3) + ' more' : ''}. They're drafts, so nothing has gone to your clients.
            </Alert>
          );
        })()}

        {next ? <SetupStrip steps={steps} next={next} done={done} /> : null}

        <div style={{ display: 'grid', gridTemplateColumns: wideKpis ? 'repeat(4,minmax(0,1fr))' : 'repeat(2,minmax(0,1fr))', gap: 14, marginBottom: 26 }}>
          <KpiCard label="Today" icon="clock" value={<Duration minutes={todayMinutes} size="lg" />} caption={ticking ? 'timer still running' : todayCaption} />
          <KpiCard label="This week" icon="calendar-days" value={<Duration minutes={weekMinutes} size="lg" />} caption="Mon – Sun" trend={weekTrend} />
          <KpiCard label="Unbilled" tint="butter" interactive onClick={() => onView('create-invoice')} value={<Money amount={unbilled} size="lg" />} caption="ready to invoice" />
          <KpiCard label="Outstanding" tint={overdue.length ? 'coral' : undefined} interactive onClick={() => onView('invoices')} value={<Money amount={outstanding} size="lg" />} caption={overdue.length ? overdue.length + ' overdue' : 'awaiting payment'} />
        </div>

        {/* A section with nothing in it is not a section. Each one is present
            only while it has something to say, so the dashboard fills in as
            the work does rather than showing empty furniture. */}
        <div ref={gridRef} style={{ display: 'grid', gridTemplateColumns: twoCol && activity.length ? 'minmax(0,1.5fr) minmax(0,1fr)' : 'minmax(0,1fr)', gap: 26, alignItems: 'start' }}>
          <div>
            {needsAttention.length ? (
              <React.Fragment>
                <SectionHead title="Needs attention" action={<Link variant="standalone" iconRight="arrow-right" onClick={() => onView('invoices')}>All invoices</Link>} />
                <Card padding="none" style={{ overflow: 'hidden', marginBottom: 26 }}>
                  {needsAttention.map((i) => (
                    <InvoiceRow key={i.id} number={i.id} client={i.client} logo={(window.IV.clientById && window.IV.clientById(i.clientId) || {}).logo || undefined}
                  person={window.IVTEAM && window.IVTEAM.InvoicePersonFace ? window.IVTEAM.InvoicePersonFace({ invoice: i }) || undefined : undefined} project={window.IV.invoiceProjectLine ? window.IV.invoiceProjectLine(i) : i.project} status={i.status}
                      daysOverdue={i.daysOverdue} dueInDays={i.dueInDays} amount={i.total}
                      onOpen={() => onOpenInvoice(i)} />
                  ))}
                </Card>
              </React.Fragment>
            ) : null}

            {IV.projects.length ? (
              <React.Fragment>
                <SectionHead title="Recent projects" action={<Link variant="standalone" iconRight="arrow-right" onClick={() => onView('projects')}>All projects</Link>} />
                {/* minmax(0,1fr), not 1fr. A 1fr track has an implicit minimum
                    of auto, so it grows to fit its content rather than making
                    the content fit: a long project name widened the card, and
                    the folder tab — which is a percentage of that card — went
                    with it, straight past the boundary it is drawn inside. The
                    single-column case already said minmax(0,1fr); this one did
                    not, and two columns is where the names run out of room. */}
                <div style={{ display: 'grid', gridTemplateColumns: fits(MIN.projectCard, twoCol ? 0.3 : 0.5, 20) ? 'minmax(0,1fr) minmax(0,1fr)' : 'minmax(0,1fr)', gap: 20 }}>
                  {IV.projects.slice(0, 2).map((p) => (
                    <IVS.PinnableCard
                      key={p.id}
                      p={p}
                      running={running}
                      timerProject={timerProject}
                      onOpenProject={onOpenProject}
                      onOpenInNewWindow={onOpenInNewWindow}
                      onProjectMenu={onProjectMenu}
                      onArchive={onArchiveProject}
                      onToast={onToast}
                    />
                  ))}
                </div>
              </React.Fragment>
            ) : null}
          </div>

          {activity.length ? (
            <div>
              <SectionHead title="Recent activity" />
              <Card padding="sm" style={{ padding: '14px 8px' }}>
                <ActivityList data-activity="" groups={activity} onSelect={() => {}} />
              </Card>
            </div>
          ) : null}
        </div>
      </IVS.Scroll>
    </React.Fragment>
  );
}

Object.assign(window, { DashboardScreen });
/* And into IVS directly: the design system publishes template screens
   under these same global names, so nothing may snapshot window.* later. */
Object.assign(window.IVS, { DashboardScreen });

})();

/* ===== time.jsx ===== */
(function(){
const IVS = window.IVS;
const C = window.IVC;
const { Icon, IconButton, TimeEntryRow, DailyTimeSummary, WeeklyTimesheet, SegmentedControl, Button, Card, Modal, TimeEntryEditor, EmptyState, ConfirmDialog, Combobox, Tag, Duration, Money } = window.DaylineDesignSystem_8d2489;

/* The design system's row menus render inside the window, under a transformed
   ancestor at z-index auto — a stacking context they cannot beat and a
   containing block that keeps overflow:hidden clipping them. No restyling
   reaches them, so the row hides the kit's trigger and shows this one, which
   opens the desk's own menu layer outside every window. */
function DeskRowMenu({ label, items, onRowMenu, top, right, left }) {
  /* The row it sits in answers a right-click with the same menu: the button
     is the visible route, the right-click the quick one. */
  const here = React.useRef(null);
  const latest = React.useRef(null);
  latest.current = { label: label, items: items, onRowMenu: onRowMenu };
  React.useEffect(() => {
    const row = here.current && here.current.parentElement;
    if (!row) return undefined;
    const onCtx = (e) => {
      const l = latest.current;
      if (!l || !l.onRowMenu || e.defaultPrevented) return;
      e.preventDefault();
      l.onRowMenu({ x: e.clientX, y: e.clientY }, { label: l.label, items: l.items });
    };
    row.addEventListener('contextmenu', onCtx);
    return () => row.removeEventListener('contextmenu', onCtx);
  }, []);
  if (!onRowMenu) return null;
  const open = (x, y) => onRowMenu({ x: x, y: y }, { label: label, items: items });
  return (
    /* Centred, not pinned. top: 10 put the button 10px below the top of a row
       that is 65px tall, so it sat a third of the way up and read as
       misaligned against the figure beside it. A caller that passes `top`
       still gets exactly that, because some rows do want it at the corner. */
    <span style={{
      position: 'absolute',
      top: top === undefined ? '50%' : top,
      transform: top === undefined ? 'translateY(-50%)' : undefined,
      /* A caller that gives a `left` is placing this at the HEAD of the row,
         beside the timer button, rather than at the tail. */
      left: left,
      right: left === undefined ? (right === undefined ? 10 : right) : undefined,
      zIndex: 2,
    }} ref={here}>
      <IconButton
        icon="ellipsis"
        label={label + ' actions'}
        variant="ghost"
        size="sm"
        onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); open(r.left, r.bottom + 4); }}
      />
    </span>
  );
}

/* screens.jsx is a series of closed IIFEs, so the helper reaches the other
   screens the way every screen here does. */
Object.assign(window.IVS, { DeskRowMenu: DeskRowMenu });

/* A day's total, a project's total and a sitting's duration are one column
   and have to end on one line.
 *
 * A sitting's ends where the kit's row leaves it, now that the ⋯ has gone to
 * the head and the trailing cell holds nothing. These two are what the day
 * heading and the project band have to be inset by to meet it: the heading
 * sits outside the card, the band inside it, so the two numbers differ by the
 * card's own edge. Measured against the rendered row rather than derived --
 * read the right edge of a row's duration and of each of these, and the
 * difference is the number to put here. */
const DAY_TAIL = 15;
const BAND_TAIL = 14;

function TimeScreen({ timerMinutes, running, onToggleRunning, onResumeEntry, onNewProject, onToast, onConfirm, onRowMenu, onOpenSheet, onOpenProject }) {
  /* What the user wrote wins over what the entry shipped with. */

  const onStartTimer = () => onToggleRunning && onToggleRunning(true);
  /* On a phone: the week strip without its date line, and the day list as
     compact rows (see the phone branch in the day list below). */
  const phone = window.usePhone ? window.usePhone() : false;
  /* Nothing to track against is a different empty state from a quiet week. */
  const noProjects = window.IV.projects.length === 0;
  const IV = window.IV;
  /* In a team's space: one member's time or everybody's (IVTEAM.useMember,
     one choice for every screen). Everything below reads `ents`. */
  const T = window.IVTEAM;
  const who = T && T.useMember ? T.useMember() : { member: '' };
  const ents = T && T.memberScope ? IV.entries.filter(T.memberScope(who.member).entry) : IV.entries;
  const [range, setRange] = React.useState('Day');
  const [from, setFrom] = React.useState('2026-09-01');
  const [to, setTo] = React.useState('2026-09-07');
  const [filter, setFilter] = React.useState(null);
  const [pickedDay, setPickedDay] = React.useState('today');
  const [weekOff, setWeekOff] = React.useState(0);
  const [monthOff, setMonthOff] = React.useState(0);
  const isMonth = range === 'Month';
  /* The whole screen pivoted on a hard-coded 7 September 2026: the week
     strip, the month grid and which column was highlighted. On an account it
     pivots on the clock, and the relative keys come from the store rather
     than from a table of three dates written here. */
  const TODAY = (() => {
    const t = IV.isoForDay('today');
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(t));
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(2026, 8, 7);
  })();
  /* The store's one name for each date (IV.keyForIso). A table built here
     let the last of two names for the same day win, while every entry
     carried the first — see the note on keyForIso. */
  const KEY_FOR = new Proxy({}, { get: (t, iso) => IV.keyForIso(String(iso)) });
  const isoOf = (dt) => dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
  const monday = (() => { const x = new Date(TODAY); x.setDate(x.getDate() - ((x.getDay() + 6) % 7) + weekOff * 7); return x; })();
  const minsForKey = (k) => ents.filter((e) => e.day === k).reduce((a, e) => a + (e.running ? timerMinutes : e.minutes), 0);
  const weekDays = [];
  for (let n = 0; n < 7; n += 1) {
    const dt = new Date(monday); dt.setDate(monday.getDate() + n);
    const k = isoOf(dt);
    const key = KEY_FOR[k] || k;
    weekDays.push({ key: key, letter: ['M', 'T', 'W', 'T', 'F', 'S', 'S'][n], date: IV.shortDate(k), isToday: k === isoOf(TODAY), mins: minsForKey(key) });
  }
  const weekEnd = (() => { const x = new Date(monday); x.setDate(x.getDate() + 6); return x; })();
  const weekMins = weekDays.reduce((a, d) => a + d.mins, 0);

  /* the month as a calendar: whole weeks, so the grid is rectangular and the
     leading and trailing days of neighbouring months sit in place, greyed */
  const monthAnchor = new Date(TODAY.getFullYear(), TODAY.getMonth() + monthOff, 1);
  const monthCells = (() => {
    const first = new Date(monthAnchor);
    const lead = (first.getDay() + 6) % 7;                     /* Monday-first */
    const start = new Date(first); start.setDate(1 - lead);
    const cells = [];
    for (let n = 0; n < 42; n += 1) {
      const dt = new Date(start); dt.setDate(start.getDate() + n);
      const k = isoOf(dt);
      const key = KEY_FOR[k] || k;
      cells.push({
        key: key, iso: k, num: dt.getDate(),
        inMonth: dt.getMonth() === monthAnchor.getMonth(),
        isToday: k === isoOf(TODAY),
        mins: minsForKey(key),
      });
    }
    /* drop a trailing all-blank week rather than always drawing six */
    return cells.slice(0, cells.slice(35).some((c) => c.inMonth) ? 42 : 35);
  })();
  const monthMins = monthCells.filter((c) => c.inMonth).reduce((a, c) => a + c.mins, 0);
  const monthDaysWorked = monthCells.filter((c) => c.inMonth && c.mins).length;
  /* the busiest day sets the depth of the tint, so the grid reads as a map */
  const monthPeak = Math.max(1, ...monthCells.map((c) => c.mins));
  /* one row per project touched this week, one cell per day */
  const gridRows = (() => {
    const seen = [];
    weekDays.forEach((d) => ents.filter((e) => e.day === d.key).forEach((e) => { if (seen.indexOf(e.project) === -1) seen.push(e.project); }));
    return seen.map((id) => {
      const p = IV.projectById(id) || {};
      const mins = {};
      let total = 0;
      weekDays.forEach((d) => {
        const m = ents.filter((e) => e.day === d.key && e.project === id).reduce((a, e) => a + (e.running ? timerMinutes : e.minutes), 0);
        mins[d.key] = m; total += m;
      });
      return { id: id, name: p.name, client: p.client, tint: p.tint, mins: mins, total: total };
    });
  })();
  const pickedMeta = weekDays.filter((d) => d.key === pickedDay)[0] || weekDays[0];
  /* The day keys are friendly names; a form needs the real date. */
  const ISO_FOR = IV.isoForDay ? {
    today: IV.isoForDay('today'), yesterday: IV.isoForDay('yesterday'), friday: IV.isoForDay('friday'),
    thursday: IV.isoForDay('thursday'), wednesday: IV.isoForDay('wednesday'),
    tuesday: IV.isoForDay('tuesday'), lastfri: IV.isoForDay('lastfri'),
  } : { today: '2026-09-07' };

  /* Adding, starting and editing all open the desk's one timer editor — the
     screen only says which project and which day it should arrive holding.
     Adding a second sitting on a project is the common case. */
  const openNew = (pid, iso) => onOpenSheet && onOpenSheet({ mode: 'add', project: pid, date: iso || ISO_FOR.today });
  const openEdit = (e) => onOpenSheet && onOpenSheet({ mode: 'edit', entry: e });
  /* A week cell is a total, so it stands for one sitting or several. One opens
     for editing; several are ambiguous, so the cell adds to the day rather
     than guessing which sitting was meant. */
  const cellEntries = (pid, dayKey) => ents.filter((e) => e.project === pid && e.day === dayKey);
  const hm2 = (m) => (m >= 60 ? Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'm' : m + 'm');
  const editCell = (pid, dayKey, at) => {
    const hits = cellEntries(pid, dayKey);
    if (hits.length === 1) { openEdit(hits[0]); return; }
    if (!hits.length) { openNew(pid, IV.isoForDay(dayKey)); return; }
    const pr = IV.projectById(pid) || {};
    if (!onRowMenu) { openEdit(hits[0]); return; }
    onRowMenu(at, {
      label: pr.name,
      items: hits.map((e) => ({
        label: e.description || 'Untitled entry',
        hint: hm2(e.running ? timerMinutes : e.minutes),
        icon: 'pencil',
        onSelect: () => openEdit(e),
      })).concat([
        { divider: true },
        { label: 'Add another', icon: 'plus', onSelect: () => openNew(pid, IV.isoForDay(dayKey)) },
      ]),
    });
  };

  /* Each range answers "which days am I looking at" — the day list is the
     source, so Month and Custom are the same question with wider bounds. */
  const fmt = (iso) => {
    const d = new Date(iso + 'T00:00:00');
    return d.getDate() + ' ' + d.toLocaleString('en-GB', { month: 'long' });
  };
  const inRange = (d) => {
    if (range === 'Day') return d.key === pickedDay;
    if (range === 'Week') return true;
    if (range === 'Month') return monthCells.some((c) => c.inMonth && c.key === d.key);
    return d.iso ? (d.iso >= from && d.iso <= to) : true;
  };
  const rangeLabel = range === 'Day' ? (pickedMeta.isToday ? 'Today, ' : '') + pickedMeta.date
    /* Was the literal string 'Week of 1 September', whatever week you were
       looking at and whatever year it was. */
    : range === 'Week' ? 'Week of ' + IV.shortDate(isoOf(monday)) + ' – ' + IV.shortDate(isoOf(weekEnd))
    : range === 'Month' ? monthAnchor.toLocaleString('en-GB', { month: 'long', year: 'numeric' })
    : fmt(from) + ' to ' + fmt(to);
  const days = IV.days.filter(inRange);
  const shown = ents.filter((e) => !filter || e.project === filter).filter((e) => days.some((d) => d.key === e.day));
  const spanMins = shown.reduce((s2, e) => s2 + (e.running ? timerMinutes : e.minutes), 0);
  const spanBillable = shown.filter((e) => e.billable).reduce((s2, e) => s2 + (e.running ? timerMinutes : e.minutes), 0);
  const spanValue = shown.filter((e) => e.billable).reduce((s2, e) => {
    const p = IV.projectById(e.project);
    return s2 + (p && p.model === 'hourly' ? ((e.running ? timerMinutes : e.minutes) / 60) * p.rate : 0);
  }, 0);

  const head = (
      <IVS.ScreenHeader
        titleAside={T && T.MemberPicker ? <T.MemberPicker id="ts-member" width={190} /> : null}
        flows
        title="Timesheet"
        actions={
          <React.Fragment>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, padding: 2, borderRadius: 'var(--radius-md)', background: 'var(--surface-paper)', border: '1px solid var(--border-subtle)', boxShadow: 'var(--btn-depth-paper-sm)' }}>
              <IconButton icon="chevron-left" label={isMonth ? 'Previous month' : 'Previous week'} variant="ghost" size="sm" onClick={() => (isMonth ? setMonthOff(monthOff - 1) : setWeekOff(weekOff - 1))} />
              <span style={{ minWidth: 128, textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>
                {isMonth
                  ? (monthOff === 0 ? 'This month' : monthAnchor.toLocaleString('en-GB', { month: 'long', year: 'numeric' }))
                  : (weekOff === 0 ? 'This week' : IV.shortDate(isoOf(monday)) + ' – ' + (() => { const e = new Date(monday); e.setDate(e.getDate() + 6); return IV.shortDate(isoOf(e)); })())}
              </span>
              <IconButton icon="chevron-right" label={isMonth ? 'Next month' : 'Next week'} variant="ghost" size="sm" disabled={isMonth ? monthOff >= 0 : weekOff >= 0} onClick={() => (isMonth ? setMonthOff(monthOff + 1) : setWeekOff(weekOff + 1))} />
            </span>
            {weekOff !== 0 || monthOff !== 0 || pickedDay !== 'today' ? (
              <Button size="sm" variant="ghost" onClick={() => { setWeekOff(0); setMonthOff(0); setPickedDay('today'); }}>Return to today</Button>
            ) : null}
            <SegmentedControl size="sm" value={range} onChange={setRange} options={['Day', 'Week', 'Month']} />
          </React.Fragment>
        }
        primary={<Button size="sm" iconLeft="plus" onClick={() => openNew()}>Add time</Button>}
      >
        {/* Month: the calendar everyone already holds a month in, with the
            hours written into each square. Depth of tint tracks the busiest
            day, so the grid reads as a map of where the work fell. */}
        {isMonth ? (
          <div style={{ marginTop: 16, paddingBottom: 12, borderBottom: '1px solid var(--border-hairline)' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,minmax(0,1fr))', gap: 4, marginBottom: 5 }}>
              {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((l, n) => (
                <span key={n} style={{ textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 10, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-faint)' }}>{l}</span>
              ))}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,minmax(0,1fr))', gap: 4 }}>
              {monthCells.map((c) => {
                const on = c.key === pickedDay;
                const depth = c.mins ? 0.12 + 0.5 * (c.mins / monthPeak) : 0;
                return (
                  <button
                    key={c.iso}
                    type="button"
                    onClick={() => { setPickedDay(c.key); setRange('Day'); }}
                    title={c.num + ': ' + (c.mins ? Math.floor(c.mins / 60) + 'h ' + String(c.mins % 60).padStart(2, '0') + 'm' : 'nothing tracked')}
                    style={{
                      display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2,
                      minHeight: 48, padding: '5px 7px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid ' + (on ? 'var(--accent)' : c.isToday ? 'var(--border-strong)' : 'var(--border-hairline)'),
                      background: c.mins ? 'rgb(var(--accent-rgb, 79 92 178) / ' + depth.toFixed(2) + ')' : 'var(--surface-card)',
                      opacity: c.inMonth ? 1 : 0.34,
                      cursor: 'pointer', textAlign: 'left', transition: 'var(--t-tactile)',
                    }}
                  >
                    <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, fontVariantNumeric: 'tabular-nums', fontWeight: c.isToday ? 'var(--fw-semibold)' : 'var(--fw-regular)', color: c.isToday ? 'var(--text-title)' : 'var(--text-muted)' }}>{c.num}</span>
                    {c.mins ? (
                      <span className="iv-duration-lg" style={{ fontSize: 13, color: 'var(--text-title)' }}>
                        {Math.floor(c.mins / 60) + ':' + String(c.mins % 60).padStart(2, '0')}
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginTop: 10 }}>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                {monthDaysWorked} {monthDaysWorked === 1 ? 'day' : 'days'} worked
              </span>
              <span style={{ flex: 1 }} />
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 10, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>Month</span>
              <span className="iv-duration-lg" style={{ fontSize: 17, color: 'var(--text-title)' }}>
                {Math.floor(monthMins / 60) + ':' + String(monthMins % 60).padStart(2, '0')}
              </span>
            </div>
          </div>
        ) : (
        <div style={{ display: 'flex', alignItems: 'stretch', gap: 2, marginTop: 16, paddingBottom: 12, borderBottom: '1px solid var(--border-hairline)' }}>
          {weekDays.map((d) => {
            const on = d.key === pickedDay;
            return (
              <button
                key={d.key}
                type="button"
                onClick={() => { setPickedDay(d.key); setRange('Day'); }}
                style={{
                  flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
                  padding: '7px 2px 8px', border: 'none',
                  borderBottom: '2px solid ' + (on ? 'var(--accent)' : 'transparent'),
                  background: 'transparent', cursor: 'pointer',
                }}
              >
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: on ? 'var(--fw-semibold)' : 'var(--fw-regular)', color: on ? 'var(--accent)' : d.isToday ? 'var(--text-title)' : 'var(--text-muted)' }}>
                  {d.letter}
                </span>
                {/* the date says which Monday, which the letter alone cannot */}
                {phone ? null : (
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', color: on ? 'var(--accent)' : 'var(--text-muted)' }}>
                  {d.date}
                </span>
                )}
                <span className="iv-duration-lg" style={{ fontSize: phone ? 12 : 15, color: on ? 'var(--accent)' : d.mins ? 'var(--text-title)' : 'var(--text-faint)' }}>
                  {Math.floor(d.mins / 60) + ':' + String(d.mins % 60).padStart(2, '0')}
                </span>
              </button>
            );
          })}
          {phone ? null : <span style={{ width: 1, background: 'var(--border-hairline)', margin: '0 8px' }} />}
          {phone ? null : <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'center', minWidth: 84 }}>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>Week</span>
            <span className="iv-duration-lg" style={{ fontSize: 17, color: 'var(--text-title)' }}>
              {Math.floor(weekMins / 60) + ':' + String(weekMins % 60).padStart(2, '0')}
            </span>
          </span>}
        </div>
        )}
        {phone && !isMonth ? (
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 8 }}>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>This week</span>
            <span className="iv-duration-lg" style={{ fontSize: 17, color: 'var(--text-title)' }}>{Math.floor(weekMins / 60) + ':' + String(weekMins % 60).padStart(2, '0')}</span>
          </div>
        ) : null}

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
          <span style={{ width: phone ? '100%' : 260 }}>
            <C.PickerField
              id="tm-project"
              size="sm"
              searchable
              value={filter || '__all'}
              onChange={(v) => setFilter(v === '__all' ? null : v)}
              options={[{ value: '__all', label: 'All projects', meta: String(IV.projects.length) }].concat(IV.projectOptions)}
            />
          </span>
          {filter ? (
            <Button size="sm" variant="ghost" iconLeft="x" onClick={() => setFilter(null)}>Clear</Button>
          ) : null}
          <span style={{ flex: 1 }} />
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
            {shown.length} {shown.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>
      </IVS.ScreenHeader>
  );

  return (
    <React.Fragment>

      <IVS.Scroll width={980} header={head}>
        {range === 'Month' ? (
          <Card padding="md" style={{ marginBottom: 30 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 22, flexWrap: 'wrap' }}>
              {[['Tracked', <Duration key="d" minutes={spanMins} size="lg" />], ['Billable', <Duration key="b" minutes={spanBillable} size="lg" />], ['Value', <Money key="v" amount={spanValue} size="md" />]].map(([k, v]) => (
                <span key={k} style={{ minWidth: 118 }}>
                  <span style={{ display: 'block', marginBottom: 3, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>{k}</span>
                  {v}
                </span>
              ))}
              <span style={{ flex: 1 }} />
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{shown.length} {shown.length === 1 ? 'entry' : 'entries'} · {rangeLabel}</span>
            </div>
          </Card>
        ) : null}
        {/* `range === 'Week' && gridRows.length` meant a week you had not
            tracked against drew no table, no message, nothing — the tab looked
            broken rather than empty, which is the one reading a person cannot
            act on. The grid is drawn whenever the week is being shown, and an
            empty one says so. */}
        {range === 'Week' && !gridRows.length ? (
          <EmptyState
            icon="calendar"
            tint="lavender"
            title={weekOff === 0 ? 'Nothing tracked this week' : 'Nothing tracked that week'}
            description="Add the time you already worked, or move to another week with the arrows above."
            action={<Button size="sm" iconLeft="plus" onClick={() => onOpenSheet && onOpenSheet({ mode: 'add', day: pickedDay })}>Add time</Button>}
          />
        ) : null}
        {range === 'Week' && gridRows.length ? (
          <Card padding="none" style={{ overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', minWidth: 620, borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', padding: '12px 16px', fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-faint)' }}>Project</th>
                    {weekDays.map((d) => (
                      <th key={d.key} style={{ padding: '12px 6px', textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 11, fontWeight: 'var(--fw-semibold)', color: d.isToday ? 'var(--accent)' : 'var(--text-faint)' }}>
                        <span style={{ display: 'block' }}>{d.letter}</span>
                        <span style={{ display: 'block', fontWeight: 'var(--fw-regular)', color: 'var(--text-faint)' }}>{d.date.split(' ')[0]}</span>
                      </th>
                    ))}
                    <th style={{ padding: '12px 16px', textAlign: 'right', fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-faint)' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {gridRows.map((r) => (
                    <tr key={r.id} style={{ borderTop: '1px solid var(--border-hairline)' }}>
                      <td style={{ padding: '11px 16px', minWidth: 190 }}>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                          <span style={{ width: 14, height: 11, flex: '0 0 auto', borderRadius: 2, background: 'var(--mount-' + (r.tint || 'sky') + ')' }} />
                          <span style={{ minWidth: 0 }}>
                            <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.name}</span>
                            <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{r.client}</span>
                          </span>
                        </span>
                      </td>
                      {weekDays.map((d) => {
                        const n = cellEntries(r.id, d.key).length;
                        return (
                        <td key={d.key} style={{ padding: '8px 5px', textAlign: 'center', background: d.isToday ? 'var(--accent-surface)' : 'transparent' }}>
                          <button
                            type="button"
                            onClick={(ev) => { const b = ev.currentTarget.getBoundingClientRect(); editCell(r.id, d.key, { x: b.left, y: b.bottom + 4 }); }}
                            title={n > 1
                              ? n + ' entries on ' + r.name + '. Pick one to edit'
                              : n ? 'Edit this time' : 'Add time on ' + r.name}
                            style={{
                              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                              minWidth: 52, height: 32, padding: '0 6px',
                              borderRadius: 'var(--radius-input)',
                              border: '1px solid ' + (n ? 'var(--border-subtle)' : 'var(--border-hairline)'),
                              background: n ? 'var(--surface-paper)' : 'transparent',
                              boxShadow: n ? 'var(--shadow-inset-hairline)' : 'none',
                              fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontVariantNumeric: 'tabular-nums',
                              color: n ? 'var(--text-title)' : 'var(--text-faint)',
                              cursor: 'pointer', transition: 'var(--t-tactile)',
                            }}
                          >
                            {n ? Math.floor(r.mins[d.key] / 60) + ':' + String(r.mins[d.key] % 60).padStart(2, '0') : '0:00'}
                          </button>
                        </td>
                        );
                      })}
                      <td style={{ padding: '11px 16px', textAlign: 'right' }}>
                        <span className="iv-duration-lg" style={{ fontSize: 15 }}>{Math.floor(r.total / 60) + ':' + String(r.total % 60).padStart(2, '0')}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr style={{ borderTop: '1px solid var(--border-subtle)' }}>
                    <td style={{ padding: '11px 16px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{gridRows.length} {gridRows.length === 1 ? 'project' : 'projects'}</td>
                    {weekDays.map((d) => (
                      <td key={d.key} style={{ padding: '11px 5px', textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontVariantNumeric: 'tabular-nums', fontWeight: 'var(--fw-medium)', color: d.mins ? 'var(--text-title)' : 'var(--text-faint)' }}>
                        {Math.floor(d.mins / 60) + ':' + String(d.mins % 60).padStart(2, '0')}
                      </td>
                    ))}
                    <td style={{ padding: '11px 16px', textAlign: 'right' }}>
                      <span className="iv-duration-lg" style={{ fontSize: 17, color: 'var(--text-title)' }}>{Math.floor(weekMins / 60) + ':' + String(weekMins % 60).padStart(2, '0')}</span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '12px 16px', borderTop: '1px solid var(--border-hairline)', background: 'var(--surface-sunken)' }}>
              <Button size="sm" variant="secondary" iconLeft="plus" onClick={openNew}>Add a row</Button>
              <span style={{ flex: 1 }} />
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Every figure is the time already tracked that day.</span>
            </div>
          </Card>
        ) : shown.length === 0 ? (
          ents.length === 0 && IV.entries.length && who.member && T.MemberEmpty ? (
            <T.MemberEmpty what="time" icon="timer" />
          ) : ents.length === 0 ? (
            <window.IVDELIGHT.PlayfulEmpty kind={noProjects ? 'timeFirst' : 'time'} onAction={noProjects ? onNewProject : onStartTimer} />
          ) : filter ? (
            <EmptyState icon="timer" tint="lavender" title="Nothing tracked for that project" description="Clear the filter, or add the time you already worked." action={<Button variant="secondary" onClick={() => setFilter(null)}>Clear filter</Button>} />
          ) : (
            /* No filter is set, so there is nothing to clear — the day is
               simply empty. Offering "Clear filter" here was a button that
               could not do anything: it read as broken, when the honest answer
               is that nothing was tracked and the way forward is to add some. */
            <EmptyState
              icon="timer"
              tint="lavender"
              title="Nothing tracked that day"
              description="Add time you already worked, or pick another day above."
              action={<Button variant="secondary" iconLeft="plus" onClick={openNew}>Add time</Button>}
            />
          )
        ) : (
          days.map((d, di) => {
            const rows = shown.filter((e) => e.day === d.key);
            if (!rows.length) return null;
            const mins = rows.reduce((s, e) => s + (e.running ? timerMinutes : e.minutes), 0);
            const billableMins = rows.filter((e) => e.billable).reduce((s, e) => s + (e.running ? timerMinutes : e.minutes), 0);
            const value = rows.filter((e) => e.billable).reduce((s, e) => {
              const p = IV.projectById(e.project);
              return s + (p && p.model === 'hourly' ? ((e.running ? timerMinutes : e.minutes) / 60) * p.rate : 0);
            }, 0);
            if (phone) {
              /* The phone's day: its name and total, then a card per project
                 with a compact row per entry: play, what it was (two lines
                 at most) with its value, the time, and the menu. */
              const groups = [];
              rows.forEach((e) => { let g = groups.filter((x) => x.pid === e.project)[0]; if (!g) { g = { pid: e.project, items: [] }; groups.push(g); } g.items.push(e); });
              return (
                <section key={d.key} data-day-list="" style={{ marginBottom: 22 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, margin: (di ? 26 : 4) + 'px 2px 10px' }}>
                    <span style={{ fontFamily: 'var(--font-serif)', fontSize: 20, fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{d.label}</span>
                    {d.date ? <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{d.date}</span> : null}
                    <span style={{ flex: 1 }} />
                    <Duration minutes={mins} size="lg" />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    {groups.map((g) => {
                      const p = IV.projectById(g.pid) || { name: 'No project', client: '', tint: 'sky', model: 'hourly', rate: 0 };
                      const gm = g.items.reduce((a2, e) => a2 + (e.running ? timerMinutes : e.minutes), 0);
                      return (
                        <Card key={d.key + '-' + g.pid} padding="none" style={{ overflow: 'hidden' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', background: 'var(--paper-' + (p.tint || 'sky') + ')' }}>
                            <button type="button" onClick={() => onOpenProject && p.id && onOpenProject(p)} style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8, padding: 0, border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer' }}>
                              <Icon name="folder" size={16} color={'var(--ink-' + (p.tint || 'sky') + ')'} />
                              <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: 'var(--font-sans)', fontSize: 15, fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{p.name}{p.client ? <span style={{ fontWeight: 'var(--fw-regular)', color: 'var(--text-secondary)' }}>{' · ' + p.client}</span> : null}</span>
                            </button>
                            <Duration minutes={gm} />
                          </div>
                          {g.items.map((e) => {
                            const m = e.running ? timerMinutes : e.minutes;
                            const val = p.model === 'hourly' && e.billable ? (m / 60) * p.rate : 0;
                            const live = e.running && running;
                            const menu = (x, y) => onRowMenu && onRowMenu({ x: x, y: y }, {
                              label: e.description || 'Untitled entry',
                              items: [
                                { label: 'Edit entry', icon: 'pencil', onSelect: () => openEdit(e) },
                                { label: e.billable ? 'Mark non-billable' : 'Mark billable', icon: e.billable ? 'circle-slash' : 'circle-dollar-sign', onSelect: () => { IV.updateEntry(e.id, { billable: !e.billable }); onToast({ tone: 'neutral', message: e.billable ? 'Marked non-billable' : 'Marked billable' }); } },
                                { divider: true },
                                { label: 'Delete', icon: 'trash-2', danger: true, onSelect: () => onConfirm({
                                  title: 'Delete this time entry?',
                                  description: Math.floor(e.minutes / 60) + 'h ' + (e.minutes % 60) + 'm on ' + p.name + '. This can\u2019t be undone.',
                                  confirmLabel: 'Delete', cancelLabel: 'Keep it',
                                  onConfirm: () => { IV.deleteEntry(e.id); onToast({ tone: 'neutral', message: 'Time entry deleted' }); },
                                }) },
                              ],
                            });
                            return (
                              <div key={e.id} data-entry-row="" style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 6px 6px 4px' }}>
                                <IconButton icon={live ? 'square' : 'play'} label={live ? 'Stop the timer' : 'Resume this entry'} variant="ghost" size="sm"
                                  onClick={() => (live ? onToggleRunning && onToggleRunning() : onResumeEntry && onResumeEntry(e))} />
                                <button type="button" onClick={() => openEdit(e)} style={{ flex: 1, minWidth: 0, padding: '4px 0', border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer' }}>
                                  <span style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', fontFamily: 'var(--font-sans)', fontSize: 14, color: e.description ? 'var(--text-title)' : 'var(--text-muted)' }}>
                                    {window.IVDB && window.IVDB.team && e.by && window.IVTEAM && window.IVTEAM.AuthorFace ? <span style={{ display: 'inline-flex', verticalAlign: 'middle', marginRight: 6 }}><window.IVTEAM.AuthorFace by={e.by} size={16} /></span> : null}
                                    {e.description || 'No description'}
                                  </span>
                                  <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 12, color: 'var(--text-muted)' }}>
                                    {e.billable ? (val ? null : 'Billable') : 'Non-billable'}{val ? <Money amount={val} size="sm" /> : null}{e.billed ? ' · billed' : ''}
                                  </span>
                                </button>
                                <Duration minutes={m} style={{ flex: '0 0 auto' }} />
                                <IconButton icon="ellipsis" label={'Actions for ' + (e.description || 'this entry')} variant="ghost" size="sm"
                                  onClick={(ev) => { const r = ev.currentTarget.getBoundingClientRect(); menu(r.left, r.bottom + 4); }} />
                              </div>
                            );
                          })}
                        </Card>
                      );
                    })}
                  </div>
                </section>
              );
            }
            return (
              <section key={d.key} data-day-list="" style={{ marginBottom: 26 }}>
                {/* the first heading tucks under the filter bar; every later one
                    needs more air above it than below, or it reads as the cap of
                    the day before rather than the start of its own */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '0 ' + DAY_TAIL + 'px 0 12px', marginTop: di ? 56 : -20, marginBottom: 30 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-duration-lg)', lineHeight: 1.2, fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{d.label}</span>
                    {d.date ? <span style={{ marginLeft: 8, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{d.date}</span> : null}
                    <span style={{ marginLeft: 8, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-faint)' }}>{rows.length} {rows.length === 1 ? 'entry' : 'entries'}</span>
                  </div>
                  {mins - billableMins > 0 ? (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flex: '0 0 auto', paddingRight: 20, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                      <Icon name="circle-slash" size={12} />
                      <Duration minutes={mins - billableMins} tone="muted" /> non-billable
                    </span>
                  ) : null}
                  {value ? <span style={{ flex: '0 0 auto', width: 88, textAlign: 'right' }}><Money amount={value} size="sm" /></span> : null}
                  <Duration minutes={mins} size="lg" style={{ flex: '0 0 auto', width: 92, textAlign: 'right' }} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 30 }}>
                  {(() => {
                    const groups = [];
                    rows.forEach((e) => {
                      let g = groups.filter((x) => x.pid === e.project)[0];
                      if (!g) { g = { pid: e.project, items: [] }; groups.push(g); }
                      g.items.push(e);
                    });
                    return groups.map((g, gi) => {
                      const p = IV.projectById(g.pid);
                      const gm = g.items.reduce((a, e) => a + (e.running ? timerMinutes : e.minutes), 0);
                      const gv = g.items.filter((e) => e.billable).reduce((a, e) => (
                        a + (p.model === 'hourly' ? ((e.running ? timerMinutes : e.minutes) / 60) * p.rate : 0)
                      ), 0);
                      return (
                        <Card key={d.key + '-' + g.pid} padding="none" style={{ overflow: 'visible' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '9px ' + BAND_TAIL + 'px 9px 12px', background: 'var(--paper-' + (p.tint || 'sky') + ')', borderBottom: '1px solid var(--edge-' + (p.tint || 'sky') + ')', borderTopLeftRadius: 'var(--radius-card)', borderTopRightRadius: 'var(--radius-card)' }}>
                            <span style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                              <button
                                type="button"
                                onClick={() => onOpenProject && onOpenProject(p)}
                                title={'Open ' + p.name}
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0, padding: 0, border: 'none', background: 'transparent', color: 'inherit', cursor: onOpenProject ? 'pointer' : 'default', textAlign: 'left' }}
                              >
                                <Icon name="folder" size={16} color={'var(--ink-' + (p.tint || 'sky') + ')'} />
                                <span style={{ fontFamily: 'var(--font-serif)', fontSize: 18, fontWeight: 'var(--fw-medium)', letterSpacing: '-0.012em', color: 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', textDecoration: 'none' }}>{p.name}</span>
                              </button>
                              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.client}</span>
                              {g.items.length > 1 ? (
                                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-secondary)' }}>
                                  {g.items.length} entries
                                </span>
                              ) : null}
                              {/* Next to the folder it adds to, rather than at the
                                  far end of the band. It held a 76px slot out
                                  there, which is exactly what kept this project's
                                  total 70px short of the durations in the rows
                                  below it -- three figures in one column, ending
                                  on three different lines. */}
                              <IconButton icon="plus" label={'Add another entry on ' + p.name} variant="ghost" size="sm" onClick={() => openNew(g.pid, ISO_FOR[d.key] || d.key)} />
                            </span>
                            {gv ? (
                              <span style={{ flex: '0 0 auto', width: 88, textAlign: 'right' }}>
                                <Money amount={gv} size="sm" />
                              </span>
                            ) : null}
                            <Duration minutes={gm} size="lg" style={{ flex: '0 0 auto', width: 92, textAlign: 'right' }} />
                          </div>

                          {g.items.map((e, ei) => {
                            const m = e.running ? timerMinutes : e.minutes;
                            const last = ei === g.items.length - 1;
                            const entryMenu = (x, y) => onRowMenu && onRowMenu({ x: x, y: y }, {
                              label: e.description || 'Untitled entry',
                              items: [
                                /* No Resume here any more: the play button is back
                                   on the row, at the head, beside this menu. */
                                { label: 'Edit entry', icon: 'pencil', onSelect: () => openEdit(e) },
                                { label: e.billable ? 'Mark non-billable' : 'Mark billable', icon: e.billable ? 'circle-slash' : 'circle-dollar-sign', onSelect: () => { IV.updateEntry(e.id, { billable: !e.billable }); onToast({ tone: 'neutral', message: e.billable ? 'Marked non-billable' : 'Marked billable' }); } },
                                { divider: true },
                                { label: 'Delete', icon: 'trash-2', danger: true, onSelect: () => onConfirm({
                                  title: 'Delete this time entry?',
                                  description: Math.floor(e.minutes / 60) + 'h ' + (e.minutes % 60) + 'm on ' + p.name + '. This can\u2019t be undone.',
                                  confirmLabel: 'Delete',
                                  cancelLabel: 'Keep it',
                                  onConfirm: () => { IV.deleteEntry(e.id); onToast({ tone: 'neutral', message: 'Time entry deleted' }); },
                                }) },
                              ],
                            });
                            return (
                              <div
                                key={e.id}
                                data-entry-row=""
                                /* the hover fill is the row's own, so the last
                                   row has to carry the card's bottom corners
                                   or it paints over them */
                                style={last
                                  ? { position: 'relative', overflow: 'hidden', borderBottomLeftRadius: 'var(--radius-card)', borderBottomRightRadius: 'var(--radius-card)' }
                                  : { position: 'relative' }}
                                onContextMenu={(ev) => { ev.preventDefault(); entryMenu(ev.clientX, ev.clientY); }}
                              >
                                <div style={{ position: 'relative' }}>
                                {/* The head of the row, the same as a project's:
                                    the project's colour, then the timer, then the
                                    menu. Starting a sitting again and changing it
                                    are one pair of controls and they belong
                                    together -- which is also why the menu below no
                                    longer carries Resume. */}
                                <span style={{ position: 'absolute', left: 23, top: '50%', transform: 'translateY(-50%)', zIndex: 2 }}>
                                  <IconButton
                                    icon={e.running && running ? 'square' : 'play'}
                                    label={e.running && running ? 'Stop the timer' : 'Resume this entry'}
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => (e.running && running ? onToggleRunning && onToggleRunning() : onResumeEntry && onResumeEntry(e))}
                                  />
                                </span>
                                <span style={{ display: 'block', minWidth: 0 }}>
                                <TimeEntryRow
                                  running={e.running && running}
                                  /* in a team's space, whose time it is */
                                  description={window.IVDB && window.IVDB.team && e.by && window.IVTEAM && window.IVTEAM.AuthorFace
                                    ? <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0 }}><window.IVTEAM.AuthorFace by={e.by} size={18} /><span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>{e.description}</span></span>
                                    : e.description}
                                  tint={p.tint}
                                  minutes={m}
                                  value={p.model === 'hourly' && e.billable ? (m / 60) * p.rate : undefined}
                                                                    billable={e.billable}
                                  billed={e.billed}
                                  style={last ? { borderBottom: 'none' } : undefined}
                                  /* Nothing in the kit's trailing cell, in either
                                     state: this row draws its own timer button at
                                     the head, and a second one in the cell would
                                     both duplicate it and hold the figures back
                                     from the right edge. */
                                />
                                {/* The note hangs under its entry, indented to the
                                    description's own left edge (12 padding + 3 rule
                                    + 14 gap) so it reads as part of that row rather
                                    than a line of its own. */}
                                </span>
                                {/* Beside the timer button rather than at the far
                                    end. With it out of the trailing cell that cell
                                    holds nothing, which is what carries the money
                                    and the duration out to the right edge. */}
                                <span style={{ position: 'absolute', left: 52, top: '50%', transform: 'translateY(-50%)', zIndex: 2 }}>
                                  <IconButton
                                    icon="ellipsis"
                                    label={'Actions for ' + (e.description || 'this entry')}
                                    variant="ghost"
                                    size="sm"
                                    onClick={(ev) => { const r = ev.currentTarget.getBoundingClientRect(); entryMenu(r.left, r.bottom + 4); }}
                                  />
                                </span>
                                </div>
                                
                              </div>
                            );
                          })}
                        </Card>
                      );
                    });
                  })()}
                </div>
              </section>
            );
          })
        )}
      </IVS.Scroll>


    </React.Fragment>
  );
}

Object.assign(window, { TimeScreen });
/* And into IVS directly: the design system publishes template screens
   under these same global names, so nothing may snapshot window.* later. */
Object.assign(window.IVS, { TimeScreen });

})();

/* ===== projects.jsx ===== */
(function(){
const IVS = window.IVS;
const C = window.IVC;
const { ProjectCard, Button, IconButton, SearchField, SegmentedControl, EmptyState, Card, Modal, Input, MoneyInput, Radio, Combobox, DataTable, Money, Duration, ProjectStatus, Tabs, Alert, Icon, StatusIndicator } = window.DaylineDesignSystem_8d2489;

/* A project folder can be dragged onto the wallpaper, or pinned from its own
   menu — right-click, touch and hold, or the desktop icon's ⋯ button. */
function PinnableCard({ p, running, timerProject, onOpenProject, onOpenInNewWindow, onToast, onProjectMenu, onArchive }) {
  const lp = window.IVC.useLongPress((pt) => onProjectMenu && onProjectMenu(p, pt));
  return (
    <div
      {...lp.handlers}
      onContextMenu={(e) => { e.preventDefault(); if (onProjectMenu) onProjectMenu(p, { x: e.clientX, y: e.clientY }); }}
      /* middle-click is the browser's own "open elsewhere" gesture, so it does
         the same here: a second window instead of replacing this one. auxclick
         is the only event that reports button 1 reliably. */
      onAuxClick={(e) => { if (e.button === 1) { e.preventDefault(); if (onOpenInNewWindow) onOpenInNewWindow(p); } }}
      onPointerDown={(e) => { if (e.button === 1) e.preventDefault(); }}
      data-project-card=""
      /* How it bills, for the one thing the design system's card cannot be
         told: a fixed-price project has no tracked time to show. */
      data-project-model={p.model === 'fixed' || p.model === 'recurring' ? p.model : 'hourly'}
      title="Middle-click opens a new window"
      style={{ position: 'relative' }}
    >
      <span style={{ position: 'absolute', top: 42, right: 8, zIndex: 3, width: 30, height: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 999, background: 'var(--paper-' + (p.tint || 'sky') + ')' }}>
        <IconButton
          icon="ellipsis"
          label="Project actions"
          variant="ghost"
          size="sm"
          onClick={(e) => {
            if (e && e.stopPropagation) e.stopPropagation();
            const r = (e && e.currentTarget ? e.currentTarget : null);
            const box = r ? r.getBoundingClientRect() : { left: 0, bottom: 0 };
            if (onProjectMenu) onProjectMenu(p, { x: box.left - 180, y: box.bottom + 4 });
          }}
        />
      </span>
      <span data-desk-menu="" style={{ position: 'relative', display: 'block' }}>
      <ProjectCard
        {...p}
        /* After the spread, so it wins: the card derives its own unbilled
           figure and does not clamp the hourly one, so a project billed a
           minute over what it has tracked read "UNBILLED -$0.42" on the
           folder while the project page behind it said $0.00. */
        billedMinutes={window.IV.billedMinutesShown ? window.IV.billedMinutesShown(p) : p.billedMinutes}
        /* Unbilled, Partially billed or Billed, worked out here (IV.billingState);
           the record's own `billing` only knows two of the three */
        billing={window.IV.billingState ? window.IV.billingState(p).status : p.billing}
        currency={window.IV.business.currency}
        logo={(window.IV.clientById && window.IV.clientById(p.clientId) || {}).logo || undefined}
        recurring={p.model === 'recurring' && window.IV.recurringCard ? window.IV.recurringCard(p) : undefined}
        /* in a company's space, whose project it is, at the end of the tab */
        tabEnd={window.IVTEAM && window.IVTEAM.OwnerFace && window.IVTEAM.OwnerFace({ owner: p.owner, size: 22 }) || undefined}
        running={!!running && p.id === timerProject}
        onOpen={() => { if (lp.fired()) return; onOpenProject(p); }}
        onEdit={() => {}}
        onArchive={() => onArchive && onArchive(p)}
      />
    </span>
    </div>
  );
}

/* ===== trash.jsx =====
   One list for everything that was deleted, whatever it was. The rule the
   screen is built on: a deleted thing is still described in full — a project
   still names its client, an invoice still shows what it was worth — because
   the question being asked here is "is this the one I want back?", and a row
   that only shows a name cannot answer it. */
function TrashScreen({ onRestore, onPurge, onEmpty, onToast }) {
  const IV = window.IV;
  const [kind, setKind] = React.useState('Everything');
  const items = (IV.trash || []).filter((t) => kind === 'Everything'
    || (kind === 'Projects' && t.kind === 'project')
    || (kind === 'Clients' && t.kind === 'client')
    || (kind === 'Invoices' && t.kind === 'invoice'));

  const META = {
    project: { icon: 'folder', tint: 'sky', word: 'Project' },
    client: { icon: 'building-2', tint: 'lavender', word: 'Client' },
    invoice: { icon: 'file-text', tint: 'sage', word: 'Invoice' },
  };
  const ago = (at) => {
    const mins = Math.max(0, Math.round((Date.now() - at) / 60000));
    if (mins < 1) return 'Just now';
    if (mins < 60) return mins + (mins === 1 ? ' minute ago' : ' minutes ago');
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return hrs + (hrs === 1 ? ' hour ago' : ' hours ago');
    const days = Math.round(hrs / 24);
    return days + (days === 1 ? ' day ago' : ' days ago');
  };
  const describe = (t) => {
    if (t.kind === 'project') return t.rec.client || 'No client';
    if (t.kind === 'client') return (t.projects && t.projects.length)
      ? t.projects.length + (t.projects.length === 1 ? ' project' : ' projects') + ' deleted with it'
      : 'No projects';
    return t.rec.client || '';
  };

  return (
    <React.Fragment>
      <IVS.ScreenHeader
        flows
        eyebrow={(IV.trash || []).length + ((IV.trash || []).length === 1 ? ' item' : ' items')}
        title="Trash"
        primary={(IV.trash || []).length
          ? <Button size="sm" variant="secondary" iconLeft="trash-2" onClick={onEmpty}>Empty trash</Button>
          : undefined}
        actions={<SegmentedControl size="sm" value={kind} onChange={setKind} options={['Everything', 'Projects', 'Clients', 'Invoices']} />}
      />
      <IVS.Scroll>
        {items.length === 0 ? (
          <EmptyState
            icon="trash-2"
            tint="cream"
            title={(IV.trash || []).length ? 'Nothing of that kind' : 'The trash is empty'}
            description={(IV.trash || []).length
              ? 'Try another kind, or look at everything.'
              : 'Anything you delete waits here until you say so.'}
            action={(IV.trash || []).length ? <Button variant="secondary" onClick={() => setKind('Everything')}>Show everything</Button> : undefined}
          />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {items.map((t) => {
              const m = META[t.kind] || META.project;
              return (
                <Card key={t.tid} padding="md">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                    <span style={{
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                      width: 38, height: 38, flex: '0 0 auto', borderRadius: 'var(--radius-md)',
                      background: 'var(--paper-' + m.tint + ')', color: 'var(--ink-' + m.tint + ')',
                      border: '1px solid var(--edge-' + m.tint + ')',
                    }}
                    >
                      <Icon name={m.icon} size={18} />
                    </span>
                    <span style={{ flex: 1, minWidth: 160 }}>
                      <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>
                        {t.rec.name || t.rec.id}
                      </span>
                      <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                        {m.word} · {describe(t)} · {ago(t.at)}
                      </span>
                    </span>
                    {t.kind === 'invoice' && t.rec.total ? (
                      <span style={{ flex: '0 0 auto' }}><Money amount={t.rec.total} size="sm" /></span>
                    ) : null}
                    <span style={{ display: 'flex', gap: 8, flex: '0 0 auto' }}>
                      <Button size="sm" variant="secondary" iconLeft="rotate-ccw" onClick={() => onRestore && onRestore(t)}>Put back</Button>
                      <Button size="sm" variant="ghost" iconLeft="trash-2" onClick={() => onPurge && onPurge(t)}>Delete forever</Button>
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </IVS.Scroll>
    </React.Fragment>
  );
}

function ProjectsScreen({ running, timerProject, onOpenProject, onOpenInNewWindow, onToast, onNewProject, onProjectMenu, projectState, onArchive, onRestore, onDelete, onPurge, billingFilter, onFilterApplied }) {
  const IV = window.IV;
  const [q, setQ] = React.useState('');
  const [layout, setLayout] = React.useState('Grid');
  const [status, setStatus] = React.useState('active');
  const [billing, setBilling] = React.useState(billingFilter || 'Any billing');
  React.useEffect(() => {
    if (!billingFilter) return;
    setBilling(billingFilter);
    if (onFilterApplied) onFilterApplied();
  }, [billingFilter]);
  const [model, setModel] = React.useState('All projects');
  const st = projectState || { archived: [], deleted: [] };
  /* In a team's space: one member's projects (owned or tracked on) or
     everybody's; the counts and the tabs follow. */
  const T = window.IVTEAM;
  const who = T && T.useMember ? T.useMember() : { member: '' };
  const all = (IV.projectsAll || IV.projects).filter(T && T.memberScope ? T.memberScope(who.member).project : () => true);
  const isArchived = (p) => st.archived.indexOf(p.id) !== -1;
  const isDeleted = (p) => st.deleted.indexOf(p.id) !== -1;
  const counts = {
    active: all.filter((p) => !isArchived(p) && !isDeleted(p)).length,
    archived: all.filter((p) => isArchived(p) && !isDeleted(p)).length,
    deleted: all.filter(isDeleted).length,
  };

  const shown = all
    .filter((p) => (status === 'deleted' ? isDeleted(p) : status === 'archived' ? (isArchived(p) && !isDeleted(p)) : (!isArchived(p) && !isDeleted(p))))
    .filter((p) => !q || (p.name + ' ' + p.client).toLowerCase().indexOf(q.toLowerCase()) !== -1)
    .filter((p) => {
      if (model === 'Fixed price') return p.model === 'fixed';
      if (model === 'Hourly') return p.model === 'hourly';
      if (model === 'Recurring') return p.model === 'recurring';
      return true;
    })
    .filter((p) => {
      /* Billed / unbilled / partly billed is a statement about the money, not
         the project: derive it from what is invoiced against what is owed. */
      if (billing === 'Any billing') return true;
      const open = IV.unbilledValue(p);
      const done = p.model === 'hourly' ? (p.billedMinutes / 60) * p.rate : p.billed;
      if (billing === 'Fully billed') return done > 0 && open <= 0;
      if (billing === 'Unbilled') return done <= 0 && open > 0;
      if (billing === 'Partly billed') return done > 0 && open > 0;
      return true;
    });

  /* Grouped view: a client, then the work sitting under it.

     A project may have no client — that is allowed on purpose — and it groups
     under the empty string, which drew a heading with nothing in it above a
     lonely "1 project". It is named here and sorted to the bottom, so the
     named clients keep the top of the list. */
  const byClient = (() => {
    const map = {};
    shown.forEach((p) => { (map[p.client] = map[p.client] || []).push(p); });
    return Object.keys(map)
      .sort((a, b) => (!a ? 1 : !b ? -1 : a < b ? -1 : a > b ? 1 : 0))
      .map((name) => ({
        name: name || 'No client',
        client: IV.clients.filter((c) => c.name === name)[0] || null,
        items: map[name],
      }));
  })();

  const groupHead = (g) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 30, marginBottom: 14, paddingBottom: 8, borderBottom: '1px solid var(--border-hairline)' }}>
      <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'calc(var(--fs-title-sm) * 1.3)', color: 'var(--text-title)' }}>{g.name}</span>
      <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{g.items.length} {g.items.length === 1 ? 'project' : 'projects'}</span>
      <span style={{ flex: 1 }} />
      <Button size="sm" variant="ghost" iconLeft="plus" onClick={() => onNewProject && onNewProject(g.client)}>Add project</Button>
    </div>
  );

  const head = (
      <IVS.ScreenHeader
        titleAside={T && T.MemberPicker ? <T.MemberPicker id="pj-member" width={190} /> : null}
        flows
        eyebrow={all.length + ' projects · ' + IV.clients.length + (IV.clients.length === 1 ? ' client' : ' clients')}
        title="Projects"
        primary={<Button size="sm" iconLeft="plus" onClick={onNewProject}>New project</Button>}
        actions={
          <React.Fragment>
            <SearchField value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder="Find a project" style={{ width: 210 }} />
            {status === 'active' ? <span style={{ width: 158 }}><C.PickerField id="pj-billing" size="sm" value={billing} onChange={setBilling} options={['Any billing', 'Fully billed', 'Partly billed', 'Unbilled']} /></span> : null}
            {status === 'active' ? <span style={{ width: 148 }}><C.PickerField id="pj-model" size="sm" value={model} onChange={setModel} options={['All projects', 'Fixed price', 'Hourly', 'Recurring']} /></span> : null}
            {status === 'active' ? <SegmentedControl size="sm" value={layout} onChange={setLayout} options={['Grid', 'Table']} /> : null}
          </React.Fragment>
        }
      >
        <Tabs
          activeId={status}
          onSelect={setStatus}
          tabs={[
            { id: 'active', label: 'Active', count: counts.active },
            { id: 'archived', label: 'Archived', count: counts.archived },
            { id: 'deleted', label: 'Recently deleted', count: counts.deleted },
          ]}
          style={{ marginTop: 16, borderBottom: 'none' }}
        />
      </IVS.ScreenHeader>
  );

  return (
    <React.Fragment>
      <IVS.Scroll header={head}>
        {shown.length === 0 ? (
          status === 'active' && (billing !== 'Any billing' || model !== 'All projects') ? (
            <EmptyState icon="folder" tint="sky" title="No projects match those filters" description="Loosen the billing or type filter to see more." action={<Button variant="secondary" onClick={() => { setBilling('Any billing'); setModel('All projects'); }}>Clear filters</Button>} />
          ) : status === 'archived' ? (
            <EmptyState icon="archive" tint="cream" title="Nothing archived" description="Archive a finished project to take it off this list. Its time and invoices stay." />
          ) : status === 'deleted' ? (
            <EmptyState icon="trash-2" tint="cream" title="Nothing deleted" description="We keep deleted projects here for 30 days, then delete them for good." />
          ) : (
            all.length === 0 && (IV.projectsAll || IV.projects).length && who.member && T.MemberEmpty ? (
              <T.MemberEmpty what="projects" icon="folder" />
            ) : all.length === 0 ? (
              <window.IVDELIGHT.PlayfulEmpty kind="projects" onAction={onNewProject} />
            ) : <EmptyState icon="folder" tint="sky" title="No projects match that" description="Try a different word, or start a new project." action={<Button variant="secondary" onClick={() => setQ('')}>Clear search</Button>} />
          )
        ) : status !== 'active' ? (
          <React.Fragment>
            {status === 'deleted' ? (
              <Alert tone="warning" title="Deleted projects" style={{ marginBottom: 16 }}>We keep them and their time entries for 30 days, then delete them for good. Restore a project to put it back as it was.</Alert>
            ) : null}
            <Card padding="none" style={{ overflow: 'hidden' }}>
              {shown.map((p, i) => (
                <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34, flex: '0 0 auto', borderRadius: 'var(--radius-sm)', background: 'var(--surface-sunken)', color: 'var(--text-muted)', border: '1px solid var(--border-hairline)' }}>
                    <Icon name={status === 'deleted' ? 'trash-2' : 'archive'} size={17} />
                  </span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
                    <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                      {p.client} · {p.model === 'hourly' ? IV.business.currency + p.rate + '/hour' : 'fixed ' + IV.business.currency + Number(p.price).toLocaleString('en-US')} · <Duration minutes={p.trackedMinutes} /> tracked
                    </span>
                  </span>
                  <StatusIndicator status={status === 'deleted' ? 'draft' : 'archived'} size="sm" />
                  <span style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <Button size="sm" variant="secondary" iconLeft="rotate-ccw" onClick={() => onRestore(p)}>Restore</Button>
                    {status === 'archived'
                      ? <Button size="sm" variant="ghost" iconLeft="trash-2" onClick={() => onDelete(p)}>Delete</Button>
                      : <Button size="sm" variant="ghost" iconLeft="trash-2" onClick={() => onPurge(p)}>Delete for good</Button>}
                  </span>
                </div>
              ))}
            </Card>
          </React.Fragment>
        ) : layout === 'Table' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 30 }}>
            {byClient.map((g) => (
              <div key={g.name}>
                {groupHead(g)}
                <Card padding="none" data-project-table="">
            <DataTable
              onRowClick={(r) => onOpenProject(r.raw)}
              rows={g.items.map((p) => ({ id: p.id, raw: p, name: p.name, client: p.client, tracked: p.trackedMinutes, unbilled: IV.unbilledValue(p) }))}
              columns={[
                { key: 'name', header: 'Project', sortable: true, render: (r) => (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
                    <span style={{ width: 3, height: 20, borderRadius: 2, background: 'var(--mount-' + r.raw.tint + ')' }} />
                    <span style={{ fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{r.name}</span>
                  </span>
                ) },
                { key: 'client', header: 'Client', muted: true },
                { key: 'model', header: 'Billing', render: (r) => <ProjectStatus model={r.raw.model} rate={r.raw.rate} price={r.raw.price} billing={(IV.billingState ? IV.billingState(r.raw).status : r.raw.billing)} size="sm" /> },
                { key: 'tracked', header: 'Tracked', align: 'right', numeric: true, sortable: true, render: (r) => <Duration minutes={r.tracked} /> },
                { key: 'unbilled', header: 'Unbilled', align: 'right', numeric: true, sortable: true, render: (r) => <Money amount={r.unbilled} size="sm" tone={r.unbilled ? 'default' : 'muted'} /> },
              ]}
            />
                </Card>
              </div>
            ))}
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 30 }}>
            {byClient.map((g) => (
              <div key={g.name}>
                {groupHead(g)}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(286px,1fr))', gap: 22 }}>
                  {g.items.map((p) => (
                    <PinnableCard key={p.id} p={p} running={running} timerProject={timerProject} onOpenProject={onOpenProject} onOpenInNewWindow={onOpenInNewWindow} onToast={onToast} onProjectMenu={onProjectMenu} onArchive={onArchive} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </IVS.Scroll>

    </React.Fragment>
  );
}

Object.assign(window, { ProjectsScreen, TrashScreen });
/* And into IVS directly: the design system publishes template screens
   under these same global names, so nothing may snapshot window.* later. */
/* Published so the dashboard and a client's own page draw the SAME folder.
   They each rendered a bare ProjectCard, which meant no ⋯, no right-click, no
   long-press and no drag — the folder looked identical to the one on the
   Projects screen and did none of the things it does. One component, so the
   two can never drift apart again. */
Object.assign(window.IVS, { ProjectsScreen, TrashScreen, PinnableCard });

})();

/* ===== project-detail.jsx ===== */
(function(){
const IVS = window.IVS;
const { Icon, Breadcrumbs, Tabs, Button, Card, BillingProgress, ProjectStatus, TimeEntryRow, InvoiceRow, Money, Duration, Avatar, KpiCard, Input, MoneyInput, Radio, Toggle, EmptyState, DropdownMenu, IconButton, Link, Alert } = window.DaylineDesignSystem_8d2489;

/* A window can be reopened onto a project this space does not hold: the
   desk restores its windows before the space's rows arrive, a project was
   moved to another space, or the space has no projects at all. The page
   read p.model off nothing and took the whole desk down with it ("undefined
   is not an object"), so it now says what is true and offers the way back. */
function Absent({ what, onBack }) {
  return (
    <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 32 }}>
      <window.DaylineDesignSystem_8d2489.EmptyState icon="folder" tint="sky" title={'This ' + what + ' is not here'}
        description={'It may be in another space, or it was deleted.'}
        action={onBack ? <window.DaylineDesignSystem_8d2489.Button variant="secondary" iconLeft="chevron-left" onClick={onBack}>Back</window.DaylineDesignSystem_8d2489.Button> : null} />
    </div>
  );
}

function ProjectDetailScreen(props) {
  const IV = window.IV;
  const p = (props.project && ((IV.projectById && IV.projectById(props.project.id)) || props.project)) || (IV.projects || [])[0];
  if (!p || !p.id) return <Absent what="project" onBack={props.onBack} />;
  return <ProjectDetailBody {...props} project={p} />;
}

/* A recurring project's schedule, on its page: what it bills and when, what
   it has made, and the acts on it. Every act goes to the server
   (IVDB.recurring) and the page redraws when the desk's rows come back. */
function RecurringPanel({ p, onEdit, onToast }) {
  const IV = window.IV;
  const s = IV.scheduleOf ? IV.scheduleOf(p.id) : null;
  const R = window.IVDB && window.IVDB.recurring;
  const [busy, setBusy] = React.useState(null);
  const cur = IV.business.currency || '$';
  const fig = (n) => cur + Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const day = (iso) => (iso && IV.shortDate ? IV.shortDate(iso) : iso || '');
  const act = (name, say) => {
    if (!R || busy) return;
    setBusy(name);
    R[name](p.id).then((r) => { setBusy(null); if (onToast) onToast({ tone: 'success', message: say(r || {}) }); },
      (e) => { setBusy(null); if (onToast) onToast({ tone: 'danger', message: (e && e.message) || 'We couldn\u2019t do that. Try again.' }); });
  };
  const h2 = { fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' };
  if (!s) {
    return (
      <Card padding="lg" style={{ marginBottom: 22 }}>
        <h2 style={h2}>Schedule</h2>
        <p style={{ margin: '8px 0 14px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>This recurring project has no schedule yet, so we don’t draft any invoices for it.</p>
        <Button size="sm" iconLeft="repeat" onClick={() => onEdit && onEdit(p)}>Set up the schedule</Button>
      </Card>
    );
  }
  const state = s.done ? 'Finished' : (s.paused ? 'Paused' : 'Active');
  const ends = s.endAfter ? 'After ' + s.endAfter + (s.endAfter === 1 ? ' invoice' : ' invoices') + ' (' + Math.max(0, s.endAfter - s.made) + ' to go)' : (s.endOn ? 'By ' + day(s.endOn) : 'Never');
  const terms = s.terms == null ? (IV.business.paymentTerms || '14 days') + ' (your default)' : (s.terms === 0 ? 'On receipt' : s.terms + ' days');
  const facts = [
    ['Amount per invoice', fig(s.amount) + ' before tax'],
    ['Repeats', IV.everyLabel(s) + ', from ' + day(s.start)],
    ['Next invoice', s.done ? 'None: the schedule has finished' : (s.paused ? 'Paused' : day(s.next))],
    ['Drafted so far', String(s.made)],
    ['Ends', ends],
    ['Payment terms', terms],
  ];
  const missed = s.missed || [];
  return (
    <Card padding="lg" style={{ marginBottom: 22 }} data-schedule="">
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
        <h2 style={h2}>Schedule</h2>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 22, padding: '0 9px', borderRadius: 999, background: s.done || s.paused ? 'var(--surface-sunken)' : 'var(--accent-surface)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-title)' }}>{state}</span>
        <span style={{ flex: 1 }} />
        <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Each invoice is a draft for you to review and send</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px 20px' }}>
        {facts.map(([k, v]) => (
          <div key={k}>
            <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)', marginBottom: 3 }}>{k}</div>
            <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-title)' }}>{v}</div>
          </div>
        ))}
      </div>
      {missed.length ? (
        <div data-missed="" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginTop: 18, padding: '12px 14px', borderRadius: 'var(--radius-md)', background: 'var(--paper-butter)' }}>
          <Icon name="calendar-x" size={16} />
          <span style={{ flex: '1 1 220px', minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-body)' }}>
            {missed.length === 1 ? 'The period from ' + day(missed[0]) + ' has no invoice.' : missed.length + ' periods have no invoice, from ' + day(missed[0]) + ' to ' + day(missed[missed.length - 1]) + '.'}
          </span>
          <Button size="sm" variant="secondary" iconLeft="file-plus" disabled={!!busy} onClick={() => act('createMissed', (r) => ((r.drafted || []).length ? (r.drafted.length === 1 ? 'We drafted ' + r.drafted[0] + '.' : 'We drafted ' + r.drafted.length + ' invoices: ' + r.drafted.join(', ')) : 'No periods were missing an invoice.'))}>
            {busy === 'createMissed' ? 'Drafting…' : (missed.length === 1 ? 'Create the one I missed' : 'Create the ones I missed')}
          </Button>
        </div>
      ) : null}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 18, paddingTop: 16, borderTop: '1px solid var(--border-hairline)' }}>
        {s.done ? null : s.paused ? (
          <Button size="sm" iconLeft="play" disabled={!!busy} onClick={() => act('resume', (r) => (r.drafted ? 'Resumed. We drafted ' + r.drafted + ' for this period.' : 'Resumed. We\u2019ll draft the next invoice on its date.'))}>{busy === 'resume' ? 'Resuming…' : 'Resume'}</Button>
        ) : (
          <Button size="sm" variant="secondary" iconLeft="pause" disabled={!!busy} onClick={() => act('pause', () => 'Paused. We won\u2019t draft anything until you resume.')}>{busy === 'pause' ? 'Pausing…' : 'Pause'}</Button>
        )}
        {s.done || s.paused ? null : (
          <Button size="sm" variant="secondary" iconLeft="skip-forward" disabled={!!busy} onClick={() => act('skip', () => 'We won\u2019t invoice the period from ' + day(s.next) + '.')}>Skip next</Button>
        )}
        {s.done ? null : (
          <Button size="sm" variant="secondary" iconLeft="file-plus" disabled={!!busy} onClick={() => act('createNow', (r) => (r.drafted ? 'We drafted ' + r.drafted + ', dated ' + day(s.next) + '.' : 'That period already has an invoice.'))}>{busy === 'createNow' ? 'Drafting…' : 'Create the next one now'}</Button>
        )}
        <span style={{ flex: 1 }} />
        <Button size="sm" variant="ghost" iconLeft="pencil" onClick={() => onEdit && onEdit(p)}>Edit schedule</Button>
      </div>
    </Card>
  );
}

function ProjectDetailBody({ project, onEditProject, onDuplicate, onMove, onAssignClient, running, timerMinutes, onBack, onCreateInvoice, onOpenInvoice, archived, onArchive, onRestore, onDelete, onOpenInNewWindow, onOpenSheet, onResumeEntry, onToggleRunning, onRowMenu, onToast, onConfirm }) {

  const IV = window.IV;
  const [gridRef, , gridW] = window.useFold();
  /* the rail is a fixed 300px, so the main column keeps what is left */
  const railed = gridW !== 0 && gridW - 300 - 24 < 520;
  const p = project || IV.projects[0];
  /* A FIXED-PRICE PROJECT DOES NOT TRACK TIME.
   *
   * It used to offer the whole apparatus — a Time tab, a Start timer button,
   * a Tracked figure in three places — and then a notice explaining that none
   * of it affected the bill. A screen that has to apologise for a feature is
   * telling you the feature does not belong there. The invoice follows the
   * project value; the hours were decoration.
   *
   * Nothing is deleted. Time already logged against a fixed project stays in
   * the data and stays visible in Timesheet, which is not filtered — it just
   * cannot be added to from here any more. */
  /* ONE RIGHT EDGE FOR EVERY NUMBER IN THE COLUMN.
   *
   * A day heading and the project total are laid out by this file; the
   * durations beside them are laid out by TimeEntryRow, which ends with a
   * cell for the row's controls. So the two stop at different places unless
   * this file is told where the kit's stops.
   *
   * 15px: the row's own padding plus the card's edge, now that the ⋯ has
   * gone to the head and the trailing cell has been taken out of the flex
   * line altogether. It was 103 while that cell held the play and the menu,
   * 61 while it held the menu alone, and 33 while it was merely emptied and
   * still took its gap -- each time this number followed, because a day's
   * total, a sitting's duration and the project's total are one column and
   * have to end on one line.
   *
   * Measured against the kit rather than derived: the row's own padding and
   * the gap before its empty cell are its business, not arithmetic to be
   * guessed at here. To re-measure, read the right edge of a row's duration
   * and of the card around it -- the difference is this number. If that cell
   * changes again, this is the single number to change. */
  const ROW_TAIL = 15;
  const tracksTime = p.model === 'hourly';
  const [tab, setTab] = React.useState(tracksTime ? 'time' : 'invoices');
  const entries = IV.entries.filter((e) => e.project === p.id);
  /* Grouped by day, newest first, each day's sittings in clock order. */
  const dayGroups = (() => {
    const out = [];
    IV.days.forEach((d) => {
      const items = entries.filter((e) => e.day === d.key);
      if (!items.length) return;
      out.push({
        key: d.key,
        label: d.date ? d.label + ' · ' + d.date : d.label,
        items: items,
        minutes: items.reduce((a, e) => a + (e.running ? timerMinutes : e.minutes), 0),
        iso: IV.isoForDay(d.key) || '',
      });
    });
    /* By date, not by the order IV.days happens to be held in — see
       IV.sortDays. Said again here because this is the list that showed a
       fortnight-old Sunday above today. */
    return out.sort((a, b) => b.iso.localeCompare(a.iso));
  })();
  /* The project's own tracked minutes, not the sum of this list: a seeded
     project carries history the entry list does not describe, and the rail,
     the folder card and the invoice builder all read that same figure. Two
     totals for one project on one screen have to be one number. */
  const trackedTotal = p.trackedMinutes || 0;
  const invoices = IV.invoices.filter((i) => i.project === p.name);
  const unbilled = IV.unbilledValue(p);
  const unbilledMinutes = IV.unbilledMinutes ? IV.unbilledMinutes(p) : 0;
  const unbilledCaption = p.model === 'hourly'
    ? Math.floor(unbilledMinutes / 60) + 'h ' + (unbilledMinutes % 60) + 'm at ' + IV.business.currency + p.rate + '/hour'
    : 'of ' + IV.business.currency + Number(p.price).toLocaleString('en-US');

  const head = (
      <IVS.ScreenHeader
        flows
        tight
        title={p.name}
        actions={
          <React.Fragment>
            <DropdownMenu
              trigger={<IconButton icon="ellipsis" label="Project actions" />}
              items={[
                { label: 'Edit project', icon: 'pencil', onSelect: () => onEditProject && onEditProject(p) },
                { label: 'Duplicate', icon: 'copy', onSelect: () => onDuplicate && onDuplicate(p) },
                /* to another space: Personal, or a team you are in */
                ...((window.IVTEAM && window.IVTEAM.moveTargets ? window.IVTEAM.moveTargets(p) : []).map((t) => ({ label: 'Move to ' + t.name, icon: 'folder-input', onSelect: () => onMove && onMove(p, t) }))),
                { divider: true },
                archived
                  ? { label: 'Restore project', icon: 'rotate-ccw', onSelect: () => onRestore && onRestore(p) }
                  : { label: 'Archive project', icon: 'archive', onSelect: () => onArchive && onArchive(p) },
                { label: 'Delete project', icon: 'trash-2', danger: true, onSelect: () => onDelete && onDelete(p) },
              ]}
            />
            {tracksTime ? <Button size="sm" variant="secondary" iconLeft="play" onClick={() => onOpenSheet && onOpenSheet({ mode: 'start', project: p.id })}>Start timer</Button> : null}
            {/* Create invoice lives once on this page, on the Remaining / Unbilled
                card beside the figure it bills, not here as well. */}
          </React.Fragment>
        }
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12 }}>
          <Avatar name={p.client} src={(window.IV.clientById && window.IV.clientById(p.clientId) || {}).logo || undefined} size="xs" />
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>{p.client}</span>
          {p.model === 'recurring' ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 24, padding: '0 10px', borderRadius: 999, border: '1px solid var(--border-subtle)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-title)' }}>
              <Icon name="repeat" size={12} />{IV.recurringCard ? IV.recurringCard(p).chip : 'Recurring'}
            </span>
          ) : (
            <ProjectStatus model={p.model} rate={p.rate} price={p.price} billing={(IV.billingState ? IV.billingState(p).status : p.billing)} size="sm" />
          )}
          {/* in a team's space, the member it belongs to */}
          {window.IVTEAM && window.IVTEAM.OwnerBadge ? <window.IVTEAM.OwnerBadge owner={p.owner} size={20} /> : null}
        </div>
      </IVS.ScreenHeader>
  );

  return (
    <React.Fragment>
      <IVS.Scroll width={1000} header={head}>
        <div ref={gridRef} style={{ display: 'grid', gridTemplateColumns: railed ? 'minmax(0,1fr)' : 'minmax(0,1fr) 300px', gap: 24, alignItems: 'start' }}>
          <div>
            {p.model === 'recurring' ? <RecurringPanel p={p} onEdit={onEditProject} onToast={onToast} /> : (
            <Card padding="lg" style={{ marginBottom: 22 }}>
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 16, marginBottom: 16 }}>
                <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>Billing</h2>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textAlign: 'right' }}>
                  {p.model === 'hourly' ? 'Hourly: tracked time becomes billable value' : 'Fixed price: bill against the project value'}
                </span>
              </div>
              {/* BillingProgress ends its fixed-price layout with "Tracked time,
                for your own record", and draws it whether or not it was given
                any — the prop defaults to 0 and the line is not conditional on
                it, so there is nothing to pass that removes it. The marker is
                what the stylesheet hides it by; see index.html. */}
            <div data-no-tracked-time={tracksTime ? undefined : ''}>
              <BillingProgress model={p.model} price={p.price} billed={p.billed} rate={p.rate} trackedMinutes={p.trackedMinutes} billedMinutes={p.billedMinutes} height={10} />
            </div>
            </Card>
            )}

            <Tabs
              activeId={tab}
              onSelect={setTab}
              tabs={(tracksTime ? [{ id: 'time', label: 'Time', count: entries.length }] : [])
                .concat([{ id: 'invoices', label: 'Invoices', count: invoices.length }, { id: 'details', label: 'Details' }])}
              style={{ marginBottom: 18 }}
            />

            {tab === 'time' && tracksTime ? (
              entries.length ? (
                <React.Fragment>
                  {/* A day is the unit a freelancer remembers working in, so the
                      sittings sit under it in the order they happened, each with
                      its own line about what the work was. */}
                  {dayGroups.map((g) => (
                    <div key={g.key} style={{ marginBottom: 20 }}>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, padding: `0 ${ROW_TAIL}px 10px 12px` }}>
                        <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{g.label}</span>
                        <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>
                          {g.items.length} {g.items.length === 1 ? 'entry' : 'entries'}
                        </span>
                        <Duration minutes={g.minutes} size="lg" style={{ flex: '0 0 auto', textAlign: 'right' }} />
                      </div>
                      {/* Clipped, like every other row list here. A row's hover
                          is a plain rectangle, so on the first and last rows it
                          overhung the card's rounded corners by a few pixels and
                          read as a square block sitting on a rounded card. The
                          card does the rounding: the highlight takes the corner
                          it is in and needs no rule of its own. Nothing in these
                          rows reaches outside them — the timer button and the
                          tint rule are both positioned within the row's own box
                          — so there is nothing left for `visible` to protect. */}
                      <Card padding="none" style={{ overflow: 'hidden' }}>
                        {g.items.map((e, ei) => {
                          const m = e.running ? timerMinutes : e.minutes;
                          return (
                            <div key={e.id} data-time-row="" style={{ position: 'relative' }}>
                              {/* The timer button leads the row instead of trailing it,
                                  and is always visible rather than appearing on hover.
                                  It is the thing you reach for on a line of your own
                                  work; it was behind a hover, at the far end, after the
                                  numbers. The kit's own copy still exists at that end
                                  and is hidden by the stylesheet — see index.html —
                                  which is also what lets the trailing cell shrink to
                                  the ⋯ alone and the times move right. */}
                              <span style={{ position: 'absolute', left: 23, top: '50%', transform: 'translateY(-50%)', zIndex: 2 }}>
                                <IconButton
                                  icon={e.running && running ? 'square' : 'play'}
                                  label={e.running && running ? 'Stop the timer' : 'Resume this entry'}
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => (e.running && running ? onToggleRunning && onToggleRunning() : onResumeEntry && onResumeEntry(e))}
                                />
                              </span>
                              {/* The kit's own ⋯ opens its menu INSIDE the
                                  window, which is overflow:hidden -- on a row
                                  near the bottom the last item was under the
                                  edge and unclickable. This is the same
                                  DeskRowMenu the Timesheet uses: it opens on
                                  the desk's menu layer, outside the window.
                                  At the head of the row, beside the play,
                                  because starting a sitting again and
                                  changing it are one pair of controls. */}
                              <IVS.DeskRowMenu
                                label={e.description || 'Untitled entry'}
                                left={52}
                                onRowMenu={onRowMenu}
                                items={[
                                  { label: 'Edit entry', icon: 'pencil', onSelect: () => onOpenSheet && onOpenSheet({ mode: 'edit', entry: e }) },
                                  { label: e.billable ? 'Mark non-billable' : 'Mark billable', icon: e.billable ? 'circle-slash' : 'circle-dollar-sign', onSelect: () => { IV.updateEntry(e.id, { billable: !e.billable }); if (onToast) onToast({ tone: 'neutral', message: e.billable ? 'Marked non-billable' : 'Marked billable' }); } },
                                  { divider: true },
                                  { label: 'Delete', icon: 'trash-2', danger: true, onSelect: () => onConfirm && onConfirm({
                                    title: 'Delete this time entry?',
                                    description: Math.floor(e.minutes / 60) + 'h ' + (e.minutes % 60) + 'm on ' + p.name + '. This can\u2019t be undone.',
                                    confirmLabel: 'Delete',
                                    cancelLabel: 'Keep it',
                                    onConfirm: () => { IV.deleteEntry(e.id); if (onToast) onToast({ tone: 'neutral', message: 'Time entry deleted' }); },
                                  }) },
                                ]}
                              />
                              <TimeEntryRow running={e.running && running} description={e.description} tint={p.tint}
                                style={ei === g.items.length - 1 ? { borderBottom: 'none' } : undefined}
                                minutes={m} value={p.model === 'hourly' && e.billable ? (m / 60) * p.rate : undefined}
                                billable={e.billable} billed={e.billed}
                                onResume={() => (e.running && running ? onToggleRunning && onToggleRunning() : onResumeEntry && onResumeEntry(e))}
                                onEdit={() => onOpenSheet && onOpenSheet({ mode: 'edit', entry: e })}
                                onDelete={() => onConfirm && onConfirm({
                                  title: 'Delete this time entry?',
                                  description: Math.floor(e.minutes / 60) + 'h ' + (e.minutes % 60) + 'm on ' + p.name + '. This can’t be undone.',
                                  confirmLabel: 'Delete',
                                  cancelLabel: 'Keep it',
                                  onConfirm: () => { IV.deleteEntry(e.id); if (onToast) onToast({ tone: 'neutral', message: 'Time entry deleted' }); },
                                })}
                                onToggleBillable={() => IV.updateEntry(e.id, { billable: !e.billable })} />
                            </div>
                          );
                        })}
                      </Card>
                    </div>
                  ))}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: `14px ${ROW_TAIL}px 0 12px`, borderTop: '1px solid var(--border-hairline)' }}>
                    <Button size="sm" variant="secondary" iconLeft="plus" onClick={() => onOpenSheet && onOpenSheet({ mode: 'add', project: p.id })}>Add time</Button>
                    <span style={{ flex: 1 }} />
                    <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>Project total</span>
                    <Duration minutes={trackedTotal} size="lg" style={{ flex: '0 0 auto', textAlign: 'right' }} />
                  </div>
                </React.Fragment>
              ) : (
                <EmptyState icon="timer" tint="lavender" title="No time on this project yet" description="Start the timer, or add time you already worked." action={<Button iconLeft="play" onClick={() => onOpenSheet && onOpenSheet({ mode: 'start', project: p.id })}>Start timer</Button>} />
              )
            ) : tab === 'invoices' ? (
              invoices.length ? (
                <Card padding="none" style={{ overflow: 'hidden' }}>
                  {invoices.map((i) => (
                    <InvoiceRow key={i.id} number={i.id} client={i.client} logo={(window.IV.clientById && window.IV.clientById(i.clientId) || {}).logo || undefined}
                  person={window.IVTEAM && window.IVTEAM.InvoicePersonFace ? window.IVTEAM.InvoicePersonFace({ invoice: i }) || undefined : undefined} status={i.status} daysOverdue={i.daysOverdue} dueInDays={i.dueInDays} amount={i.total} onOpen={() => onOpenInvoice(i)} />
                  ))}
                </Card>
              ) : (
                <EmptyState icon="file-text" tint="sky" title="Nothing invoiced yet" description={p.model === 'hourly' ? 'Pick unbilled time and turn it into an invoice.' : p.model === 'recurring' ? 'Drafts from the schedule show up here.' : 'Bill part or all of the project value.'} />
              )
            ) : (
              <Card padding="lg" style={{ maxWidth: 460 }}>
                <div style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)', marginBottom: 12 }}>How it bills</div>
                {[
                  ['Project', p.name],
                  ['Client', p.client || 'No client yet'],
                  p.model === 'recurring'
                    ? ['Bills', IV.recurringCard ? IV.recurringCard(p).chip : 'Recurring']
                    : [p.model === 'hourly' ? 'Hourly rate' : 'Project value',
                      IV.business.currency + Number(p.model === 'hourly' ? p.rate : p.price).toLocaleString('en-US', { minimumFractionDigits: 2 }) + (p.model === 'hourly' ? ' /hour' : '')],
                ].concat(tracksTime
                  ? [['Tracked', Math.floor((p.trackedMinutes || 0) / 60) + 'h ' + String((p.trackedMinutes || 0) % 60).padStart(2, '0') + 'm']]
                  : []).map(([k, v], i) => (
                  <div key={k} style={{ display: 'flex', alignItems: 'baseline', gap: 12, padding: '9px 0', borderTop: i ? '1px solid var(--border-hairline)' : 'none' }}>
                    <span style={{ flex: '0 0 auto', width: 108, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{k}</span>
                    <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-title)', textWrap: 'pretty' }}>{v}</span>
                  </div>
                ))}
                <div style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-hairline)', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <span style={{ flex: 1, minWidth: 180, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
                    {p.model === 'recurring'
                      ? 'We draft an invoice for a set amount each period, for you to review and send. Recurring projects don\u2019t track time.'
                      : p.model === 'fixed'
                      ? 'Track hours here to see whether the project pays. The invoice bills the project value.'
                      : 'Tracked time is billed at this rate.'}
                  </span>
                  <Button size="sm" variant="secondary" iconLeft="pencil" onClick={() => onEditProject && onEditProject(p)}>Edit project</Button>
                </div>
              </Card>
            )}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {p.model === 'recurring' ? (
              <KpiCard label="Billed" tint="butter" value={<Money amount={IV.recurringBilled ? IV.recurringBilled(p) : 0} size="lg" />}
                caption={invoices.length + (invoices.length === 1 ? ' invoice' : ' invoices') + ' from this schedule'} />
            ) : (
            <KpiCard
              label={p.model === 'hourly' ? 'Unbilled' : 'Remaining'}
              tint="butter"
              value={<Money amount={unbilled} size="lg" />}
              caption={unbilledCaption}
              footer={<Button size="sm" fullWidth iconLeft="file-text" onClick={() => onCreateInvoice(p)} disabled={!unbilled}>Create invoice</Button>}
            />
            )}
            {tracksTime ? <KpiCard label="Tracked" icon="clock" value={<Duration minutes={p.trackedMinutes} size="lg" />} caption={entries.length + ' entries'} /> : null}
            <Card padding="md">
              <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)', marginBottom: 10 }}>Client</div>
              {/* A project without a client cannot be invoiced, so the card
                  asks for one rather than showing an empty row. */}
              {p.client ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <Avatar name={p.client} src={(window.IV.clientById && window.IV.clientById(p.clientId) || {}).logo || undefined} size="md" />
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{p.client}</span>
                    <Link variant="quiet" onClick={onBack} style={{ fontSize: 'var(--fs-body-sm)' }}>View client</Link>
                  </span>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 36, height: 36, flex: '0 0 auto', borderRadius: '50%', background: 'var(--surface-sunken)', color: 'var(--text-faint)' }}>
                    <Icon name="user-round" size={17} />
                  </span>
                  <span style={{ flex: '1 1 120px', minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-muted)', textWrap: 'pretty' }}>
                    This project has no client yet. You need one to invoice it.
                  </span>
                  <Button size="sm" variant="secondary" iconLeft="user-plus" onClick={() => onAssignClient && onAssignClient(p)}>Add client</Button>
                </div>
              )}
            </Card>
          </div>
        </div>
      </IVS.Scroll>
    </React.Fragment>
  );
}

Object.assign(window, { ProjectDetailScreen });
/* And into IVS directly: the design system publishes template screens
   under these same global names, so nothing may snapshot window.* later. */
Object.assign(window.IVS, { ProjectDetailScreen, Absent });

})();

/* ===== clients.jsx ===== */
(function(){
const IVS = window.IVS;
const C = window.IVC;
const { ClientCard, Button, IconButton, DropdownMenu, SearchField, SegmentedControl, Breadcrumbs, Card, KpiCard, Money, Avatar, Tabs, InvoiceRow, ProjectCard, Input, Textarea, EmptyState, Link, StatusIndicator, Alert } = window.DaylineDesignSystem_8d2489;

/* The "No client" folder: not a record, a place. Every project without a
   client is in it, in every space, and it is always the last card. Its
   client detail is the same screen with no edit, delete or archive. */
const NO_CLIENT = { id: '', none: true, name: 'No client', contact: '', email: '', address: '' };
/* its picture: a folder (Lucide's), black on the sunken grey, so it is never
   read as a client's initials */
const NO_CLIENT_MARK = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#EDF1F3"/><g transform="translate(20 20)" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/></g></svg>');
function noClientFolder() {
  const IV = window.IV;
  const projects = (IV.projects || []).filter((p) => !p.clientId && !p.archived);
  const invs = (IV.invoices || []).filter((i) => !i.clientId);
  return Object.assign({}, NO_CLIENT, {
    projects: projects.length,
    outstanding: invs.filter((i) => i.status === 'sent' || i.status === 'overdue').reduce((s, i) => s + i.total, 0),
    unbilled: projects.reduce((s, p) => s + (p.unbilledValue || p.unbilled || 0), 0),
    overdue: invs.some((i) => i.status === 'overdue'),
  });
}

function ClientsScreen({ onOpenClient, onNewClient, onEditClient, onUnarchiveClient, onClientMenu }) {
  const IV = window.IV;
  /* In a team's space: the clients of one member's projects, or everyone's
     (IVTEAM.useMember); what they were billed counts that member's invoices. */
  const T = window.IVTEAM;
  const who = T && T.useMember ? T.useMember() : { member: '' };
  const scope = T && T.memberScope ? T.memberScope(who.member) : null;
  /* Active or Archived: an archived client, with its invoices, is only on
     the Archived view (still counted in Reports). */
  const [view, setView] = React.useState('Active');
  const scoped = scope ? IV.clients.filter(scope.client) : IV.clients;
  const archivedCount = scoped.filter((c) => c.archived).length;
  const archivedView = view === 'Archived' && archivedCount > 0;
  const cls = scoped.filter((c) => (archivedView ? !!c.archived : !c.archived));
  const invs = (scope ? IV.invoices.filter(scope.invoice) : IV.invoices).filter((i) => (archivedView ? IV.invoiceArchived(i) : !IV.invoiceArchived(i)));
  const [q, setQ] = React.useState('');
  /* who pays, and who owes — the first question a freelancer asks this screen */
  const ranked = cls
    .map((c) => ({ c: c, billed: invs.filter((i) => i.clientId === c.id).reduce((s2, i) => s2 + i.total, 0) }))
    .sort((a, b) => b.billed - a.billed);
  const top = ranked[0] || { c: { name: '\u2014' }, billed: 0 };
  const totalBilled = ranked.reduce((s2, x) => s2 + x.billed, 0);
  const totalOutstanding = cls.reduce((s2, c) => s2 + c.outstanding, 0);
  const totalUnbilled = cls.reduce((s2, c) => s2 + c.unbilled, 0);
  const anyOverdue = cls.some((c) => c.overdue);
  const shown = cls.filter((c) => !q || (c.name + ' ' + c.contact).toLowerCase().indexOf(q.toLowerCase()) !== -1);
  const head = (
      <IVS.ScreenHeader
        titleAside={T && T.MemberPicker ? <T.MemberPicker id="cl-member" width={190} /> : null}
        flows
        eyebrow={cls.length ? cls.length + (cls.length === 1 ? ' client' : ' clients') : undefined}
        title="Clients"
        actions={
          <React.Fragment>
            <SearchField value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder="Find a client" style={{ width: 210 }} />
            <Button size="sm" iconLeft="plus" onClick={onNewClient}>New client</Button>
          </React.Fragment>
        }
      >
        {archivedCount ? (
          <div style={{ marginTop: 14 }}>
            <SegmentedControl size="sm" value={archivedView ? 'Archived' : 'Active'} onChange={setView} options={['Active', 'Archived']} />
          </div>
        ) : null}
      </IVS.ScreenHeader>
  );

  return (
    <React.Fragment>
      <IVS.Scroll header={head}>
        {archivedView ? (
          <Alert tone="info" title="Archived clients" style={{ marginBottom: 20 }}>
            Their projects and invoices are archived too, and still count in Reports. Unarchive a client to bring it all back.
          </Alert>
        ) : null}
        {cls.length && !archivedView ? (
        <React.Fragment>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(186px,1fr))', gap: 14, marginBottom: 18 }}>
          <KpiCard label="Top client" tint="sage" caption={IV.business.currency + Math.round(top.billed).toLocaleString('en-US') + ' billed all time'}
            value={<span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'currentColor' }}>{top.c.name}</span>} />
          <KpiCard label="Billed all time" value={<Money amount={totalBilled} size="lg" showCents={false} />} caption={invs.length + ' invoices'} />
          <KpiCard label="Outstanding" tint={anyOverdue ? 'coral' : undefined} value={<Money amount={totalOutstanding} size="lg" showCents={false} />} caption="awaiting payment" />
          <KpiCard label="Unbilled" tint="butter" value={<Money amount={totalUnbilled} size="lg" showCents={false} />} caption="ready to invoice" />
        </div>

        <Card padding="md" style={{ marginBottom: 22 }}>
          <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)', marginBottom: 12 }}>By billing, all time</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {ranked.map((r) => (
              <div key={r.c.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(90px,1.1fr) minmax(60px,2fr) auto', alignItems: 'center', gap: 12 }}>
                <button type="button" onClick={() => onOpenClient(r.c)} style={{ padding: 0, border: 'none', background: 'transparent', textAlign: 'left', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', cursor: 'pointer' }}>{r.c.name}</button>
                <span style={{ height: 8, borderRadius: 999, background: 'var(--bar-track)', boxShadow: 'var(--shadow-press)', overflow: 'hidden' }}>
                  <span style={{ display: 'block', height: '100%', width: (top.billed ? (r.billed / top.billed) * 100 : 0) + '%', borderRadius: 999, background: 'var(--bar-billed)' }} />
                </span>
                <Money amount={r.billed} size="sm" tone={r.billed ? 'default' : 'muted'} />
              </div>
            ))}
          </div>
        </Card>
        </React.Fragment>
        ) : null}

        {cls.length === 0 && !archivedView && !q && !who.member ? (
          <div style={{ marginBottom: 18 }}><window.IVDELIGHT.PlayfulEmpty kind="clients" onAction={onNewClient} /></div>
        ) : null}
        {shown.length === 0 && (archivedView || q || (cls.length === 0 && IV.clients.length && who.member)) ? (
          cls.length === 0 && IV.clients.length && who.member && T.MemberEmpty && !archivedView ? (
            <T.MemberEmpty what="clients" icon="building-2" />
          ) : <EmptyState icon="building-2" tint="peach" title="No clients match that" action={<Button variant="secondary" onClick={() => setQ('')}>Clear search</Button>} />
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(288px,1fr))', gap: 18 }}>
            {shown.map((c) => (
              /* The edit control sits over the card's corner, so the card's
                 header keeps clear of it (data-edit-host, app/skin.css) and a
                 long name ends in an ellipsis instead of running underneath. */
              <div key={c.id} data-edit-host="" style={{ position: 'relative' }}
                onContextMenu={onClientMenu ? (e) => { e.preventDefault(); onClientMenu(c, { x: e.clientX, y: e.clientY }); } : undefined}>
                <ClientCard name={c.name} logo={c.logo || undefined} contact={c.contact} email={c.email} projectCount={c.projects} outstanding={c.outstanding} unbilled={c.unbilled} overdue={c.overdue} onOpen={() => onOpenClient(c)} />
                <span style={{ position: 'absolute', top: 14, right: 14 }}>
                  {c.archived
                    ? <IconButton icon="archive-restore" label={'Unarchive ' + c.name} variant="ghost" size="sm" onClick={() => onUnarchiveClient && onUnarchiveClient(c)} />
                    : <IconButton icon="pencil" label={'Edit ' + c.name} variant="ghost" size="sm" onClick={() => onEditClient && onEditClient(c)} />}
                </span>
              </div>
            ))}
            {/* always the last card, in every space, even when it is empty */}
            {!archivedView && !q ? (() => {
              const nc = noClientFolder();
              return (
                <div key="__none" style={{ position: 'relative' }}
                  onContextMenu={onClientMenu ? (e) => { e.preventDefault(); onClientMenu(nc, { x: e.clientX, y: e.clientY }); } : undefined}>
                  <ClientCard name="No client" logo={NO_CLIENT_MARK} contact="Projects without a client" email="" projectCount={nc.projects} outstanding={nc.outstanding} unbilled={nc.unbilled} overdue={nc.overdue} onOpen={() => onOpenClient(nc)} />
                </div>
              );
            })() : null}
          </div>
        )}
      </IVS.Scroll>
    </React.Fragment>
  );
}

function ClientDetailScreen({ client, onBack, onOpenProject, onOpenInvoice, onEditClient, onCreateInvoice, onNewProject, onDeleteClient, onArchiveClient, onUnarchiveClient, running, timerProject, onOpenInNewWindow, onProjectMenu, onArchiveProject, onToast }) {
  const IV = window.IV;
  const [gridRef, , gridW] = window.useFold();
  /* the rail is a fixed 300px, so the main column keeps what is left */
  const railed = gridW !== 0 && gridW - 300 - 24 < 520;
  /* The screen is always opened with a client; the fallback only keeps it
     mountable, and is blank rather than somebody else's record. */
  /* the No client folder is opened with a fresh count each time */
  const c = client && client.none ? noClientFolder() : (client || IV.clients[0] || { id: '', name: '', contact: '', email: '', address: '', projects: 0 });
  const [tab, setTab] = React.useState('projects');
  /* an archived client's own projects are shown on its page, archived */
  const projects = (c.archived ? (IV.projectsAll || IV.projects) : IV.projects).filter((p) => (c.none ? !p.clientId && !p.archived : p.clientId === c.id));
  const invoices = IV.invoices.filter((i) => (c.none ? !i.clientId : i.clientId === c.id));
  const lifetime = invoices.reduce((s, i) => s + i.total, 0);

  const head = (
      <IVS.ScreenHeader
        flows
        tight
        title={c.name}
        actions={
          <React.Fragment>
            {c.archived ? (
              <Button size="sm" iconLeft="archive-restore" onClick={() => onUnarchiveClient && onUnarchiveClient(c)}>Unarchive</Button>
            ) : null}
            {c.archived ? null : <Button size="sm" variant="secondary" iconLeft="plus" onClick={() => onNewProject && onNewProject(c)}>New project</Button>}
            {c.archived ? null : <Button size="sm" iconLeft="file-text" onClick={() => onCreateInvoice && onCreateInvoice(projects[0])}>New invoice</Button>}
            {/* Edit and Archive in a menu at the far right; Delete is in the
                Edit client dialog itself */}
            {c.none || c.archived ? null : (
              <DropdownMenu
                align="end"
                trigger={<IconButton icon="ellipsis" label={c.name + ' options'} variant="secondary" size="sm" />}
                items={[
                  { label: 'Edit client', icon: 'pencil', onSelect: () => onEditClient && onEditClient(c) },
                  { label: 'Archive client', icon: 'archive', onSelect: () => onArchiveClient && onArchiveClient(c) },
                ]}
              />
            )}
          </React.Fragment>
        }
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 12 }}>
          <Avatar name={c.name} src={c.none ? NO_CLIENT_MARK : (c.logo || undefined)} size="xs" />
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>{c.none ? 'Every project without a client' : [c.contact, c.email].filter(Boolean).join(' · ')}</span>
          {c.archived ? <span style={{ display: 'inline-flex', alignItems: 'center', height: 22, padding: '0 9px', borderRadius: 999, background: 'var(--surface-sunken)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-secondary)' }}>Archived</span> : null}
          {c.overdue ? <StatusIndicator status="overdue" size="sm" /> : null}
        </div>
      </IVS.ScreenHeader>
  );

  return (
    <React.Fragment>
      <IVS.Scroll width={1000} header={head}>
        <div ref={gridRef} style={{ display: 'grid', gridTemplateColumns: railed ? 'minmax(0,1fr)' : 'minmax(0,1fr) 300px', gap: 24, alignItems: 'start' }}>
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 14, marginBottom: 24 }}>
              <KpiCard label="Outstanding" tint={c.overdue ? 'coral' : undefined} value={<Money amount={c.outstanding} size="lg" />} caption={c.overdue ? 'includes overdue' : 'awaiting payment'} />
              <KpiCard label="Unbilled" tint="butter" value={<Money amount={c.unbilled} size="lg" />} caption="ready to invoice" />
              <KpiCard label="Billed all time" value={<Money amount={lifetime} size="lg" />} caption={invoices.length + ' invoices'} />
            </div>

            <Tabs activeId={tab} onSelect={setTab} tabs={[{ id: 'projects', label: 'Projects', count: projects.length }, { id: 'invoices', label: 'Invoices', count: invoices.length }].concat(c.none ? [] : [{ id: 'details', label: 'Details' }])} style={{ marginBottom: 18 }} />

            {tab === 'projects' ? (
              /* minmax(0,1fr): the same folder cards as Overview, and the same
                 reason — a 1fr track grows to fit a long name instead of
                 trimming it. */
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 20 }}>
                {projects.map((p) => (
                  <IVS.PinnableCard
                    key={p.id}
                    p={p}
                    running={running}
                    timerProject={timerProject}
                    onOpenProject={onOpenProject}
                    onOpenInNewWindow={onOpenInNewWindow}
                    onProjectMenu={onProjectMenu}
                    onArchive={onArchiveProject}
                    onToast={onToast}
                  />
                ))}
              </div>
            ) : tab === 'invoices' ? (
              invoices.length ? (
                <Card padding="none" style={{ overflow: 'hidden' }}>
                  {invoices.map((i) => <InvoiceRow key={i.id} number={i.id} client={i.client} logo={(window.IV.clientById && window.IV.clientById(i.clientId) || {}).logo || undefined}
                  person={window.IVTEAM && window.IVTEAM.InvoicePersonFace ? window.IVTEAM.InvoicePersonFace({ invoice: i }) || undefined : undefined} project={window.IV.invoiceProjectLine ? window.IV.invoiceProjectLine(i) : i.project} status={i.status} daysOverdue={i.daysOverdue} dueInDays={i.dueInDays} amount={i.total} onOpen={() => onOpenInvoice(i)} />)}
                </Card>
              ) : <EmptyState icon="file-text" tint="sky" title="No invoices yet" />
            ) : (
              <Card padding="lg" style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 460 }}>
                <Input id="cd-name" label="Client name" defaultValue={c.name} />
                <Input id="cd-contact" label="Contact person" defaultValue={c.contact} />
                <Input id="cd-email" label="Email" defaultValue={c.email} />
                <Textarea id="cd-addr" label="Billing address" rows={3} defaultValue={c.address} />
              </Card>
            )}
          </div>

          {c.none ? (
            <Card padding="md">
              <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.6, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
                A project lands here when it is not with a client. Give it one from the project's page and it moves to that client.
              </div>
            </Card>
          ) : (
          <Card padding="md">
            <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)', marginBottom: 12 }}>Billing address</div>
            <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.7, color: 'var(--text-body)', whiteSpace: 'pre-line' }}>{c.address}</div>
            <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px solid var(--border-hairline)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>
              {c.contact}<br /><Link href="#">{c.email}</Link>
              {c.phone ? <React.Fragment><br />{c.phone}</React.Fragment> : null}
              {c.website ? <React.Fragment><br /><Link href={/^https?:\/\//.test(c.website) ? c.website : 'https://' + c.website} target="_blank" rel="noopener noreferrer">{c.website}</Link></React.Fragment> : null}
            </div>
          </Card>
          )}
        </div>
      </IVS.Scroll>
    </React.Fragment>
  );
}

Object.assign(window, { ClientsScreen, ClientDetailScreen });
/* And into IVS directly: the design system publishes template screens
   under these same global names, so nothing may snapshot window.* later. */
Object.assign(window.IVS, { ClientsScreen, ClientDetailScreen });

})();

/* ===== invoices.jsx ===== */
(function(){
const IVS = window.IVS;
const { InvoiceRow, Button, SearchField, SegmentedControl, Card, EmptyState, Alert, KpiCard, Money, Link, DataTable } = window.DaylineDesignSystem_8d2489;

/* onToast was missing from this list while the row menu's handlers called it,
   so each one did its work and THEN threw "onToast is not defined" — the
   invoice was already sent by the time the screen fell over. Guarded as well
   as passed, because the landing desk renders this screen with no props. */
function InvoicesScreen({ onOpenInvoice, onOpenInvoiceTab, onCreateInvoice, onMarkPaid, onUnmarkPaid, onExport, onDelete, onRowMenu, onToast }) {
  const IV = window.IV;
  /* In a team's space: invoices billing one member's time (or on a project
     they own), or everyone's (IVTEAM.useMember). */
  const T = window.IVTEAM;
  const who = T && T.useMember ? T.useMember() : { member: '' };
  const scoped = T && T.memberScope ? IV.invoices.filter(T.memberScope(who.member).invoice) : IV.invoices;
  const [filter, setFilter] = React.useState('All');
  const [q, setQ] = React.useState('');
  /* Archived: the invoices of archived clients, which every other tab and
     figure here leaves out (Reports still count them). */
  const archivedTab = filter === 'Archived' && (IV.clients || []).some((c) => c.archived);
  const invsAll = scoped.filter((i) => (archivedTab ? IV.invoiceArchived(i) : !IV.invoiceArchived(i)));
  /* WHOSE INVOICES: All clients, one client, or No client. Remembered per
     space on this device. Archived clients are offered on the Archived tab. */
  const CLIENT_KEY = 'involet.invclient.v1';
  const spaceKey = (window.IVDB && window.IVDB.space && window.IVDB.space()) || 'me';
  const [clientPick, setClientPickRaw] = React.useState(() => {
    try { return (JSON.parse(localStorage.getItem(CLIENT_KEY) || '{}') || {})[spaceKey] || 'all'; } catch (e) { return 'all'; }
  });
  const setClientPick = (v) => {
    setClientPickRaw(v);
    try { const m = JSON.parse(localStorage.getItem(CLIENT_KEY) || '{}') || {}; m[spaceKey] = v; localStorage.setItem(CLIENT_KEY, JSON.stringify(m)); } catch (e) { /* private mode */ }
  };
  const clientChoices = (IV.clients || []).filter((c) => (archivedTab ? c.archived : !c.archived));
  const pick = clientPick === 'all' || clientPick === 'none' || clientChoices.some((c) => c.id === clientPick) ? clientPick : 'all';
  const invs = invsAll.filter((i) => (pick === 'all' ? true : pick === 'none' ? !i.clientId : i.clientId === pick));
  const clientOptions = [{ value: 'all', label: 'All clients' }]
    .concat(clientChoices.map((c) => ({ value: c.id, label: c.name })))
    .concat(archivedTab ? [] : [{ value: 'none', label: 'No client' }]);

  /* The three states an invoice is put into, in the order it passes through
     them. "Unpaid" used to stand where Sent stands now, which named the one
     thing the invoice was NOT rather than the thing it was -- and left the
     state with no tab of its own. Overdue is not a fourth tab: it is a sent
     invoice whose due date has passed, so it belongs under Sent, where the
     pill says how late it is. */
  const byFilter = (i) => {
    if (filter === 'All' || filter === 'Archived') return true;
    if (filter === 'Drafts') return i.status === 'draft';
    if (filter === 'Sent') return i.status === 'sent' || i.status === 'overdue';
    return i.status === 'paid';
  };
  const shown = invs.filter(byFilter).filter((i) => !q || (i.id + ' ' + i.client + ' ' + i.project).toLowerCase().indexOf(q.toLowerCase()) !== -1);
  const outstanding = invs.filter((i) => i.status === 'sent' || i.status === 'overdue').reduce((s, i) => s + i.total, 0);
  const overdueTotal = invs.filter((i) => i.status === 'overdue').reduce((s, i) => s + i.total, 0);
  const paidTotal = invs.filter((i) => i.status === 'paid').reduce((s, i) => s + i.total, 0);
  const overdueCount = invs.filter((i) => i.status === 'overdue').length;
  /* The one that has been late longest, so the notice and the button agree. */
  const oldestOverdue = invs.filter((i) => i.status === 'overdue')
    .slice()
    .sort((a, b) => String(a.due || '').localeCompare(String(b.due || '')))[0] || null;
  const paidCount = invs.filter((i) => i.status === 'paid').length;

  const head = (
      <IVS.ScreenHeader
        titleAside={T && T.MemberPicker ? <T.MemberPicker id="iv-member" width={190} /> : null}
        flows
        title="Invoices"
        actions={
          <React.Fragment>
            <SearchField value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder="Find an invoice" style={{ width: 210 }} />
            <Button size="sm" iconLeft="plus" onClick={onCreateInvoice}>New invoice</Button>
          </React.Fragment>
        }
      >
        <div style={{ marginTop: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <SegmentedControl size="sm" value={filter} onChange={setFilter} options={['All', 'Drafts', 'Sent', 'Paid'].concat((IV.clients || []).some((c) => c.archived) ? ['Archived'] : [])} />
            {window.IVC && window.IVC.PickerField ? (
              <span style={{ width: 190 }}>
                <window.IVC.PickerField id="iv-client" size="sm" value={pick} onChange={setClientPick} options={clientOptions} />
              </span>
            ) : null}
          </div>
        </div>
      </IVS.ScreenHeader>
  );

  return (
    <React.Fragment>

      <IVS.Scroll header={head}>
        {overdueTotal ? (
          <Alert
            tone="warning"
            title={overdueCount === 1 ? 'One invoice is overdue' : overdueCount + ' invoices are overdue'}
            actionLabel="Open it"
            onAction={() => onOpenInvoice(oldestOverdue || invs[0])}
            style={{ marginBottom: 20 }}
          >
            {/* This named the sample's INV-0142 and Northgate Clinic to
                anybody with an overdue invoice, and opened whichever invoice
                happened to be first rather than the late one. */}
            {oldestOverdue
              ? oldestOverdue.id + (oldestOverdue.client ? ' for ' + oldestOverdue.client : '') + ' passed its due date' + (oldestOverdue.daysOverdue ? ' ' + oldestOverdue.daysOverdue + (oldestOverdue.daysOverdue === 1 ? ' day' : ' days') + ' ago' : '') + '.'
              : 'One of your invoices has passed its due date.'}
          </Alert>
        ) : null}

        {invs.length ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,minmax(0,1fr))', gap: 14, marginBottom: 24 }}>
            <KpiCard label="Outstanding" value={<Money amount={outstanding} size="lg" />} caption="invoiced, awaiting payment" />
            <KpiCard label="Overdue" tint="coral" value={<Money amount={overdueTotal} size="lg" />} caption={overdueCount + (overdueCount === 1 ? ' invoice past due' : ' invoices past due')} />
            <KpiCard label="Paid this year" tint="sage" value={<Money amount={paidTotal} size="lg" />} caption={paidCount + (paidCount === 1 ? ' invoice' : ' invoices')} />
          </div>
        ) : null}

        {shown.length === 0 ? (
          invs.length === 0 && (pick !== 'all' || archivedTab) && invsAll.length + (archivedTab ? 1 : 0) > 0 ? (
            <EmptyState icon="file-text" tint="sky"
              title={archivedTab && !invsAll.length ? 'No archived invoices' : 'No invoices for ' + (pick === 'none' ? 'projects without a client' : ((clientChoices.filter((c) => c.id === pick)[0] || {}).name || 'this client'))}
              action={pick !== 'all' ? <Button variant="secondary" onClick={() => setClientPick('all')}>Show all clients</Button> : undefined} />
          ) : invs.length === 0 && IV.invoices.length && who.member && T.MemberEmpty ? (
            <T.MemberEmpty what="invoices" icon="file-text" />
          ) : invs.length === 0 ? (
            <window.IVDELIGHT.PlayfulEmpty kind="invoices" onAction={onCreateInvoice} />
          ) : filter === 'Sent' ? (
            <window.IVDELIGHT.PlayfulEmpty kind="unpaid" />
          ) : <EmptyState icon="file-text" tint="sky" title="Nothing here" description="Bill a project and its invoice shows up here." action={<Button iconLeft="plus" onClick={onCreateInvoice}>New invoice</Button>} aside={filter === 'All' && !q ? 'your first one is the best one' : undefined} />
        ) : (
          /* No column header: InvoiceRow decides its own full/compact layout
             from its measured width, so a hand-drawn header would duplicate
             geometry that can change underneath it — and did. The row is
             self-describing (number, client, status pill, amount), which is
             how every other list in the kit renders. */
          <Card padding="none" style={{ overflow: 'hidden' }}>
            {shown.map((i) => (
              <span
                data-desk-menu=""
                /* Middle-click opens the invoice in a tab of its own, beside
                   the list rather than over it — the one thing a list of
                   records is for, and the gesture every other list of links
                   already answers to. auxclick rather than mousedown, so a
                   middle-drag to scroll is not mistaken for a click. */
                onAuxClick={(e) => {
                  if (e.button !== 1 || !onOpenInvoiceTab) return;
                  e.preventDefault();
                  e.stopPropagation();
                  onOpenInvoiceTab(i);
                }}
                /* Chrome starts its scroll widget on middle-press and the
                   auxclick never arrives unless the default is refused here. */
                onPointerDown={(e) => { if (e.button === 1) e.preventDefault(); }}
                style={{ position: 'relative', display: 'block' }}
              >
                      <InvoiceRow key={i.id} number={i.id} client={i.client} logo={(window.IV.clientById && window.IV.clientById(i.clientId) || {}).logo || undefined}
                  person={window.IVTEAM && window.IVTEAM.InvoicePersonFace ? window.IVTEAM.InvoicePersonFace({ invoice: i }) || undefined : undefined} project={window.IV.invoiceProjectLine ? window.IV.invoiceProjectLine(i) : i.project} status={i.status}
                daysOverdue={i.daysOverdue} dueInDays={i.dueInDays} issued={i.issued} due={i.due} amount={i.total}
                onOpen={() => onOpenInvoice(i)} onMarkPaid={() => onMarkPaid && onMarkPaid(i)}
                onDelete={() => onDelete && onDelete(i)} />
                      <IVS.DeskRowMenu
                        label={i.id}
                        onRowMenu={onRowMenu}
                        items={[
                          /* Send only while it is a draft. Resend was the same
                             item wearing a different word, and a menu that
                             offers to send a document again every time you
                             open it is how one goes out twice. */
                          /* Each act and the way back out of it, because
                             each can be done by mistake. Only the one that
                             applies is offered: an invoice cannot be sent
                             twice, and unsending one that never went out is
                             not a thing to put in front of somebody. */
                          i.status === 'draft'
                            ? { label: 'Mark as sent', icon: 'send', onSelect: () => { IV.sendInvoice(i.id); if (onToast) onToast({ tone: 'success', message: i.id + ' marked as sent' }); } }
                            : { label: 'Unmark sent', icon: 'undo-2', disabled: i.status === 'paid', onSelect: () => { IV.unmarkSent(i.id); if (onToast) onToast({ tone: 'success', message: i.id + ' is a draft again' }); } },
                          i.status === 'paid'
                            ? { label: 'Mark as unpaid', icon: 'rotate-ccw', onSelect: () => onUnmarkPaid && onUnmarkPaid(i) }
                            : { label: 'Mark as paid', icon: 'circle-check', onSelect: () => onMarkPaid && onMarkPaid(i) },
                          /* The same offer a project has. Middle-click already
                             did this; only the menu never said so. */
                          { label: 'Open in new window', icon: 'copy-plus', onSelect: () => onOpenInvoiceTab && onOpenInvoiceTab(i) },
                          { label: 'Download PDF', icon: 'download', onSelect: () => onExport && onExport(i) },
                          { divider: true },
                          /* Two ways out, and they are not the same one.
                             Rolling back undoes the ACT: the hours go back to
                             unbilled and the project gets its value returned,
                             so the work can be invoiced again. Deleting
                             removes the DOCUMENT and leaves the books alone.
                             Both are recoverable from the trash. */
                          { label: 'Roll back invoice', icon: 'undo-2', onSelect: () => {
                            const r = IV.rollbackInvoice && IV.rollbackInvoice(i.id);
                            if (!r) { if (onToast) onToast({ tone: 'warning', message: 'Nothing to roll back' }); return; }
                            if (onToast) onToast({ tone: 'success', message: r.project ? i.id + ' rolled back to ' + r.project.name : i.id + ' rolled back' });
                          } },
                          { label: 'Delete invoice', icon: 'trash-2', danger: true, onSelect: () => onDelete && onDelete(i) },
                        ]}
                      />
                    </span>
            ))}
          </Card>
        )}
      </IVS.Scroll>
    </React.Fragment>
  );
}

Object.assign(window, { InvoicesScreen });
/* And into IVS directly: the design system publishes template screens
   under these same global names, so nothing may snapshot window.* later. */
Object.assign(window.IVS, { InvoicesScreen });

})();

/* ===== create-invoice.jsx ===== */
(function(){
const IVS = window.IVS;
const C = window.IVC;
const { Icon, Combobox, Card, Button, Input, MoneyInput, Textarea, Select, Checkbox, Toggle, TimeEntryRow, InvoiceLineItem, InvoiceSummary, InvoicePreview, Money, Duration, Alert, Radio, SegmentedControl, EmptyState, Divider, Badge, StatusIndicator, Breadcrumbs } = window.DaylineDesignSystem_8d2489;

/* Create invoice — the product's most complex flow, kept to one screen.
   Hourly projects: pick unbilled time.
   Fixed-price projects: type an amount to bill against the remaining value. */
function CreateInvoiceScreen({ project, onBack, onToast, onPreview, onCreated, onNewProject, savedPay, onSavePay, recentCur }) {

  /* An invoice's currency is its own: changing the business default later
     must never rewrite what a client already agreed to. */
  const [invCur, setInvCur] = React.useState((window.IV.business.currencyCode) || 'USD');
  /* An invoice holds its OWN copy of the instructions, seeded from whichever
     saved method is marked default. Editing a saved method later never reaches
     back into an invoice that has already been made. */
  const [pay, setPay] = React.useState(() => window.IVPAY.snapshot((savedPay || []).filter((m) => m.default)));
  const [picking, setPicking] = React.useState(false);
  const [draft, setDraft] = React.useState(null);
  /* Reviewing is the point at which an invoice exists, so that is where a
     first invoice is a first invoice. */
  /* The invoice is written now, against the time it bills, so the project's
     unbilled value and the invoice list both answer for it immediately.
     Reviewing opens it; saving it as a draft goes back to the list. Both
     used to differ in that "Save as draft" only said it had saved. */
  const make = () => {
    const inv = IV.addInvoice({
      projectId: p.id,
      number: meta.number,
      currency: invCur,
      issued: meta.issued,
      due: meta.due,
      status: 'draft',
      lines: lines,
      subtotal: subtotal,
      tax: tax,
      total: total,
      entryIds: p.model === 'hourly' ? selected : [],
      pay: savedPay,
      notes: note,
      contact: inCompany ? contact : null,
    });
    window.IVINV.consume(meta.number);
    if (onCreated) onCreated();
    return inv;
  };
  const review = (pr, amount) => onPreview(make(), amount);
  const saveDraft = () => {
    const inv = make();
    onToast({ tone: 'success', message: (inv && inv.id ? inv.id + ' saved' : 'Saved') + ' as a draft' });
    onBack();
  };
  const IV = window.IV;
  const [gridRef, , gridW] = window.useFold();
  /* the rail is a fixed 320px, so the main column keeps what is left */
  const railed = gridW !== 0 && gridW - 320 - 24 < 520;
  const [projectId, setProjectId] = React.useState(project ? project.id : ((IV.projects[0] && IV.projects[0].id) || ''));
  /* A stand-in rather than a bail-out: every hook below has to run whether or
     not a project exists, so the screen stays mountable on an empty desk and
     the no-projects case is decided at the return instead. */
  const p = IV.projectById(projectId) || { id: '', name: '', client: '', model: 'hourly', rate: 0, price: 0, billed: 0, tint: 'sky' };
  const unbilledEntries = IV.entries.filter((e) => e.project === projectId && e.billable && !e.billed);
  const [selected, setSelected] = React.useState(unbilledEntries.map((e) => e.id));
  const [amount, setAmount] = React.useState('1,000.00');
  /* Numbered and dated from the account, not from the sample. Every invoice
     this screen made was INV-0143, issued 7 September 2026 and due on the
     21st, whatever the account had set and whatever day it was. */
  const [meta, setMeta] = React.useState(() => window.IVINV.newMeta());
  /* What the client should read with it. Kept on the invoice as its notes,
     so the preview's Notes block opens with it and the PDF prints it. */
  const [note, setNote] = React.useState('');
  /* In a company: who the invoice names as its contact. The project's owner
     unless somebody picks another (IVTEAM.contactFor). */
  const inCompany = !!(window.IVDB && window.IVDB.team) && !!window.IVTEAM && !!window.IVTEAM.ContactPicker;
  const [contact, setContact] = React.useState(() => (inCompany ? window.IVTEAM.contactFor(projectId) : null));

  React.useEffect(() => {
    if (inCompany) setContact(window.IVTEAM.contactFor(projectId));
    const next = IV.entries.filter((e) => e.project === projectId && e.billable && !e.billed);
    setSelected(next.map((e) => e.id));
    const rem = p && p.model === 'fixed' ? Math.max(0, p.price - p.billed) : 0;
    if (p && p.model === 'fixed') setAmount(rem.toFixed(2));
  }, [projectId]);

  const selMinutes = unbilledEntries.filter((e) => selected.indexOf(e.id) !== -1).reduce((s, e) => s + e.minutes, 0);
  const hourlySubtotal = (selMinutes / 60) * (p.rate || 0);
  const fixedSubtotal = parseFloat(String(amount).replace(/[^0-9.]/g, '')) || 0;
  const subtotal = p.model === 'hourly' ? hourlySubtotal : fixedSubtotal;
  const tax = meta.tax ? subtotal * (IV.business.taxRate / 100) : 0;
  const total = subtotal + tax;
  const remaining = p.model === 'fixed' ? Math.max(0, p.price - p.billed) : 0;
  const overBilling = p.model === 'fixed' && fixedSubtotal > remaining;

  /* One line per sitting, in the order the work happened. The description a
     freelancer typed into the timer is the line a client reads, so it survives
     all the way onto the document instead of collapsing into the project name. */
  /* A client reads dates, not "today" — and every line reads the same way the
     rest of the app does, through the store's one abbreviation list. */
  const dayLabel = (key) => {
    const label = IV.shortDate(IV.isoForDay(key));
    if (label) return label;
    const d = IV.days.filter((x) => x.key === key)[0];
    return (d && d.date) || key;
  };
  const billedEntries = unbilledEntries
    .filter((e) => selected.indexOf(e.id) !== -1)
    .slice()
    .sort((a, b) => String(IV.entryIso(a)).localeCompare(String(IV.entryIso(b))));
  /* "Show time entry detail" decides the shape of an hourly invoice: on, a
     line per entry with its date; off, one line for the project with the
     hours added up. It was a checkbox that changed nothing. */
  const billedMinutes = billedEntries.reduce((n, e) => n + e.minutes, 0);
  const lines = p.model === 'hourly'
    ? (meta.detail !== false
      ? billedEntries.map((e) => ({
          description: e.description || p.name,
          detail: dayLabel(e.day),
          quantity: (e.minutes / 60).toFixed(2),
          rate: p.rate,
          amount: (e.minutes / 60) * p.rate,
        }))
      : (billedEntries.length ? [{
          description: p.name,
          detail: billedEntries.length + (billedEntries.length === 1 ? ' entry' : ' entries'),
          quantity: (billedMinutes / 60).toFixed(2),
          rate: p.rate,
          amount: (billedMinutes / 60) * p.rate,
        }] : []))
    : [{ description: p.name + ': part payment', detail: 'Fixed-price project · ' + IV.business.currency + Number(p.price).toLocaleString('en-US') + ' total', amount: fixedSubtotal }];

  if (!IV.projects.length) {
    return (
      <React.Fragment>
        <IVS.ScreenHeader
          tight
          title="New invoice"
          actions={<Button size="sm" variant="ghost" onClick={onBack}>Cancel</Button>}
        />
        <IVS.Scroll>
          <EmptyState
            icon="folder-plus"
            tint="sky"
            title="Nothing to invoice yet"
            description="Every invoice bills a project. Start a project, track time on it, and it shows up here ready to bill."
            action={onNewProject ? <Button variant="secondary" iconLeft="plus" onClick={onNewProject}>New project</Button> : null}
          />
        </IVS.Scroll>
      </React.Fragment>
    );
  }

  return (
    <React.Fragment>
      <IVS.ScreenHeader
        tight
        title="New invoice"
        actions={
          <React.Fragment>
            <Button size="sm" variant="ghost" onClick={onBack}>Cancel</Button>
            <Button size="sm" variant="secondary" disabled={!subtotal || overBilling} onClick={saveDraft}>Save as draft</Button>
            <Button size="sm" iconLeft="receipt-text" disabled={!subtotal || overBilling} onClick={() => review(p, total)}>Review invoice</Button>
          </React.Fragment>
        }
      >
      </IVS.ScreenHeader>

      <IVS.Scroll width={1020}>
        <div ref={gridRef} style={{ display: 'grid', gridTemplateColumns: railed ? 'minmax(0,1fr)' : 'minmax(0,1fr) minmax(292px,320px)', gap: 24, alignItems: 'start' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <Card padding="lg">
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(184px,1fr))', gap: 16 }}>
                <Combobox id="ci-project" label="Project" value={projectId} onChange={setProjectId} options={IV.projectOptions} />
                <Input id="ci-client" label="Client" value={p.client} readOnly />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 14 }}>
                <Badge tone="outline">{p.model === 'hourly' ? IV.business.currency + p.rate + '/hour' : 'Fixed ' + IV.business.currency + Number(p.price).toLocaleString('en-US')}</Badge>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                  {p.model === 'hourly' ? 'Choose the unbilled time to invoice.' : 'Enter how much of the project value to bill now.'}
                </span>
              </div>
            </Card>

            {p.model === 'hourly' ? (
              <Card padding="lg">
                <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 14 }}>
                  <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>Unbilled time</h2>
                  <span style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{selected.length} of {unbilledEntries.length} selected</span>
                    <Button variant="ghost" size="sm" onClick={() => setSelected(selected.length === unbilledEntries.length ? [] : unbilledEntries.map((e) => e.id))}>
                      {selected.length === unbilledEntries.length ? 'Clear all' : 'Select all'}
                    </Button>
                  </span>
                </div>
                {unbilledEntries.length === 0 ? (
                  <EmptyState icon="circle-check" tint="sage" title="Everything is billed" description="There is no unbilled time on this project." style={{ padding: '28px 0' }} />
                ) : unbilledEntries.map((e) => (
                  /* data-bill-row is what the stylesheet hides the kit's two
                     controls by — see the note in index.html. TimeEntryRow
                     draws a play button and a ⋯ menu whether or not it was
                     given anything to do, and here it was given two empty
                     functions: the play did nothing, Edit entry did nothing,
                     and Mark non-billable and Delete were never wired at all.
                     Four controls, none of them alive.

                     Hidden rather than wired, because this list is a choice
                     about WHICH time to bill, not a place to change it.
                     Editing minutes or deleting an entry here would move the
                     totals being added up in the panel to the right while the
                     invoice is half-built. Time is edited in Timesheet, where
                     all four of these work. */
                  <div key={e.id} data-bill-row="">
                    <TimeEntryRow
                      selectable
                      selected={selected.indexOf(e.id) !== -1}
                      onSelect={(on) => setSelected(on ? selected.concat([e.id]) : selected.filter((id) => id !== e.id))}
                      description={e.description}
                      tint={p.tint}
                      minutes={e.minutes}
                      value={(e.minutes / 60) * p.rate}
                    />
                  </div>
                ))}
              </Card>
            ) : (
              <Card padding="lg">
                <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', marginBottom: 6 }}>Amount to bill</h2>
                <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', marginBottom: 18 }}>
                  {IV.business.currency}{Number(p.billed).toLocaleString('en-US')} of {IV.business.currency}{Number(p.price).toLocaleString('en-US')} is already billed.
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-end' }}>
                  <div style={{ flex: '1 1 190px', minWidth: 170, maxWidth: 260 }}>
                    <MoneyInput id="ci-amount" size="lg" value={amount} onChange={(e) => setAmount(e.target.value)} error={overBilling ? 'More than the remaining value' : undefined} />
                  </div>
                  <div style={{ display: 'flex', gap: 8, paddingBottom: 4, flexWrap: 'wrap' }}>
                    <Button variant="secondary" size="sm" onClick={() => setAmount(remaining.toFixed(2))}>Bill the rest</Button>
                    <Button variant="secondary" size="sm" onClick={() => setAmount((remaining / 2).toFixed(2))}>Half</Button>
                  </div>
                </div>
                {/* No tracked-time footnote. This is the fixed-price branch, and
                    a figure introduced as "not part of the invoice" on the
                    screen where you build the invoice is a line that exists
                    only to be disregarded. A fixed project does not track time
                    at all now — see the note in ProjectDetailScreen. */}
              </Card>
            )}

            <Card padding="lg">
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', marginBottom: 14 }}>Invoice</h2>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', gap: 16, marginBottom: 18 }}>
                <Input id="ci-num" label="Invoice number" value={meta.number} onChange={(e) => setMeta(Object.assign({}, meta, { number: e.target.value }))} />
                <C.DateField id="ci-issued" label="Issue date" value={meta.issued} onChange={(v) => setMeta(Object.assign({}, meta, { issued: v }))} />
                <C.DateField id="ci-due" label="Due date" value={meta.due} onChange={(v) => setMeta(Object.assign({}, meta, { due: v }))} align="right" />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(184px,1fr))', gap: 16, marginBottom: 18 }}>
                <window.IVCUR.CurrencyPicker id="ci-cur" label="Currency" value={invCur} recent={recentCur} onChange={setInvCur} />
                <Input id="ci-tax" label={IV.business.taxLabel + ' rate'} value={IV.business.taxRate + '%'} readOnly />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <Checkbox id="ci-taxon" checked={meta.tax} onChange={(v) => setMeta(Object.assign({}, meta, { tax: v }))} label={'Add ' + IV.business.taxLabel + ' at ' + IV.business.taxRate + '%'} />
                <Checkbox id="ci-detail" checked={meta.detail} onChange={(v) => setMeta(Object.assign({}, meta, { detail: v }))} label="Show time entry detail on the invoice" description="Lists dates and descriptions under the line item" />
              </div>
              <Divider spacing={20} />
              <Textarea id="ci-note" label="Note to the client" rows={2} placeholder="Optional. Appears above the payment details" value={note} onChange={(e) => setNote(e.target.value)} />
            </Card>

            {inCompany ? (
              <Card padding="lg">
                <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', marginBottom: 4 }}>Contact person</h2>
                <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', marginBottom: 14 }}>The person your client contacts about this invoice. Pick anyone in {window.IVDB.team.name}. Until you do, it's the project's owner.</p>
                <window.IVTEAM.ContactPicker id="ci-contact" value={contact} onChange={setContact} />
              </Card>
            ) : null}

            <window.IVPAY.PaymentInstructions
              methods={pay}
              onAdd={() => setPicking(true)}
              onEdit={(m) => setDraft(Object.assign({}, m))}
              onRemove={(m) => setPay(pay.filter((x) => x !== m))}
              onMove={(i, d) => {
                const next = pay.slice();
                const to = i + d;
                if (to < 0 || to >= next.length) return;
                const t = next[i]; next[i] = next[to]; next[to] = t;
                setPay(next);
              }}
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16, position: 'sticky', top: 0 }}>
            <Card padding="lg">
              <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)', marginBottom: 14 }}>This invoice</div>
              {lines.map((l, i) => (
                <div key={i} style={{ paddingBottom: 12, marginBottom: 12, borderBottom: '1px solid var(--border-hairline)' }}>
                  <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', color: 'var(--text-body)', textWrap: 'pretty' }}>{l.description}</div>
                  <div style={{ marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>{l.detail}</div>
                  <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, marginTop: 8 }}>
                    <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-secondary)' }}>
                      {l.quantity != null ? l.quantity + 'h × ' + window.IVCUR.format(l.rate, IV.business.currency) : 'Fixed amount'}
                    </span>
                    <Money amount={l.amount} currency={IV.business.currency} size="sm" />
                  </div>
                </div>
              ))}
              <InvoiceSummary
                style={{ marginTop: 14, maxWidth: '100%' }}
                subtotal={subtotal}
                taxLabel={IV.business.taxLabel}
                taxRate={meta.tax ? IV.business.taxRate : undefined}
                tax={tax}
                total={total}
                currency={IV.business.currency}
              />
              <Button fullWidth iconLeft="receipt-text" style={{ marginTop: 20 }} disabled={!subtotal || overBilling} onClick={() => review(p, total)}>Review invoice</Button>
            </Card>

            {p.model === 'fixed' ? (
              <Alert tone="info" title="Partial billing">Billing {IV.business.currency}{fixedSubtotal.toLocaleString('en-US')} leaves {IV.business.currency}{Math.max(0, remaining - fixedSubtotal).toLocaleString('en-US')} on the project.</Alert>
            ) : (
              <Alert tone="info" title="What happens next">Selected entries count as billed as soon as you make the invoice, even as a draft. To unbill them, roll the invoice back. Time you leave unselected stays unbilled.</Alert>
            )}
          </div>
        </div>
      </IVS.Scroll>

      <div style={{ position: 'fixed', inset: 0, zIndex: 1200, pointerEvents: picking || draft ? 'auto' : 'none' }}>
      <window.IVPAY.MethodPicker
        open={picking}
        saved={savedPay || []}
        onClose={() => setPicking(false)}
        onPick={(type) => { setPicking(false); setDraft({ type: type, id: null }); }}
        onUseSaved={(m) => {
          setPicking(false);
          setPay(pay.concat(window.IVPAY.snapshot([m])));
        }}
      />
      <window.IVPAY.MethodForm
        open={!!draft}
        draft={draft}
        offerSave={!!draft && !draft.id}
        onChange={setDraft}
        onClose={() => setDraft(null)}
        onSave={() => {
          const m = Object.assign({}, draft);
          if (m.save && onSavePay) onSavePay(m);
          if (m.id) setPay(pay.map((x) => (x.id === m.id ? m : x)));
          else setPay(pay.concat(window.IVPAY.snapshot([m])));
          setDraft(null);
        }}
      />
      </div>
    </React.Fragment>
  );
}

Object.assign(window, { CreateInvoiceScreen });
/* And into IVS directly: the design system publishes template screens
   under these same global names, so nothing may snapshot window.* later. */
Object.assign(window.IVS, { CreateInvoiceScreen });

})();

/* ===== invoice-preview.jsx ===== */
(function(){
const IVS = window.IVS;
const C = window.IVC;
const { Textarea, InvoicePreview, Button, IconButton, Card, Breadcrumbs, InvoiceStatus, Money, DropdownMenu, Toggle, Select, SegmentedControl, Alert } = window.DaylineDesignSystem_8d2489;

/* Marking an invoice paid is the best moment in this product, and a toast is a
   poor way to mark it. The stamp presses onto the sheet — overshoot, settle,
   slight rotation, ink at 82% so the ruled lines show through — and then it
   simply stays, because a paid invoice IS stamped from then on. */
function PaidStamp({ date, fresh }) {
  return (
    <span
      aria-hidden="true"
      style={{
        position: 'absolute', left: '54%', top: '46%', zIndex: 3,
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
        padding: '10px 20px 8px',
        border: '3px solid var(--ink-sage)', borderRadius: 6,
        color: 'var(--ink-sage)', opacity: 0.82,
        transformOrigin: 'center',
        transform: 'rotate(-9deg)',
        animation: fresh ? 'iv-stamp 520ms cubic-bezier(.2,1.4,.4,1) both' : 'none',
        pointerEvents: 'none',
      }}
    >
      <span style={{ fontFamily: 'var(--font-sans)', fontSize: 26, fontWeight: 800, letterSpacing: '.14em', lineHeight: 1 }}>PAID</span>
      <span style={{ fontFamily: 'var(--font-sans)', fontSize: 10, fontWeight: 600, letterSpacing: '.12em' }}>{date}</span>
    </span>
  );
}

/* Through the store's one abbreviation list, like every other date in the
   product. The seed's invoices carry "12 Aug" and printed fine; one made
   here carries an ISO date and came out as "issued 2026-09-20" -- the same
   fault the phone found and fixed on its own screen months ago. */
function when(date) {
  const IV = window.IV;
  if (!date) return '';
  return (/^\d{4}-\d{2}-\d{2}$/.test(String(date)) && IV && IV.shortDate ? IV.shortDate(date) : null) || String(date);
}

/* The symbol an invoice is shown in: its own currency's, read off the ISO
   code it was issued in. It used to be the account's, so an invoice billed
   in euros by somebody who works in pounds showed, and printed, pound signs. */
function invSymbol(inv) {
  const code = inv && inv.currency;
  if (code && window.IVCUR && window.IVCUR.symbol) return window.IVCUR.symbol(code);
  const IV = window.IV;
  return (IV && IV.business && IV.business.currency) || '$';
}

function InvoicePreviewScreen(props) {
  const IV = window.IV;
  const inv = props.invoice || (IV.invoices || [])[0];
  if (!inv || !inv.id) return window.IVS.Absent ? <window.IVS.Absent what="invoice" onBack={props.onBack} /> : null;
  return <InvoicePreviewBody {...props} invoice={inv} />;
}

function InvoicePreviewBody({ invoice, savedPay, brand, onBack, onToast, onMarkPaid, onUnmarkPaid, onExport, onDelete, pageSize, onPageSize }) {
  const IV = window.IV;
  const inv = invoice || IV.invoices[0];
  /* No client, or none that matches, is a blank — it used to fall through to
     IV.clients[0], which put SOMEBODY ELSE's name and address on a document
     going out to a client, and crashed outright once the list was empty. */
  /* Held locally while it is being typed and written through on every
     keystroke, so the sheet beside it updates as you write rather than when
     you look away. The record is the truth on the next render. */
  const [notes, setNotes] = React.useState(() => (invoice && invoice.notes) || '');
  const biz0 = IV.business || {};
  const client = IV.clients.filter((c) => c.id === inv.clientId)[0]
    || { id: '', name: inv.client || '', contact: '', email: '', address: '' };
  const [zoom, setZoom] = React.useState('Fit');
  const [stamped, setStamped] = React.useState(false);
  const paid = stamped || inv.status === 'paid';
  /* The default window holds the sheet at 0.72 beside the 300px rail. With
     less room Fit shrinks the sheet to what there is, and below 700px, which
     is every phone, the rail goes under the sheet and the two scroll as one. */
  const [bodyRef, , bodyW, , bodySeen] = window.useFold();
  /* the sheet's own height before scaling: under it come the cards, so a
     short one leaves no gap and a long one is not cut */
  const sheetRef = React.useRef(null);
  const [sheetH, setSheetH] = React.useState(0);
  React.useLayoutEffect(() => {
    const sheet = sheetRef.current && sheetRef.current.firstElementChild;
    if (!sheet) return undefined;
    const read = () => setSheetH(sheet.offsetHeight);
    read();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(read);
    ro.observe(sheet);
    return () => ro.disconnect();
  }, []);
  const phone = usePhone();
  const stacked = bodySeen && bodyW < 700;
  const around = stacked ? 16 : 32;
  const room = bodyW - (stacked ? 0 : 300) - around * 2;
  const fit = bodySeen ? Math.max(0.3, Math.min(0.72, room / 794)) : 0.72;
  const scale = zoom === 'Fit' ? fit : zoom === '100%' ? 1 : 0.5;

  /* The document the client receives is the one place the brand is supposed to
     show, and it was the one place it did not: the sheet read IV.business.logo
     (never written — the mark is brand.logoFile), IV.business.accent (never the
     colour picked under Brand) and the desk's own two typefaces. The Brand
     screen's own preview had been doing this correctly all along; this is the
     same composition, applied to the real invoice. */
  const br = brand || {};
  const custom = br.mode === 'custom';
  const docAccent = (custom && br.primary) || IV.business.accent;
  const headFamily = custom && br.heading ? '"' + br.heading + '", ' + (br.heading === 'Bricolage Grotesque' ? 'sans-serif' : 'Georgia, serif') : null;
  const bodyFamily = custom && br.body ? '"' + br.body + '", system-ui, sans-serif' : null;
  /* The sheet has no slot of its own for a contact person, and the design
     system is bound — so the two lines ride in on the address, which is the
     one field it renders pre-line. Composed here rather than stored that way,
     so Settings keeps three separate fields. */
  /* A company invoice names its own contact (two lines: who, and how to
     reach them); otherwise the letterhead's contact fields, as before. */
  const contactLines = inv.contact && window.IVTEAM && window.IVTEAM.contactLines
    ? window.IVTEAM.contactLines(inv.contact)
    : [[biz0.contactName, biz0.contactTitle].filter(Boolean).join(' · ')];
  const docBusiness = Object.assign({}, IV.business, {
    logo: br.logo === 'uploaded' && br.logoFile ? br.logoFile : undefined,
    address: contactLines.concat([IV.business.address]).concat(IV.letterExtra ? IV.letterExtra(IV.business) : []).filter(Boolean).join('\n'),
  });
  /* Custom properties, not a fontFamily: the sheet styles every line with
     var(--font-serif) / var(--font-sans) internally, so redefining them on the
     wrapper is what reaches inside it. */
  const docFontVars = headFamily || bodyFamily
    ? { '--font-serif': headFamily || undefined, '--font-sans': bodyFamily || undefined }
    : null;

  const docLines = (inv.lines || []).map((l, i) => {
    return Object.assign({}, l, { detail: l.detail });
  });

  return (
    <React.Fragment>
      <IVS.ScreenHeader
        tight
        title={inv.id}
        actions={
          <React.Fragment>
            <SegmentedControl size="sm" value={zoom} onChange={setZoom} options={phone ? ['Fit', '100%'] : ['50%', 'Fit', '100%']} />
            {/* Not "Invoice actions": app.html hides that name everywhere,
                because the kit gives it to a dead menu on every row. */}
            <DropdownMenu
              trigger={<IconButton icon="ellipsis" label="More for this invoice" />}
              items={[
                { label: 'Mark as sent', icon: 'send', disabled: inv.status !== 'draft', onSelect: () => { IV.sendInvoice(inv.id); onToast({ tone: 'success', message: inv.id + ' marked as sent' }); } },
                { label: 'Unmark sent', icon: 'undo-2', disabled: inv.status !== 'sent' && inv.status !== 'overdue', onSelect: () => { IV.unmarkSent(inv.id); onToast({ tone: 'success', message: inv.id + ' is a draft again' }); } },
                { label: 'Mark as paid', icon: 'circle-check', disabled: inv.status === 'paid', onSelect: () => { setStamped(true); if (onMarkPaid) onMarkPaid(inv); } },
                { label: 'Mark as unpaid', icon: 'rotate-ccw', disabled: inv.status !== 'paid', onSelect: () => { setStamped(false); if (onUnmarkPaid) onUnmarkPaid(inv); } },
                { label: 'Download PDF', icon: 'download', onSelect: () => onExport && onExport(inv) },
                { divider: true },
                {
                  label: 'Roll back invoice', icon: 'undo-2',
                  onSelect: () => {
                    const r = IV.rollbackInvoice && IV.rollbackInvoice(inv.id);
                    if (!r) { onToast({ tone: 'warning', message: 'Nothing to roll back' }); return; }
                    onToast({ tone: 'success', message: r.project ? inv.id + ' rolled back to ' + r.project.name : inv.id + ' rolled back' });
                    /* The document this screen is showing no longer exists. */
                    if (onBack) onBack();
                  },
                },
                { label: 'Delete invoice', icon: 'trash-2', danger: true, onSelect: () => onDelete && onDelete(inv) },
              ]}
            />
            {/* THE BUTTON IS WHATEVER COMES NEXT.
                A draft's next act is sending it, not marking it paid -- the
                screen offered the last step of three whatever state the
                document was in, so the ordinary path went through a menu
                while the unusual one had a button. Every other act is still
                in the menu beside it. */}
            {inv.status === 'draft' ? (
              <Button size="sm" iconLeft="send" onClick={() => { IV.sendInvoice(inv.id); onToast({ tone: 'success', message: inv.id + ' marked as sent' }); }}>Mark as sent</Button>
            ) : inv.status === 'paid' ? (
              <Button size="sm" variant="secondary" iconLeft="rotate-ccw" onClick={() => { setStamped(false); if (onUnmarkPaid) onUnmarkPaid(inv); }}>Mark as unpaid</Button>
            ) : (
              <Button size="sm" iconLeft="circle-check" onClick={() => { setStamped(true); if (onMarkPaid) onMarkPaid(inv); }}>Mark as paid</Button>
            )}
          </React.Fragment>
        }
      >
        {/* wraps rather than overlapping: the status, the dates and the total are
            three independent runs, and a narrow window has to stack them */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: 12, flexWrap: 'wrap', rowGap: 8 }}>
          <InvoiceStatus status={inv.status} daysOverdue={inv.daysOverdue} dueInDays={inv.dueInDays} size="sm" />
          {/* What has happened to this document, in the order it happened.
              Issued and due were here; sent and paid were facts the desk
              held and never showed, so the only way to know when an invoice
              went out was to remember. */}
          <span style={{ flex: '1 1 220px', minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>
            {inv.client} · issued {when(inv.issued)}
            {inv.sentOn ? ', sent ' + inv.sentOn : ''}
            {inv.status === 'paid' ? (inv.paidOn ? ', paid ' + inv.paidOn : ', paid') : ', due ' + when(inv.due)}
          </span>
          <Money amount={inv.total} currency={invSymbol(inv)} size="md" tone={inv.status === 'overdue' ? 'owed' : 'default'} />
        </div>
      </IVS.ScreenHeader>

      <div ref={bodyRef} style={{ flex: 1, display: stacked ? 'block' : 'flex', minHeight: 0, overflowX: 'hidden', overflowY: stacked ? 'auto' : 'hidden' }}>
        <div style={{ flex: 1, minWidth: 0, overflow: 'auto', padding: around, background: 'var(--bg-page-deep)' }}>
          <div data-part="doc" ref={sheetRef} style={Object.assign({ position: 'relative', width: 794 * scale, height: (stacked && sheetH ? sheetH : 1123) * scale, margin: '0 auto' }, docFontVars)}>
            <InvoicePreview
              scale={scale}
              style={IV.paperOf && IV.paperOf(br) ? { background: IV.paperOf(br) } : undefined}
              business={docBusiness}
              client={Object.assign({}, client, {
                /* the client's phone and website ride in under its address, the
                   one block the sheet renders line by line */
                address: [client.address, [client.phone, client.website].filter(Boolean).join(' · ')].filter(Boolean).join('\n'),
              })}
              number={inv.id}
              issued={inv.issued || 'Not set'}
              due={inv.due || 'Not set'}
              status={inv.status}
              currency={invSymbol(inv)}
              lines={docLines}
              subtotal={inv.subtotal}
              taxLabel={IV.business.taxLabel}
              taxRate={IV.business.taxRate}
              tax={inv.tax}
              total={inv.total}
              paymentInstructions={window.IVPAY.payOf(inv, savedPay).length
                ? <window.IVPAY.PaymentBlock methods={window.IVPAY.payOf(inv, savedPay)} invoiceNo={inv.id} nested />
                : IV.business.payment}
              notes={notes}
              footerMessage={IV.business.footer}
              footerScript
              accent={docAccent}
            />
          </div>
        </div>

        <aside style={{ width: stacked ? 'auto' : 300, flex: '0 0 auto', overflowY: stacked ? 'visible' : 'auto', padding: stacked ? '16px 16px 40px' : '24px 22px 40px', background: 'var(--bg-page)', display: 'flex', flexDirection: 'column', gap: 16 }}>
          {inv.status === 'overdue' ? (
            <Alert tone="warning" title={inv.daysOverdue + ' days late'}>
              Export the PDF again and follow up with your client the way you usually do.
            </Alert>
          ) : null}

          {/* Reviewing is the moment you notice the document needs a sentence
              — which purchase order it answers, what the second line covers,
              that the rate changed in March. It goes on the invoice itself,
              in the Notes block above the payment details, so it reaches the
              person who has to approve it. */}
          <Card padding="md">
            <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)', marginBottom: 10 }}>Notes</div>
            <Textarea
              id="pv-notes"
              rows={4}
              value={notes}
              placeholder="Anything the client should read with this invoice"
              onChange={(e) => { setNotes(e.target.value); if (IV.setInvoiceNotes) IV.setInvoiceNotes(inv.id, e.target.value); }}
            />
            <div style={{ marginTop: 8, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
              {notes ? 'Printed on the invoice and in the PDF.' : 'Leave it empty and no note prints.'}
            </div>
          </Card>



          {window.IVDB && window.IVDB.team && window.IVTEAM && window.IVTEAM.ContactPicker ? (
            <Card padding="md">
              <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)', marginBottom: 10 }}>Contact person</div>
              {/* changeable while it is a draft; once sent it says what the client was sent */}
              {(() => {
                /* An invoice with no contact stored (made before invoices
                   named one) shows its project's owner, for display only:
                   nothing is written to it, and only a stored contact prints. */
                const T = window.IVTEAM;
                const who = !inv.contact && T.invoicePerson ? T.invoicePerson(inv) : null;
                const shown = inv.contact || (who && T.contactById ? T.contactById(who.person.id) : null);
                const hint = inv.contact
                  ? (inv.status !== 'draft' ? 'Fixed once the invoice is sent.' : null)
                  : shown
                    ? (inv.status !== 'draft'
                      ? 'The project\u2019s owner. This invoice is from before invoices had a contact person, so no one prints on it.'
                      : 'The project\u2019s owner for now. Pick someone and their name prints on the invoice.')
                    : (inv.status !== 'draft' ? 'Fixed once the invoice is sent.' : 'No one is named yet. Pick who your client should contact.');
                return (
                  <T.ContactPicker id="pv-contact" value={shown || null}
                    readOnly={inv.status !== 'draft'}
                    onChange={(c) => { if (IV.setInvoiceContact) IV.setInvoiceContact(inv.id, c); }}
                    hint={hint} />
                );
              })()}
            </Card>
          ) : null}

          <Card padding="md">
            <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)', marginBottom: 12 }}>Billed to</div>
            <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.6, color: 'var(--text-body)' }}>
              {client.contact}<br />
              <span style={{ color: 'var(--text-muted)' }}>{client.email}</span>
            </div>
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 14, borderTop: '1px solid var(--border-hairline)' }}>
              <Button size="sm" fullWidth iconLeft="download" onClick={() => onExport && onExport(inv)}>Export PDF</Button>
              <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>We don’t email invoices for you. Send the PDF from wherever you already write to your clients.</div>
            </div>
          </Card>

          <Card padding="md">
            <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)', marginBottom: 12 }}>Document</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {/* The size the PDF is built at. A Template picker sat above it
                  offering three designs that were never drawn; it is gone
                  rather than left to promise them. */}
              <C.StatePicker
                id="pv-paper"
                label="Page size"
                options={['A4', 'US Letter']}
                defaultValue={pageSize === 'Letter' ? 'US Letter' : 'A4'}
                onChange={(x) => onPageSize && onPageSize(x === 'US Letter' ? 'Letter' : 'A4')}
              />
            </div>
          </Card>
        </aside>
      </div>
    </React.Fragment>
  );
}

Object.assign(window, { InvoicePreviewScreen });
/* And into IVS directly: the design system publishes template screens
   under these same global names, so nothing may snapshot window.* later. */
Object.assign(window.IVS, { InvoicePreviewScreen });

})();

/* ===== reports.jsx ===== */
(function(){
const IVS = window.IVS;
const C = window.IVC;
const { Card, KpiCard, Money, Duration, RevenueSummary, SegmentedControl, DataTable, StatusIndicator, Button, Badge, EmptyState } = window.DaylineDesignSystem_8d2489;

function ReportsScreen({ recentCur }) {
  const IV = window.IV;
  /* In a team's space, the report can be one member's: their time, and what
     their time is worth. Invoices and fixed prices belong to the team, so a
     member's figures are counted from their own entries (e.by) instead. */
  /* The member is the one choice every screen shares (IVTEAM.useMember):
     you, until you pick someone else or All members. */
  const T = window.IVTEAM;
  const who = T && T.useMember ? T.useMember() : { member: '', name: '' };
  const member = who.member;
  const memberName = member ? (who.name || 'This member') : '';
  const theirs = (e) => !member || e.by === member;
  const hourlyValue = (e) => {
    const pr = IV.projectById ? IV.projectById(e.project) : null;
    return pr && pr.model === 'hourly' ? ((e.minutes || 0) / 60) * (Number(pr.rate) || 0) : 0;
  };
  const [range, setRange] = React.useState('6 months');
  /* Every one of these ended on 7 September 2026 — the sample's Monday —
     including the three range labels, which were written out as sentences. */
  const todayIso = IV.isoForDay('today');
  const back = (days) => { const d = new Date(todayIso + 'T00:00:00'); d.setDate(d.getDate() - days); return d; };
  const [from, setFrom] = React.useState(() => {
    const d = back(0); d.setMonth(d.getMonth() - 2); d.setDate(1);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-01';
  });
  const [to, setTo] = React.useState(todayIso);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const MONTH_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const fmt = (v) => { const d = new Date(v); return isNaN(d.getTime()) ? v : d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear(); };
  const spanDays = Math.max(0, Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86400000));
  const monthSpan = (months) => {
    const end = back(0);
    const start = back(0); start.setMonth(start.getMonth() - (months - 1));
    const sameYear = start.getFullYear() === end.getFullYear();
    return MONTH_LONG[start.getMonth()] + (sameYear ? '' : ' ' + start.getFullYear())
      + ' – ' + MONTH_LONG[end.getMonth()] + ' ' + end.getFullYear();
  };
  const rangeLabel = range === 'Custom' ? fmt(from) + ' – ' + fmt(to)
    : range === '30 days' ? (back(29).getDate() + ' ' + MONTH_LONG[back(29).getMonth()] + ' – ' + back(0).getDate() + ' ' + MONTH_LONG[back(0).getMonth()] + ' ' + back(0).getFullYear())
    : range === 'Year' ? monthSpan(12)
    : monthSpan(6);
  /* Multi-currency, the simple way freelancers actually work: every invoice
     keeps the currency it was issued in, and the report converts to ONE
     reporting currency using the rate on the issue date. Native totals are
     always shown alongside, so nothing is hidden behind a conversion. */
  /* The reporting currency is the account's own. This tested the symbol for
     a Euro sign and fell back to USD for every other currency in the world. */
  const [reportCur, setReportCur] = React.useState(() => IV.business.currencyCode || (IV.business.currency === '€' ? 'EUR' : 'USD'));
  /* Rates are held against one pivot, so a new currency costs one number
     rather than a whole row and column. Sample figures — a real build reads
     these from whatever rate source the freelancer trusts. */
  const PER_USD = { USD: 1, EUR: 0.92, GBP: 0.79, INR: 83.2, CAD: 1.36, AUD: 1.52, JPY: 151, CNY: 7.24, SGD: 1.34, AED: 3.67, CHF: 0.88, BDT: 118, ZAR: 18.6, BRL: 5.05, MXN: 17.1, NGN: 1480, KES: 129, PKR: 278, PHP: 56.2, TRY: 32.3, PLN: 3.97, SEK: 10.5, NOK: 10.7, DKK: 6.86 };
  const SYMBOL = new Proxy({}, { get: (t, k) => window.IVCUR.symbol(String(k)) });
  const rateOf = (c) => PER_USD[c] || 1;
  const curOf = (inv) => inv.currency || 'USD';
  const convert = (amount, from) => (amount / rateOf(from)) * rateOf(reportCur);
  const byCurrency = IV.invoices.reduce((map, inv) => {
    const c = curOf(inv);
    map[c] = (map[c] || 0) + inv.total;
    return map;
  }, {});
  const currencies = Object.keys(byCurrency);
  const mixed = currencies.length > 1;

  /* IV.REVENUE IS A SEED ARRAY, AND THE BACKEND EMPTIES IT.

     It is six hand-written months in data.9.js, and involets-backend.js sets
     IV.revenue = [] the moment a real account is adopted, because there is no
     table behind it. So this card read $0 billed for every signed-in person
     and the chart below had nothing to draw — while the Invoices app three
     inches away showed the money perfectly well.

     Derived from the invoices instead, which also makes the range control
     mean something: a fixed six rows did not move when you chose 30 days or
     Year, so those buttons relabelled the heading and changed nothing else.

     Drafts are excluded. A draft has not been billed to anybody. */
  const asDate = (v) => {
    const raw = String(v || '').trim();
    if (!raw) return null;
    /* The database writes 2026-08-12. Built as local midnight, because the
       range bounds are local too and mixing the two moves a date by a day. */
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    if (iso) return new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));

    const d = new Date(raw);
    if (isNaN(d.getTime())) return null;
    /* The sample writes '12 Aug', with no year at all — and V8 files a bare
       day and month under 2001, which is outside every range this screen can
       ask for. So the sample's invoices were still worth nothing even after
       the figures started coming from the invoices. */
    if (!/\d{4}/.test(raw)) {
      const year = Number(todayIso.slice(0, 4));
      d.setFullYear(year);
      /* '12 Dec' read in January belongs to last year, not next December. */
      const now = new Date(todayIso + 'T00:00:00');
      if (d.getTime() - now.getTime() > 32 * 86400000) d.setFullYear(year - 1);
    }
    return d;
  };
  const rangeFrom = (() => {
    if (range === 'Custom') return asDate(from) || back(0);
    if (range === '30 days') return back(29);
    const d = back(0);
    d.setMonth(d.getMonth() - ((range === 'Year' ? 12 : 6) - 1));
    d.setDate(1);
    return d;
  })();
  const rangeTo = range === 'Custom' ? (asDate(to) || back(0)) : back(0);
  const inRange = (d) => d && d >= new Date(rangeFrom.getFullYear(), rangeFrom.getMonth(), rangeFrom.getDate())
    && d <= new Date(rangeTo.getFullYear(), rangeTo.getMonth(), rangeTo.getDate(), 23, 59, 59);

  const revenue = (() => {
    const key = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    const months = new Map();
    /* Every month in the range gets a column, so an empty one is visibly
       empty rather than missing. */
    const walk = new Date(rangeFrom.getFullYear(), rangeFrom.getMonth(), 1);
    const last = new Date(rangeTo.getFullYear(), rangeTo.getMonth(), 1);
    while (walk <= last) {
      months.set(key(walk), { label: MON[walk.getMonth()], billed: 0, unbilled: 0 });
      walk.setMonth(walk.getMonth() + 1);
    }

    if (member) {
      /* one member: the value of their billed time, on the day it was tracked */
      (IV.entries || []).forEach((e) => {
        if (!theirs(e) || !e.billed) return;
        const d = asDate(IV.entryIso ? IV.entryIso(e) : e.day);
        if (!inRange(d)) return;
        const row = months.get(key(d));
        if (row) row.billed += convert(hourlyValue(e), IV.business.currencyCode || 'USD');
      });
    } else IV.invoices.forEach((inv) => {
      if (inv.status === 'draft') return;
      const d = asDate(inv.issued);
      if (!inRange(d)) return;
      const row = months.get(key(d));
      if (row) row.billed += convert(inv.total, curOf(inv));
    });

    /* Unbilled work has no invoice and therefore no issue date, so it is
       placed on the day it was TRACKED. Hourly only: a fixed-price project's
       remaining value is not earned on any particular day, and spreading it
       across months would be inventing a number. It still counts in full
       towards the Unbilled figure above, which is not a monthly one. */
    (IV.entries || []).forEach((e) => {
      if (e.billed || e.billable === false || !theirs(e)) return;
      const project = IV.projectById ? IV.projectById(e.project) : null;
      if (!project || project.model !== 'hourly') return;
      const d = asDate(IV.entryIso ? IV.entryIso(e) : e.day);
      if (!inRange(d)) return;
      const row = months.get(key(d));
      if (row) row.unbilled += convert(((e.minutes || 0) / 60) * (Number(project.rate) || 0), IV.business.currencyCode || 'USD');
    });

    return [...months.values()];
  })();

  const billed = revenue.reduce((s, r) => s + r.billed, 0);
  const mineEntries = member ? (IV.entries || []).filter(theirs) : [];
  const mineUnbilled = mineEntries.filter((e) => !e.billed && e.billable !== false);
  const unbilled = member
    ? mineUnbilled.reduce((s, e) => s + hourlyValue(e), 0)
    : IV.projects.reduce((s, p) => s + IV.unbilledValue(p), 0);
  const unbilledCount = member
    ? mineUnbilled.filter((e) => hourlyValue(e) > 0).reduce((ids, e) => (ids.indexOf(e.project) === -1 ? ids.concat([e.project]) : ids), []).length
    : IV.projects.filter((p) => IV.unbilledValue(p) > 0).length;
  const tracked = member
    ? mineEntries.reduce((s, e) => s + (e.minutes || 0), 0)
    : IV.projects.reduce((s, p) => s + p.trackedMinutes, 0);
  const billedAll = IV.invoices.reduce((s2, inv) => s2 + convert(inv.total, curOf(inv)), 0);
  const effective = tracked ? (billed / (tracked / 60)) : 0;

  /* Export CSV: the By project table as it stands, one row a project. It
     was a button with nothing behind it. Figures are in the account's
     currency, as the table shows them. */
  const exportReport = () => {
    if (!IV.csvTable) return;
    const text = IV.csvTable(
      ['Project', 'Client', 'Status', 'Billing', 'Tracked hours', 'Billed', 'Unbilled', 'Currency'],
      IV.projects.map((p) => {
        const b = IV.billingState ? IV.billingState(p) : { status: p.billing };
        const billedValue = p.model === 'hourly' ? (p.billedMinutes / 60) * p.rate : p.billed;
        return [
          p.name, p.client || '', (b && (b.label || b.status)) || '', p.model === 'fixed' ? 'Fixed price' : 'Hourly',
          ((p.trackedMinutes || 0) / 60).toFixed(2), (Number(billedValue) || 0).toFixed(2), (Number(IV.unbilledValue(p)) || 0).toFixed(2),
          IV.business.currencyCode || 'USD',
        ];
      }),
    );
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'involets-report-' + String(range).toLowerCase().replace(/\s+/g, '-') + '.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  const head = (
      <IVS.ScreenHeader
        titleAside={T && T.MemberPicker ? <T.MemberPicker id="rp-member" width={200} /> : null}
        flows
        eyebrow={rangeLabel + (mixed ? ' · stated in ' + reportCur : '')}
        title="Reports"
        actions={
          <React.Fragment>
            <SegmentedControl size="sm" value={range} onChange={setRange} options={['30 days', '6 months', 'Year', 'Custom']} />
            <span style={{ width: 168 }}>
              <window.IVCUR.CurrencyPicker id="rp-cur" value={reportCur} recent={recentCur} onChange={setReportCur} />
            </span>
            <Button size="sm" variant="secondary" iconLeft="download" onClick={exportReport}>Export CSV</Button>
          </React.Fragment>
        }
      >
        {member ? (
          <p style={{ marginTop: 12, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
            {who.isMe ? 'Your' : memberName + '\'s'} time only. Billed and unbilled show the value of {who.isMe ? 'your' : 'their'} hourly time. Invoices and fixed prices belong to the company, so they’re left out.
          </p>
        ) : null}
        {range === 'Custom' ? (
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, marginTop: 14, flexWrap: 'wrap' }}>
            <div style={{ width: 176 }}><C.DateField id="rp-from" label="From" size="sm" value={from} onChange={setFrom} /></div>
            <div style={{ width: 176 }}><C.DateField id="rp-to" label="To" size="sm" value={to} onChange={setTo} /></div>
            <span style={{ paddingBottom: 12, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{spanDays} {spanDays === 1 ? 'day' : 'days'}</span>
          </div>
        ) : null}
      </IVS.ScreenHeader>
  );

  /* A report of nothing is four zeroes and two empty charts. Until there is
     something to count, the screen says so in one line instead. */
  if (!IV.projects.length && !IV.invoices.length) {
    return (
      <React.Fragment>
        <IVS.Scroll header={head}>
          <EmptyState
            icon="chart-no-axes-column"
            tint="sky"
            title="Nothing to report yet"
            description="Reports use your time and invoices. Track an hour and the figures appear here."
          />
        </IVS.Scroll>
      </React.Fragment>
    );
  }

  return (
    <React.Fragment>
      <IVS.Scroll header={head}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,minmax(0,1fr))', gap: 14, marginBottom: 24 }}>
          <KpiCard label="Billed" value={<Money amount={billed} size="lg" />} caption={range === 'Custom' ? spanDays + ' days' : range} icon="receipt-text" />
          <KpiCard label="Unbilled" tint="butter" value={<Money amount={unbilled} size="lg" />} caption={unbilledCount ? 'across ' + unbilledCount + (unbilledCount === 1 ? ' project' : ' projects') : 'nothing to bill'} />
          <KpiCard label="Tracked" icon="clock" value={<Duration minutes={tracked} size="lg" />} caption={member ? memberName + '\u2019s time' : 'all projects'} />
          <KpiCard label="Effective rate" value={<Money amount={effective} size="lg" />} caption="billed per tracked hour" icon="trending-up" />
        </div>

        {mixed ? (
          <Card padding="lg" style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>Billed by currency</h2>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Converted at the rate on each issue date</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {currencies.map((c) => {
                const native = byCurrency[c];
                const inReport = convert(native, c);
                const share = billedAll ? (inReport / billedAll) * 100 : 0;
                return (
                  <div key={c} style={{ display: 'grid', gridTemplateColumns: 'minmax(74px,auto) minmax(60px,2fr) minmax(96px,auto) minmax(96px,auto)', alignItems: 'center', gap: 14 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>
                      {c}
                      {c === reportCur ? <Badge tone="outline">base</Badge> : null}
                    </span>
                    <span style={{ height: 8, borderRadius: 999, background: 'var(--bar-track)', boxShadow: 'var(--shadow-press)', overflow: 'hidden' }}>
                      <span style={{ display: 'block', height: '100%', width: share + '%', borderRadius: 999, background: 'var(--bar-billed)' }} />
                    </span>
                    <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-secondary)', textAlign: 'right' }}>
                      {SYMBOL[c]}{native.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                    <span style={{ textAlign: 'right' }}>
                      <Money amount={inReport} currency={SYMBOL[reportCur]} size="sm" tone={c === reportCur ? 'default' : 'muted'} />
                    </span>
                  </div>
                );
              })}
            </div>
            <p style={{ marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--border-hairline)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>
              Every figure above this card is stated in {reportCur}. Invoices keep the currency they were issued in, so changing the reporting currency never rewrites an invoice.
            </p>
          </Card>
        ) : null}

        <Card padding="lg" style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 18 }}>
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>Billed by month{mixed ? ', in ' + reportCur : ''}</h2>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{MONTH_LONG[back(0).getMonth()]} is still open</span>
          </div>
          <RevenueSummary data={revenue} height={148} currency={IV.business.currency} />
        </Card>

        <Card padding="lg">
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', marginBottom: 16 }}>By project</h2>
          <DataTable
            rows={member
              ? IV.projects.map((p) => {
                const es = mineEntries.filter((e) => e.project === p.id);
                return {
                  id: p.id, raw: p, name: p.name, client: p.client,
                  tracked: es.reduce((t, e) => t + (e.minutes || 0), 0),
                  billedValue: es.filter((e) => e.billed).reduce((t, e) => t + hourlyValue(e), 0),
                  unbilled: es.filter((e) => !e.billed && e.billable !== false).reduce((t, e) => t + hourlyValue(e), 0),
                };
              }).filter((r) => r.tracked > 0)
              : IV.projects.map((p) => ({
                id: p.id, raw: p, name: p.name, client: p.client,
                tracked: p.trackedMinutes,
                billedValue: p.model === 'hourly' ? (p.billedMinutes / 60) * p.rate : p.billed,
                unbilled: IV.unbilledValue(p),
              }))}
            columns={[
              { key: 'name', header: 'Project', sortable: true, render: (r) => (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
                  <span style={{ width: 3, height: 20, borderRadius: 2, background: 'var(--mount-' + r.raw.tint + ')' }} />
                  <span style={{ fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{r.name}</span>
                </span>
              ) },
              { key: 'client', header: 'Client', muted: true },
              /* Derived, not read off the record — see IV.billingState. */
              { key: 'status', header: 'Status', render: (r) => {
                const b = IV.billingState ? IV.billingState(r.raw) : { status: r.raw.billing, label: undefined };
                return <StatusIndicator status={b.status} label={b.label} variant="dot" size="sm" />;
              } },
              { key: 'tracked', header: 'Tracked', align: 'right', numeric: true, sortable: true, render: (r) => <Duration minutes={r.tracked} /> },
              { key: 'billedValue', header: 'Billed', align: 'right', numeric: true, sortable: true, render: (r) => <Money amount={r.billedValue} size="sm" /> },
              { key: 'unbilled', header: 'Unbilled', align: 'right', numeric: true, sortable: true, render: (r) => <Money amount={r.unbilled} size="sm" tone={r.unbilled ? 'default' : 'muted'} /> },
            ]}
          />
        </Card>
      </IVS.Scroll>
    </React.Fragment>
  );
}

Object.assign(window, { ReportsScreen });
/* And into IVS directly: the design system publishes template screens
   under these same global names, so nothing may snapshot window.* later. */
Object.assign(window.IVS, { ReportsScreen });

})();

/* ===== settings.jsx ===== */
(function(){
const IVS = window.IVS;
const C = window.IVC;
const Icon = window.DaylineDesignSystem_8d2489.Icon;
const { Card, Tabs, Input, Textarea, Select, Toggle, Button, Avatar, MoneyInput, InvoicePreview, Divider, Alert, Badge, SegmentedControl } = window.DaylineDesignSystem_8d2489;

const ACCENTS = ['#4F5CB2', '#3B6E96', '#4C7749', '#A45C37', '#A64D47', '#8E7020', '#35312B'];

/* The rail, in the order a freelancer would set a desk up: the business
   first, then how it bills, then the desk itself, then the account. */
const SETTINGS_SECTIONS = [
  /* Companies in the personal space, where it lists them all; Company in a
     company's own space, where it is that company. */
  { id: 'business', label: 'Company', labelPersonal: 'Companies', icon: 'building-2', tint: 'peach' },
  /* In the personal space Company lists your companies, and your own
     letterhead and invoice branding are here; in a company's space its
     details are on Company and its logo, colours and type here. */
  /* a company's members, roles and invitations; only in a company's space */
  { id: 'people', label: 'People', icon: 'users', tint: 'sky', company: true },
  { id: 'brand', label: 'Branding', icon: 'palette', tint: 'lavender' },
  { id: 'invoicing', label: 'Invoicing', icon: 'file-text', tint: 'sage' },
  { id: 'tracking', label: 'Time tracking', icon: 'clock', tint: 'sky' },
  { id: 'wallpaper', label: 'Wallpaper', icon: 'image', tint: 'sky' },
  { id: 'payments', label: 'Payment', icon: 'landmark', tint: 'sage' },
  /* keys other apps read this space with (involets-keys.jsx) */
  { id: 'connections', label: 'Connections', icon: 'plug', tint: 'peach' },
  { id: 'notifications', label: 'Notifications', icon: 'bell', tint: 'butter' },
  { id: 'profile', label: 'Profile', icon: 'user', tint: 'lavender', personal: true },
  /* sign-in, security, devices and deleting the account are the person's */
  { id: 'account', label: 'Account', icon: 'shield', tint: 'cream', personal: true },
  /* the plan is the person's, so it is only in the personal space */
  { id: 'plan', label: 'Plan', icon: 'credit-card', tint: 'sage', personal: true },
];

/* Every zone the browser knows — 400-odd, and current, because it comes from
   the platform rather than a list committed here. Older engines without
   supportedValuesOf get the detected one alone, which still beats a picker
   that cannot offer anything. */
const DETECTED_ZONE = (() => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; }
})();
const ZONE_LIST = (() => {
  try {
    if (typeof Intl.supportedValuesOf === 'function') return Intl.supportedValuesOf('timeZone');
  } catch (e) { /* fall through */ }
  return [DETECTED_ZONE, 'UTC'];
})();
const NOW_IN = (tz) => {
  try {
    return new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: tz });
  } catch (e) { return '\u2014'; }
};

/* Everything under Defaults was an uncontrolled input with a hard-coded
   defaultValue and no handler: it could be typed in and it saved nothing.
   These write to IV.business and bump, which is what the store turns into a
   persist — the same path every other edit on the desk takes. */
/* The one email preference the server reads, so it is saved to the account
   (IVDB.recurring.setMail) rather than with the desk's other switches. */
function MailRecurringToggle() {
  const DS = window.DaylineDesignSystem_8d2489;
  const [on, setOn] = React.useState(() => !(window.IVDB && window.IVDB.prefs && window.IVDB.prefs.mailRecurring === false));
  return (
    <DS.Toggle id="nf-mail-recurring" checked={on} label="A recurring invoice is drafted"
      description="When a recurring project drafts its invoice, with a link to review it."
      onChange={(v) => { setOn(v); window.IVDB.recurring.setMail(v).catch(() => setOn(!v)); }} />
  );
}

function SettingsScreen({ recentCur, onCurrency, onToast, onGetExtension, onGetMac, onGetIos, tab: tabProp, onTab, brand, onBrand, wallpaper , track, onTrack, notif: notifProp, onNotif, payMethods, onPayAdd, onPayEdit, onPayDelete, onPayDefault, avatar, avatarPhoto, onAvatar, onAvatarPhoto, biz, onBiz }) {
  const photoInput = React.useRef(null);
  const IV = window.IV;
  const [, bumpDefaults] = React.useReducer((n) => n + 1, 0);
  const [connectPhone, setConnectPhone] = React.useState(false);

  /* Read off window at call time, not captured: this file is evaluated while
     the page is still assembling and the session arrives after it. */
  const auth = (window.IVDB && window.IVDB.auth) || null;
  /* The login, in order of how much it is to be trusted: the profiles row,
     then the session, then window.IV_SESSION. The business address is NOT a
     fallback here — being wrong in this particular place is what made a
     person think they were signed in as somebody else. */
  const online = !!(window.IVDB && window.IVDB.online);
  const signInEmail = (auth && auth.email && auth.email())
    || (window.IV_SESSION && window.IV_SESSION.email)
    /* Only with no backend at all, where there is no login to be wrong
       about and the sample business IS the account. Never as a fallback for
       a signed-in desk: that is the substitution this is undoing. */
    || (!online ? IV.business.email : '')
    || '';
  const confirmedOn = (() => {
    const raw = auth && auth.emailConfirmedAt ? auth.emailConfirmedAt() : '';
    if (!raw) return '';
    const d = new Date(raw);
    if (isNaN(d.getTime())) return '';
    return d.getDate() + ' ' + (IV.MONTHS_SHORT || [])[d.getMonth()] + ' ' + d.getFullYear();
  })();
  const setInvoiceDefault = (key, value) => {
    const co = window.IVDB && window.IVDB.team;
    if (co && co.role !== 'owner' && co.role !== 'admin') return;
    IV.business[key] = key === 'invoiceNext' ? Math.max(1, parseInt(value, 10) || 1) : value;
    if (IV.bump) IV.bump();
    bumpDefaults();
  };
  /* The two acts that cannot be undone ask for a second factor, if one is set. */
  /* Unconditional — see the note beside the IV2FA namespace at the top of
     this file for why it has to be, and how it can be. */
  const gate = window.IV2FA.useGate();
  /* A new sign-in address asks for a code first when 2FA is on — the act
     changes how you get in. Held here rather than in a hook from
     involets-2fa.jsx, which admin.html and extension.html do not load. */
  const [emailStep, setEmailStep] = React.useState(null);
  /* A change of address waiting for the code sent to the NEW address:
     { sent, code, busy }. Nothing about the sign-in moves until it is typed. */
  const [emailCode, setEmailCode] = React.useState(null);

  /* All three Export buttons used to raise a toast claiming the work had been
     exported and do nothing else. IV.exportFiles builds the tables; this hands
     them to the browser one at a time — staggered, because a browser that gets
     five synchronous downloads drops four of them. */
  const runExport = (kind) => {
    const files = (IV.exportFiles && IV.exportFiles(kind)) || [];
    if (!files.length) { onToast({ tone: 'warning', message: 'Nothing to export yet' }); return; }
    files.forEach((f, n) => setTimeout(() => {
      const url = URL.createObjectURL(new Blob([f.text], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = f.name;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }, n * 350));
    onToast({ tone: 'success', message: files.length === 1 ? f1Name(files) : files.length + ' files exported' });
  };
  const f1Name = (files) => files[0].name.replace(/^involets-|\.csv$/g, '').replace(/-/g, ' ') + ' exported';
  const [ownTab, setOwnTab] = React.useState('business');
  const notif = notifProp || {};
  /* WHICH SPACE these settings are for. Company, Invoicing and Payment are
     the space's: in a company's space they are the company's, which its
     owner and admins change and its members read. Plan is the person's and
     shows only in the personal space. ('team' was the old Team tab, now
     folded into Company.) */
  const company = (window.IVDB && window.IVDB.team) || null;
  const canEdit = !company || company.role === 'owner' || company.role === 'admin';
  const sections = SETTINGS_SECTIONS.filter((sec) => !(sec.personal && company) && !(sec.company && !company));
  const asked = tabProp || ownTab;
  const tab = asked === 'team' || ((asked === 'plan' || asked === 'account' || asked === 'profile') && company) || (asked === 'people' && !company) ? 'business' : asked;
  const setTab = onTab || setOwnTab;
  /* The details on show: the person's own business through the desk's
     state, or the company's straight off IV.business, which the backend
     loaded for this space and saves with it. */
  const bizNow = company ? IV.business : biz;
  const onBizNow = company
    ? (patch) => { if (!canEdit) return; Object.assign(IV.business, patch); if (IV.bump) IV.bump(); }
    : onBiz;
  const locked = company && !canEdit ? { readOnly: true } : {};
  const lockHint = 'Only ' + (company ? company.name : 'the company') + "'s owner and admins can change them.";
  const [accent, setAccent] = React.useState(IV.business.accent);
  /* On a phone the sections are a list of their own and each opens full
     screen, with a way back to the list. Arriving at a particular section
     (Company settings, from the space switcher) opens it directly. */
  const phone = window.usePhone ? window.usePhone() : false;
  const [phoneList, setPhoneList] = React.useState(tab === 'business');
  const pick = (id) => { setTab(id); setPhoneList(false); };

  /* Export is the space's: on Account in the personal space, and on a
     company's Company tab (Account is the person's, so a company has none). */
  const exportCard = (
    <Card padding="lg">
      <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', marginBottom: 6 }}>Export</h2>
      <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', marginBottom: 18 }}>{company ? 'Everything ' + company.name + ' has tracked and invoiced, as CSV.' : 'Everything you have tracked and invoiced, as CSV.'}</p>
      <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap' }}>
        <Button variant="secondary" size="sm" iconLeft="download" onClick={() => runExport('entries')}>Time entries</Button>
        <Button variant="secondary" size="sm" iconLeft="download" onClick={() => runExport('invoices')}>Invoices</Button>
        {/* Everything is the one export worth a second factor: it is
           the whole business in one file. */}
        <Button variant="ghost" size="sm" iconLeft="download" onClick={() => gate.request('Exporting everything', () => runExport('all'))}>Everything</Button>
      </div>
    </Card>
  );

  return (
    <React.Fragment>
      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        <nav aria-label="Settings sections" style={phone
          ? { display: phoneList ? 'block' : 'none', flex: 1, minWidth: 0, padding: '12px 12px 40px', overflowY: 'auto' }
          : { flex: '0 0 auto', width: 214, background: 'var(--surface-sunken)', padding: 12, overflowY: 'auto' }}>
          <div style={{ display: phone ? 'none' : 'flex', alignItems: 'center', gap: 10, padding: '4px 8px 14px' }}>
            <window.IVICONS.AppIcon app="settings" size={34} />
            <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>Settings</span>
          </div>
          {sections.map((sec) => {
            const on = tab === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => pick(sec.id)}
                aria-current={on && !phone ? 'page' : undefined}
                style={{
                  display: 'flex', alignItems: 'center', gap: 11, width: '100%', minHeight: phone ? 52 : 40, padding: phone ? '10px 14px' : '7px 10px', marginBottom: phone ? 8 : 3,
                  border: 'none', borderRadius: 'var(--radius-md)',
                  background: phone || on ? 'var(--surface-card)' : 'transparent',
                  boxShadow: phone || on ? 'var(--highlight-soft), var(--shadow-xs)' : 'none',
                  textAlign: 'left', cursor: 'pointer',
                  transition: 'background var(--dur-fast) var(--ease-standard)',
                }}
              >
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 26, height: 26, flex: '0 0 auto', borderRadius: 'var(--radius-sm)', background: 'var(--paper-' + sec.tint + ')', color: 'var(--ink-' + sec.tint + ')' }}>
                  <Icon name={sec.icon} size={14} />
                </span>
                <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: on && !phone ? 'var(--fw-medium)' : 'var(--fw-regular)', color: on || phone ? 'var(--text-title)' : 'var(--text-secondary)' }}>{(!company && sec.labelPersonal) || sec.label}</span>
                {on || phone ? <Icon name="chevron-right" size={13} color="var(--text-faint)" /> : null}
              </button>
            );
          })}
        </nav>

        <div style={{ flex: 1, minWidth: 0, display: phone && phoneList ? 'none' : 'flex', flexDirection: 'column', minHeight: 0 }}>
      {phone ? (
        <button type="button" onClick={() => setPhoneList(true)} style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '12px 12px 0', border: 'none', background: 'transparent', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', cursor: 'pointer', alignSelf: 'flex-start' }}>
          <Icon name="chevron-left" size={16} />All settings
        </button>
      ) : null}
      {tab === 'wallpaper' ? (
        wallpaper
      ) : (
      <IVS.Scroll width={780}>
        {tab === 'people' && company ? (
          window.IVTEAM && window.IVTEAM.CompanyPeople
            ? <div style={{ maxWidth: 720 }}><window.IVTEAM.CompanyPeople onToast={onToast} /></div>
            : null
        ) : tab === 'connections' ? (
          window.IVKEYS && window.IVKEYS.Connections
            ? <window.IVKEYS.Connections key={company ? company.id : ''} company={company} canEdit={canEdit} onToast={onToast} />
            : null
        ) : tab === 'plan' ? (
          window.IVTEAM && window.IVTEAM.PlanSettings ? <window.IVTEAM.PlanSettings onToast={onToast} /> : null
        ) : tab === 'payments' ? (
          <window.IVPAY.PaymentMethodsScreen
            readOnly={company && !canEdit ? company.name + "'s payment methods, printed on its invoices. " + lockHint : null}
            methods={payMethods || []}
            onAdd={onPayAdd}
            onEdit={onPayEdit}
            onDelete={onPayDelete}
            onDefault={onPayDefault}
          />
        ) : tab === 'notifications' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 720 }}>
            <Card padding="lg">
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', marginBottom: 4 }}>On the desk</h2>
              <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', marginBottom: 18, textWrap: 'pretty' }}>
                We only tell you about things you can act on. Nothing here emails a client or leaves your desk.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <Toggle id="nf-on" checked={notif.on !== false} onChange={(v) => onNotif({ on: v })} label="Show notifications" description="Turn this off to silence the bell. Notices still go into the record, so you miss nothing." />
                <Divider />
                {[
                  ['overdue', 'An invoice goes overdue', 'When an invoice passes its due date.'],
                  ['unbilled', 'Unbilled work builds up', 'When tracked time is worth invoicing.'],
                  ['recurring', 'A recurring invoice is drafted', 'When a recurring project drafts its invoice for the period.'],
                  ['timer', 'The timer is still running', 'If it\u2019s still running after the end of the day.'],
                  ['apps', 'Apps and updates', 'When you install an app, or one you have gets an update.'],
                  ['fromApps', 'Notices from installed apps', 'Reminders, spending summaries, quotes, or whatever else each app sends.'],
                ].map(([k, label, desc]) => (
                  <Toggle key={k} id={'nf-' + k} disabled={notif.on === false} checked={notif[k] !== false} onChange={(v) => onNotif({ [k]: v })} label={label} description={desc} />
                ))}
              </div>
            </Card>

            <Card padding="lg">
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', marginBottom: 4 }}>By email</h2>
              <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', marginBottom: 18, textWrap: 'pretty' }}>
                {/* The account's address, not the company's: a notice about
                    your own desk goes to the person, and the address on the
                    invoices may be a shared one nobody reads. */}
                We send these to {signInEmail || IV.business.email}, so they reach you when Involets is closed. The notices above show only while the desk is open.
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <Toggle id="nf-mail-week" checked={notif.mailWeekly !== false} onChange={(v) => onNotif({ mailWeekly: v })} label="Weekly summary" description="Every Monday morning: the hours you tracked and what’s still unbilled." />
                <Toggle id="nf-mail-overdue" checked={notif.mailOverdue !== false} onChange={(v) => onNotif({ mailOverdue: v })} label="An invoice goes overdue" description="When an invoice passes its due date." />
                <Toggle id="nf-mail-paid" checked={notif.mailPaid !== false} onChange={(v) => onNotif({ mailPaid: v })} label="An invoice is paid" />
                {/* Kept on the account, not the desk: the server sends it, when
                    the desk may well be closed (convex/recurring.ts). */}
                {window.IVDB && window.IVDB.recurring ? (
                  <MailRecurringToggle />
                ) : null}
                <Toggle id="nf-mail-news" checked={!!notif.mailNews} onChange={(v) => onNotif({ mailNews: v })} label="Product news" description="A few emails a year. Off by default." />
              </div>
            </Card>

            <Card padding="lg">
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', marginBottom: 18 }}>When one arrives</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <Toggle id="nf-badge" disabled={notif.on === false} checked={notif.badge !== false} onChange={(v) => onNotif({ badge: v })} label="Count on the bell" description="How many notices are unread, shown in the menu bar." />
                <Toggle id="nf-toast" disabled={notif.on === false} checked={notif.toast !== false} onChange={(v) => onNotif({ toast: v })} label="Show a passing toast" description="A short message in the corner of the desk that fades away." />
                <Divider />
                <C.StatePicker
                  id="nf-keep"
                  label="Keep read notices for"
                  value={String(notif.keep || 150)}
                  onChange={(v) => onNotif({ keep: Number(v) })}
                  options={[{ value: '50', label: '50 notices' }, { value: '150', label: '150 notices' }, { value: '400', label: '400 notices' }]}
                />
              </div>
              <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap', marginTop: 18 }}>
                <Button size="sm" variant="secondary" iconLeft="check" onClick={() => onNotif({ $markAll: true })}>Mark everything read</Button>
                <Button size="sm" variant="ghost" iconLeft="trash-2" onClick={() => onNotif({ $clear: true })}>Clear the record</Button>
              </div>
            </Card>
          </div>
        ) : tab === 'business' && !company ? (
          window.IVTEAM && window.IVTEAM.CompanyList
            ? <window.IVTEAM.CompanyList onToast={onToast} onPlan={() => setTab('plan')} />
            : null
        ) : tab === 'brand' && company ? (
          /* A company's logo, colours and type, on their own tab. Its owner
             and admins change them; for a member the desk refuses (brandNow). */
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {!canEdit ? (
              <p style={{ margin: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>{company.name}'s branding is on every invoice it sends. {lockHint}</p>
            ) : null}
            <div style={!canEdit ? { pointerEvents: 'none' } : undefined}>
              <IVS.BrandScreen brand={brand} onChange={onBrand} onToast={onToast} biz={bizNow} embedded />
            </div>
          </div>
        ) : tab === 'business' || tab === 'brand' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div>
              <Card padding="lg">
                {company && window.IVTEAM && window.IVTEAM.CompanyHead ? (
                  <div style={{ marginBottom: 22 }}><window.IVTEAM.CompanyHead onToast={onToast} /></div>
                ) : null}
                <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', marginBottom: 4 }}>{company ? 'Company details' : 'Who you are'}</h2>
                <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', marginBottom: 20 }}>
                  {company
                    ? (canEdit ? 'These appear at the top of every invoice ' + company.name + ' sends.' : 'These appear at the top of every invoice ' + company.name + ' sends. ' + lockHint)
                    : 'This appears at the top of every invoice you send.'}
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {/* In a company the name IS the company's: the space's
                     name follows it, once the field is left. */}
                  <Input id="s-name" label={company ? 'Company name' : 'Business name'} {...locked} value={bizNow.name || ''}
                    onChange={(e) => onBizNow({ name: e.target.value })}
                    onBlur={company && canEdit ? (e) => {
                      const next = String(e.target.value || '').trim();
                      const api = window.IVDB && window.IVDB.teams;
                      if (next && next !== company.name && api && api.rename) {
                        api.rename(company.id, next).catch((err) => onToast({ tone: 'danger', message: err.message }));
                      }
                    } : undefined}
                    hint={company ? 'The name on its invoices and in the space menu' : 'The name your invoices come from. Your own name is under Profile.'} />
                  {/* A company is not a person. When the business name is not
                     already somebody's name, an invoice that names nobody gives
                     a client chasing it nothing to chase. Both are optional and
                     neither prints when empty. */}
                  {/* A company has no one contact: each invoice names one of its
                     people (IVTEAM.ContactPicker), so the fields are personal-only. */}
                  {company ? (
                    <div style={{ ...{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px 14px', borderRadius: 'var(--radius-md)', background: 'var(--surface-sunken)' } }}>
                      <Icon name="user-round" size={16} color="var(--text-muted)" />
                      <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>
                        Each invoice names a contact person from {company.name}. You pick them when you make the invoice; until you do, it's the project's owner. Their name, designation, email and phone come from their own personal space.
                      </span>
                    </div>
                  ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 16 }}>
                      <Input id="s-contact-name" label="Contact person" {...locked} value={bizNow.contactName || ''} onChange={(e) => onBizNow({ contactName: e.target.value })} placeholder="Optional" />
                      <Input id="s-contact-title" label="Designation" {...locked} value={bizNow.contactTitle || ''} onChange={(e) => onBizNow({ contactTitle: e.target.value })} placeholder="Optional" hint="Both print under the name on every invoice" />
                    </div>
                  )}
                  <Textarea id="s-addr" label="Address" rows={3} {...locked} value={bizNow.address || ''} onChange={(e) => onBizNow({ address: e.target.value })} />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                    <Input id="s-email" label="Email" type="email" {...locked} value={bizNow.email || ''} onChange={(e) => onBizNow({ email: e.target.value })} />
                    <Input id="s-phone" label="Phone" type="tel" {...locked} value={bizNow.phone || ''} onChange={(e) => onBizNow({ phone: e.target.value })} />
                  </div>
                  <Input id="s-web" label="Website" {...locked} value={bizNow.website || ''} onChange={(e) => onBizNow({ website: e.target.value })} placeholder="Optional" />
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                    <Input id="s-taxid" label="Tax ID" {...locked} value={bizNow.taxId || ''} onChange={(e) => onBizNow({ taxId: e.target.value })} placeholder="Optional" hint="VAT, GST, EIN or BIN number" />
                    <Input id="s-reg" label="Registration number" {...locked} value={bizNow.regNumber || ''} onChange={(e) => onBizNow({ regNumber: e.target.value })} placeholder="Optional" hint="Both print on every invoice when set" />
                  </div>
                </div>
              </Card>

            </div>

            {/* In the personal space Branding is your letterhead and its look
                together; in a company the look has a Branding tab of its own. */}
            {!company ? (
              <div style={{ marginTop: 4 }}>
                <IVS.BrandScreen brand={brand} onChange={onBrand} onToast={onToast} biz={bizNow} embedded />
              </div>
            ) : null}

            {company && window.IVTEAM && window.IVTEAM.CompanyExtras ? (
              <window.IVTEAM.CompanyExtras onToast={onToast} onPlan={() => setTab('plan')} />
            ) : null}
            {company ? exportCard : null}
          </div>
        ) : tab === 'invoicing' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 620 }}>
            {company && !canEdit ? (
              <p style={{ margin: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>{company.name}'s invoice defaults. {lockHint}</p>
            ) : null}
            <Card padding="lg">
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', marginBottom: 20 }}>Defaults</h2>
              {/* a member reads these: the pickers take no pointer, the fields no typing */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16, pointerEvents: company && !canEdit ? 'none' : undefined }}>
                <Input id="s-prefix" label="Number prefix" {...locked} value={IV.business.invoicePrefix || 'INV-'} onChange={(e) => setInvoiceDefault('invoicePrefix', e.target.value)} />
                <Input id="s-next" label="Next number" {...locked} value={String(IV.business.invoiceNext == null ? 1 : IV.business.invoiceNext)} onChange={(e) => setInvoiceDefault('invoiceNext', e.target.value.replace(/\D/g, ''))} hint={'Next invoice: ' + window.IVINV.nextNumber()} />
                <window.IVCUR.CurrencyPicker
                  id="s-cur"
                  label="Currency"
                  hint="Stored as an ISO code, so currencies that share a symbol never get mixed up"
                  value={(window.IV.business.currencyCode) || 'USD'}
                  recent={recentCur}
                  onChange={(v) => { if (company && !canEdit) return; onCurrency(v); }}
                />
                <C.StatePicker id="s-terms" label="Payment terms" options={['14 days', '30 days', 'On receipt']} value={IV.business.paymentTerms || '14 days'} onChange={(v) => setInvoiceDefault('paymentTerms', typeof v === 'string' ? v : (v && v.target ? v.target.value : v))} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                <Input id="s-taxname" label="Tax name" {...locked} value={IV.business.taxLabel || ''} onChange={(e) => setInvoiceDefault('taxLabel', e.target.value)} />
                <Input id="s-taxrate" label="Tax rate" {...locked} value={String(IV.business.taxRate == null ? '' : IV.business.taxRate) + '%'} onChange={(e) => setInvoiceDefault('taxRate', Number(String(e.target.value).replace(/[^0-9.]/g, '')) || 0)} />
              </div>
            </Card>
            <Card padding="lg">
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', marginBottom: 20 }}>Payment &amp; footer</h2>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <Textarea id="s-pay" label="Payment instructions" rows={4} {...locked} value={bizNow.payment || ''} onChange={(e) => onBizNow({ payment: e.target.value })} hint="Shown in a tinted block near the bottom of every invoice" />
                <Textarea id="s-footer" label="Footer message" rows={2} serif {...locked} value={bizNow.footer || ''} onChange={(e) => onBizNow({ footer: e.target.value })} />
              </div>
            </Card>
          </div>
        ) : tab === 'tracking' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 620 }}>
            <Card padding="lg" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>Time tracking</h2>
              <Toggle
                id="s-billable"
                checked={(track || {}).billable !== false}
                onChange={(v) => onTrack({ billable: v })}
                label="New entries are billable by default"
                description="You can still mark a single entry as non-billable."
              />
              <Toggle
                id="s-round"
                checked={!!(track || {}).round}
                onChange={(v) => onTrack({ round: v })}
                label="Round entries to 15 minutes"
                description="Applies when the timer stops. Time you type in yourself stays as you typed it."
              />

              {/* The zone every clock and every "today" on the desk reads.
                  The list comes from the browser rather than a table shipped
                  here — Intl knows all of them and stays current, and a table
                  in this file would be out of date the next time a country
                  moves its clocks. Stored as an IANA name, never an offset:
                  an offset is wrong twice a year. */}
              <div>
                <label
                  htmlFor="s-timezone"
                  style={{ display: 'block', marginBottom: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}
                >
                  Time zone
                </label>
                <select
                  id="s-timezone"
                  value={(biz && biz.timeZone) || ''}
                  onChange={(e) => onBiz && onBiz({ timeZone: e.target.value })}
                  style={{
                    width: '100%', padding: '9px 11px', fontFamily: 'var(--font-sans)',
                    fontSize: 'var(--fs-body-md)', color: 'var(--text-title)',
                    background: 'var(--surface-paper)', border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-input)', boxShadow: 'var(--shadow-inset-hairline)',
                  }}
                >
                  <option value="">Detect automatically ({DETECTED_ZONE})</option>
                  {ZONE_LIST.map((z) => (
                    <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>
                  ))}
                </select>
                <div style={{ marginTop: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                  {(biz && biz.timeZone)
                    ? 'It\u2019s ' + NOW_IN((biz && biz.timeZone)) + ' there now.'
                    : 'We use this browser\u2019s time zone. It\u2019s ' + NOW_IN(DETECTED_ZONE) + ' there now.'}
                </div>
              </div>
            </Card>
            <Card padding="lg" tint="sky">
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 18, flexWrap: 'wrap' }}>
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 52, height: 52, flex: '0 0 auto', borderRadius: 'var(--radius-md)', background: 'var(--surface-paper)', border: '1px solid rgb(var(--shadow-ink) / .10)', boxShadow: 'var(--highlight-soft), var(--shadow-sm)' }}>
                  <Icon name="chrome" size={28} color="var(--ink-sky)" />
                </span>
                <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                  <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'currentColor', marginBottom: 6 }}>Chrome extension</h2>
                  <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.6, color: 'var(--text-secondary)', textWrap: 'pretty', marginBottom: 14 }}>Start and stop the timer without opening Involets. You pick a project in a small popup, and it shows today's total.</p>
                  <Button size="md" iconLeft="chrome" onClick={onGetExtension}>Add to Chrome</Button>
                </div>
              </div>
            </Card>
            {onGetMac ? (
              <Card padding="lg" tint="sky">
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 18, flexWrap: 'wrap' }}>
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 52, height: 52, flex: '0 0 auto', borderRadius: 'var(--radius-md)', background: 'var(--surface-paper)', border: '1px solid rgb(var(--shadow-ink) / .10)', boxShadow: 'var(--highlight-soft), var(--shadow-sm)' }}>
                    <Icon name="laptop" size={28} color="var(--ink-sky)" />
                  </span>
                  <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                    <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'currentColor', marginBottom: 6 }}>Mac app</h2>
                    <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.6, color: 'var(--text-secondary)', textWrap: 'pretty', marginBottom: 14 }}>The same timer in your Mac's menu bar, with the running time beside your clock. For macOS 26 or later, Apple silicon and Intel; older Macs get the previous version from the Mac app page.</p>
                    <Button size="md" iconLeft="download" onClick={onGetMac}>Download for Mac</Button>
                  </div>
                </div>
              </Card>
            ) : null}
            {/* The iPhone and iPad app (ios/), from the App Store. Connect a
                phone, the way in without typing, shows only when api/config.js
                says phones can sign in that way (PHONE_APPS); a phone signs in
                with its own email and password too. */}
            {onGetIos || (auth && auth.phonesOn && auth.phonesOn()) ? (
              <Card padding="lg" tint="sky">
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 18, flexWrap: 'wrap' }}>
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 52, height: 52, flex: '0 0 auto', borderRadius: 'var(--radius-md)', background: 'var(--surface-paper)', border: '1px solid rgb(var(--shadow-ink) / .10)', boxShadow: 'var(--highlight-soft), var(--shadow-sm)' }}>
                    <Icon name="smartphone" size={28} color="var(--ink-sky)" />
                  </span>
                  <div style={{ flex: '1 1 240px', minWidth: 0 }}>
                    <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'currentColor', marginBottom: 6 }}>iPhone and iPad app</h2>
                    <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.6, color: 'var(--text-secondary)', textWrap: 'pretty', marginBottom: 14 }}>The same timer, projects and invoices on your iPhone and iPad, with the running time on your lock screen. Sign in there with your email{auth && auth.phonesOn && auth.phonesOn() ? ', or connect it from here with a code' : ''}.</p>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      {onGetIos ? <Button size="md" iconLeft="download" onClick={onGetIos}>Get it on the App Store</Button> : null}
                      {auth && auth.phonesOn && auth.phonesOn() ? <Button size="md" variant={onGetIos ? 'secondary' : undefined} iconLeft="qr-code" onClick={() => setConnectPhone(true)}>Connect a phone</Button> : null}
                    </div>
                  </div>
                </div>
              </Card>
            ) : null}
            {connectPhone && window.IV2FA && window.IV2FA.ConnectPhone
              ? <window.IV2FA.ConnectPhone onClose={() => setConnectPhone(false)} />
              : null}
          </div>
        ) : tab === 'profile' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 620 }}>
            <Card padding="lg">
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', marginBottom: 4 }}>Profile</h2>
              <p style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)', marginBottom: 20 }}>Only you see this. Invoices show your business details.</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 18 }}>
                <window.IVAV.UserAvatar round id={avatar} photo={avatarPhoto} size={64} />
                <div style={{ flex: '1 1 220px' }}>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {/* This was hardcoded to a stock photo of somebody else —
                        a placeholder that looked like it had worked. The
                        sign-up flow has had a real picker all along; this is
                        the same one. */}
                    <Button variant="secondary" size="sm" iconLeft="upload" onClick={() => photoInput.current && photoInput.current.click()}>
                      {avatarPhoto ? 'Choose another' : 'Upload a photo'}
                    </Button>
                    {avatarPhoto ? <Button variant="ghost" size="sm" onClick={() => onAvatarPhoto('')}>Remove</Button> : null}
                    <input
                      ref={photoInput}
                      type="file"
                      accept="image/*"
                      aria-label="Upload a profile photo"
                      onChange={(e) => {
                        const file = e.target.files && e.target.files[0];
                        /* Reset first: choosing the same file twice fires no
                           change event otherwise, and the picker looks dead. */
                        e.target.value = '';
                        if (!file || !/^image\//.test(file.type)) return;
                        /* A data URL, because the picture is kept with the
                           account rather than uploaded anywhere. */
                        const r = new FileReader();
                        r.onload = () => onAvatarPhoto && onAvatarPhoto(String(r.result));
                        r.readAsDataURL(file);
                      }}
                      style={{ display: 'none' }}
                    />
                  </div>
                  <div style={{ marginTop: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Square JPG or PNG, at least 240px</div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'baseline', gap: 9, marginBottom: 10, paddingTop: 18, borderTop: '1px solid var(--border-hairline)' }}>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>Or choose one</span>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Sixteen to pick from</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(70px,1fr))', gap: 11, marginBottom: 20, paddingBottom: 20, borderBottom: '1px solid var(--border-hairline)' }}>
                {window.IVAV.LIST.map((a) => {
                  const on = !avatarPhoto && a.id === avatar;
                  return (
                    <button
                      key={a.id}
                      type="button"
                      aria-label={'Use picture ' + a.n}
                      onClick={() => onAvatar && onAvatar(a.id)}
                      style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 4, border: '2px solid ' + (on ? 'var(--text-title)' : 'transparent'), borderRadius: 'var(--radius-md)', background: on ? 'var(--surface-sunken)' : 'transparent', cursor: 'pointer', transition: 'var(--t-tactile)' }}
                    >
                      <window.IVAV.UserAvatar round id={a.id} size={52} />
                    </button>
                  );
                })}
              </div>

              {/* Both of these used to be `defaultValue` with no onChange:
                  uncontrolled inputs nothing ever read back, so typing in them
                  did nothing at all and the change was gone on the next render.
                  "What you do" was worse — a hardcoded string, not even the
                  account's. They go through biz/onBiz now, the way every field
                  on the Company pane already did.

                  Your name is NOT the business name. They were one field, and
                  editing either moved both — so renaming the business renamed
                  the person in their own menu bar. `ownerName` is the human
                  (here, the greeting, the rail); `name` is what an invoice is
                  issued by (the Company pane). A sole trader may well type the
                  same thing into both, but that is their choice to make. */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))', gap: 16 }}>
                <Input id="s-acc-name" label="Your name" value={biz.ownerName || ''} onChange={(e) => onBiz({ ownerName: e.target.value })} hint="Shown in the menu bar and the greeting" />
                <Input id="s-acc-role" label="What you do" value={biz.occupation || ''} onChange={(e) => onBiz({ occupation: e.target.value })} hint="Shown on the dashboard greeting" />
              </div>
            </Card>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, maxWidth: 620 }}>
            <Card padding="lg">
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', marginBottom: 18 }}>Sign-in</h2>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
                <div style={{ flex: '1 1 240px' }}>
                  {/* THE ADDRESS YOU SIGN IN WITH, not the one on your
                      invoices. This read IV.business.email — the Company
                      tab's address — and printed it under a heading that says
                      Sign-in, beside a Verified badge. For any account whose
                      company address is not its login, and that is most of
                      them, the screen named an address that cannot sign in. */}
                  <Input id="s-acc-email" label="Email address" defaultValue={signInEmail} />
                </div>
                {/* Asked by the server before a code is sent (account.ts);
                    an account that signs in only with Google has none. */}
                {window.IVDB && window.IVDB.auth && window.IVDB.auth.hasPassword && window.IVDB.auth.hasPassword() ? (
                  <div style={{ flex: '1 1 200px' }}>
                    <Input id="s-acc-email-pw" type="password" autoComplete="current-password" label="Current password" />
                  </div>
                ) : null}
                <Button
                  variant="secondary"
                  size="md"
                  onClick={async () => {
                    const field = document.getElementById('s-acc-email');
                    const want = field ? String(field.value || '').trim() : '';
                    const pwField = document.getElementById('s-acc-email-pw');
                    const current = pwField ? String(pwField.value || '') : '';
                    const auth = window.IVDB && window.IVDB.auth;
                    if (!auth || !auth.changeEmail) {
                      /* No backend: this desk has no login to change. */
                      onToast({ tone: 'neutral', message: 'Sign in to change your address' });
                      return;
                    }
                    const st = auth.twofa ? await auth.twofa() : null;
                    if (st && st.on && st.aal !== 'aal2' && !emailStep && window.IV2FA.StepUp) {
                      /* Ask, then press the button again on the person's
                         behalf with the session now through a code. */
                      const btn = document.activeElement;
                      setEmailStep({ run: () => { if (btn && btn.click) btn.click(); } });
                      return;
                    }
                    if (pwField && !current) {
                      onToast({ tone: 'critical', message: 'Enter your current password to change your address' });
                      return;
                    }
                    const r = await auth.changeEmail(want, current);
                    if (r && r.error) {
                      if (field) field.value = signInEmail;
                      onToast({ tone: 'critical', message: r.error });
                      return;
                    }
                    /* A code went to the new address; the sign-in moves when
                       it is typed below, and not before. */
                    setEmailCode({ sent: r && r.sent, code: '', busy: false });
                  }}
                >Change email</Button>
              </div>
              {emailCode ? (
                <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap', marginBottom: 8 }}>
                  <div style={{ flex: '1 1 240px' }}>
                    <Input
                      id="s-acc-email-code"
                      label={'Code sent to ' + emailCode.sent}
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      value={emailCode.code}
                      onChange={(e) => setEmailCode(Object.assign({}, emailCode, { code: String(e.target.value || '').replace(/\D/g, '').slice(0, 8) }))}
                      hint="You sign in with the new address once you confirm it"
                    />
                  </div>
                  <Button
                    variant="primary"
                    size="md"
                    disabled={emailCode.busy || emailCode.code.length < 8}
                    onClick={async () => {
                      const auth = window.IVDB && window.IVDB.auth;
                      setEmailCode(Object.assign({}, emailCode, { busy: true }));
                      const r = await auth.confirmEmail(emailCode.code);
                      if (r && r.error) {
                        setEmailCode(Object.assign({}, emailCode, { busy: false }));
                        onToast({ tone: 'critical', message: r.error });
                        return;
                      }
                      const field = document.getElementById('s-acc-email');
                      if (field) field.value = r.email;
                      const pwField = document.getElementById('s-acc-email-pw');
                      if (pwField) pwField.value = '';
                      setEmailCode(null);
                      onToast({ tone: 'success', message: 'You sign in as ' + r.email + ' now. Your other devices are signed out.' });
                    }}
                  >Confirm</Button>
                  <Button variant="ghost" size="md" onClick={() => setEmailCode(null)}>Cancel</Button>
                </div>
              ) : null}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 20 }}>
                {/* The date here was the literal "Confirmed 4 March 2026" — a
                    claim about somebody's account, written at design time and
                    shown to everybody. It is the real one or it is nothing. */}
                {confirmedOn ? <Badge tone="success">Verified</Badge> : null}
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                  {confirmedOn ? 'Confirmed ' + confirmedOn : 'Not confirmed yet'}
                </span>
              </div>
              <Divider spacing={4} />
              <div style={{ marginTop: 18 }}>
                <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', marginBottom: 14 }}>Password</div>
                {/* Real now: through /api/session, which asks an account
                    with 2FA for a code first. This form used to toast
                    "Password updated" and change nothing. */}
                {window.IV2FA && window.IV2FA.PasswordForm ? <window.IV2FA.PasswordForm onToast={onToast} /> : null}
              </div>
            </Card>

            <Card padding="lg">
              <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)', marginBottom: 18 }}>Security</h2>
              {/* Two-factor enforced by the server (convex/twofa.ts, the rule
                 of migration 0029) — see involets-2fa.jsx. */}
              {window.IV2FA ? <window.IV2FA.SecurityPanel onToast={onToast} /> : null}
              <Divider spacing={20} />
              <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)', marginBottom: 10 }}>Where you are signed in</div>
              {/* auth.sessions as it is — see Sessions in involets-2fa.jsx.
                  These three rows were typed into the screen, and both
                  buttons only showed a toast. */}
              {window.IV2FA && window.IV2FA.Sessions ? <window.IV2FA.Sessions onToast={onToast} /> : null}
            </Card>

            {exportCard}

            {/* The real thing now (involets-2fa.jsx): it asks for the address
                typed back and, on a 2FA account, a code, then deletes. */}
            {window.IV2FA && window.IV2FA.DeleteAccount
              ? <window.IV2FA.DeleteAccount onToast={onToast} />
              : <Alert tone="danger" title="Delete account">Open Settings again in a moment to delete your account.</Alert>}
            {gate.node}
            {emailStep && window.IV2FA.StepUp ? (
              <window.IV2FA.StepUp
                what="A new sign-in address"
                onClose={() => setEmailStep(null)}
                onPass={() => { const s2 = emailStep; setTimeout(() => s2 && s2.run(), 0); }}
              />
            ) : null}
          </div>
        )}
      </IVS.Scroll>
      )}
        </div>
      </div>
    </React.Fragment>
  );
}

Object.assign(window, { SettingsScreen });
/* And into IVS directly: the design system publishes template screens
   under these same global names, so nothing may snapshot window.* later. */
Object.assign(window.IVS, { SettingsScreen });

})();
