/* Involets on mobile.

   Not the desktop compressed: a phone home screen with the timer pinned above
   the app tiles, apps that open as full-height sheets, and a dock that never
   leaves. Because a phone has no right-click, every object menu is a bottom
   ACTION SHEET reachable two ways — touch and hold the object, or tap the "⋯"
   in the sheet header. Destructive actions still go through a confirmation. */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const {
  Wallpaper, Duration, Money, Card, Button, IconButton, Icon, Logo, Avatar,
  TimerButton, TimeEntryRow, TimeEntryEditor, ProjectCard, ClientCard, Input, Field, Select, Checkbox, Textarea, Toggle,
  BillingProgress, ProjectStatus, InvoiceStatus, KpiCard, RevenueSummary, Alert, Toast,
  ConfirmDialog, EmptyState, Tag, SegmentedControl, StatusIndicator, Divider, SearchField,
} = DS;

/* The desk's saved state, which is where the things an invoice needs that the
   store does not hold live: the brand, the payment details, and which add-on
   apps this person actually has. The phone never read it, so on a phone those
   things did not exist. Read once -- it is one person's desk whichever screen
   they are looking at it on. */
const STORE = 'involet.desktop.v7';
function deskState() {
  try { return JSON.parse(window.localStorage.getItem(STORE) || '{}') || {}; }
  catch (e) { return {}; }
}

/* "Now", the same two things it is on the desk (involets-desktop.jsx): the
   reader's own clock when there is a backend behind this, and 7 September
   2026 when there is not, so the sample looks identical in every screenshot.
   The phone had the frozen date TYPED INTO THE MARKUP instead, which meant it
   stayed 7 September for people with a real account too. */
const FROZEN_DATE = new Date(2026, 8, 7, 14, 20, 0);
const baseDate = () => ((window.IVDB && window.IVDB.online) ? new Date() : FROZEN_DATE);

const APPS = {
  time: { label: 'Time', icon: 'clock', tint: 'sky' },
  projects: { label: 'Projects', icon: 'folder', tint: 'butter' },
  clients: { label: 'Clients', icon: 'building-2', tint: 'peach' },
  invoices: { label: 'Invoices', icon: 'file-text', tint: 'sage' },
  reports: { label: 'Reports', icon: 'chart-no-axes-column', tint: 'cream' },
  support: { label: 'Support', icon: 'life-buoy', tint: 'sage' },
  settings: { label: 'Settings', icon: 'settings', tint: 'cream' },
};

/* THE SAME ICONS THE DESK HAS.
 *
 * The phone drew its own: a Lucide glyph on a tinted square, which is what
 * the design system's AppTile offers and is a perfectly good tile — and is
 * not the icon Involets has. Time on the desk is a drawn clock with a
 * ground and a lip and a shadow under it; on the phone it was a line
 * drawing of a clock in a blue box. Two icon sets for seven apps, and the
 * one people would see first was the one nobody had drawn.
 *
 * IVICONS.AppIcon is the desk's, and it already knows what to do with an app
 * that has no artwork -- a store app published from the console falls back to
 * its category glyph on its own stationery -- so the phone passes both and
 * lets it choose. */
function AppArt({ app, icon, tint, size, lift }) {
  const ICONS = window.IVICONS;
  if (ICONS && ICONS.AppIcon) return <ICONS.AppIcon app={app} icon={icon} tint={tint} size={size} lift={lift} />;
  /* icons.jsx is one of seventeen files loading in parallel; until it has
     run, the tile keeps its shape rather than collapsing the grid. */
  return <span style={{ display: 'block', width: size, height: size, borderRadius: Math.round(size * 0.225), background: 'var(--paper-' + (tint || 'cream') + ')' }} />;
}

/* A tile on the home screen: the icon, and its name under it. The shape is
   the one AppTile drew -- 72 wide, the label a sans 11 in the secondary ink
   -- so only the artwork inside it has changed. */
function HomeTile({ app, label, icon, tint, badge, onOpen }) {
  const [press, setPress] = React.useState(false);
  return (
    <button
      type="button"
      onClick={onOpen}
      onPointerDown={() => setPress(true)}
      onPointerUp={() => setPress(false)}
      onPointerLeave={() => setPress(false)}
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7,
        width: 72, padding: 0, border: 'none', background: 'transparent', cursor: 'pointer',
        transform: press ? 'scale(.92)' : 'none',
        transition: 'transform var(--dur-base) var(--ease-out-soft)',
      }}
    >
      <span style={{ position: 'relative', display: 'flex' }}>
        <AppArt lift app={app} icon={icon} tint={tint} size={56} />
        {badge ? (
          <span style={{ position: 'absolute', top: -3, right: -3, minWidth: 18, height: 18, padding: '0 5px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 999, background: 'var(--status-overdue)', color: 'var(--surface-paper)', fontFamily: 'var(--font-sans)', fontSize: 10, fontWeight: 'var(--fw-semibold)' }}>{badge}</span>
        ) : null}
      </span>
      <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, lineHeight: 1.2, color: 'var(--text-secondary)', textAlign: 'center', width: '100%', overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
    </button>
  );
}

/* The day a list of entries belongs to.

   This was the design system's DailyTimeSummary, which puts the day, the
   date, the entry count, the non-billable chip and the total across ONE
   line. At 375px that line has nowhere to go, and it came apart in the
   middle: "Today Mon 7 Sep 4 [45m non-billable] entries 5h 47m", with the
   word "entries" orphaned two lines below the number it belongs to. A phone
   gets the two facts it scans on the first line and the rest underneath,
   as one readable sentence. */
function DaySummary({ label: dayLabel, date, minutes, billableMinutes, entryCount }) {
  const off = Math.max(0, minutes - (billableMinutes || 0));
  const bits = [date, entryCount + (entryCount === 1 ? ' entry' : ' entries')]
    .concat(off ? [Duration.format ? Duration.format(off) + ' non-billable' : off + 'm non-billable'] : [])
    .filter(Boolean);
  return (
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap', padding: '0 4px 6px' }}>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{dayLabel}</span>
        <span style={{ display: 'block', marginTop: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{bits.join(' · ')}</span>
      </span>
      <Duration minutes={minutes} size="md" />
    </div>
  );
}

/* touch and hold — the phone's context menu */
function useHold(fire, delay) {
  const timer = React.useRef(null);
  const start = React.useRef(null);
  const fired = React.useRef(false);
  const clear = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; };
  return {
    fired: () => fired.current,
    handlers: {
      onPointerDown: (e) => {
        start.current = { x: e.clientX, y: e.clientY };
        fired.current = false;
        clear();
        timer.current = setTimeout(() => { fired.current = true; fire(); setTimeout(() => { fired.current = false; }, 700); }, delay || 420);
      },
      onPointerMove: (e) => {
        if (!start.current || !timer.current) return;
        if (Math.abs(e.clientX - start.current.x) > 10 || Math.abs(e.clientY - start.current.y) > 10) clear();
      },
      onPointerUp: clear,
      onPointerCancel: clear,
      onContextMenu: (e) => e.preventDefault(),
    },
  };
}

function StatusBar({ tone }) {
  /* A real phone already has one, drawn by the operating system. */
  if (useRealPhone()) return <div style={{ height: 'env(safe-area-inset-top, 0px)', flex: '0 0 auto' }} />;
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 44, padding: '0 26px', flex: '0 0 auto', fontFamily: 'var(--font-sans)', fontSize: 13, fontWeight: 600, color: tone || 'var(--text-title)' }}>
      <span style={{ fontVariantNumeric: 'tabular-nums' }}>{new Date().toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true })}</span>
      <span style={{ display: 'flex', gap: 5, alignItems: 'center', opacity: 0.75 }}>
        <Icon name="signal" size={14} /><Icon name="wifi" size={14} /><Icon name="battery-full" size={17} />
      </span>
    </div>
  );
}

/* True when the viewport IS a phone rather than a window looking at one. */
function useRealPhone() {
  const read = () => typeof window.matchMedia === 'function'
    && window.matchMedia('(max-width: 520px)').matches;
  const [is, setIs] = React.useState(read);
  React.useEffect(() => {
    const on = () => setIs(read());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return is;
}

function Phone({ children }) {
  /* On the device itself: no bezel, no rounded corner, no dead margin — the
     app fills the screen and the browser's own chrome is the frame. */
  if (useRealPhone()) {
    return (
      /* Same layout context as the framed one below — a flex column. The
         children are built as a header, a scrolling body and a dock; handed a
         plain block they have nothing to divide, which is how the device that
         matters most got the one branch that did not lay out. */
      <div style={{
        position: 'relative', width: '100%', height: '100dvh', minHeight: 480,
        overflow: 'hidden', background: 'var(--bg-page)',
        display: 'flex', flexDirection: 'column',
      }}>
        {children}
      </div>
    );
  }
  return (
    <div style={{ width: 390, height: 844, flex: '0 0 auto', padding: 11, borderRadius: 54, background: 'var(--warm-900)', boxShadow: 'var(--shadow-float)' }}>
      <div style={{ position: 'relative', height: '100%', borderRadius: 44, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>{children}</div>
    </div>
  );
}

/* ---------- bottom action sheet ---------- */
function ActionSheet({ sheet, onClose }) {
  if (!sheet) return null;
  return (
    <React.Fragment>
      <div onPointerDown={onClose} style={{ position: 'absolute', inset: 0, zIndex: 190, background: 'rgb(var(--shadow-ink) / .34)', animation: 'iv-fade var(--dur-fast) var(--ease-standard) both' }} />
      <div style={{ position: 'absolute', left: 8, right: 8, bottom: 10, zIndex: 191, animation: 'iv-enter-up var(--dur-base) var(--ease-out-soft) both' }}>
        <div style={{ borderRadius: 'var(--radius-sheet)', overflow: 'hidden', background: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', boxShadow: 'var(--highlight-soft), var(--shadow-float)' }}>
          {sheet.title ? (
            <div style={{ padding: '14px 18px 12px', borderBottom: '1px solid var(--border-hairline)' }}>
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}>{sheet.title}</div>
              {sheet.subtitle ? <div style={{ marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{sheet.subtitle}</div> : null}
            </div>
          ) : null}
          {sheet.items.map((it, i) => (
            <button
              key={i}
              type="button"
              onClick={() => { onClose(); if (it.onSelect) it.onSelect(); }}
              style={{
                display: 'flex', alignItems: 'center', gap: 13, width: '100%', minHeight: 'var(--touch-min)',
                padding: '0 18px', border: 'none', borderTop: i ? '1px solid var(--border-hairline)' : 'none',
                background: 'transparent', color: it.danger ? 'var(--ink-coral)' : 'var(--text-body)',
                fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', textAlign: 'left', cursor: 'pointer',
              }}
            >
              <Icon name={it.icon || 'circle'} size={18} color={it.danger ? 'var(--ink-coral)' : 'var(--text-muted)'} />
              <span style={{ flex: 1 }}>{it.label}</span>
              {it.hint ? <span style={{ fontSize: 'var(--fs-body-sm)', color: 'var(--text-faint)' }}>{it.hint}</span> : null}
            </button>
          ))}
        </div>
        <Button fullWidth variant="secondary" style={{ marginTop: 8, height: 'var(--touch-min)' }} onClick={onClose}>Cancel</Button>
      </div>
    </React.Fragment>
  );
}

/* ---------- form sheet (add / edit time) ---------- */
function FormSheet({ open, title, onClose, onSave, saveLabel, children }) {
  if (!open) return null;
  return (
    <React.Fragment>
      <div onPointerDown={onClose} style={{ position: 'absolute', inset: 0, zIndex: 200, background: 'rgb(var(--shadow-ink) / .34)' }} />
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, zIndex: 201, maxHeight: '86%', display: 'flex', flexDirection: 'column', borderRadius: 'var(--radius-sheet) var(--radius-sheet) 0 0', background: 'var(--bg-page)', borderTop: '1px solid var(--border-subtle)', boxShadow: 'var(--shadow-float)', animation: 'iv-sheet-in var(--dur-slow) var(--ease-out-soft) both' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 12px 12px 18px', flex: '0 0 auto', borderBottom: '1px solid var(--border-hairline)' }}>
          <span style={{ flex: 1, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--text-title)' }}>{title}</span>
          <IconButton icon="x" label="Close" variant="ghost" size="lg" onClick={onClose} />
        </div>
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '18px' }}>{children}</div>
        <div style={{ display: 'flex', gap: 10, padding: '12px 18px 20px', flex: '0 0 auto', borderTop: '1px solid var(--border-hairline)' }}>
          <Button variant="secondary" style={{ flex: 1 }} onClick={onClose}>Cancel</Button>
          <Button style={{ flex: 1 }} onClick={onSave}>{saveLabel || 'Save'}</Button>
        </div>
      </div>
    </React.Fragment>
  );
}

/* A figure inside a sentence -- a button's label, a hint under a field --
   where the <Money> component cannot go. Through the business's own symbol,
   never a hard-coded one. */
const money = (n) => ((window.IV && window.IV.business && window.IV.business.currency) || '$')
  + Math.abs(Number(n) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const label = { fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' };
const sectionTitle = { fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)', margin: '4px 0 10px' };

function HoldRow({ onHold, children }) {
  const hold = useHold(onHold);
  return <div {...hold.handlers} style={{ touchAction: 'pan-y' }}>{children}</div>;
}

/* ---------- one invoice, phone width ---------- */
function InvoiceLine({ inv, onOpen, onHold }) {
  const hold = useHold(onHold);
  return (
    <button
      type="button"
      {...hold.handlers}
      onClick={() => { if (hold.fired()) return; onOpen(); }}
      style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 62, padding: '12px 14px', border: 'none', borderTop: '1px solid var(--border-hairline)', background: 'transparent', textAlign: 'left', cursor: 'pointer' }}
    >
      <Avatar name={inv.client} size="sm" />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{inv.client}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 3 }}>
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{inv.id}</span>
          <InvoiceStatus status={inv.status} daysOverdue={inv.daysOverdue} dueInDays={inv.dueInDays} size="sm" variant="dot" />
        </span>
      </span>
      <Money amount={inv.total} size="sm" />
    </button>
  );
}

/* ---------------------------------------------------- signing in, on a phone
   The phone had no way in at all. Every gate in the App DC -- signed out, the
   wait while an account arrives, a brand-new account -- was written `desktop
   && ...`, so a phone went straight to the sample desk: Mira's projects,
   Mira's money, and no sign-in anywhere on the screen. A real account could
   not reach its own work from a phone.

   The flow itself is not rebuilt here. IVAUTH.AuthCard is the whole of it --
   log in, create an account, the emailed code, the gate an unconfirmed
   address gets, the reset, and the four setup steps -- and it is a form with
   no width of its own. The desk puts it in a window; this puts it on a phone
   screen. One flow, two frames, so a change to either lands on both. */
function MobileAuth({ onDone, start }) {
  const Card = window.IVAUTH && window.IVAUTH.AuthCard;
  return (
    <Phone>
      <StatusBar />
      {/* Its own scroller: an on-screen keyboard takes half the phone, and
          the four setup steps are taller than what is left. The bottom
          padding is what keeps the submit button clear of the home bar. */}
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', background: 'var(--bg-page)' }}>
        <div style={{ display: 'flex', justifyContent: 'center', padding: '26px 0 6px' }}>
          <span
            role="img"
            aria-label="Involets"
            style={{
              display: 'inline-block', height: 21, width: Math.round(21 * (1481 / 298)),
              background: 'var(--text-title)',
              WebkitMaskImage: 'url(app/logo/involets-full.svg)', maskImage: 'url(app/logo/involets-full.svg)',
              WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat',
              WebkitMaskPosition: 'center', maskPosition: 'center',
              WebkitMaskSize: 'contain', maskSize: 'contain',
            }}
          />
        </div>
        <div style={{ paddingBottom: 'max(28px, env(safe-area-inset-bottom))' }}>
          {Card
            ? <Card start={start} onDone={onDone} />
            : <div style={{ padding: '40px 28px', textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Opening…</div>}
        </div>
      </div>
    </Phone>
  );
}

function MobileApp(props) {
  const IV = window.IV;
  /* A brand-new account has no projects, no time, no clients and no invoices,
     and until now the phone would have filled all four from the sample -- the
     desk swaps the store to empty for exactly this reason, before anything
     reads it. Nothing this session does is written back over a real desk.
     During render rather than in an effect: everything below reads IV while
     it renders, and an effect runs after that. */
  const blank = !!(props && props.fresh);
  React.useMemo(() => {
    if (IV.setData) IV.setData(blank ? 'empty' : 'seed');
    /* And whoever just signed up: the name, the address, the currency and the
       tax they typed on the way in. The same call the desk makes, for the
       same reason -- setData swaps the lists, not the business. */
    if (IV.adoptAccount) IV.adoptAccount(blank);
  }, [blank]);
  const [app, setApp] = React.useState(null);
  const [sub, setSub] = React.useState(null);          /* pushed record inside an app */
  /* The sample's running timer, sitting at 2h 17m on a project called
     Website Rewrite, was the phone's opening screen for everybody. */
  /* ...and a brand-new account is not the sample, whatever the backend says:
     a desk with no projects on it cannot be two hours into one. It showed
     "TRACKING 2:17 · Website Rewrite" over an empty desk, which is the sample
     leaking through the one gap setData does not cover. */
  const sample = !blank && !(window.IVDB && window.IVDB.online && window.IVDB.auth && window.IVDB.auth.session && window.IVDB.auth.session());
  const liveEntry = IV.entries.filter((e) => e.running)[0] || null;
  /* THE PHONE'S TIMER WAS A PICTURE OF ONE. It added a minute every five
     seconds, wrote nothing and stopped nothing: press play on a phone, close
     it, and the account had no entry; press stop and the time was gone.

     It is the account's timer now, the desk's rules exactly. Running means an
     entry in the store is running (so a timer started on the desk, the Mac
     app or the extension shows here, and one started here shows there), the
     clock is read from that entry's start rather than counted, and start and
     stop go through the same IV.startTimer / IV.commitTimer the desk uses,
     which the backend syncs. Twelve hours is the most one sitting may claim,
     as on the desk. */
  const TIMER_CEILING = 720;
  const [, restate] = React.useReducer((x) => x + 1, 0);
  React.useEffect(() => (IV.subscribe ? IV.subscribe(restate) : undefined), []);
  const anchors = React.useRef({});
  const anchorOf = (e) => {
    const since = e.startedAt ? Date.parse(e.startedAt) : NaN;
    if (Number.isFinite(since)) return since - (Number(e.minutes) || 0) * 60000;
    if (!anchors.current[e.id]) anchors.current[e.id] = Date.now() - (Number(e.minutes) || 0) * 60000;
    return anchors.current[e.id];
  };
  const running = !!liveEntry;
  const [now, setNow] = React.useState(Date.now());
  React.useEffect(() => {
    if (!running) return undefined;
    const read = () => setNow(Date.now());
    read();
    const t = setInterval(read, 1000);
    const back = () => { if (!document.hidden) read(); };
    document.addEventListener('visibilitychange', back);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', back); };
  }, [running]);
  /* What the face shows when nothing runs: the sitting just stopped. */
  const [idle, setIdle] = React.useState(0);
  const minutes = liveEntry
    ? Math.max(0, Math.min(TIMER_CEILING, Math.floor((now - anchorOf(liveEntry)) / 60000)))
    : idle;
  const [sheet, setSheet] = React.useState(null);      /* action sheet */
  const [form, setForm] = React.useState(null);        /* add / edit time */
  /* The two things the phone used to answer with "on the desktop". */
  const [proj, setProj] = React.useState(null);        /* new project */
  const [bill, setBill] = React.useState(null);        /* new invoice */
  const [cli, setCli] = React.useState(null);          /* new client */
  const [confirm, setConfirm] = React.useState(null);
  const [toast, setToast] = React.useState(null);
  const [invFilter, setInvFilter] = React.useState('All');

  /* Read once, at mount: a desk open in another tab is free to change it,
     and a phone that re-read it mid-session would redraw its home screen
     under the person's thumb. */
  const desk = React.useMemo(deskState, []);

  /* Two apps now ship with every account -- Currency Converter, which cannot
     be uninstalled, and World Clock, which can -- and the phone had no way to
     reach either. The rule is the desk's, asked of the same two sources: the
     catalog says what ships, and the desk's saved list says what this person
     has kept. A phone that has never seen a desk has no list, so it falls
     back to what a new desk would have shown. */
  /* The catalog arrives in its own files, in parallel with this one, so a
     memo that reads it at mount reads an empty one -- which is how the two
     tiles appeared on one machine and not on another with the same saved
     state. Array.isArray(IVADD2) is the question actually being asked: has
     that file run? The home screen paints immediately either way; the apps
     join a frame or two later rather than holding it up. (The desk waits on
     the same test, for the same reason -- see Desktop in involets-desktop.) */
  const [catalogIn, setCatalogIn] = React.useState(() => !!window.IVADD && Array.isArray(window.IVADD2));
  React.useEffect(() => {
    if (catalogIn) return undefined;
    const t = setInterval(() => {
      if (window.IVADD && Array.isArray(window.IVADD2)) { clearInterval(t); setCatalogIn(true); }
    }, 40);
    return () => clearInterval(t);
  }, [catalogIn]);

  const addons = React.useMemo(() => {
    const cat = (window.IVADD && window.IVADD.CATALOG) || [];
    const was = desk.installed || null;
    const seen = desk.seeded || [];
    /* The desk's own rule, asked of the same two lists: an app that ships is
       on this desk if it is already installed, or cannot be uninstalled, or
       has never been offered -- that last clause is what gives an older desk
       an app added to the catalog after it was last saved. Read only: which
       apps are installed is the desktop's to write. */
    return cat.filter((a) => {
      if (!a || !a.view) return false;
      if (a.bundled) return true;
      if (was) return was.indexOf(a.id) !== -1 || (a.preinstalled && seen.indexOf(a.id) === -1);
      return !!a.preinstalled;
    });
  }, [desk, catalogIn]);
  const addonById = (id) => addons.filter((a) => a.id === id)[0] || null;
  /* An app's WIDGET icon, where it has one: it is the mark the app already
     ships for a small space, and a phone tile is a small space. It also
     settles a collision the desk does not have -- World Clock's listing icon
     is a clock, and on the desk it sits beside the Time app's own drawn one
     so the two never look alike. Here every tile is the same lucide glyph in
     the same tinted square, and two identical clocks is one too many. */
  const markOf = (a) => a.widgetIcon || a.icon;

  const [addonData, setAddonData] = React.useState(() => desk.addonData || {});
  /* Written straight back into the desk's own state, and MERGED rather than
     replaced: every other field in that object belongs to the desktop, and
     the file is re-read at write time so a desk open elsewhere keeps the rest
     of what it saved. */
  /* Everything the desk keeps that the store does not: the business as it is
     actually edited, the two tracking preferences, the payment methods. The
     file is re-read at write time so a desk open in another tab keeps the
     rest of what it saved, and a first-run session never writes at all --
     both the same rules saveAddon follows. */
  const saveDesk = (patch) => {
    if (blank) return;
    try {
      const raw = deskState();
      Object.assign(raw, patch);
      window.localStorage.setItem(STORE, JSON.stringify(raw));
    } catch (e) { /* a full disk or a private window; the app still works */ }
  };

  const [payDraft, setPayDraft] = React.useState(null); /* a payment method */
  const [payPick, setPayPick] = React.useState(false);

  /* The settings the desk edits and persists, read once and written through.
     IV.business is deliberately NOT in the store's own snapshot -- a name and
     a currency are not data the way a project is -- so the desk keeps the
     edited copy under `biz` and publishes it back. The phone does the same,
     or a name typed here would last exactly as long as the tab. */
  const [biz, setBiz] = React.useState(() => Object.assign({}, IV.business, desk.biz || {}));
  React.useMemo(() => { if (desk.biz) Object.assign(IV.business, desk.biz); }, [desk]);
  const patchBiz = (patch) => {
    Object.assign(IV.business, patch);
    if (IV.bump) IV.bump();
    setBiz((cur) => Object.assign({}, cur, patch));
    saveDesk({ biz: Object.assign({}, deskState().biz || {}, patch) });
  };

  const [track, setTrack] = React.useState(() => desk.track || {});
  const patchTrack = (patch) => {
    setTrack((cur) => {
      const next = Object.assign({}, cur, patch);
      saveDesk({ track: next });
      return next;
    });
  };

  const [pay, setPay] = React.useState(() => desk.payMethods || []);
  const savePay = (list) => { setPay(list); saveDesk({ payMethods: list }); };

  const saveAddon = (id) => (next) => setAddonData((prev) => {
    const merged = Object.assign({}, prev, { [id]: next });
    /* The desk's rule, which the phone is now subject to as well: a first-run
       session is never written back over a real one. */
    if (blank) return merged;
    try {
      const raw = deskState();
      raw.addonData = merged;
      window.localStorage.setItem(STORE, JSON.stringify(raw));
    } catch (e) { /* a full disk or a private window; the app still works */ }
    return merged;
  });

  /* The brand is handed to the exporter by the desk, and IVPDF falls back to
     IV.brand when it is not -- which is the one place the desk publishes it
     to. Saying it here gives the phone's invoices the same typeface and the
     same colour as the desk's. */
  React.useEffect(() => { if (desk.brand) IV.brand = desk.brand; }, [desk]);
  /* "2:30", "2h 30m", "150" — whatever somebody types into a phone. */
  const durationMinutes = (v) => {
    const t = String(v || '').trim();
    if (!t) return 0;
    const colon = /^(\d+)\s*:\s*(\d{1,2})$/.exec(t);
    if (colon) return parseInt(colon[1], 10) * 60 + parseInt(colon[2], 10);
    const hm = /^(?:(\d+)\s*h)?\s*(?:(\d+)\s*m)?$/i.exec(t);
    if (hm && (hm[1] || hm[2])) return (parseInt(hm[1] || '0', 10) * 60) + parseInt(hm[2] || '0', 10);
    const n = parseFloat(t.replace(/[^0-9.]/g, ''));
    return isFinite(n) ? Math.round(n) : 0;
  };
  const firstProject = () => (liveEntry && liveEntry.project) || (IV.projects[0] && IV.projects[0].id) || '';
  const blankEntry = () => ({ project: firstProject(), description: '', date: IV.isoForDay('today'), duration: '', billable: true });
  const [entryForm, setEntryForm] = React.useState(blankEntry);

  React.useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 3200); return () => clearTimeout(t); }, [toast]);

  /* This was IV.projectById('wr') — the sample's Website Rewrite — and read
     .name off it, so the phone threw on any account that did not have it. */
  const p = IV.projectById(firstProject()) || { id: '', name: 'No project yet', client: '', model: 'hourly', rate: 0, tint: 'sky' };
  const unbilled = IV.projects.reduce((s, x) => s + IV.unbilledValue(x), 0);
  const overdue = IV.invoices.filter((i) => i.status === 'overdue');
  const today = IV.entries.filter((e) => e.day === 'today');
  const todayMinutes = today.reduce((s, e) => s + (e.running ? minutes : e.minutes), 0);

  /* Both of these were typed into the markup -- the wrong day for anybody on
     a real account, and somebody else's name. The desk has read them off the
     store since it existed; the phone just never caught up. */
  const firstName = String((IV.business && (IV.business.ownerName || IV.business.name)) || '').trim().split(' ')[0] || 'there';
  const dayLine = baseDate().toLocaleDateString(undefined, {
    weekday: 'long', day: 'numeric', month: 'long',
    timeZone: (window.IVC && window.IVC.deskZone && window.IVC.deskZone()) || undefined,
  });

  /* Who is looking at this. IV_SESSION is written by the auth window on the
     way in; the store's own two names are what a desk with no account falls
     back to, and the picture is the one the account chose -- all three read
     exactly where the desk reads them. */
  const account = {
    name: String((IV.business && (IV.business.ownerName || IV.business.name))
      || (window.IV_SESSION && window.IV_SESSION.name) || '').trim() || 'Your desk',
    email: String((window.IV_SESSION && window.IV_SESSION.email) || (IV.business && IV.business.email) || '').trim(),
    avatar: desk.avatar || undefined,
    avatarPhoto: desk.avatarPhoto || '',
  };
  const taxHint = (IV.business && IV.business.taxRate)
    ? ((IV.business.taxLabel || 'Tax') + ' ' + IV.business.taxRate + '%') : '';
  const payHint = (() => {
    const m = (desk.payMethods || []).filter((x) => x.default)[0] || (desk.payMethods || [])[0];
    if (!m) return '';
    return m.bank || m.link || m.type || '';
  })();

  /* ---------- a new project, and an invoice for one ----------
     Both used to be a toast saying they happened on the desktop. The store
     has done all of this all along -- IV.addProject and IV.addInvoice are
     what the desk's own two screens call -- so what was missing was a way to
     ask for it with a thumb, not the ability to do it. */
  const startProject = () => setProj({
    name: '', client: '', model: 'hourly', rate: '75.00', price: '',
    tint: (window.IVC && window.IVC.randomFolder) ? window.IVC.randomFolder() : 'sky',
  });
  const saveProject = () => {
    if (!proj) return;
    if (!String(proj.name).trim()) { say('Give the project a name', 'warning'); return; }
    const num = (v) => parseFloat(String(v).replace(/[^0-9.]/g, '')) || 0;
    const made = IV.addProject({
      name: String(proj.name).trim(),
      clientId: proj.client || '',
      model: proj.model,
      tint: proj.tint,
      rate: proj.model === 'hourly' ? num(proj.rate) : undefined,
      price: proj.model === 'fixed' ? num(proj.price) : undefined,
    });
    setProj(null);
    say(made.name + ' created', 'success');
    setApp('projects');
    setSub({ kind: 'project', id: made.id });
  };

  /* A client is a name and four things that can wait -- the desk's own form
     says so in its description, and this is the same five fields. The billing
     currency is the one that matters later: every invoice for this client is
     issued in it, whatever the account's own default is. */
  const startClient = () => setCli({
    name: '', contact: '', email: '', address: '',
    currency: (IV.business && IV.business.currencyCode) || 'USD',
  });
  const saveClient = () => {
    if (!cli) return;
    if (!String(cli.name).trim()) { say('Give the client a name', 'warning'); return; }
    const made = IV.addClient({
      name: String(cli.name).trim(),
      contact: String(cli.contact).trim(),
      email: String(cli.email).trim(),
      address: cli.address,
      currency: cli.currency,
    });
    setCli(null);
    say(made.name + ' added', 'success');
    setApp('clients');
    setSub(null);
  };

  /* Which project an invoice would be for: the first with unbilled time on
     it, because that is the one you opened this to bill. */
  const billableFirst = () => {
    const withTime = IV.projects.filter((pr) => IV.unbilledValue(pr) > 0)[0];
    return (withTime || IV.projects[0] || {}).id || '';
  };
  const unbilledFor = (id) => IV.entries.filter((e) => e.project === id && e.billable && !e.billed);
  const startInvoice = (pid) => {
    if (!IV.projects.length) { say('An invoice bills a project, so start one first'); return; }
    const id = pid || billableFirst();
    const pr = IV.projectById(id) || {};
    setBill({
      project: id,
      /* Numbered and dated from the account, the same call the desk makes --
         not INV-0143 issued on the sample's Monday. */
      meta: window.IVINV ? window.IVINV.newMeta() : { number: 'INV-0001', issued: IV.isoForDay('today'), due: IV.isoForDay('today'), tax: true },
      picked: unbilledFor(id).map((e) => e.id),
      amount: pr.model === 'fixed' ? String(Math.max(0, (pr.price || 0) - (pr.billed || 0)).toFixed(2)) : '',
    });
  };
  /* Everything the sheet needs to show and to write, derived in one place so
     the figure on the button is the figure on the invoice. */
  const billNow = (() => {
    if (!bill) return null;
    const pr = IV.projectById(bill.project) || { id: '', name: '', model: 'hourly', rate: 0, price: 0, billed: 0 };
    const rows = unbilledFor(bill.project);
    const chosen = rows.filter((e) => bill.picked.indexOf(e.id) !== -1);
    const minutes = chosen.reduce((n, e) => n + e.minutes, 0);
    const remaining = pr.model === 'fixed' ? Math.max(0, (pr.price || 0) - (pr.billed || 0)) : 0;
    const fixed = parseFloat(String(bill.amount).replace(/[^0-9.]/g, '')) || 0;
    const subtotal = pr.model === 'hourly' ? (minutes / 60) * (pr.rate || 0) : fixed;
    const rate = Number(IV.business.taxRate) || 0;
    const tax = bill.meta.tax && rate ? subtotal * (rate / 100) : 0;
    /* One line per sitting, in the order the work happened -- the same lines
       the desk writes, so the same PDF comes out either side. */
    const day = (key) => IV.shortDate(IV.isoForDay(key)) || key;
    const lines = pr.model === 'hourly'
      ? chosen.slice().sort((x, y) => String(IV.entryIso(x)).localeCompare(String(IV.entryIso(y)))).map((e) => ({
          description: e.description || pr.name,
          detail: day(e.day),
          quantity: (e.minutes / 60).toFixed(2),
          rate: pr.rate,
          amount: (e.minutes / 60) * pr.rate,
        }))
      : [{ description: pr.name + ': part payment', detail: 'Fixed-price project · ' + IV.business.currency + Number(pr.price || 0).toLocaleString('en-US') + ' total', amount: fixed }];
    return { pr, rows, minutes, remaining, subtotal, tax, total: subtotal + tax, lines, over: pr.model === 'fixed' && fixed > remaining };
  })();
  const saveInvoice = () => {
    const b = billNow;
    if (!b || !b.subtotal || b.over) return;
    const inv = IV.addInvoice({
      projectId: b.pr.id,
      number: bill.meta.number,
      currency: IV.business.currencyCode || 'USD',
      issued: bill.meta.issued,
      due: bill.meta.due,
      status: 'draft',
      lines: b.lines,
      subtotal: b.subtotal,
      tax: b.tax,
      total: b.total,
      entryIds: b.pr.model === 'hourly' ? bill.picked.slice() : [],
      pay: desk.payMethods || [],
    });
    if (window.IVINV) window.IVINV.consume(bill.meta.number);
    setBill(null);
    say(inv.id + ' created as a draft', 'success');
    setApp('invoices');
    setSub({ kind: 'invoice', id: inv.id });
  };

  const openApp = (id) => { setApp(id); setSub(null); };

  /* The host contract an add-on's view is handed. The desk's version of this
     opens windows; the phone's pushes the same records into the same app
     sheets, which is the phone's whole idea of opening something. */
  const addonCtx = {
    get projects() { return IV.projects; },
    get clients() { return IV.clients; },
    get invoices() { return IV.invoices; },
    currency: IV.business.currency,
    get today() { return IV.isoForDay('today'); },
    get now() { return baseDate().getTime(); },
    openClient: (c) => { if (c) { setApp('clients'); setSub({ kind: 'client', id: c.id || c }); } },
    openProject: (pr) => { if (pr) { setApp('projects'); setSub({ kind: 'project', id: pr.id || pr }); } },
    openInvoice: (i) => { if (i) { setApp('invoices'); setSub({ kind: 'invoice', id: i.id || i }); } },
    newInvoice: () => startInvoice(),
    toast: (t) => say(t && t.message ? t.message : String(t || ''), t && t.tone),
    get IV() { return IV; },
    open: (id) => openApp(id),
    get running() { return running; },
    get minutes() { return minutes; },
    toggleTimer: () => toggleTimer(),
    /* A phone has one window and it is always on top. */
    alwaysOnTop: () => false,
    setAlwaysOnTop: () => undefined,
  };
  const say = (message, tone) => setToast({ tone: tone || 'neutral', message: message });

  /* Start on a project, the desk's way: time is tracked against an hourly
     project, so with none there is nothing to start, and a fixed-price one is
     billed by amount, not hours. */
  const startOn = (pid) => {
    const pr = IV.projectById(pid);
    if (!pr) {
      if (!IV.projects.length) { say('Time is tracked against a project. Make one first.'); startProject(); return; }
      return startOn(IV.projects[0].id);
    }
    if (pr.model === 'fixed') { say('Fixed-price projects are billed by amount, so the timer runs on hourly ones.'); return; }
    const e = IV.startTimer(pr.id, '');
    if (e) anchors.current[e.id] = Date.now();
    setNow(Date.now());
    say('Timer started on ' + pr.name, 'success');
  };
  const stopTimer = () => {
    if (!liveEntry) return;
    /* Rounding is a stop-time courtesy, never applied to typed time. */
    const kept = track.round ? Math.max(15, Math.round(minutes / 15) * 15) : minutes;
    IV.commitTimer(liveEntry.project, kept, liveEntry.description || '');
    setIdle(kept);
    say('Stopped at ' + Math.floor(kept / 60) + 'h ' + String(kept % 60).padStart(2, '0') + 'm');
  };
  const toggleTimer = () => (running ? stopTimer() : startOn(firstProject()));

  const timerSheet = () => setSheet({
    title: running ? 'Tracking' : 'Timer stopped',
    subtitle: p.name + ' · ' + p.client,
    items: [
      { label: running ? 'Stop the timer' : 'Start the timer', icon: running ? 'square' : 'play', onSelect: toggleTimer },
      { label: 'Edit this entry', icon: 'pencil', onSelect: () => { setEntryForm({ id: liveEntry && liveEntry.id, project: (liveEntry && liveEntry.project) || p.id, description: (liveEntry && liveEntry.description) || '', date: liveEntry ? IV.entryIso(liveEntry) : IV.isoForDay('today'), duration: Math.floor(minutes / 60) + ':' + String(minutes % 60).padStart(2, '0'), billable: !liveEntry || liveEntry.billable !== false }); setForm('edit'); } },
      { label: 'Open Time', icon: 'clock', onSelect: () => openApp('time') },
    ],
  });

  const entrySheet = (e) => {
    const pr = IV.projectById(e.project) || { id: '', name: '', client: '' };
    setSheet({
      title: e.description,
      subtitle: pr.name + ' · ' + Math.floor(e.minutes / 60) + 'h ' + String(e.minutes % 60).padStart(2, '0') + 'm',
      items: [
        { label: 'Edit entry', icon: 'pencil', onSelect: () => { setEntryForm({ id: e.id, project: e.project, description: e.description, date: IV.entryIso(e), duration: Math.floor(e.minutes / 60) + ':' + String(e.minutes % 60).padStart(2, '0'), billable: e.billable }); setForm('edit'); } },
        /* These three said they had done something and had not: the toast was
           the whole of it. The store has all three; they call it now. */
        { label: e.billable ? 'Mark non-billable' : 'Mark billable', icon: e.billable ? 'circle-slash' : 'circle-dashed', onSelect: () => { IV.updateEntry(e.id, { billable: !e.billable }); say(e.billable ? 'Marked non-billable' : 'Marked billable'); } },
        { label: 'Delete entry', icon: 'trash-2', danger: true, onSelect: () => setConfirm({ title: 'Delete this time entry?', description: Math.floor(e.minutes / 60) + 'h ' + (e.minutes % 60) + 'm on ' + pr.name + '. This can’t be undone.', onConfirm: () => { IV.deleteEntry(e.id); say('Time entry deleted'); } }) },
      ],
    });
  };

  const projectSheet = (pr) => setSheet({
    title: pr.name,
    subtitle: pr.client,
    items: [
      { label: 'Open project', icon: 'folder', onSelect: () => { setApp('projects'); setSub({ kind: 'project', id: pr.id }); } },
      { label: 'Start timer here', icon: 'play', onSelect: () => startOn(pr.id) },
      { label: 'Create invoice', icon: 'file-text', onSelect: () => startInvoice(pr.id) },
    ],
  });

  /* The three that lied. "Marked as paid" and "saved to Files" were toasts
     and nothing else; the store and the exporter both existed already. */
  const markPaid = (inv) => {
    if (inv.status === 'paid') return;
    IV.markInvoicePaid(inv.id);
    say(inv.id + ' marked as paid', 'success');
  };
  const markSent = (inv) => { IV.sendInvoice(inv.id); say(inv.id + ' marked as sent', 'success'); };
  const unmarkSent = (inv) => { IV.unmarkSent(inv.id); say(inv.id + ' is a draft again', 'neutral'); };
  const unmarkPaid = (inv) => {
    const back = IV.unmarkPaid(inv.id);
    say(inv.id + (back && back.status === 'draft' ? ' is a draft again' : ' is outstanding again'), 'neutral');
  };
  const exportPdf = (inv) => {
    if (!window.IVPDF || !window.IVPDF.download) { say('The PDF exporter did not load', 'warning'); return; }
    say('Building ' + inv.id + '.pdf');
    /* The desk hands over five more things than this used to. Without them a
       phone produced an unbranded invoice with no bank details on it -- the
       same invoice, a different document. The page size is the desk's, as
       its invoice preview last set it. */
    window.IVPDF.download(inv, {
      business: IV.business,
      brand: desk.brand,
      client: IV.clients.filter(function (c) { return c.id === inv.clientId; })[0] || {},
      payMethods: desk.payMethods || [],
      pageSize: desk.docPageSize === 'Letter' ? 'Letter' : 'A4',
      /* No currencySymbol: the invoice's own currency decides (involets-pdf.js). */
      issued: inv.issued,
      due: inv.due,
    })
      .then(() => say(inv.id + '.pdf downloaded', 'success'))
      .catch((e) => say(e && e.message ? e.message : 'The PDF could not be built', 'warning'));
  };

  const invoiceSheet = (inv) => setSheet({
    title: inv.id,
    subtitle: inv.client + ' · ' + inv.project,
    items: [
      { label: 'Open invoice', icon: 'receipt-text', onSelect: () => { setApp('invoices'); setSub({ kind: 'invoice', id: inv.id }); } },
      /* The three states, and the way back out of each. "Already paid" was a
         row that did nothing when pressed, which is a label pretending to be
         a control. */
      inv.status === 'draft'
        ? { label: 'Mark as sent', icon: 'send', onSelect: () => markSent(inv) }
        : { label: 'Unmark sent', icon: 'undo-2', disabled: inv.status === 'paid', onSelect: () => unmarkSent(inv) },
      inv.status === 'paid'
        ? { label: 'Mark as unpaid', icon: 'rotate-ccw', onSelect: () => unmarkPaid(inv) }
        : { label: 'Mark as paid', icon: 'circle-check', onSelect: () => markPaid(inv) },
      { label: 'Export PDF', icon: 'download', onSelect: () => exportPdf(inv) },
    ],
  });

  const appSheetActions = (id) => {
    if (id === 'time') return [{ label: 'Add time', icon: 'plus', onSelect: () => { setEntryForm(blankEntry()); setForm('new'); } }];
    if (id === 'clients') return [{ label: 'New client', icon: 'plus', onSelect: startClient }];
    if (id === 'projects') return [{ label: 'New project', icon: 'plus', onSelect: startProject }];
    if (id === 'invoices') return [{ label: 'New invoice', icon: 'plus', onSelect: () => startInvoice() }];
    const a = addonById(id);
    if (a) return [{ label: 'Manage this app', icon: 'package', onSelect: () => say(a.name + ' is installed and removed from the App Store on the desktop') }];
    return [{ label: 'Refresh', icon: 'refresh-cw', onSelect: () => say('Up to date') }];
  };

  /* ---------- app bodies ---------- */
  const timeBody = () => (
    <React.Fragment>
      {IV.days.map((d) => {
        const rows = IV.entries.filter((e) => e.day === d.key);
        if (!rows.length) return null;
        const mins = rows.reduce((s, e) => s + (e.running ? minutes : e.minutes), 0);
        const billableMins = rows.filter((e) => e.billable).reduce((s, e) => s + (e.running ? minutes : e.minutes), 0);
        return (
          <section key={d.key} style={{ marginBottom: 20 }}>
            <DaySummary label={d.label} date={d.date} minutes={mins} billableMinutes={billableMins} entryCount={rows.length} />
            <Card padding="none" style={{ overflow: 'hidden' }}>
              {rows.map((e) => {
                const pr = IV.projectById(e.project);
                return (
                  <HoldRow key={e.id} onHold={() => entrySheet(e)}>
                    <TimeEntryRow
                      running={e.running && running}
                      description={e.description}
                      project={pr.name}
                      tint={pr.tint}
                      minutes={e.running ? minutes : e.minutes}
                      billable={e.billable}
                      billed={e.billed}
                      onEdit={() => entrySheet(e)}
                    />
                  </HoldRow>
                );
              })}
            </Card>
          </section>
        );
      })}
      {/* This opened the form on project 'wr' dated 2026-09-07 -- the
          sample's Website Rewrite, on the sample's frozen Monday. On any
          other account that is a project id nothing matches and a date last
          month. blankEntry() is the same three lines done properly, and the
          ⋯ menu on this very screen was already using it. */}
      <Button fullWidth variant="secondary" iconLeft="plus" onClick={() => { setEntryForm(blankEntry()); setForm('new'); }}>Add time</Button>
      <div style={{ marginTop: 12, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textAlign: 'center' }}>Touch and hold an entry for more</div>
    </React.Fragment>
  );

  const projectBody = () => {
    if (sub && sub.kind === 'project') {
      const pr = IV.projectById(sub.id);
      return (
        <React.Fragment>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <Avatar name={pr.client} size="sm" />
            <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>{pr.client}</span>
            <ProjectStatus model={pr.model} rate={pr.rate} price={pr.price} billing={IV.billingState ? IV.billingState(pr).status : pr.billing} size="sm" />
          </div>
          <Card padding="md" style={{ marginBottom: 14 }}>
            <BillingProgress
              model={pr.model}
              currency={IV.business.currency}
              price={pr.price}
              billed={pr.billed}
              rate={pr.rate}
              trackedMinutes={pr.trackedMinutes}
              billedMinutes={pr.billedMinutes}
              height={10}
              showLegend
            />
          </Card>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
            <KpiCard label="Tracked" icon="clock" value={<Duration minutes={pr.trackedMinutes} size="lg" />} />
            <KpiCard label="Unbilled" tint="butter" value={<Money amount={IV.unbilledValue(pr)} size="lg" showCents={false} />} />
          </div>
          <div style={{ ...label, marginBottom: 8 }}>Recent time</div>
          <Card padding="none" style={{ overflow: 'hidden', marginBottom: 16 }}>
            {IV.entries.filter((e) => e.project === pr.id).slice(0, 4).map((e) => (
              <HoldRow key={e.id} onHold={() => entrySheet(e)}>
                <TimeEntryRow description={e.description} project={pr.name} tint={pr.tint} minutes={e.running ? minutes : e.minutes} billable={e.billable} billed={e.billed} running={e.running && running} onEdit={() => entrySheet(e)} />
              </HoldRow>
            ))}
          </Card>
          <Button fullWidth iconLeft="file-text" disabled={!IV.unbilledValue(pr)} onClick={() => startInvoice(pr.id)}>Create invoice</Button>
        </React.Fragment>
      );
    }
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {IV.projects.map((pr) => (
          <HoldRow key={pr.id} onHold={() => projectSheet(pr)}>
            {/* billedMinutes after the spread -- see the desk's card. The
                wrapper says how it bills, as the desk's does. */}
            <div data-project-model={pr.model === 'fixed' ? 'fixed' : 'hourly'}>
            <ProjectCard {...pr} billedMinutes={IV.billedMinutesShown ? IV.billedMinutesShown(pr) : pr.billedMinutes} currency={IV.business.currency} running={running && pr.id === p.id} onOpen={() => setSub({ kind: 'project', id: pr.id })} onStart={() => startOn(pr.id)} />
            </div>
          </HoldRow>
        ))}
        {!IV.projects.length ? (
          <EmptyState icon="folder-plus" tint="sky" title="No projects yet" description="A project is what time is tracked against and what an invoice bills. Start one." />
        ) : null}
        <Button fullWidth variant="secondary" iconLeft="plus" onClick={startProject}>New project</Button>
      </div>
    );
  };

  const clientBody = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      {!IV.clients.length ? (
        <EmptyState icon="building-2" tint="peach" title="No clients yet" description="A client is who a project belongs to and who an invoice is addressed to." />
      ) : null}
      {IV.clients.map((c) => (
        <ClientCard key={c.id} name={c.name} contact={c.contact} email={c.email} projectCount={c.projects} outstanding={c.outstanding} unbilled={c.unbilled} overdue={c.overdue} onOpen={() => say(c.name + ' · ' + c.projects + ' projects')} />
      ))}
      <Button fullWidth variant="secondary" iconLeft="plus" onClick={startClient}>New client</Button>
    </div>
  );

  const invoiceBody = () => {
    if (sub && sub.kind === 'invoice') {
      const inv = IV.invoices.filter((i) => i.id === sub.id)[0];
      return (
        <React.Fragment>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <InvoiceStatus status={inv.status} daysOverdue={inv.daysOverdue} dueInDays={inv.dueInDays} />
            <span style={{ flex: 1 }} />
            {/* Through the store's one abbreviation list, like every other
                date in the product. The seed's invoices carry "12 Aug" and
                printed fine; one made here carries an ISO date and came out
                as "issued 2026-09-20". */}
            {/* What has happened to it, not just when it was written. */}
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
              {inv.status === 'paid' && inv.paidOn ? 'paid ' + inv.paidOn
                : inv.sentOn ? 'sent ' + inv.sentOn
                : 'issued ' + (IV.shortDate(inv.issued) || inv.issued)}
            </span>
          </div>
          <Card padding="lg" style={{ marginBottom: 16 }}>
            <div style={{ ...label, marginBottom: 6 }}>Total</div>
            <Money amount={inv.total} size="xl" />
            <div style={{ marginTop: 4, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{inv.client} · {inv.project}</div>
            <Divider spacing={16} />
            {inv.lines.map((l, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'baseline', gap: 10, padding: '7px 0' }}>
                <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', color: 'var(--text-body)', textWrap: 'pretty' }}>{l.description}</span>
                <Money amount={l.amount} size="sm" />
              </div>
            ))}
          </Card>
          {/* Whatever comes next, first. A draft's next act is sending it;
              a sent invoice's is being paid; a paid one is finished and the
              only thing left to do with it is send the file again. */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {inv.status === 'draft' ? (
              <React.Fragment>
                <Button fullWidth iconLeft="send" onClick={() => markSent(inv)}>Mark as sent</Button>
                <Button fullWidth variant="secondary" iconLeft="download" onClick={() => exportPdf(inv)}>Export PDF</Button>
                <Button fullWidth variant="ghost" iconLeft="circle-check" onClick={() => markPaid(inv)}>Mark as paid</Button>
              </React.Fragment>
            ) : inv.status === 'paid' ? (
              <React.Fragment>
                <Button fullWidth iconLeft="download" onClick={() => exportPdf(inv)}>Export PDF</Button>
                <Button fullWidth variant="ghost" iconLeft="rotate-ccw" onClick={() => unmarkPaid(inv)}>Mark as unpaid</Button>
              </React.Fragment>
            ) : (
              <React.Fragment>
                <Button fullWidth iconLeft="circle-check" onClick={() => markPaid(inv)}>Mark as paid</Button>
                <Button fullWidth variant="secondary" iconLeft="download" onClick={() => exportPdf(inv)}>Export PDF</Button>
                <Button fullWidth variant="ghost" iconLeft="undo-2" onClick={() => unmarkSent(inv)}>Unmark sent</Button>
              </React.Fragment>
            )}
          </div>
        </React.Fragment>
      );
    }
    const shown = IV.invoices.filter((i) => invFilter === 'All' || i.status === invFilter.toLowerCase());
    return (
      <React.Fragment>
        {overdue.length ? <Alert tone="warning" title="One invoice is overdue" actionLabel="Open it" onAction={() => setSub({ kind: 'invoice', id: overdue[0].id })} style={{ marginBottom: 14 }}>{overdue[0].id} · {overdue[0].client}</Alert> : null}
        <div style={{ display: 'flex', gap: 7, marginBottom: 12, flexWrap: 'wrap' }}>
          {['All', 'Draft', 'Sent', 'Paid', 'Overdue'].map((f) => (
            <Tag key={f} selected={invFilter === f} onClick={() => setInvFilter(f)}>{f}</Tag>
          ))}
        </div>
        {shown.length === 0 ? (
          <EmptyState icon="file-text" tint="sage" title="Nothing here yet" description="No invoices with that status." />
        ) : (
          <Card padding="none" style={{ overflow: 'hidden' }}>
            {shown.map((inv) => <InvoiceLine key={inv.id} inv={inv} onOpen={() => setSub({ kind: 'invoice', id: inv.id })} onHold={() => invoiceSheet(inv)} />)}
          </Card>
        )}
        <Button fullWidth variant="secondary" iconLeft="plus" style={{ marginTop: 14 }} onClick={() => startInvoice()}>New invoice</Button>
      </React.Fragment>
    );
  };

  /* Three of these four were the sample's own figures typed in: 24,792.50
     billed, 5,895 minutes tracked and 68.40 an hour. Unbilled was the only
     one derived, which is why it was the only one that ever moved. The
     revenue chart under them has read the store all along. */
  const reportBody = () => {
    const tracked = IV.entries.reduce((n, e) => n + (e.running ? minutes : e.minutes), 0);
    const billed = IV.invoices.filter((i) => i.status !== 'draft').reduce((n, i) => n + (Number(i.total) || 0), 0);
    const months = (IV.revenue || []).length;
    return (
    <React.Fragment>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
        <KpiCard label="Billed" value={<Money amount={billed} size="lg" showCents={false} />} caption={months ? months + ' months' : 'so far'} />
        <KpiCard label="Unbilled" tint="butter" value={<Money amount={unbilled} size="lg" showCents={false} />} caption="ready to invoice" />
        <KpiCard label="Tracked" icon="clock" value={<Duration minutes={tracked} size="lg" />} caption="all projects" />
        <KpiCard label="Rate" value={<Money amount={tracked ? billed / (tracked / 60) : 0} size="lg" />} caption="per tracked hour" />
      </div>
      <div style={sectionTitle}>Billed by month</div>
      <Card padding="md"><RevenueSummary data={IV.revenue} currency={IV.business.currency} height={132} legend /></Card>
    </React.Fragment>
    );
  };

  /* ---------- the four settings screens ----------
     Each one is the desk's own pane, in one column: the same fields, writing
     to the same two places. They are pushed as `sub` rather than opened as
     sheets because they are screens you read down, not forms you fill in and
     dismiss -- and because the header's back chevron then does the right
     thing for nothing. */
  const SETTINGS = {
    business: 'Business details',
    invoicing: 'Invoicing',
    tracking: 'Time tracking',
    payments: 'Payment details',
  };

  const businessPane = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <p style={{ margin: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-secondary)', textWrap: 'pretty' }}>
        This appears at the top of every invoice you send.
      </p>
      <Field id="sb-name" label="Business name" hint="What invoices are issued by (your own name is separate)">
        <Input id="sb-name" value={biz.name || ''} onChange={(e) => patchBiz({ name: e.target.value })} />
      </Field>
      {/* A company is not a person: when the business name is not already
          somebody's name, an invoice that names nobody gives a client
          chasing it nothing to chase. Both are optional; neither prints
          when empty. */}
      <Field id="sb-contact" label="Contact person">
        <Input id="sb-contact" placeholder="Optional" value={biz.contactName || ''} onChange={(e) => patchBiz({ contactName: e.target.value })} />
      </Field>
      <Field id="sb-title" label="Designation" hint="Both print under the business name on every invoice">
        <Input id="sb-title" placeholder="Optional" value={biz.contactTitle || ''} onChange={(e) => patchBiz({ contactTitle: e.target.value })} />
      </Field>
      <Field id="sb-addr" label="Address">
        <Textarea id="sb-addr" rows={3} value={biz.address || ''} onChange={(e) => patchBiz({ address: e.target.value })} />
      </Field>
      <Field id="sb-email" label="Email">
        <Input id="sb-email" type="email" inputMode="email" value={biz.email || ''} onChange={(e) => patchBiz({ email: e.target.value })} />
      </Field>
      <Field id="sb-phone" label="Phone">
        <Input id="sb-phone" inputMode="tel" value={biz.phone || ''} onChange={(e) => patchBiz({ phone: e.target.value })} />
      </Field>
    </div>
  );

  const invoicingPane = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ ...label }}>Defaults</div>
      <Field id="si-prefix" label="Number prefix">
        <Input id="si-prefix" value={IV.business.invoicePrefix || 'INV-'} onChange={(e) => patchBiz({ invoicePrefix: e.target.value })} />
      </Field>
      <Field id="si-next" label="Next number" hint={window.IVINV ? 'Next invoice: ' + window.IVINV.nextNumber() : undefined}>
        <Input id="si-next" inputMode="numeric" value={String(IV.business.invoiceNext == null ? 1 : IV.business.invoiceNext)}
          onChange={(e) => patchBiz({ invoiceNext: Math.max(1, parseInt(String(e.target.value).replace(/\D/g, ''), 10) || 1) })} />
      </Field>
      {/* The account's own currency, as a code: a shared symbol is never
          unambiguous, and $ is four different currencies. */}
      {window.IVCUR && window.IVCUR.CurrencyPicker ? (
        <window.IVCUR.CurrencyPicker
          id="si-cur"
          label="Currency"
          hint="Held as an ISO code, so a shared symbol is never ambiguous"
          value={IV.business.currencyCode || 'USD'}
          onChange={(code) => patchBiz({
            currencyCode: code,
            currency: (window.IVCUR.symbol && window.IVCUR.symbol(code)) || IV.business.currency,
          })}
        />
      ) : null}
      <Field id="si-terms" label="Payment terms">
        <Select id="si-terms" value={IV.business.paymentTerms || '14 days'}
          onChange={(e) => patchBiz({ paymentTerms: e.target.value })}
          options={['14 days', '30 days', 'On receipt'].map((v) => ({ value: v, label: v }))} />
      </Field>
      <Field id="si-taxname" label="Tax name">
        <Input id="si-taxname" value={IV.business.taxLabel || ''} onChange={(e) => patchBiz({ taxLabel: e.target.value })} />
      </Field>
      <Field id="si-taxrate" label="Tax rate">
        <Input id="si-taxrate" inputMode="decimal" value={String(IV.business.taxRate == null ? '' : IV.business.taxRate) + '%'}
          onChange={(e) => patchBiz({ taxRate: Number(String(e.target.value).replace(/[^0-9.]/g, '')) || 0 })} />
      </Field>
      <div style={{ ...label, marginTop: 6 }}>Payment &amp; footer</div>
      <Field id="si-pay" label="Payment instructions" hint="Shown in a tinted block near the bottom of every invoice">
        <Textarea id="si-pay" rows={4} value={biz.payment || ''} onChange={(e) => patchBiz({ payment: e.target.value })} />
      </Field>
      <Field id="si-footer" label="Footer message">
        <Textarea id="si-footer" rows={2} value={biz.footer || ''} onChange={(e) => patchBiz({ footer: e.target.value })} />
      </Field>
    </div>
  );

  const trackingPane = () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      <Toggle
        id="st-billable"
        checked={track.billable !== false}
        onChange={(v) => patchTrack({ billable: v })}
        label="New entries are billable by default"
        description="You can still mark a single entry as non-billable."
      />
      <Toggle
        id="st-round"
        checked={!!track.round}
        onChange={(v) => patchTrack({ round: v })}
        label="Round entries to 15 minutes"
        description="Applied when the timer stops, never to time you typed yourself."
      />
      {/* The zone every clock and every "today" reads. The list comes from
          the browser rather than a table shipped here: Intl knows all of them
          and stays current. Stored as an IANA name, never an offset -- an
          offset is wrong twice a year. */}
      <Field id="st-tz" label="Time zone" hint="Every clock and every “today” is read in it">
        <Select
          id="st-tz"
          value={biz.timeZone || ''}
          onChange={(e) => patchBiz({ timeZone: e.target.value })}
          options={[{ value: '', label: 'This device’s zone' }].concat(
            ((typeof Intl !== 'undefined' && Intl.supportedValuesOf) ? Intl.supportedValuesOf('timeZone') : [])
              .map((z) => ({ value: z, label: z.replace(/_/g, ' ') }))
          )}
        />
      </Field>
    </div>
  );

  const paymentsPane = () => (
    window.IVPAY && window.IVPAY.PaymentMethodsScreen ? (
      /* The desk's own screen: it is built to reflow -- its header wraps and
         its list is one column below 260px of it -- and payment details are
         one set of facts wherever you edit them. */
      <window.IVPAY.PaymentMethodsScreen
        methods={pay}
        onAdd={() => setPayPick(true)}
        onEdit={(m) => setPayDraft(Object.assign({}, m))}
        onDelete={(m) => setConfirm({
          title: 'Delete this payment method?',
          description: (window.IVPAY.titleOf ? window.IVPAY.titleOf(m) : 'It') + ' will stop being offered on new invoices. Invoices already made keep their own copy.',
          onConfirm: () => { savePay(pay.filter((x) => x.id !== m.id)); say('Payment method deleted'); },
        })}
        onDefault={(m) => savePay(pay.map((x) => Object.assign({}, x, { default: x.id === m.id })))}
      />
    ) : <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Opening…</span>
  );

  const settingsPane = (id) => {
    if (id === 'business') return businessPane();
    if (id === 'invoicing') return invoicingPane();
    if (id === 'tracking') return trackingPane();
    if (id === 'payments') return paymentsPane();
    return null;
  };

  const settingsBody = () => (
    sub && sub.kind === 'settings' ? settingsPane(sub.id) :
    <React.Fragment>
      <Card padding="md" style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {/* Mira Alvarez and mira@involets.com were typed in here. Nobody
              could sign in on a phone, so it was always going to be her;
              now that somebody can, it has to be them. The picture is the
              one the account chose, the same as the desk's menu bar. */}
          {window.IVAV && window.IVAV.UserAvatar
            ? <window.IVAV.UserAvatar round id={account.avatar} photo={account.avatarPhoto} size={44} />
            : <Avatar name={account.name} size="md" shape="circle" tint="lavender" />}
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{account.name}</span>
            {account.email ? <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{account.email}</span> : null}
          </span>
        </div>
      </Card>
      <Card padding="none" style={{ overflow: 'hidden' }}>
        {[
          /* The hints were the sample's as well: Berlin, VAT 19%, an IBAN
             ending 2051. Each one now says what this account actually has,
             or nothing at all, which is the honest answer on a desk that has
             not set it yet. */
          { label: 'Business details', icon: 'building-2', hint: (IV.business && IV.business.name) || '', to: 'business' },
          { label: 'Invoicing', icon: 'file-text', hint: taxHint, to: 'invoicing' },
          { label: 'Time tracking', icon: 'clock', hint: track.round ? 'Rounded to 15m' : '', to: 'tracking' },
          { label: 'Payment details', icon: 'landmark', hint: payHint, to: 'payments' },
          { label: 'Log out', icon: 'log-out', danger: true },
        ].map((row, i) => (
          <button
            key={row.label}
            type="button"
            onClick={() => {
              /* "Signed out" was a toast; the session stayed exactly where it
                 was, on a phone somebody had just handed back. */
              if (row.danger) {
                if (window.IVDB && window.IVDB.auth && window.IVDB.auth.signOut) {
                  window.IVDB.auth.signOut().then(() => window.location.assign('/'), () => window.location.assign('/'));
                } else { say('Sign out is not available here', 'warning'); }
                return;
              }
              /* Each of these was a toast saying it happened somewhere else.
                 They are screens now, pushed like a project or an invoice. */
              if (row.to) { setSub({ kind: 'settings', id: row.to }); return; }
            }}
            style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 'var(--touch-min)', padding: '0 14px', border: 'none', borderTop: i ? '1px solid var(--border-hairline)' : 'none', background: 'transparent', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: row.danger ? 'var(--ink-coral)' : 'var(--text-body)', textAlign: 'left', cursor: 'pointer' }}
          >
            <Icon name={row.icon} size={18} color={row.danger ? 'var(--ink-coral)' : 'var(--text-muted)'} />
            <span style={{ flex: 1 }}>{row.label}</span>
            {row.hint ? <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-faint)' }}>{row.hint}</span> : null}
            {!row.danger ? <Icon name="chevron-right" size={16} color="var(--text-faint)" /> : null}
          </button>
        ))}
      </Card>
    </React.Fragment>
  );

  const bodyFor = (id) => {
    if (id === 'time') return timeBody();
    if (id === 'projects') return projectBody();
    if (id === 'clients') return clientBody();
    if (id === 'invoices') return invoiceBody();
    if (id === 'reports') return reportBody();
    /* Support is a whole system on the desk and was missing here. The phone
       mounts the same component rather than growing a second one: it already
       reflows to this width, and a ticket has to be one thread everywhere. */
    if (id === 'support') {
      return window.IVSUPUI
        ? <window.IVSUPUI.SupportScreen embedded user={window.IV_SESSION} />
        : <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Opening…</span>;
    }
    const a = addonById(id);
    if (a) {
      const View = a.view;
      return <View data={addonData[a.id]} save={saveAddon(a.id)} ctx={addonCtx} />;
    }
    return settingsBody();
  };

  const subTitle = () => {
    if (!sub) return null;
    if (sub.kind === 'settings') return SETTINGS[sub.id] || 'Settings';
    if (sub.kind === 'project') { const pr = IV.projectById(sub.id); return pr ? pr.name : null; }
    return sub.id;
  };

  /* An add-on's listing already carries a label, an icon and a tint -- the
     same three things a core app's entry here does -- so the header and the
     tile ask the catalog rather than growing a second copy of them. */
  const metaFor = (id) => {
    if (!id) return null;
    if (APPS[id]) return Object.assign({ art: id }, APPS[id]);
    const a = addonById(id);
    return a ? { label: a.name, art: 'addon:' + a.id, icon: markOf(a), tint: a.tint } : null;
  };
  const meta = metaFor(app);
  /* `art` is the key IVICONS draws by: an app is itself, and a store app is
     prefixed, exactly as the desk asks for it. */
  /* The drawer: every app in one list, with a field to find one by name.
     The home screen shows the same apps, and on a phone with a dozen add-ons
     installed that grid runs past the fold -- which is the point at which
     "the one I want is somewhere below" becomes "type three letters". The
     desk has had exactly this since it had a dock. */
  const [drawer, setDrawer] = React.useState(false);
  const [drawerQ, setDrawerQ] = React.useState('');

  /* WHAT IS ON THE HOME SCREEN, AND WHAT IS ONLY IN THE DRAWER.
   *
   * A phone's home screen is somebody's own arrangement, not a list of what
   * is installed -- three apps used daily and nine that are not is a normal
   * shape for one, and it was not a shape this one could take.
   *
   * Taken off rather than uninstalled: the app is still there, still in All
   * apps, still one search away, and nothing it holds is touched. That is
   * the whole difference between this and the App Store's uninstall, and it
   * is why the words are "Remove from Home Screen" and not "Remove".
   *
   * Kept on the desk's own saved record, beside the brand and the payment
   * details, so it is one person's arrangement rather than one browser's. */
  const [hiddenApps, setHiddenApps] = React.useState(() => {
    const saved = deskState().homeHidden;
    return Array.isArray(saved) ? saved : [];
  });
  const setHome = (id, on) => {
    const next = on ? hiddenApps.filter((x) => x !== id) : hiddenApps.concat([id]);
    setHiddenApps(next);
    saveDesk({ homeHidden: next });
  };
  const onHome = (id) => hiddenApps.indexOf(id) === -1;

  /* The one tile that is never taken off, because taking it off is how you
     would lose the way back to everything else. */
  const homeItems = (t) => appSheetActions(t.id)
    .concat([{ label: 'Open ' + t.label, icon: t.icon, onSelect: () => openApp(t.id) }])
    .concat([onHome(t.id)
      ? { label: 'Remove from Home Screen', icon: 'eye-off', hint: 'stays in All apps', onSelect: () => setHome(t.id, false) }
      : { label: 'Add to Home Screen', icon: 'plus', onSelect: () => setHome(t.id, true) }]);

  const tiles = Object.keys(APPS).map((id) => Object.assign({ id: id, art: id }, APPS[id]))
    .concat(addons.map((a) => ({ id: a.id, art: 'addon:' + a.id, label: a.name, icon: markOf(a), tint: a.tint })));

  return (
    <Phone>
      {/* data-phone-APP, not data-phone: the desk sets that one on itself when
          it is being shown on a narrow screen, and it carries a block of rules
          that retune the kit's dialogs and menus for that. This is the phone
          build, which has its own sheets already.

          On the Wallpaper rather than on the home screen inside it, because
          an open app is a sibling of that div and not a child -- the rule
          matched nothing on the one screen it was written for. */}
      <Wallpaper data-phone-app="" tints={['lavender', 'sky']}>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column' }}>
          <StatusBar />

          {/* 30 above the wordmark, not 2: the status bar sits tight to the
              top of the screen and the mark was sitting tight to the status
              bar, which reads as an app that starts at the notch. */}
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, padding: '30px 20px 14px', flex: '0 0 auto' }}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span
                role="img"
                aria-label="Involets"
                style={{
                  display: 'inline-block', flex: '0 0 auto',
                  height: 19, width: Math.round(19 * (1481 / 298)),
                  background: 'currentColor',
                  WebkitMaskImage: 'url(app/logo/involets-full.svg)', maskImage: 'url(app/logo/involets-full.svg)',
                  WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat',
                  WebkitMaskPosition: 'center', maskPosition: 'center',
                  WebkitMaskSize: 'contain', maskSize: 'contain',
                }}
              />
              <span style={{ display: 'block', marginTop: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>{dayLine} · good afternoon, {firstName}</span>
            </span>
          </div>

          {/* the timer is the reason to open Involets on a phone */}
          <div style={{ padding: '0 16px', flex: '0 0 auto' }}>
            <HoldRow onHold={timerSheet}>
              <div style={{ padding: 16, borderRadius: 'var(--radius-lg)', background: 'var(--paper-lavender)', color: 'var(--ink-lavender)', border: '1px solid rgb(var(--shadow-ink) / .10)', boxShadow: 'var(--highlight-top), var(--shadow-sm)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 7, flex: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 600, opacity: 0.78 }}>
                    {running ? <span className="iv-pulse" style={{ width: 7, height: 7, borderRadius: '50%', background: 'currentColor' }} /> : null}
                    {running ? 'Tracking' : 'Timer'}
                  </span>
                  <IconButton icon="ellipsis" label="Timer actions" variant="ghost" size="md" onClick={timerSheet} />
                </div>
                <Duration minutes={minutes} size="timer" format="clock" style={{ display: 'block', marginBottom: 10 }} />
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 600 }}>{p.name}</span>
                    <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', opacity: 0.75 }}>{p.client}</span>
                  </span>
                  <TimerButton running={running} onClick={toggleTimer} />
                </div>
              </div>
            </HoldRow>
          </div>

          {/* the apps, and nothing between them and the timer */}
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 16px 34px' }}>
            {tiles.every((t) => !onHome(t.id)) ? (
              <div style={{ marginBottom: 16, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textAlign: 'center', textWrap: 'pretty' }}>
                Nothing is on the Home Screen. Everything you have is in All apps. Hold one there to put it back.
              </div>
            ) : null}

            {/* The seven that are Involets, then whatever this account has
                added to it -- the same order the desk's drawer uses, and the
                same break between the two. */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '20px 8px', justifyItems: 'center' }}>
              {tiles.filter((t) => onHome(t.id)).map((t) => (
                <HoldRow key={t.id} onHold={() => setSheet({ title: t.label, items: homeItems(t) })}>
                  <HomeTile app={t.art} label={t.label} icon={t.icon} tint={t.tint} badge={t.id === 'invoices' && overdue.length ? overdue.length : undefined} onOpen={() => openApp(t.id)} />
                </HoldRow>
              ))}
              {/* last, the way the desk's dock keeps it last, and never
                  removable -- taking this one off is how you would lose the
                  way back to the ones already taken off. */}
              <HomeTile app="drawer" label="All apps" icon="grid" tint="lavender" onOpen={() => { setDrawerQ(''); setDrawer(true); }} />
            </div>
          </div>
        </div>

        {/* an app, as a full-height sheet */}
        {app ? (
          <div style={{ position: 'absolute', inset: 0, zIndex: 60, display: 'flex', flexDirection: 'column', background: 'var(--bg-page)', animation: 'iv-enter-up var(--dur-slow) var(--ease-out-soft) both' }}>
            <StatusBar />
            <header style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '0 0 auto', padding: '4px 10px 12px 14px', borderBottom: '1px solid var(--border-hairline)' }}>
              {sub ? (
                <IconButton icon="chevron-left" label="Back" variant="ghost" size="lg" onClick={() => setSub(null)} />
              ) : (
                <AppArt app={meta.art} icon={meta.icon} tint={meta.tint} size={30} />
              )}
              <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {sub ? subTitle() : meta.label}
              </span>
              {!sub ? <IconButton icon="ellipsis" label={meta.label + ' actions'} variant="ghost" size="lg" onClick={() => setSheet({ title: meta.label, items: appSheetActions(app) })} /> : null}
              <IconButton icon="x" label="Close" variant="ghost" size="lg" onClick={() => { setApp(null); setSub(null); }} />
            </header>
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '16px 16px 28px' }}>{bodyFor(app)}</div>
          </div>
        ) : null}

        {/* every app, and a field to find one */}
        {drawer ? (
          <div style={{ position: 'absolute', inset: 0, zIndex: 70, display: 'flex', flexDirection: 'column', background: 'var(--bg-page)', animation: 'iv-enter-up var(--dur-slow) var(--ease-out-soft) both' }}>
            <StatusBar />
            <header style={{ display: 'flex', alignItems: 'center', gap: 10, flex: '0 0 auto', padding: '4px 10px 12px 14px', borderBottom: '1px solid var(--border-hairline)' }}>
              <AppArt app="drawer" icon="grid" tint="lavender" size={30} />
              <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>All apps</span>
              <IconButton icon="x" label="Close" variant="ghost" size="lg" onClick={() => setDrawer(false)} />
            </header>
            <div style={{ flex: '0 0 auto', padding: '12px 16px 4px' }}>
              <SearchField
                value={drawerQ}
                onChange={(e) => setDrawerQ(e.target.value)}
                onClear={() => setDrawerQ('')}
                placeholder="Find an app"
                style={{ width: '100%' }}
              />
            </div>
            <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '14px 16px 28px' }}>
              {(() => {
                /* By name, because a drawer is a place to look something up
                   and the home screen already has the useful order. */
                const found = tiles
                  .slice()
                  .sort((a, b) => a.label.localeCompare(b.label))
                  .filter((t) => !drawerQ || t.label.toLowerCase().indexOf(drawerQ.toLowerCase()) !== -1);
                if (!found.length) {
                  return <EmptyState icon="search" tint="lavender" title="No app by that name" description="Every app you have is in here; try fewer letters." />;
                }
                return (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: '20px 8px', justifyItems: 'center' }}>
                    {found.map((t) => (
                      /* Held here it offers the opposite of what it offers on
                         the home screen, which is the only place an app that
                         has been taken off can be put back from.

                         Every app is drawn the same, whether or not it is on
                         the home screen. Being in the drawer is not a lesser
                         state and a faded icon says it is -- All apps is a
                         list of what you have, and what you have does not
                         change when you tidy the screen in front of it. */
                      <HoldRow key={t.id} onHold={() => setSheet({ title: t.label, items: homeItems(t) })}>
                        <HomeTile
                          app={t.art}
                          label={t.label}
                          icon={t.icon}
                          tint={t.tint}
                          badge={t.id === 'invoices' && overdue.length ? overdue.length : undefined}
                          onOpen={() => { setDrawer(false); openApp(t.id); }}
                        />
                      </HoldRow>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        ) : null}

        {/* The desk's own two overlays for a payment method: the kind picker
            and the form for that kind. Banking varies by country, so the form
            requires nothing -- a German freelancer has an IBAN and no sort
            code, an American the reverse. */}
        {window.IVPAY && window.IVPAY.MethodPicker ? (
          <window.IVPAY.MethodPicker
            open={payPick}
            saved={[]}
            onClose={() => setPayPick(false)}
            onPick={(type) => { setPayPick(false); setPayDraft({ type: type, id: null }); }}
          />
        ) : null}
        {window.IVPAY && window.IVPAY.MethodForm ? (
          <window.IVPAY.MethodForm
            open={!!payDraft}
            draft={payDraft}
            onChange={setPayDraft}
            onClose={() => setPayDraft(null)}
            onSave={() => {
              const m = Object.assign({}, payDraft);
              if (m.id) savePay(pay.map((x) => (x.id === m.id ? m : x)));
              else savePay(pay.concat(window.IVPAY.snapshot([Object.assign({}, m, { default: !pay.length })])));
              setPayDraft(null);
              say(m.id ? 'Payment method saved' : 'Payment method added', 'success');
            }}
          />
        ) : null}

        <ActionSheet sheet={sheet} onClose={() => setSheet(null)} />

        <FormSheet
          open={!!form}
          title={form === 'new' ? 'Add time' : 'Edit time entry'}
          saveLabel={form === 'new' ? 'Add entry' : 'Save entry'}
          onClose={() => setForm(null)}
          /* The sheet said "Time entry added" and added nothing. */
          onSave={() => {
            const mins = durationMinutes(entryForm.duration);
            if (!entryForm.project) { say('Pick a project first', 'warning'); return; }
            if (form === 'new') {
              IV.addEntry({ project: entryForm.project, description: entryForm.description, date: entryForm.date, minutes: mins, billable: entryForm.billable });
            } else if (entryForm.id) {
              IV.updateEntry(entryForm.id, { project: entryForm.project, description: entryForm.description, date: entryForm.date, minutes: mins, billable: entryForm.billable });
            }
            setForm(null);
            say(form === 'new' ? 'Time entry added' : 'Time entry updated', 'success');
          }}
        >
          <TimeEntryEditor
            projects={IV.timeProjectOptions || IV.projectOptions}
            project={entryForm.project}
            description={entryForm.description}
            date={entryForm.date}
            duration={entryForm.duration}
            billable={entryForm.billable}
            onChange={(k, v) => setEntryForm(Object.assign({}, entryForm, { [k]: v }))}
          />
        </FormSheet>

        {/* ---------- new project ---------- */}
        <FormSheet
          open={!!proj}
          title="New project"
          saveLabel="Create project"
          onClose={() => setProj(null)}
          onSave={saveProject}
        >
          {proj ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <Field id="np-name" label="Project name">
                <Input id="np-name" placeholder="Website rewrite" value={proj.name} onChange={(e) => setProj(Object.assign({}, proj, { name: e.target.value }))} />
              </Field>
              <Field id="np-client" label="Client" hint="A project without one is filed under nobody, not under the first in the list">
                <Select id="np-client" value={proj.client} onChange={(e) => setProj(Object.assign({}, proj, { client: e.target.value }))}
                  options={[{ value: '', label: 'No client' }].concat(IV.clients.map((c) => ({ value: c.id, label: c.name })))} />
              </Field>
              <Field id="np-model" label="How it bills">
                <SegmentedControl
                  value={proj.model}
                  onChange={(v) => setProj(Object.assign({}, proj, { model: v }))}
                  options={[{ value: 'hourly', label: 'By the hour' }, { value: 'fixed', label: 'Fixed price' }]}
                />
              </Field>
              {proj.model === 'hourly' ? (
                <Field id="np-rate" label={'Hourly rate (' + (IV.business.currency || '$') + ')'}>
                  <Input id="np-rate" inputMode="decimal" value={proj.rate} onChange={(e) => setProj(Object.assign({}, proj, { rate: e.target.value }))} />
                </Field>
              ) : (
                <Field id="np-price" label={'Agreed price (' + (IV.business.currency || '$') + ')'}>
                  <Input id="np-price" inputMode="decimal" placeholder="3,000.00" value={proj.price} onChange={(e) => setProj(Object.assign({}, proj, { price: e.target.value }))} />
                </Field>
              )}
              {/* A folder is recognised by its colour before its name, so the
                  phone offers the same ten the desk does rather than
                  making every project on a phone the same blue. */}
              <div>
                <span style={{ ...label, display: 'block', marginBottom: 8 }}>Colour</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, 1fr)', gap: 8 }}>
                  {((window.IVC && window.IVC.FOLDER_COLOURS) || []).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      aria-label={c.label}
                      aria-pressed={(window.IVC.folderOf ? window.IVC.folderOf(proj.tint).id : proj.tint) === c.id}
                      onClick={() => setProj(Object.assign({}, proj, { tint: c.id }))}
                      style={{
                        height: 26, padding: 0, borderRadius: 'var(--radius-xs)', background: c.hex, cursor: 'pointer',
                        border: (window.IVC.folderOf ? window.IVC.folderOf(proj.tint).id : proj.tint) === c.id ? '2px solid var(--text-title)' : '1px solid rgb(var(--shadow-ink) / .16)',
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </FormSheet>

        {/* ---------- new client ---------- */}
        <FormSheet
          open={!!cli}
          title="New client"
          saveLabel="Add client"
          onClose={() => setCli(null)}
          onSave={saveClient}
        >
          {cli ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <Field id="nc-name" label="Client name">
                <Input id="nc-name" placeholder="Northgate Clinic" value={cli.name} onChange={(e) => setCli(Object.assign({}, cli, { name: e.target.value }))} />
              </Field>
              {/* The desk's form says it out loud and this one should too:
                  only the name is needed to start. */}
              <Field id="nc-contact" label="Contact person" hint="Only the name above is required, and the rest can wait">
                <Input id="nc-contact" placeholder="Ivy Chen" value={cli.contact} onChange={(e) => setCli(Object.assign({}, cli, { contact: e.target.value }))} />
              </Field>
              <Field id="nc-email" label="Email">
                <Input id="nc-email" type="email" inputMode="email" autoComplete="off" placeholder="ivy@northgate.co" value={cli.email} onChange={(e) => setCli(Object.assign({}, cli, { email: e.target.value }))} />
              </Field>
              <Field id="nc-addr" label="Billing address">
                <Textarea id="nc-addr" rows={3} placeholder={'44 Wharf Road\nLondon N1 7UX'} value={cli.address} onChange={(e) => setCli(Object.assign({}, cli, { address: e.target.value }))} />
              </Field>
              {/* The desk's own picker, with the search: this is the whole of
                  ISO 4217 and a phone cannot scroll it blind. */}
              {window.IVC && window.IVC.PickerField ? (
                <window.IVC.PickerField
                  id="nc-currency"
                  label="Billing currency"
                  hint="Every invoice for this client is issued in it"
                  value={cli.currency}
                  onChange={(v) => setCli(Object.assign({}, cli, { currency: v }))}
                  options={window.IVC.currencyOptions}
                  searchable
                />
              ) : null}
            </div>
          ) : null}
        </FormSheet>

        {/* ---------- new invoice ---------- */}
        <FormSheet
          open={!!bill}
          title="New invoice"
          saveLabel={billNow && billNow.subtotal && !billNow.over ? 'Create · ' + money(billNow.total) : 'Create'}
          onClose={() => setBill(null)}
          onSave={saveInvoice}
        >
          {bill && billNow ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <Field id="ni-project" label="Project">
                <Select id="ni-project" value={bill.project}
                  onChange={(e) => {
                    const id = e.target.value;
                    const pr = IV.projectById(id) || {};
                    setBill(Object.assign({}, bill, {
                      project: id,
                      picked: unbilledFor(id).map((x) => x.id),
                      amount: pr.model === 'fixed' ? String(Math.max(0, (pr.price || 0) - (pr.billed || 0)).toFixed(2)) : '',
                    }));
                  }}
                  options={IV.projects.map((pr) => ({ value: pr.id, label: pr.name }))} />
              </Field>

              {billNow.pr.model === 'hourly' ? (
                <div>
                  <span style={{ ...label, display: 'block', marginBottom: 8 }}>Time to bill</span>
                  {billNow.rows.length ? (
                    <Card padding="none" style={{ overflow: 'hidden' }}>
                      {billNow.rows.map((e, i) => {
                        const on = bill.picked.indexOf(e.id) !== -1;
                        return (
                          <label key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 13px', borderTop: i ? '1px solid var(--border-hairline)' : 'none', cursor: 'pointer' }}>
                            <Checkbox
                              id={'ni-' + e.id}
                              checked={on}
                              onChange={() => setBill(Object.assign({}, bill, {
                                picked: on ? bill.picked.filter((x) => x !== e.id) : bill.picked.concat([e.id]),
                              }))}
                            />
                            <span style={{ flex: 1, minWidth: 0 }}>
                              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-body)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.description || billNow.pr.name}</span>
                              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{IV.shortDate(IV.isoForDay(e.day)) || e.day}</span>
                            </span>
                            <Duration minutes={e.minutes} size="sm" />
                          </label>
                        );
                      })}
                    </Card>
                  ) : (
                    <span style={{ display: 'block', padding: '14px 2px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                      No unbilled time on this project yet.
                    </span>
                  )}
                </div>
              ) : (
                <Field id="ni-amount" label={'Amount to bill (' + (IV.business.currency || '$') + ')'} hint={money(billNow.remaining) + ' of this project is still to bill'}>
                  <Input id="ni-amount" inputMode="decimal" value={bill.amount} onChange={(e) => setBill(Object.assign({}, bill, { amount: e.target.value }))} />
                </Field>
              )}

              {billNow.over ? (
                <Alert tone="warning" title="More than is left on this project" description={'This project has ' + money(billNow.remaining) + ' still to bill.'} />
              ) : null}

              <Card padding="md">
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
                  <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Subtotal</span>
                  <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-body)' }}>{money(billNow.subtotal)}</span>
                </div>
                {Number(IV.business.taxRate) ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
                    <Checkbox id="ni-tax" checked={!!bill.meta.tax} onChange={(v) => setBill(Object.assign({}, bill, { meta: Object.assign({}, bill.meta, { tax: !!v }) }))} label={(IV.business.taxLabel || 'Tax') + ' ' + IV.business.taxRate + '%'} />
                    <span style={{ flex: 1 }} />
                    <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-body)' }}>{money(billNow.tax)}</span>
                  </div>
                ) : null}
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border-hairline)' }}>
                  <span style={{ flex: 1, ...label }}>Total</span>
                  <Money amount={billNow.total} size="md" />
                </div>
                <span style={{ display: 'block', marginTop: 8, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-faint)' }}>
                  {bill.meta.number} · issued {IV.shortDate(bill.meta.issued)} · due {IV.shortDate(bill.meta.due)}
                </span>
              </Card>
            </div>
          ) : null}
        </FormSheet>

        <ConfirmDialog
          open={!!confirm}
          title={confirm ? confirm.title : ''}
          description={confirm ? confirm.description : ''}
          confirmLabel="Delete"
          cancelLabel="Keep it"
          onCancel={() => setConfirm(null)}
          onConfirm={() => { const c = confirm; setConfirm(null); if (c && c.onConfirm) c.onConfirm(); }}
        />

        {toast ? (
          <div style={{ position: 'absolute', left: 12, right: 12, bottom: 112, display: 'flex', justifyContent: 'center', zIndex: 300 }}>
            <Toast tone={toast.tone} message={toast.message} onDismiss={() => setToast(null)} />
          </div>
        ) : null}
      </Wallpaper>
    </Phone>
  );
}

Object.assign(window, { MobileApp: MobileApp, MobileAuth: MobileAuth });
})();
