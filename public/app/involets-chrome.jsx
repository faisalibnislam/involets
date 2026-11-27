/* Involets — Desktop chrome: window frames, menus, the timer panel — window.IVC.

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


/* Involets */

/* ===== chrome.jsx =====
   Desktop chrome for the Involets environment. These are local forks of the
   design system's desktop components, kept visually identical (same tokens,
   same shadows, same radii) but extended with the things a desktop needs and
   a touch device cannot express with a right-click:

     · every object-level menu is reachable three ways — right-click, touch
       and hold, and a visible "⋯" button (always shown on coarse pointers)
     · windows resize by dragging and reset from the title bar
     · widgets snap to a 24px grid and can be pinned above windows
     · the dock names its apps and carries a window overview

   Nothing here restyles a design-system primitive: Icon, IconButton, Button,
   Card, Avatar, Combobox and DurationInput all come from the bundle. */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const { Icon, IconButton, Button, Avatar, Combobox, DurationInput, Duration, Money, TimerButton, Field, Input, DatePicker, Textarea, Toggle, Tooltip, SearchField, SegmentedControl } = DS;

/* ---------- one stacking scale for the whole environment ----------
   Layer numbers are assigned here, not invented per component: windows occupy a
   fixed band derived from their order (never a raw counter), and every overlay
   sits above them by construction. */
const Z = {
  wallpaper: 0,
  icon: 10,
  widget: 20,
  windowBase: 100,   /* windows: 100 … 100 + n, capped inside the band */
  windowTop: 260,
  widgetPinned: 300,
  widgetActive: 500, /* a widget with an open popover, so it clears its pinned siblings */
  dock: 520,
  toast: 600,
  overview: 700,
  menu: 800,
  modal: 900,
  spotlight: 1000,
};

const coarse = () => (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);

/* ---------- touch and hold, so every context menu has a no-mouse route ---------- */
function useLongPress(fire, delay) {
  const timer = React.useRef(null);
  const start = React.useRef(null);
  const fired = React.useRef(false);
  const clear = () => { if (timer.current) clearTimeout(timer.current); timer.current = null; };
  return {
    fired: () => fired.current,
    handlers: {
      onPointerDown: (e) => {
        if (e.pointerType === 'mouse') return;
        start.current = { x: e.clientX, y: e.clientY };
        fired.current = false;
        clear();
        timer.current = setTimeout(() => {
          fired.current = true;
          fire({ x: start.current.x, y: start.current.y });
          setTimeout(() => { fired.current = false; }, 700);
        }, delay || 460);
      },
      onPointerMove: (e) => {
        if (!start.current || !timer.current) return;
        if (Math.abs(e.clientX - start.current.x) > 10 || Math.abs(e.clientY - start.current.y) > 10) clear();
      },
      onPointerUp: clear,
      onPointerCancel: clear,
      onContextMenu: (e) => { if (e.pointerType !== 'mouse') e.preventDefault(); },
    },
  };
}

/* Anything that floats — a submenu, a dropdown panel, a bar menu — is measured
   after it renders and nudged back inside the viewport: flipped to the other
   side when it would run off an edge, then shifted along the cross axis if it
   still overhangs. Position is applied as a transform so it never fights the
   anchor's own layout. */
function useFit(open, opts) {
  const own = React.useRef(null);
  const ref = (opts && opts.ref) || own;
  const [fit, setFit] = React.useState({ dx: 0, dy: 0 });
  const flipW = (opts && opts.flipWidth) || 0;
  const mode = (opts && opts.axis) || 'x';
  React.useLayoutEffect(() => {
    if (!open) { setFit({ dx: 0, dy: 0 }); return; }
    const el = ref.current;
    if (!el) return;
    const pad = 8;
    setFit({ dx: 0, dy: 0 });
    const measure = () => {
      const r = el.getBoundingClientRect();
      let dx = 0, dy = 0;
      if (mode === 'x') {
        /* a submenu opens to the right; if that overflows, put it to the left
           of its parent row instead (its own width plus the parent's) */
        if (r.right > window.innerWidth - pad) dx = -(r.width + flipW);
        if (r.left + dx < pad) dx = pad - r.left;
      } else if (r.right > window.innerWidth - pad) {
        dx = window.innerWidth - pad - r.right;
      }
      if (r.bottom > window.innerHeight - pad) dy = Math.min(0, window.innerHeight - pad - r.bottom);
      if (r.top + dy < pad) dy = pad - r.top;
      if (dx || dy) setFit({ dx: dx, dy: dy });
    };
    const id = window.requestAnimationFrame(measure);
    return () => window.cancelAnimationFrame(id);
  }, [open, opts && opts.key]);
  return [ref, fit.dx || fit.dy ? { transform: 'translate(' + fit.dx + 'px,' + fit.dy + 'px)' } : null];
}

/* ---------- context menu ---------- */
const ITEM_H = 32;

function MenuItems({ items, onClose, depth, panelWidth }) {
  const [openSub, setOpenSub] = React.useState(null);
  const [hoverI, setHoverI] = React.useState(null);
  const [subRef, subFit] = useFit(openSub != null, { axis: 'x', flipWidth: panelWidth || 214 });
  return (
    <React.Fragment>
      {items.map((it, i) => {
        if (it.divider) return <div key={'d' + i} style={{ height: 1, margin: '5px 8px', background: 'var(--border-hairline)' }} />;
        if (it.heading) return <div key={'h' + i} style={{ padding: '7px 10px 4px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>{it.heading}</div>;
        const sub = it.items && it.items.length;
        const on = openSub === i;
        return (
          <div key={it.id || i} style={{ position: 'relative' }} onMouseEnter={() => { setHoverI(i); if (sub) setOpenSub(i); }} onMouseLeave={() => { setHoverI(null); if (sub) setOpenSub(null); }}>
            <button
              type="button"
              disabled={it.disabled}
              onClick={() => {
                if (sub) { setOpenSub(on ? null : i); return; }
                if (it.onSelect) it.onSelect();
                if (onClose) onClose();
              }}
              style={{
                display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                height: ITEM_H, padding: '0 10px', border: 'none', borderRadius: 'var(--radius-xs)',
                background: on || hoverI === i ? 'color-mix(in oklab, var(--accent) 16%, transparent)' : 'transparent',
                color: it.danger ? 'var(--ink-coral)' : 'var(--text-body)',
                fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', textAlign: 'left',
                opacity: it.disabled ? 0.45 : 1,
                cursor: it.disabled ? 'default' : 'pointer',
              }}
            >
              {/* `lead` is a picture in place of the icon (a company's mark in the
                  space menu); a row with one shows its check at the end instead. */}
              <span style={{ display: 'flex', width: it.lead ? 18 : 16, flex: '0 0 auto', color: it.danger ? 'var(--ink-coral)' : 'var(--text-muted)' }}>
                {it.lead ? it.lead : it.checked ? <Icon name="check" size={15} /> : it.icon ? <Icon name={it.icon} size={15} /> : null}
              </span>
              <span style={{ flex: 1, minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.label}</span>
              {it.hint ? <span style={{ color: 'var(--text-faint)', fontSize: 'var(--fs-body-sm)' }}>{it.hint}</span> : null}
              {it.lead && it.checked ? <Icon name="check" size={15} color="var(--text-title)" /> : null}
              {sub ? <Icon name="chevron-right" size={14} color="var(--text-faint)" /> : null}
            </button>
            {sub && on ? (
              <div ref={subRef} style={Object.assign({ position: 'absolute', left: '100%', top: -6, marginLeft: 4, zIndex: 2 }, subFit)}>
                {/* no entrance: a submenu opens and closes on every pass of the pointer */}
                <Panel style={{ animation: 'none' }}><MenuItems items={it.items} onClose={onClose} depth={(depth || 0) + 1} /></Panel>
              </div>
            ) : null}
          </div>
        );
      })}
    </React.Fragment>
  );
}

function Panel({ children, width, style }) {
  return (
    <div
      data-part="panel"
      style={{
        minWidth: width || 214, padding: 6,
        background: 'var(--surface-raised)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-md)',
        boxShadow: 'var(--highlight-soft), var(--shadow-float)',
        animation: 'iv-enter-up var(--dur-fast) var(--ease-out-soft) both',
        ...style,
      }}
    >
      {children}
    </div>
  );
}

/* Positioned in the wallpaper's own coordinates, clamped to it once measured. */
function ContextMenu({ menu, bounds, onClose }) {
  const ref = React.useRef(null);
  const [box, setBox] = React.useState({ w: 220, h: 200 });
  React.useLayoutEffect(() => {
    if (!ref.current) return;
    const r = ref.current.getBoundingClientRect();
    setBox({ w: r.width, h: r.height });
  }, [menu]);
  React.useEffect(() => {
    if (!menu) return undefined;
    const key = (e) => { if (e.key === 'Escape') onClose(); };
    /* Anywhere but the panel — the menu bar included, which sits outside the
       backdrop's box. */
    const away = (e) => { if (!ref.current || !ref.current.contains(e.target)) onClose(); };
    /* The menu is pinned to a point on the desk. Once the content under it
       moves, it is pointing at nothing. */
    const gone = () => onClose();
    window.addEventListener('keydown', key);
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('wheel', gone, { passive: true, capture: true });
    window.addEventListener('blur', gone);
    return () => {
      window.removeEventListener('keydown', key);
      window.removeEventListener('pointerdown', away, true);
      window.removeEventListener('wheel', gone, true);
      window.removeEventListener('blur', gone);
    };
  }, [menu, onClose]);
  const [, fitStyle] = useFit(!!menu, { axis: 'y', ref: ref, key: menu ? menu.x + ':' + menu.y : '' });
  if (!menu) return null;
  const x = Math.max(6, Math.min(menu.x, (bounds.w || 900) - box.w - 6));
  const y = Math.max(6, Math.min(menu.y, (bounds.h || 600) - box.h - 6));
  /* the panel's own width is passed down so a submenu knows how far to flip */
  return (
    <React.Fragment>
      <div onPointerDown={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }} style={{ position: 'absolute', inset: 0, zIndex: Z.menu }} />
      <div ref={ref} style={Object.assign({ position: 'absolute', left: x, top: y, zIndex: Z.menu + 1 }, fitStyle)}>
        <Panel width={menu.width}>
          {menu.title ? <div style={{ padding: '6px 10px 8px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', borderBottom: '1px solid var(--border-hairline)', marginBottom: 4 }}>{menu.title}</div> : null}
          <MenuItems items={menu.items} onClose={onClose} panelWidth={box.w || menu.width || 214} />
          {coarse() ? <div style={{ padding: '7px 10px 3px', fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>Touch and hold any item for its menu</div> : null}
        </Panel>
      </div>
    </React.Fragment>
  );
}

/* ---------- menu bar dropdown ---------- */
function BarMenu({ label, children, align, panelWidth, active, onOpenChange, render, flushPanel }) {
  const [open, setOpen] = React.useState(false);
  const [hover, setHover] = React.useState(false);
  const [panelRef, panelFit] = useFit(open, { axis: 'y' });
  const ref = React.useRef(null);
  React.useEffect(() => {
    if (!open) return;
    const away = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('pointerdown', away); window.removeEventListener('keydown', key); };
  }, [open]);
  React.useEffect(() => { if (onOpenChange) onOpenChange(open); }, [open]);
  return (
    <span ref={ref} style={{ position: 'relative', display: 'inline-flex' }}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        onMouseEnter={() => setHover(true)}
        onMouseLeave={() => setHover(false)}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 6, height: 22, padding: '0 8px',
          border: 'none', borderRadius: 'var(--radius-xs)',
          background: open || hover ? 'var(--surface-sunken)' : 'transparent',
          color: active ? 'var(--text-title)' : 'var(--text-secondary)',
          fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)',
          fontWeight: active ? 'var(--fw-semibold)' : 'var(--fw-regular)',
          whiteSpace: 'nowrap', cursor: 'pointer',
        }}
      >
        {label}
      </button>
      {open ? (
        <span ref={panelRef} style={Object.assign({ position: 'absolute', top: 26, left: align === 'right' ? 'auto' : 0, right: align === 'right' ? 0 : 'auto', zIndex: Z.menu + 2 }, panelFit)}>
          <Panel width={panelWidth} style={flushPanel ? { padding: 0, overflow: 'hidden' } : undefined}>{render ? render(() => setOpen(false)) : children}</Panel>
        </span>
      ) : null}
    </span>
  );
}

/* ---------- the menu bar clock ----------
   It was the string "Mon 7 Sep  14:20", written into three files. A frozen
   clock is right for a design that has to look the same in every screenshot
   and wrong the moment somebody is using the thing.

   The reader's own locale and zone decide the wording: toLocaleString with no
   locale argument asks the browser, which is the only source that knows. Only
   hour12 is forced, because the desk is asked for AM/PM. */
/* The zone every clock on the desk reads.

   Empty means follow the browser, which is what Intl does when you pass
   undefined — so "auto" needs no special case anywhere downstream. Read at
   call time, because the setting arrives with the account after this file has
   evaluated. */
/* Ten folder colours, all from the palette (app/skin.css).

   Six are the palette's own colours: sky, blue, green, yellow, grey and
   black. The other four are shades of those, there for one reason: a desk
   with more than six projects still has to tell them apart at a glance, so
   blue, green and yellow each get a deeper shade (mixed toward black) and
   green a light one (mixed toward white). No new hue.

   A project keeps whatever id it was saved with. The twenty older ids that
   are not in the list resolve to the nearest of the ten through
   FOLDER_ALIAS, here for the swatch and in skin.css for the tokens, so an
   old project simply changes colour; nothing stored has to be rewritten.

   These lived in involets-desktop.jsx, which the phone does not load -- and a
   phone that can make a project needs the same list to offer. One list, in
   a file both read, rather than a second one that would start identical and
   not stay that way. */
/* Twenty since 27 October 2026, in hue order so the picker reads as two
   rows of ten: the nine above, and eleven more hues the palette did not have
   (teal, peach, orange, red, two pinks, berry, three purples, brown), asked
   for by the owner so a full desk can tell its projects apart. Their tokens
   are in skin.css with the rest. */
const FOLDER_COLOURS = [
  { id: 'sky', label: 'Sky', hex: '#CDECF9' }, { id: 'lavender', label: 'Blue', hex: '#B0E1F5' },
  { id: 'lagoon', label: 'Teal', hex: '#4FC9BE' }, { id: 'mint', label: 'Light green', hex: '#B0EDD0' },
  { id: 'sage', label: 'Green', hex: '#1DCB78' }, { id: 'moss', label: 'Deep green', hex: '#148E54' },
  { id: 'butter', label: 'Yellow', hex: '#FDCA41' }, { id: 'amber', label: 'Deep yellow', hex: '#CAA234' },
  { id: 'apricot', label: 'Peach', hex: '#FFCBA4' }, { id: 'tangerine', label: 'Orange', hex: '#FF9A3C' },
  { id: 'tomato', label: 'Red', hex: '#FF6F61' }, { id: 'blush', label: 'Light pink', hex: '#FFC6D9' },
  { id: 'pink', label: 'Pink', hex: '#FF7AB2' }, { id: 'berry', label: 'Berry', hex: '#C2407F' },
  { id: 'lilac', label: 'Lilac', hex: '#D8CBF5' }, { id: 'violet', label: 'Purple', hex: '#9D7CEB' },
  { id: 'grape', label: 'Deep purple', hex: '#6C4CB8' }, { id: 'cocoa', label: 'Brown', hex: '#A47551' },
  { id: 'cream', label: 'Grey', hex: '#DDE1E3' }, { id: 'ink', label: 'Dark grey', hex: '#000000' },
];
const FOLDER_ALIAS = {
  peach: 'amber', coral: 'amber', clay: 'amber', rose: 'butter',
  teal: 'mint', indigo: 'lavender', plum: 'lavender', olive: 'moss',
  /* Deep blue went when every blue became #B0E1F5 or lighter */
  ocean: 'lavender',
  slate: 'cream', wine: 'ink',
};
const folderOf = (id) => FOLDER_COLOURS.filter((c) => c.id === (FOLDER_ALIAS[id] || id))[0] || FOLDER_COLOURS[0];
const folderHex = (id) => folderOf(id).hex;
const randomFolder = () => FOLDER_COLOURS[Math.floor(Math.random() * FOLDER_COLOURS.length)].id;
/* An old id is moved onto its palette colour as the project is read in
   (involets-backend.js, the store's rehydrate, and here for whatever loaded
   before this file did), so it is saved back as a palette id the next time
   the desk saves. Coral cannot simply be aliased in CSS like the rest: its
   tokens are also the desk's danger colour. */
const paletteTint = (id) => (id ? folderOf(id).id : id);
(function () {
  const IV = window.IV;
  if (!IV) return;
  [IV.projectsAll, IV.projects].forEach((list) => (list || []).forEach((p) => { if (p && p.tint) p.tint = paletteTint(p.tint); }));
})();

function deskZone() {
  var tz = window.IV && window.IV.business && window.IV.business.timeZone;
  return tz || undefined;
}

/* The hands need numbers, and a Date only knows the machine's own zone.
   formatToParts is the way to ask what the clock says somewhere else without
   inventing an offset that daylight saving will contradict. */
function zonedParts(date, tz) {
  try {
    var f = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    });
    var p = {};
    f.formatToParts(date).forEach(function (x) { if (x.type !== 'literal') p[x.type] = parseInt(x.value, 10); });
    return { h: p.hour % 24, m: p.minute, s: p.second };
  } catch (e) {
    return { h: date.getHours(), m: date.getMinutes(), s: date.getSeconds() };
  }
}

function LiveClock({ hour12 }) {
  const [now, setNow] = React.useState(() => new Date());
  React.useEffect(() => {
    /* Line up with the next minute, then tick on the minute — a 60s interval
       started at an arbitrary moment drifts and updates late by up to a minute. */
    let interval;
    const align = setTimeout(() => {
      setNow(new Date());
      interval = setInterval(() => setNow(new Date()), 60000);
    }, 60000 - (Date.now() % 60000));
    return () => { clearTimeout(align); if (interval) clearInterval(interval); };
  }, []);

  const tz = deskZone();
  const date = now.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', timeZone: tz });
  const time = now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: hour12 !== false, timeZone: tz });

  return (
    <span
      style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--text-title)', fontWeight: 'var(--fw-medium)' }}
      title={tz || Intl.DateTimeFormat().resolvedOptions().timeZone}
    >
      <span data-menu-date="">{date}&nbsp;&nbsp;</span>{time}
    </span>
  );
}

/* ---------- clock and calendar ----------
   A rectangular desk clock rather than a dial: paper face, lit top edge, ticks
   only where they read, hands in the same warm ink as the rest of the app. */
function AnalogClock({ base, width, height }) {
  const w = width || 214, h = height || 130;
  const [now, setNow] = React.useState(() => new Date(base.getTime()));
  React.useEffect(() => {
    /* A live desk re-reads the machine every tick rather than adding a second
       to the last value — a backgrounded tab gets throttled, and a face that
       counts its own ticks comes back minutes behind. A frozen desk has no
       machine to read, so it advances from where it was handed. */
    const t = setInterval(() => setNow((d) => (
      (window.IVDB && window.IVDB.online) ? new Date() : new Date(d.getTime() + 1000)
    )), 1000);
    return () => clearInterval(t);
  }, []);
  const zp = zonedParts(now, deskZone());
  const sec = zp.s, min = zp.m, hr = zp.h % 12;
  const band = 24;              /* the date line's own strip, never drawn into */
  const dialH = h - band;
  const cx = w / 2, cy = dialH / 2;

  /* On a rectangular face a hand's length depends on its angle: run each out to
     the frame's inset boundary instead of a fixed radius. */
  const reach = (deg, frac) => {
    const a = (deg - 90) * Math.PI / 180;
    const dx = Math.cos(a), dy = Math.sin(a);
    const t = Math.min(Math.abs((w / 2 - 14) / (dx || 1e-6)), Math.abs((dialH / 2 - 12) / (dy || 1e-6)));
    return { x: cx + dx * t * frac, y: cy + dy * t * frac };
  };
  const hand = (deg, frac, sw, color, key) => {
    const p = reach(deg, frac);
    return <line key={key} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke={color} strokeWidth={sw} strokeLinecap="round" />;
  };
  const ticks = [];
  for (let i = 0; i < 12; i++) {
    const o = reach(i * 30, 1), n = reach(i * 30, i % 3 === 0 ? 0.8 : 0.9);
    ticks.push(<line key={'t' + i} x1={o.x} y1={o.y} x2={n.x} y2={n.y} stroke="rgb(var(--shadow-ink) / .32)" strokeWidth={i % 3 === 0 ? 2 : 1} strokeLinecap="round" />);
  }

  return (
    <div style={{ position: 'relative', width: w, height: h, margin: '0 auto', borderRadius: 'var(--radius-md)', background: 'var(--surface-paper)', border: '1px solid var(--border-subtle)', boxShadow: 'var(--highlight-top), var(--shadow-sm)', overflow: 'hidden' }}>
      <span aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(160deg, rgb(255 255 255 / .6) 0%, transparent 48%)', pointerEvents: 'none' }} />
      <svg width={w} height={dialH} viewBox={'0 0 ' + w + ' ' + dialH} aria-hidden="true" style={{ position: 'relative', display: 'block' }}>
        {ticks}
        {hand(hr * 30 + min * 0.5, 0.56, 3.2, 'var(--warm-950)', 'h')}
        {hand(min * 6 + sec * 0.1, 0.84, 2.2, 'var(--warm-950)', 'm')}
        {hand(sec * 6, 0.92, 1, 'var(--status-running)', 's')}
        <circle cx={cx} cy={cy} r={3.4} fill="var(--warm-950)" />
        <circle cx={cx} cy={cy} r={1.2} fill="var(--surface-paper)" />
      </svg>
      <span style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: band, display: 'flex', alignItems: 'center', justifyContent: 'center', borderTop: '1px solid var(--border-hairline)', fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>
        {now.toLocaleDateString(undefined, { weekday: 'short', timeZone: deskZone() })} · {now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: deskZone() })}
      </span>
    </div>
  );
}

function MiniCalendar({ base, minutesFor, onOpenDay }) {
  const [view, setView] = React.useState(() => new Date(base.getFullYear(), base.getMonth(), 1));
  const [picked, setPicked] = React.useState(() => new Date(base.getTime()));
  const same = (a, b) => a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  const y = view.getFullYear(), m = view.getMonth();
  const lead = (new Date(y, m, 1).getDay() + 6) % 7; /* weeks start Monday */
  const days = new Date(y, m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= days; d++) cells.push(new Date(y, m, d));
  const away = view.getMonth() !== base.getMonth() || view.getFullYear() !== base.getFullYear() || !same(picked, base);
  const mins = picked && minutesFor ? minutesFor(picked) : 0;
  const cell = { display: 'flex', alignItems: 'center', justifyContent: 'center', height: 26, padding: 0, border: '1px solid transparent', background: 'transparent', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontVariantNumeric: 'tabular-nums', borderRadius: 'var(--radius-xs)', cursor: 'pointer' };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 2, marginBottom: 8 }}>
        <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {view.toLocaleDateString('en-GB', { month: 'long' })} {y}
        </span>
        {/* Today is a jump, not a nav step, so it sits apart from the arrows —
            and it is an icon button, because a word here pushes the month name
            off its own row. */}
        {away ? (
          <Tooltip label="Jump to today">
            <IconButton icon="calendar-check" label="Jump to today" variant="ghost" size="sm" onClick={() => { setView(new Date(base.getFullYear(), base.getMonth(), 1)); setPicked(new Date(base.getTime())); }} />
          </Tooltip>
        ) : null}
        <span style={{ display: 'flex', flex: '0 0 auto' }}>
          <IconButton icon="chevron-left" label="Previous month" variant="ghost" size="sm" onClick={() => setView(new Date(y, m - 1, 1))} />
          <IconButton icon="chevron-right" label="Next month" variant="ghost" size="sm" onClick={() => setView(new Date(y, m + 1, 1))} />
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7,1fr)', gap: 2 }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <span key={'h' + i} style={{ ...cell, height: 20, cursor: 'default', color: 'var(--text-muted)', fontSize: 11, textTransform: 'uppercase', letterSpacing: 'var(--ls-label-sm)' }}>{d}</span>
        ))}
        {cells.map((d, i) => {
          if (!d) return <span key={'e' + i} style={{ ...cell, cursor: 'default' }} />;
          const isToday = same(d, base), on = same(d, picked);
          const tracked = minutesFor ? minutesFor(d) : 0;
          return (
            <button
              key={'d' + i}
              type="button"
              onClick={() => setPicked(d)}
              style={{
                ...cell,
                position: 'relative',
                color: on ? 'var(--ink-lavender)' : 'var(--text-body)',
                background: on ? 'var(--paper-lavender)' : 'transparent',
                fontWeight: on || isToday ? 'var(--fw-semibold)' : 'var(--fw-regular)',
                borderColor: isToday && !on ? 'rgb(var(--shadow-ink) / .18)' : 'transparent',
              }}
            >
              {d.getDate()}
              {tracked ? <span style={{ position: 'absolute', left: '50%', bottom: 2, marginLeft: -2, width: 4, height: 4, borderRadius: '50%', background: on ? 'currentColor' : 'var(--bar-billed)' }} /> : null}
            </button>
          );
        })}
      </div>

      <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border-hairline)' }}>
        <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)', marginBottom: 6 }}>
          {same(picked, base) ? 'Today' : picked.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
        </div>
        {mins ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Duration minutes={mins} size="lg" />
            <span style={{ marginLeft: 'auto' }}><Button size="sm" variant="ghost" iconLeft="clock" onClick={() => onOpenDay && onOpenDay(picked)}>Open Timesheet</Button></span>
          </div>
        ) : (
          <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-muted)' }}>Nothing tracked that day</div>
        )}
      </div>
    </div>
  );
}

/* The menu bar's timer panel and the desktop widget are one object seen twice,
   so they share a body: lavender paper, the clock at timer scale, project and
   client beneath, the round start/stop at the right. */


function TimerPanel({ compact, dense, running, minutes, project, what, whatFor, onToggle, onPick, onResume, onEdit, onOpenTime, onAdd, onNewProject, onDeleteEntry, onRowMenu, onWeek, today }) {
  /* the widget shows the same rows in a smaller hand, so more of the day fits */
  const fs = (token, px) => (dense ? (px !== undefined ? Math.round(px * 0.864) : 'calc(' + token + ' * .864)') : (px !== undefined ? px : token));
  /* Which row is showing its actions. */
  const [openRow, setOpenRow] = React.useState(null);  /* kept for the composer's anchor */
  const [hoverRow, setHoverRow] = React.useState(null);

  /* Right-click and the ⋯ go through here, so the two can never drift apart.
     onRowMenu is the desk's own opener — the same layer every other context
     menu in the app uses. */
  /* Inside a menu-bar panel the desk's layer is the wrong place: opening it
     raises the whole desk above the bar, and the panel this menu belongs to
     drops behind the windows. There, the menu is rendered locally instead. */
  const rootRef = React.useRef(null);
  const [localMenu, setLocalMenu] = React.useState(null);
  const menuItemsFor = (row, p, target) => [
    { label: 'Edit timer', icon: 'pencil', onSelect: () => onEdit && onEdit(row) },
    { divider: true },
    { label: 'Delete entry', icon: 'trash-2', danger: true, disabled: !target && extra.indexOf(row.key) === -1, onSelect: () => {
      if (target) { if (onDeleteEntry) onDeleteEntry(target, p); return; }
      /* nothing tracked, so the only thing to remove is the row itself */
      setExtra(extra.filter((k) => k !== row.key));
    } },
  ];
  const rowMenu = (x, y, row, p, target) => {
    if (!onRowMenu) {
      const box = rootRef.current ? rootRef.current.getBoundingClientRect() : { left: 0, top: 0, width: 300 };
      setLocalMenu({ row: row, p: p, target: target, x: Math.max(0, Math.min(x - box.left, box.width - 214)), y: y - box.top });
      return;
    }
    onRowMenu({ x: x, y: y }, {
      label: target ? (target.description || 'Untitled entry') : p.name,
      items: menuItemsFor(row, p, target),
    });
  };

  const IV = window.IV;
  /* Nothing to track against is a different situation from a quiet day, and
     it has a different next action. */
  const noProjects = IV.projects.length === 0;
  const [extra, setExtra] = React.useState([]);

  /* Today, and which key each date is filed under.

     Both used to be constants — 7 September 2026 and a three-entry map — which
     is right for the sample and wrong for anybody whose work is real: the
     strip drew the sample's week whatever the date, and a live entry landed on
     a day the strip was not showing. The extension only ever shows real work,
     so it hands the date in; the desk takes it from the store's own clock,
     which is already the sample's fixed Monday or the account's true today.
     The fallback keeps a panel rendered with neither behaving as it always
     did. */
  const TODAY = (() => {
    const iso = today || (IV.isoForDay ? IV.isoForDay('today') : null);
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : new Date(2026, 8, 7);
  })();
  /* Derived from the day list rather than written out, so a store that files
     its days under ISO dates — as the extension's does — needs no second map
     here to agree with it. */
  /* The store's one name for each date (IV.keyForIso). This was derived
     from the day list with the last match winning, so a date with two names
     — 'yesterday' and 'tuesday' on a Wednesday — was asked for by the name
     no entry carried. A host with no keyForIso (the extension's own store
     files its days under ISO dates) keeps the date itself. */
  const KEY_FOR = new Proxy({}, { get: (t, iso) => (IV.keyForIso ? IV.keyForIso(String(iso)) : String(iso)) });
  const iso = (dt) => dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
  const dateOf = (k) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(k); return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])); };
  const todayIso = iso(TODAY);

  /* THE SELECTED DAY IS THE ONE THING THIS PANEL NAVIGATES.
     The arrows step a day at a time and select it, and the strip follows:
     stepping back from a Monday lands on the Sunday before, with that week
     drawn. It opens on today, which is what somebody reaching for the timer
     is looking at, and never steps past it — there is nothing to see in a
     day that has not happened. The week is derived from the day, never
     stored beside it, so the two cannot disagree. */
  const [sel, setSel] = React.useState(todayIso);
  const step = (n) => {
    const d = dateOf(sel);
    d.setDate(d.getDate() + n);
    const k = iso(d);
    if (k <= todayIso) setSel(k);
  };
  const day = KEY_FOR[sel] || sel;
  const mondayOf = (dt) => { const d = new Date(dt); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; };
  const monday = mondayOf(dateOf(sel));
  /* Whole weeks between the one shown and this one; round, because a week
     that crosses a clock change is an hour short of seven days. */
  const offset = Math.round((monday - mondayOf(TODAY)) / (7 * 864e5));
  const week = [];
  for (let n = 0; n < 7; n += 1) {
    const dt = new Date(monday);
    dt.setDate(monday.getDate() + n);
    const k = iso(dt);
    week.push({
      iso: k,
      key: KEY_FOR[k] || k,
      letter: ['M', 'T', 'W', 'T', 'F', 'S', 'S'][n],
      date: IV.shortDate(k),
      isToday: k === iso(TODAY),
    });
  }
  /* A host that holds only one week of entries is told which week is being
     looked at, so it can fetch it. The desk holds every entry and passes
     nothing. */
  const mondayIso = iso(monday);
  React.useEffect(() => { if (onWeek) onWeek(mondayIso, offset); }, [mondayIso]);
  /* The heading names the DAY that is selected, since the arrows move a
     day: "2 Sep", and "Today • 7 Sep" on today, so the date is on screen
     even when it is the obvious one. Day then month, the app's spelling
     (IV.shortDate). */
  const weekLabel = sel === todayIso ? 'Today \u2022 ' + IV.shortDate(sel) : IV.shortDate(sel);
  const chosen = week.filter((d) => d.key === day)[0];
  const isToday = !!(chosen && chosen.isToday);
  const dayName = chosen ? 'on ' + chosen.date : 'that day';
  const dayRows = IV.entries.filter((e) => e.day === day);
  /* one row per SITTING: every entry tracked that day, plus any added by hand */
  const rows = dayRows.map((e, n) => ({ key: e.id || e.project + '#e' + n, pid: e.project, target: e }));
  extra.forEach((k) => rows.push({ key: k, pid: String(k).split('#')[0], target: null }));
  if (running && isToday && !rows.some((r) => r.target && r.target.running)) {
    rows.unshift({ key: project + '#live', pid: project, target: null, live: true });
  }

  /* a row's own time, never the project's total */
  /* Two sittings on one project in one day are two entries, and each carries
     its own line about what it was. The entry is the record; the map beside it
     is only a fallback for rows that have not been written yet. */
  const whatOf = (r) => (r.target
    ? (r.target.description || (whatFor && whatFor[r.target.id]) || '')
    : (r.live ? (what || '') : ''));

  const minutesOf = (r) => (r.target
    ? (r.target.running ? minutes : r.target.minutes)
    : (r.live ? minutes : 0));
  const dayTotal = (k) => IV.entries.filter((e) => e.day === k).reduce((s, e) => s + (e.running ? minutes : e.minutes), 0);
  const hm = (m) => Math.floor(m / 60) + ':' + String(Math.round(m % 60)).padStart(2, '0');


  return (
    <div ref={rootRef} style={{ position: 'relative' }}>
      {/* the week: where the hours went, and a way to another day */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 2px 6px' }}>
        <IconButton icon="chevron-left" label="Previous day" variant="ghost" size="sm" onClick={() => step(-1)} />
        <span style={{ flex: 1, minWidth: 0, textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>{weekLabel}</span>
        <IconButton icon="chevron-right" label="Next day" variant="ghost" size="sm" disabled={sel >= todayIso} onClick={() => step(1)} />
        {sel !== todayIso ? (
          <Button size="sm" variant="ghost" onClick={() => setSel(todayIso)}>Today</Button>
        ) : null}
      </div>
      <div style={Object.assign(
        { padding: compact ? '0 2px 10px' : '0 4px 12px', borderBottom: '1px solid var(--border-hairline)' },
        compact
          ? { display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 2 }
          : { display: 'flex', alignItems: 'stretch', gap: 2 }
      )}>
        {week.map((d) => {
          const on = d.key === day;
          const t = dayTotal(d.key);
          return (
            <button
              key={d.key}
              type="button"
              onClick={() => setSel(d.iso)}
              style={{
                flex: compact ? '0 0 calc(25% - 1.5px)' : 1, minWidth: 0,
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3,
                padding: '5px 0 4px', border: 'none', borderRadius: 'var(--radius-sm)',
                background: 'transparent', cursor: 'pointer',
              }}
            >
              <span style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                width: 22, height: 22, borderRadius: '50%',
                background: on ? 'var(--accent)' : 'transparent',
                border: !on && d.isToday ? '1px solid var(--accent)' : '1px solid transparent',
                color: on || d.isToday ? 'var(--p-black)' : 'var(--text-muted)',   /* black: the one blue is too pale for white letters or blue ones */
                fontFamily: 'var(--font-sans)', fontSize: 11, fontWeight: 'var(--fw-semibold)',
              }}>{d.letter}</span>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 10, fontVariantNumeric: 'tabular-nums', color: on ? 'var(--text-title)' : t ? 'var(--text-secondary)' : 'var(--text-faint)' }}>{hm(t)}</span>
            </button>
          );
        })}
      </div>

      {localMenu ? (
        <React.Fragment>
          <span onPointerDown={() => setLocalMenu(null)} style={{ position: 'fixed', inset: 0, zIndex: 80 }} />
          <span style={{ position: 'absolute', left: localMenu.x, top: localMenu.y, zIndex: 81 }}>
            <Panel width={214}>
              <MenuItems items={menuItemsFor(localMenu.row, localMenu.p, localMenu.target)} onClose={() => setLocalMenu(null)} panelWidth={214} />
            </Panel>
          </span>
        </React.Fragment>
      ) : null}

      {/* today's rows — press play on any of them */}
      {/* The 6px of air above the first row is PADDING, not margin, and the
          difference is what happens when the list is scrolled. A margin sits
          outside the scroll box and stays: the rows then clip 6px below the
          rule above them, leaving a white band that reads as the list having
          started there. Padding is inside, so it scrolls away and the rule
          itself becomes the edge — while a list at rest still has its air. */}
      <div style={{ maxHeight: compact ? 168 : 236, overflowY: 'auto', margin: '0 -6px', paddingTop: 6 }}>
        {rows.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 9, padding: '22px 14px 18px', textAlign: 'center' }}>
            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 34, height: 34, borderRadius: 'var(--radius-md)', background: noProjects ? 'var(--paper-lavender)' : 'var(--paper-cream)', color: noProjects ? 'var(--ink-lavender)' : 'var(--ink-cream)', transform: 'rotate(-4deg)' }}>
              <Icon name={noProjects ? 'folder-plus' : isToday ? 'timer' : 'calendar'} size={17} />
            </span>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>
              {noProjects ? 'No projects yet' : isToday ? 'Nothing tracked today' : 'Nothing tracked ' + dayName}
            </span>
            {noProjects || !isToday ? (
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty', maxWidth: 210 }}>
                {noProjects ? 'Time is tracked against a project, so that is where to start.' : 'A quiet day. You can still add the time you worked.'}
              </span>
            ) : null}
            {noProjects ? (
              onNewProject ? <Button size="sm" variant="secondary" iconLeft="plus" onClick={onNewProject}>New project</Button> : null
            ) : (
              isToday ? (
                <Button size="sm" variant="secondary" iconLeft="play" onClick={() => onPick(project || (IV.projects[0] && IV.projects[0].id))}>Start a timer</Button>
              ) : null
            )}
          </div>
        ) : rows.map((r) => {
          const id = r.pid;
          const p = IV.projectById(id);
          if (!p) return null;
          const target = r.target;
          const live = running && (target ? !!target.running : !!r.live);
          const menuOpen = openRow === r.key;
          return (
            <div key={r.key}
              onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); rowMenu(e.clientX, e.clientY, r, p, target); }}
              onMouseEnter={() => setHoverRow(r.key)}
              onMouseLeave={() => setHoverRow(null)}
              style={{
                display: 'flex', alignItems: 'flex-start', gap: dense ? 7 : 10, padding: dense ? '5px 8px' : '8px 10px',
                borderRadius: 'var(--radius-sm)',
                background: live ? 'var(--accent-surface)' : hoverRow === r.key ? 'var(--surface-sunken)' : 'transparent',
                transition: 'background var(--dur-fast) var(--ease-standard)',
              }}
            >
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: fs(null, 11), letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.client}</span>
                <span style={{ display: 'block', marginTop: 1, fontFamily: 'var(--font-sans)', fontSize: fs('var(--fs-body-md)'), fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', lineHeight: 1.3, overflowWrap: 'anywhere' }}>{p.name}</span>
                <span className="iv-duration-lg" style={{ display: 'block', marginTop: 2, fontSize: fs(null, 15), color: live ? 'var(--accent)' : 'var(--text-title)' }}>{hm(minutesOf(r))}</span>
                {/* what, when there is something to say — one line, clipped */}
                {whatOf(r) ? (
                  <span style={{ display: 'block', marginTop: 1, fontFamily: 'var(--font-sans)', fontSize: fs('var(--fs-body-sm)'), color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={whatOf(r)}>{whatOf(r)}</span>
                ) : null}
              </span>
              <span style={{ display: 'flex', alignItems: 'center', gap: 2, flex: '0 0 auto' }}>
              <button
                type="button"
                aria-label={live ? 'Stop timer' : target ? 'Resume ' + (target.description || p.name) : 'Start ' + p.name}
                onClick={() => (live ? onToggle() : target && onResume ? onResume(target) : onPick(id))}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  width: 28, height: 28, flex: '0 0 auto', padding: 0,
                  borderRadius: '50%', border: '1px solid ' + (live ? 'var(--accent)' : 'var(--border-subtle)'),
                  background: 'var(--surface-paper)', color: live ? 'var(--accent)' : 'var(--text-secondary)',
                  cursor: 'pointer',
                }}
              >
                <Icon name={live ? 'square' : 'play'} size={12} />
              </button>
              <IconButton
                icon="ellipsis"
                label={'Actions for ' + p.name}
                variant="ghost"
                size="sm"
                onClick={(e) => { const rc = e.currentTarget.getBoundingClientRect(); rowMenu(rc.left, rc.bottom + 4, r, p, target); }}
              />
              </span>
            </div>
          );
        })}
      </div>

      {/* No margin above the rule. The list above this scrolls, and 8px of
          blank paper between where it stops and the line it stops at reads as
          the list having ended when it has only been cut. The rule is the
          bottom of the scroll now; the 8px below it still keeps the buttons
          off the line. */}
      <div style={{ display: 'flex', alignItems: 'center', gap: dense ? 4 : 6, paddingTop: 8, borderTop: '1px solid var(--border-hairline)' }}>
        {noProjects || !onAdd ? null : (
          <span style={dense ? { flex: '1 1 0', minWidth: 0 } : undefined}>
            <Button size="sm" variant="ghost" fullWidth={dense} iconLeft="plus" onClick={() => onAdd(null, IV.isoForDay(day))}>Add time</Button>
          </span>
        )}
        {dense ? null : <span style={{ flex: 1 }} />}
        {onOpenTime ? (
          <span style={dense ? { flex: '1 1 0', minWidth: 0 } : undefined}>
            <Button size="sm" variant="ghost" fullWidth={dense} iconLeft="clock" onClick={onOpenTime}>{dense ? 'Timesheet' : 'Open Timesheet'}</Button>
          </span>
        ) : null}
      </div>
    </div>
  );
}

function TimerFace({ running, minutes, project, client, onToggle, onEdit, footer, flush }) {
  return (
    <div style={{ padding: 14, borderRadius: flush ? 0 : 'var(--radius-lg)', background: 'var(--paper-lavender)', color: 'var(--ink-lavender)', border: flush ? 'none' : '1px solid rgb(var(--shadow-ink) / .10)', boxShadow: flush ? 'none' : 'var(--highlight-top), var(--shadow-xs)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, minHeight: 22 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', opacity: 0.72 }}>
          {running ? <span className="iv-pulse" style={{ width: 7, height: 7, borderRadius: '50%', background: 'currentColor' }} /> : <Icon name="clock" size={12} />}
          {running ? 'Tracking' : 'Timer stopped'}
        </span>
        {onEdit ? <IconButton icon="pencil" label="Change project or time" variant="ghost" size="sm" onClick={onEdit} /> : null}
      </div>
      <Duration minutes={minutes} size="timer" format="clock" style={{ display: 'block', marginBottom: 10 }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-semibold)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{project}</span>
          <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 11, opacity: 0.75 }}>{client}</span>
        </span>
        <TimerButton running={running} size="sm" onClick={onToggle} />
      </div>
      {footer}
    </div>
  );
}

/* ---------- window ---------- */
const RESIZE = { edge: 8, corner: 18 };
/* Every edge and corner. A mode string carries which sides move, so one
   handler covers all eight without eight near-identical branches. */
const HANDLES = [
  { mode: 'n', cursor: 'ns-resize', css: { top: 0, left: RESIZE.corner, right: RESIZE.corner, height: RESIZE.edge } },
  { mode: 's', cursor: 'ns-resize', css: { bottom: 0, left: RESIZE.corner, right: RESIZE.corner, height: RESIZE.edge } },
  { mode: 'w', cursor: 'ew-resize', css: { left: 0, top: RESIZE.corner, bottom: RESIZE.corner, width: RESIZE.edge } },
  { mode: 'e', cursor: 'ew-resize', css: { right: 0, top: RESIZE.corner, bottom: RESIZE.corner, width: RESIZE.edge } },
  { mode: 'nw', cursor: 'nwse-resize', css: { top: 0, left: 0, width: RESIZE.corner, height: RESIZE.corner } },
  { mode: 'ne', cursor: 'nesw-resize', css: { top: 0, right: 0, width: RESIZE.corner, height: RESIZE.corner } },
  { mode: 'sw', cursor: 'nesw-resize', css: { bottom: 0, left: 0, width: RESIZE.corner, height: RESIZE.corner } },
  { mode: 'se', cursor: 'nwse-resize', css: { bottom: 0, right: 0, width: RESIZE.corner, height: RESIZE.corner } },
];

/* ---------- the tab strip ----------

   Timesheet, Projects, Clients and Invoices used to be four windows, and a
   morning of moving between them left the desk under a pile of them — then an
   invoice opened a fifth, a project detail a sixth. They share one window now,
   the way a browser shares one.

   The strip is a row of tabs under the title bar. It is deliberately NOT the
   title bar: dragging the strip still moves the window, but a tab is a button
   inside it and stops the drag, so neither gesture has to be learned. */
function WindowTabs({ tabs, at, active, onSelect, onClose, onMenu }) {
  const railRef = React.useRef(null);

  /* A tab selected off-screen — by a keyboard shortcut, or because a new one
     was appended past the edge — scrolls itself into view. */
  React.useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const el = rail.querySelector('[data-tab-active="1"]');
    if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [at, tabs.length]);

  return (
    <div
      data-part="tabstrip"
      onPointerDown={(e) => e.stopPropagation()}
      style={{
        display: 'flex', alignItems: 'stretch', gap: 2, flex: '0 0 auto',
        height: 41, padding: '0 8px 0 6px',
        background: 'var(--bg-page)',
        borderBottom: '1px solid var(--border-hairline)',
      }}
    >
      <div ref={railRef} style={{ display: 'flex', alignItems: 'stretch', gap: 2, flex: 1, minWidth: 0, overflowX: 'auto', overflowY: 'hidden', scrollbarWidth: 'none' }}>
        {tabs.map((t, n) => {
          const on = n === at;
          return (
            <span
              key={t.id}
              data-tab-active={on ? '1' : '0'}
              role="tab"
              aria-selected={on}
              tabIndex={-1}
              title={t.label}
              onPointerDown={(e) => { e.stopPropagation(); if (e.button === 0) onSelect(n); }}
              /* Middle-click closes, the way it does everywhere else. */
              onAuxClick={(e) => { if (e.button === 1 && !t.fixed) { e.preventDefault(); onClose(n); } }}
              onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); if (onMenu) onMenu(n, { x: e.clientX, y: e.clientY }); }}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 6,
                /* The strip is the six and they share the window between
                   them, so a tab is a sixth of the width rather than as wide
                   as its own name. Equal shares from a zero basis: the label
                   inside already truncates, so a narrow window shortens every
                   tab evenly instead of pushing the last one out of sight. */
                flex: '1 1 0', minWidth: 0,
                margin: '5px 0 0', padding: '0 4px 0 10px', height: 36,
                borderRadius: 'var(--radius-sm) var(--radius-sm) 0 0',
                background: on ? 'var(--surface-paper)' : 'transparent',
                border: '1px solid ' + (on ? 'var(--border-hairline)' : 'transparent'),
                borderBottom: 'none',
                color: on ? 'var(--text-title)' : 'var(--text-secondary)',
                cursor: 'default', userSelect: 'none',
                transition: 'background var(--dur-fast) var(--ease-standard), color var(--dur-fast) var(--ease-standard)',
              }}
            >
              {t.app && window.IVICONS && window.IVICONS.hasIcon(t.app)
                ? <window.IVICONS.AppIcon app={t.app} size={15} />
                : t.icon ? <Icon name={t.icon} size={13} color="var(--text-muted)" /> : null}
              <span style={{
                flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)',
                fontWeight: on ? 'var(--fw-medium)' : 'var(--fw-regular)',
              }}>{t.label}</span>
              {/* A fixed tab keeps no close button, because it cannot be
                  closed — the six the product IS are always in the strip. And
                  the last tab keeps none either: closing it would close the
                  window, and a tab that quietly does something bigger than the
                  others is how a window disappears by surprise. */}
              {tabs.length > 1 && !t.fixed ? (
                <button
                  type="button"
                  aria-label={'Close ' + t.label}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => { e.stopPropagation(); onClose(n); }}
                  style={{
                    display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                    width: 18, height: 18, flex: '0 0 auto', padding: 0,
                    borderRadius: 'var(--radius-xs)', border: 'none', background: 'transparent',
                    color: 'var(--text-muted)', cursor: 'pointer', opacity: on ? 1 : 0.55,
                  }}
                >
                  <Icon name="x" size={9} />
                </button>
              ) : <span style={{ width: 4, flex: '0 0 auto' }} />}
            </span>
          );
        })}
      </div>
    </div>
  );
}

/* The trail, drawn once. Bigger than the kit's Breadcrumbs and carrying the
   section's own icon, because this is now a piece of window furniture rather
   than a line of small print above a heading: it is the thing you look at to
   know where you are, and the thing you click to get back out. */
function Crumbs({ home, icon, here, onHome }) {
  return (
    <nav aria-label="Breadcrumb" style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
      <button
        type="button"
        onClick={onHome}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 7, flex: '0 0 auto',
          border: 'none', background: 'transparent', padding: '4px 8px', margin: '0 -8px',
          borderRadius: 'var(--radius-sm)', cursor: 'pointer',
          fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)',
          fontWeight: 'var(--fw-medium)', color: 'var(--text-secondary)',
        }}
      >
        {icon ? <Icon name={icon} size={14} color="var(--text-muted)" /> : null}
        {home}
      </button>
      <Icon name="chevron-right" size={14} color="var(--text-faint)" />
      <span
        aria-current="page"
        style={{
          flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)',
          fontWeight: 'var(--fw-semibold)', color: 'var(--text-title)',
        }}
      >{here}</span>
    </nav>
  );
}

function WindowFrame2({
  title, icon, geom, minWidth, minHeight, active, zIndex, maximized, snug, bottomInset, bounds, closable,
  onFocus, onClose, onGeom, onReset, onMenu, resizable, children, style,
  onBack, onForward, canBack, canForward, backLabel, forwardLabel, app, tabStrip, crumbs, winKey,
}) {
  const drag = React.useRef(null);
  const minW = minWidth || 460, minH = minHeight || 300;

  const startDrag = (e) => {
    if (e.button !== 0 || maximized) return;
    if (e.target.closest('button,a,input,select,textarea')) return;
    if (onFocus) onFocus();
    drag.current = { mode: 'move', dx: e.clientX - geom.x, dy: e.clientY - geom.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const startResize = (mode) => (e) => {
    if (e.button !== 0 || maximized) return;
    e.stopPropagation();
    if (onFocus) onFocus();
    drag.current = { mode: mode, sx: e.clientX, sy: e.clientY, w: geom.w, h: geom.h, x: geom.x, y: geom.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    if (d.mode === 'move') {
      onGeom({ x: Math.max(0, e.clientX - d.dx), y: Math.max(0, e.clientY - d.dy) });
      return;
    }
    /* east and south grow the box; north and west move its origin as they grow,
       and both are clamped so a window can never be dragged inside out. */
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    const maxW = (bounds.w || 2000) - 4, maxH = (bounds.h || 1200) - (bottomInset || 0) - 4;
    const next = {};
    if (d.mode.indexOf('e') !== -1) next.w = Math.max(minW, Math.min(d.w + dx, maxW - d.x));
    if (d.mode.indexOf('s') !== -1) next.h = Math.max(minH, Math.min(d.h + dy, maxH - d.y));
    if (d.mode.indexOf('w') !== -1) {
      const w = Math.max(minW, Math.min(d.w - dx, d.x + d.w));
      next.w = w;
      next.x = d.x + d.w - w;
    }
    if (d.mode.indexOf('n') !== -1) {
      const h = Math.max(minH, Math.min(d.h - dy, d.y + d.h));
      next.h = h;
      next.y = d.y + d.h - h;
    }
    onGeom(next);
  };
  const up = (e) => {
    drag.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const lp = useLongPress((pt) => onMenu && onMenu(pt));
  const pad = snug ? 12 : 0;
  const box = maximized
    ? {
      left: pad, top: pad, width: 'calc(100% - ' + pad * 2 + 'px)',
      height: 'calc(100% - ' + ((bottomInset || 0) + pad * 2) + 'px)',
    }
    : { left: geom.x, top: geom.y, width: geom.w, height: geom.h };

  const handle = (mode, css) => (
    <span
      key={mode}
      onPointerDown={startResize(mode)}
      onPointerMove={move}
      onPointerUp={up}
      style={{ position: 'absolute', zIndex: 3, touchAction: 'none', ...css }}
    />
  );

  return (
    <section
      data-part="window"
      /* which window this is, for the desk's fallback right-click menu */
      data-win-key={winKey}
      onPointerDown={onFocus}
      style={{
        position: 'absolute', ...box, zIndex: zIndex,
        display: 'flex', flexDirection: 'column', overflow: 'hidden',
        background: 'var(--surface-paper)',
        border: '1px solid ' + (active ? 'var(--border-subtle)' : 'var(--border-hairline)'),
        borderRadius: maximized && !snug ? 0 : 'var(--radius-lg)',
        boxShadow: active ? 'var(--highlight-top), var(--shadow-float)' : 'var(--shadow-md)',
        opacity: active ? 1 : 0.96,
        transition: 'box-shadow var(--dur-base) var(--ease-standard), opacity var(--dur-base) var(--ease-standard)',
        ...style,
      }}
    >
      <header
        data-part="titlebar"
        onDoubleClick={(e) => { if (e.target.closest('button')) return; if (onReset) onReset(); }}
        onPointerDown={(e) => { startDrag(e); lp.handlers.onPointerDown(e); }}
        onPointerMove={(e) => { move(e); lp.handlers.onPointerMove(e); }}
        onPointerUp={(e) => { up(e); lp.handlers.onPointerUp(e); }}
        onPointerCancel={lp.handlers.onPointerCancel}
        onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); if (onMenu) onMenu({ x: e.clientX, y: e.clientY }); }}
        style={{
          position: 'relative',
          display: 'flex', alignItems: 'center', gap: 10, flex: '0 0 auto',
          height: 38, padding: '0 10px 0 12px',
          background: active ? 'var(--surface-sunken)' : 'var(--bg-page)',
          borderBottom: '1px solid var(--border-hairline)',
          cursor: maximized ? 'default' : 'grab', userSelect: 'none', touchAction: 'none',
        }}
      >
        {/* A window with nowhere to close to keeps the space but not the
           control: a dead light is worse than no light. */}
        {closable === false ? (
          <span aria-hidden="true" style={{ width: 22, height: 15, flex: '0 0 auto' }} />
        ) : (
        <button
          type="button"
          aria-label="Close"
          title="Close window"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); if (onClose) onClose(); }}
          /* The hover lives in the App DC's override block, beside the
             !important that paints this light coral in the first place —
             an inline style loses to it, so the two belong together. */
          style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 22, height: 15, padding: 0, flex: '0 0 auto', borderRadius: 'var(--radius-xs)', border: '1px solid rgb(var(--shadow-ink) / .16)', background: 'var(--mount-coral)', color: 'rgb(var(--shadow-ink) / .55)', cursor: 'pointer' }}
        >
          <Icon name="x" size={8} />
        </button>
        )}
        {/* history sits beside the close light, where a Finder window keeps it —
            and is absent, not greyed, on a window that has never navigated */}
        {canBack || canForward ? (
          <span style={{ display: 'flex', alignItems: 'center', gap: 1, flex: '0 0 auto', marginLeft: 4 }} onPointerDown={(e) => e.stopPropagation()}>
            <IconButton icon="chevron-left" label={backLabel || 'Back'} variant="ghost" size="sm" disabled={!canBack} onClick={onBack} />
            {canForward ? <IconButton icon="chevron-right" label={forwardLabel || 'Forward'} variant="ghost" size="sm" onClick={onForward} /> : null}
          </span>
        ) : null}
        {/* CENTRED ON THE WINDOW, NOT ON WHAT IS LEFT OVER — and absent when
            there is nothing to centre: an empty label is still a label, and
            it would swallow double-clicks in the middle of the bar.
            As a flex child between the lights and the window menu, the title
            sat in the middle of the remaining space — so it stepped sideways
            the moment a back arrow appeared beside the close light, and
            stepped back when it went. Taken out of the flow and pinned across
            the header instead: the centre of the window is the centre of the
            window whatever else is in the bar. Transparent to the pointer so
            the bar can still be dragged through it, except the label itself,
            which keeps its double-click. */}
        {title ? (
        <span
          style={{
            position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            gap: 7, pointerEvents: 'none', padding: '0 96px',
          }}
        >
          <span title="Double-click to reset the size" style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0, pointerEvents: 'auto' }}>
            {app && window.IVICONS && window.IVICONS.hasIcon(app)
              ? <window.IVICONS.AppIcon app={app} size={18} />
              : icon ? <Icon name={icon} size={14} color="var(--text-muted)" /> : null}
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-semibold)', color: active ? 'var(--text-title)' : 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</span>
          </span>
        </span>
        ) : null}
        <span style={{ flex: 1, minWidth: 0 }} />
        <span style={{ display: 'flex', alignItems: 'center', flex: '0 0 auto' }} onPointerDown={(e) => e.stopPropagation()}>
          <IconButton icon="ellipsis" label="Window menu" variant="ghost" size="sm" onClick={(e) => onMenu && onMenu({ x: e.clientX, y: e.clientY })} />
        </span>
      </header>
      {/* Between the title bar and the content, so the strip belongs to the
          window rather than floating over what it is showing. */}
      {tabStrip || null}
      {/* WHERE YOU ARE, ON ITS OWN LINE, UNDER THE TABS.
          The breadcrumb used to be the first thing inside the scrolling page,
          so the one piece of chrome that answers "where am I" scrolled away
          the moment you read anything. It is part of the window now: attached
          under the strip, ruled off from the page below it, and still there
          at the bottom of a long invoice. */}
      {crumbs ? (
        <div
          data-part="crumbbar"
          onPointerDown={(e) => e.stopPropagation()}
          style={{
            flex: '0 0 auto', display: 'flex', alignItems: 'center',
            minHeight: 38, padding: '0 var(--screen-gutter, 36px)',
            background: 'var(--surface-paper)',
            borderBottom: '1px solid var(--border-hairline)',
          }}
        >
          {crumbs}
        </div>
      ) : null}
      <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>{children}</div>
      {resizable && !maximized ? HANDLES.map((h) => handle(h.mode, Object.assign({ cursor: h.cursor }, h.css))) : null}
    </section>
  );
}

/* ---------- widget ---------- */
function DesktopWidget2({ title, icon, pos, width, tint, zIndex, pinned, onPin, onFocus, onMove, onMenu, grid, actions, children, bounds, style }) {
  const drag = React.useRef(null);
  const last = React.useRef(null);
  const [hover, setHover] = React.useState(false);
  const g = grid || 24;
  const snap = (v) => Math.round(v / g) * g;

  const down = (e) => {
    if (e.button !== 0) return;
    if (e.target.closest('button,a,input,select,textarea')) return;
    if (onFocus) onFocus();
    drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    if (!drag.current) return;
    last.current = { x: Math.max(0, e.clientX - drag.current.dx), y: Math.max(0, e.clientY - drag.current.dy) };
    onMove(last.current, false);
  };
  const up = (e) => {
    if (drag.current && last.current) {
      onMove({
        x: Math.max(0, Math.min(snap(last.current.x), (bounds.w || 1200) - width - 8)),
        y: Math.max(0, snap(last.current.y)),
      }, true);
    }
    drag.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };
  const lp = useLongPress((pt) => onMenu && onMenu(pt));

  return (
    <div
      onPointerDown={(e) => { down(e); lp.handlers.onPointerDown(e); }}
      onPointerMove={(e) => { move(e); lp.handlers.onPointerMove(e); }}
      onPointerUp={(e) => { up(e); lp.handlers.onPointerUp(e); }}
      onPointerCancel={lp.handlers.onPointerCancel}
      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); if (onMenu) onMenu({ x: e.clientX, y: e.clientY }); }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      data-part="widget"
      style={{
        position: 'absolute', left: pos.x, top: pos.y, width: width, zIndex: zIndex,
        padding: 16,
        background: tint ? 'var(--paper-' + tint + ')' : 'var(--surface-glass-strong)',
        backdropFilter: tint ? undefined : 'blur(var(--blur-glass-strong)) saturate(1.6)',
        WebkitBackdropFilter: tint ? undefined : 'blur(var(--blur-glass-strong)) saturate(1.6)',
        color: tint ? 'var(--ink-' + tint + ')' : 'var(--text-body)',
        border: '1px solid ' + (tint ? 'rgb(var(--shadow-ink) / .10)' : 'var(--border-glass)'),
        borderRadius: 'var(--radius-lg)',
        boxShadow: hover || pinned ? 'var(--highlight-top), var(--shadow-float)' : 'var(--highlight-top), var(--shadow-md)',
        cursor: 'grab', userSelect: 'none', touchAction: 'none',
        transition: 'box-shadow var(--dur-base) var(--ease-standard)',
        ...style,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 12, minHeight: 22 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', opacity: 0.72 }}>
          {icon ? <Icon name={icon} size={12} /> : null}{title}
        </span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 1, opacity: hover || coarse() ? 1 : 0, transition: 'opacity var(--dur-fast) var(--ease-standard)' }}>{actions}</span>
          {onPin ? (
            /* pinned is a state, not a hover affordance: it has to be visible
               without the cursor anywhere near the widget */
            <span style={{ opacity: pinned || hover || coarse() ? 1 : 0, color: pinned ? 'currentColor' : undefined, transition: 'opacity var(--dur-fast) var(--ease-standard)' }}>
              <IconButton icon={pinned ? 'pin-off' : 'pin'} label={pinned ? 'Stop keeping on top' : 'Always on top'} variant={pinned ? 'secondary' : 'ghost'} size="sm" onClick={onPin} />
            </span>
          ) : null}
        </span>
      </div>
      {children}
    </div>
  );
}

/* ---------- desktop icon ---------- */
function DesktopIcon2({ label, icon, tint, selected, onOpen, onSelect, onMenu, pos, onMove, cell, bounds, art }) {
  const [hover, setHover] = React.useState(false);
  const lp = useLongPress((pt) => onMenu && onMenu(pt));
  const drag = React.useRef(null);
  const moved = React.useRef(false);
  const last = React.useRef(null);
  const cw = (cell && cell.w) || 100, cardH = (cell && cell.h) || 106;

  /* The icon itself is the drag handle, so a click has to be told apart from a
     drag: anything under 6px is a click, everything else lands on the grid. */
  const down = (e) => {
    if (e.button !== 0 || !pos) return;
    if (e.target.closest && e.target.closest('[data-icon-menu]')) return;
    moved.current = false;
    drag.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y, sx: e.clientX, sy: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    if (!moved.current && Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) < 6) return;
    moved.current = true;
    last.current = { x: Math.max(0, e.clientX - d.dx), y: Math.max(0, e.clientY - d.dy) };
    onMove(last.current, false);
  };
  const up = (e) => {
    if (drag.current && moved.current && last.current) {
      const snap = (v, step) => Math.max(8, Math.round((v - 8) / step) * step + 8);
      onMove({
        x: Math.min(snap(last.current.x, cw), Math.max(8, (bounds.w || 1200) - 92)),
        y: Math.min(snap(last.current.y, cardH), Math.max(8, (bounds.h || 800) - 120)),
      }, true);
    }
    drag.current = null;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };

  return (
    <div
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onPointerDown={(e) => { down(e); lp.handlers.onPointerDown(e); }}
      onPointerMove={(e) => { move(e); lp.handlers.onPointerMove(e); }}
      onPointerUp={(e) => { up(e); lp.handlers.onPointerUp(e); }}
      onPointerCancel={(e) => { up(e); lp.handlers.onPointerCancel(e); }}
      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); if (onMenu) onMenu({ x: e.clientX, y: e.clientY }); }}
      onClick={(e) => {
        e.stopPropagation();
        const dragged = moved.current;
        moved.current = false;
        const menuHit = e.target.closest && e.target.closest('[data-icon-menu]');
        if (menuHit) {
          const r = menuHit.getBoundingClientRect();
          if (onMenu) onMenu({ x: r.left, y: r.bottom + 4 });
          return;
        }
        if (lp.fired() || dragged) return;
        if (onSelect) onSelect();
        if (onOpen) onOpen();
      }}
      data-desk-item="1"
      style={{ position: 'absolute', left: pos ? pos.x : 0, top: pos ? pos.y : 0, width: 84, touchAction: 'none', zIndex: Z.icon }}
    >
      <button
        type="button"
        onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); if (onMenu) onMenu({ x: e.clientX, y: e.clientY }); }}
        style={{
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
          width: 84, padding: '8px 4px',
          border: '1px solid ' + (selected ? 'var(--border-glass)' : 'transparent'),
          borderRadius: 'var(--radius-md)',
          background: selected ? 'var(--surface-glass)' : 'transparent',
          cursor: 'pointer', userSelect: 'none',
        }}
      >
        {art && window.IVICONS ? (
          <window.IVICONS.AppIcon app={art} size={46} />
        ) : (
        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 46, height: 46, background: 'var(--paper-' + (tint || 'cream') + ')', color: 'var(--ink-' + (tint || 'cream') + ')', border: '1px solid rgb(var(--shadow-ink) / .10)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--highlight-soft), var(--shadow-sm)' }}>
        <Icon name={icon || 'file-text'} size={22} />
        </span>
        )}
        <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', textAlign: 'center', lineHeight: 1.3, padding: '1px 5px', borderRadius: 'var(--radius-xs)', background: 'var(--surface-glass)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', overflowWrap: 'anywhere' }}>{label}</span>
      </button>
      <span data-icon-menu="1" style={{ position: 'absolute', top: 2, right: -2, opacity: hover || coarse() ? 1 : 0, transition: 'opacity var(--dur-fast) var(--ease-standard)' }}>
        <IconButton icon="ellipsis" label={label + ' menu'} variant="ghost" size="sm" />
      </span>
    </div>
  );
}

/* ---------- the shortcut sheet ----------
   Every shortcut the environment actually listens for, and nothing invented for
   the sake of a longer list. Opened with "?" — the convention people already
   try — and closed the same way. */
const SHORTCUT_GROUPS = [
  { title: 'Getting around', items: [
    ['⌘K', 'Search everything'],
    ['?', 'This sheet'],
    ['Esc', 'Close a menu, sheet or dialog'],
  ] },
  { title: 'Windows', items: [
    ['Double-click the title bar', 'Reset the window size'],
    ['Drag any edge or corner', 'Resize'],
    ['Middle-click a project', 'Open it in a new window'],
    ['Right-click a dock tile', 'Close the app'],
  ] },
  { title: 'On the desk', items: [
    ['Drag a project folder out', 'Keep it on the desktop'],
    ['Right-click the desk', 'Wallpaper, sorting, shortcuts'],
    ['Drag a dock tile', 'Rearrange the dock'],
  ] },
];

function Shortcuts({ onClose }) {
  React.useEffect(() => {
    const key = (e) => { if (e.key === 'Escape' || e.key === '?') { e.preventDefault(); onClose(); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  return (
    <React.Fragment>
      <div onPointerDown={onClose} style={{ position: 'absolute', inset: 0, zIndex: 1200, background: 'var(--scrim, rgb(var(--shadow-ink) / .26))', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', animation: 'iv-fade var(--dur-fast) var(--ease-standard) both' }} />
      <div style={{ position: 'absolute', inset: 0, zIndex: 1201, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', padding: 40 }}>
        <div role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" style={{ width: 'min(94%, 560px)', maxHeight: '82%', overflowY: 'auto', pointerEvents: 'auto', background: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sheet)', boxShadow: 'var(--highlight-soft), var(--shadow-float)', animation: 'iv-sheet-in var(--dur-base) var(--ease-out-soft) both' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '18px 16px 14px 22px', borderBottom: '1px solid var(--border-hairline)' }}>
            <span style={{ flex: 1, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--text-title)' }}>Keyboard shortcuts</span>
            <IconButton icon="x" label="Close" variant="ghost" size="md" onClick={onClose} />
          </div>
          <div style={{ padding: '6px 22px 22px' }}>
            {SHORTCUT_GROUPS.map((g) => (
              <div key={g.title} style={{ marginTop: 18 }}>
                <div style={{ marginBottom: 8, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>{g.title}</div>
                {g.items.map((it) => (
                  <div key={it[1]} style={{ display: 'flex', alignItems: 'baseline', gap: 14, padding: '7px 0', borderTop: '1px solid var(--border-hairline)' }}>
                    <span style={{ flex: '0 0 auto', minWidth: 172, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-semibold)', color: 'var(--text-title)' }}>{it[0]}</span>
                    <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-secondary)' }}>{it[1]}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    </React.Fragment>
  );
}

/* ---------- a note left on the desk ----------
   Torn paper, a little tilted, in the script accent — the design system's one
   sanctioned use of it inside the app, for a moment that genuinely happened
   rather than a status. Tear it off and it is gone. */
function DeskNote({ text, onClose }) {
  React.useEffect(() => {
    const t = setTimeout(onClose, 9000);
    return () => clearTimeout(t);
  }, [onClose]);
  return (
    <div
      onClick={onClose}
      style={{
        position: 'absolute', right: 40, bottom: 128, zIndex: 1150, width: 244,
        padding: '20px 22px 24px',
        background: 'var(--paper-butter)', color: 'var(--ink-butter)',
        borderRadius: 'var(--radius-sm)',
        boxShadow: 'var(--highlight-top), var(--shadow-float)',
        cursor: 'pointer',
        animation: 'iv-note-in var(--dur-slow) var(--ease-out-soft) both',
      }}
    >
      <span aria-hidden="true" className="iv-grain" style={{ position: 'absolute', inset: 0, borderRadius: 'inherit', pointerEvents: 'none' }} />
      <span style={{ display: 'block', fontFamily: 'var(--font-script)', fontSize: 'var(--fs-script-md)', fontWeight: 500, lineHeight: 1.25, position: 'relative' }}>{text}</span>
      <span style={{ display: 'block', marginTop: 10, fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', opacity: .55, position: 'relative' }}>Tear off</span>
    </div>
  );
}

/* ---------- notification centre ---------- */
function NotificationCentre({ fresh, read, onOpen, onMarkAll }) {
  const [tab, setTab] = React.useState('new');
  const list = tab === 'new' ? fresh : read;
  const [hover, setHover] = React.useState(null);

  const row = (n) => {
    const isRead = tab === 'read';
    return (
      <button
        key={n.id}
        type="button"
        onClick={() => onOpen(n)}
        onMouseEnter={() => setHover(n.id)}
        onMouseLeave={() => setHover(null)}
        style={{ display: 'flex', alignItems: 'flex-start', gap: 10, width: '100%', padding: '8px 10px', border: 'none', borderRadius: 'var(--radius-sm)', background: hover === n.id ? 'var(--surface-sunken)' : 'transparent', textAlign: 'left', cursor: 'pointer', opacity: isRead ? 0.62 : 1, transition: 'background var(--dur-fast) var(--ease-standard)' }}
      >
        <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 28, height: 28, flex: '0 0 auto', borderRadius: 'var(--radius-sm)', background: 'var(--paper-' + n.tint + ')', color: 'var(--ink-' + n.tint + ')', border: '1px solid rgb(var(--shadow-ink) / .10)' }}>
          <Icon name={n.icon} size={15} />
        </span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)', fontWeight: isRead ? 'var(--fw-regular)' : 'var(--fw-medium)', color: 'var(--text-title)', textWrap: 'pretty' }}>{n.title}</span>
          <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>{n.body} · {n.when}</span>
        </span>
        {isRead ? null : <span style={{ width: 6, height: 6, marginTop: 6, flex: '0 0 auto', borderRadius: '50%', background: 'var(--accent)' }} />}
      </button>
    );
  };

  const tabBtn = (id, label, count) => {
    const on = tab === id;
    return (
      <button
        type="button"
        onClick={() => setTab(id)}
        style={{
          display: 'inline-flex', alignItems: 'center', gap: 6, height: 26, padding: '0 10px',
          border: '1px solid ' + (on ? 'var(--border-subtle)' : 'transparent'),
          borderRadius: 'var(--radius-pill)',
          background: on ? 'var(--surface-card)' : 'transparent',
          boxShadow: on ? 'var(--highlight-soft), var(--shadow-xs)' : 'none',
          fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)',
          fontWeight: on ? 'var(--fw-semibold)' : 'var(--fw-regular)',
          color: on ? 'var(--text-title)' : 'var(--text-muted)', cursor: 'pointer',
        }}
      >
        {label}
        {count ? <span style={{ fontVariantNumeric: 'tabular-nums', color: on ? 'var(--text-muted)' : 'var(--text-faint)' }}>{count}</span> : null}
      </button>
    );
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 6px 8px 8px', borderBottom: '1px solid var(--border-hairline)', marginBottom: 4 }}>
        {tabBtn('new', 'New')}
        {tabBtn('read', 'Read')}
        <span style={{ flex: 1 }} />
        {tab === 'new' && fresh.length ? <Button size="sm" variant="ghost" onClick={onMarkAll}>Mark all read</Button> : null}
      </div>

      <div style={{ maxHeight: 340, overflowY: 'auto' }}>
        {list.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: '30px 20px 26px', textAlign: 'center' }}>
            <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 40, height: 40, borderRadius: 'var(--radius-md)', background: 'var(--paper-' + (tab === 'new' ? 'sage' : 'cream') + ')', color: 'var(--ink-' + (tab === 'new' ? 'sage' : 'cream') + ')', transform: 'rotate(-4deg)' }}>
              <Icon name={tab === 'new' ? 'check' : 'inbox'} size={20} />
            </span>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>
              {tab === 'new' ? 'All caught up' : 'Nothing read yet'}
            </span>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty', maxWidth: 220 }}>
              {tab === 'new' ? 'Nothing is waiting on you.' : 'Notices you have opened will collect here.'}
            </span>
          </div>
        ) : list.map(row)}
      </div>
    </div>
  );
}

/* ---------- app drawer ---------- */
/* A drawer entry, in whichever shape the drawer is showing. Both shelves share
   it, so the layout switch applies everywhere and they cannot drift apart. */
function DrawerTile({ a, layout, onOpen, onTileMenu, first }) {
  const art = window.IVICONS && window.IVICONS.hasIcon(a.id);
  const glyph = (size) => (art
    ? <window.IVICONS.AppIcon lift app={a.id} size={size} />
    : (
      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: size - 2, height: size - 2, borderRadius: 'var(--radius-md)', background: 'var(--paper-' + (a.tint || 'cream') + ')', color: 'var(--ink-' + (a.tint || 'cream') + ')', border: '1px solid rgb(var(--shadow-ink) / .10)', boxShadow: 'var(--highlight-soft)' }}>
        <Icon name={a.icon || 'circle'} size={Math.round(size * 0.48)} />
      </span>
    ));
  const menu = (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    onTileMenu(a, { x: r.left - 150, y: r.bottom + 4 });
  };
  const dot = a.running ? <span style={{ width: 4, height: 4, borderRadius: '50%', background: 'var(--text-secondary)' }} /> : null;

  if (layout === 'List') {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '9px 12px', borderTop: first ? 'none' : '1px solid var(--border-hairline)' }}>
        <button type="button" onClick={() => onOpen(a.id)} style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0, padding: 0, border: 'none', background: 'transparent', textAlign: 'left', cursor: 'pointer' }}>
          {glyph(34)}
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.label}</span>
            {a.tagline ? <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.tagline}</span> : null}
          </span>
          {a.pinned ? <Icon name="pin" size={13} color="var(--text-faint)" /> : null}
          {dot}
        </button>
        <Tooltip label={a.label + ' options'}>
          <IconButton icon="ellipsis" label={a.label + ' options'} variant="ghost" size="sm" onClick={menu} />
        </Tooltip>
      </div>
    );
  }

  return (
    <div style={{ position: 'relative' }}>
      <button
        type="button"
        onClick={() => onOpen(a.id)}
        style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, width: '100%', padding: '18px 10px 14px', background: 'var(--surface-card)', border: '1px solid ' + (a.pinned ? 'var(--border-subtle)' : 'var(--border-hairline)'), borderRadius: 'var(--radius-card)', boxShadow: 'var(--highlight-soft), var(--shadow-xs)', cursor: 'pointer', transition: 'var(--t-tactile)' }}
      >
        {glyph(48)}
        <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', textAlign: 'center' }}>{a.label}</span>
        <span style={{ height: 5, display: 'flex', alignItems: 'center' }}>{dot}</span>
      </button>
      <span style={{ position: 'absolute', top: 6, right: 6 }}>
        <Tooltip label={a.label + ' options'}>
          <IconButton icon="ellipsis" label={a.label + ' options'} variant="ghost" size="sm" onClick={menu} />
        </Tooltip>
      </span>
    </div>
  );
}

function Shelf12({ layout, children }) {
  if (layout === 'List') {
    return <div style={{ border: '1px solid var(--border-hairline)', borderRadius: 'var(--radius-md)', background: 'var(--surface-card)', overflow: 'hidden' }}>{children}</div>;
  }
  return <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(132px,1fr))', gap: 12 }}>{children}</div>;
}


function AppDrawer({ apps, addons, canUnpin, onOpen, onPin, onUnpin, onReset, onClose, onStore, onUninstall, onToggleWidget, onTileMenu, layout: layoutProp, onLayout }) {
  const [q, setQ] = React.useState('');

  /* Opening this is already the decision to look for something, so the field
     takes the caret and you can just type. After a frame: the drawer animates
     in, and focusing an element that is still moving makes the browser scroll
     to catch it. */
  const find = React.useRef(null);
  React.useEffect(() => {
    const at = requestAnimationFrame(() => {
      const box = find.current;
      if (!box) return;
      const input = box.querySelector('input');
      if (input) { try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); } }
    });
    return () => cancelAnimationFrame(at);
  }, []);
  /* A list is the better default here: this modal is for finding an app you
     know the name of, and a row reads faster than a tile.

     The CHOICE is the desk's, not this component's. The drawer unmounts every
     time it closes, so a local state could only ever last until you shut it —
     picking Grid and finding List again on the next open. */
  const [ownLayout, setOwnLayout] = React.useState('List');
  const layout = layoutProp || ownLayout;
  const setLayout = (v) => { setOwnLayout(v); if (onLayout) onLayout(v); };
  const match = (a) => !q.trim() || a.label.toLowerCase().indexOf(q.trim().toLowerCase()) !== -1;
  const shownApps = (apps || []).filter(match);
  const shownAddons = (addons || []).filter(match);
  React.useEffect(() => {
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);

  return (
    <React.Fragment>
      <div onPointerDown={onClose} style={{ position: 'absolute', inset: 0, zIndex: 1000, background: 'var(--scrim, rgb(var(--shadow-ink) / .26))', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', animation: 'iv-fade var(--dur-fast) var(--ease-standard) both' }} />
      <div style={{ position: 'absolute', inset: 0, zIndex: 1001, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', padding: 40 }}>
        <div
          role="dialog"
          aria-modal="true"
          aria-label="All apps"
          style={{ width: 'min(94%, 660px)', maxHeight: '82%', display: 'flex', flexDirection: 'column', pointerEvents: 'auto', background: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sheet)', boxShadow: 'var(--highlight-soft), var(--shadow-float)', overflow: 'hidden', animation: 'iv-sheet-in var(--dur-base) var(--ease-out-soft) both' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '16px 16px 14px 20px', borderBottom: '1px solid var(--border-hairline)' }}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span style={{ display: 'block', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--text-title)' }}>All apps</span>
            </span>
            {/* The kit's SearchField takes no ref of its own, so the input is
                found through the span around it. */}
            <span ref={find} style={{ display: 'inline-flex' }}>
              <SearchField value={q} onChange={(e) => setQ(e.target.value)} onClear={() => setQ('')} placeholder="Find an app" style={{ width: 172 }} />
            </span>
            <SegmentedControl size="sm" value={layout} onChange={setLayout} options={['Grid', 'List']} />
            {onStore ? <Button size="sm" variant="secondary" iconLeft="store" onClick={onStore}>App Store</Button> : null}
            <IconButton icon="x" label="Close" variant="ghost" size="md" onClick={onClose} />
          </div>

          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 16 }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginBottom: 10 }}>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>Core apps</span>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-faint)' }}>Always here</span>
            </div>
            <Shelf12 layout={layout}>
              {shownApps.map((a, i) => <DrawerTile key={a.id} a={a} layout={layout} onOpen={onOpen} onTileMenu={onTileMenu} first={i === 0} />)}
            </Shelf12>

            {/* Apps are the removable half of the desk, so they are shelved
                separately — and each one carries its own uninstall. All but the
                ones that ship WITH Involets, which is why the shelf only
                promises removal when there is something to remove. */}
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, margin: '24px 0 10px' }}>
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>Installed apps</span>
              <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-faint)' }}>{shownAddons.some((a) => !a.bundled) ? 'Yours to remove anytime' : ''}</span>
            </div>
            {!shownAddons.length ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: 16, borderRadius: 'var(--radius-md)', border: '1px dashed rgb(var(--shadow-ink) / .22)', background: 'var(--surface-sunken)' }}>
                <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 38, height: 38, flex: '0 0 auto', borderRadius: 'var(--radius-md)', background: 'var(--paper-sky)', color: 'var(--ink-sky)', transform: 'rotate(-4deg)' }}>
                  <Icon name="package-open" size={19} />
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{q.trim() && (addons || []).length ? 'No app matches that' : 'Nothing installed yet'}</span>
                  <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{q.trim() && (addons || []).length ? 'Try a different word.' : 'Your software shelf is waiting for something new.'}</span>
                </span>
                {onStore ? <Button size="sm" variant="secondary" iconLeft="store" onClick={onStore}>Open the App Store</Button> : null}
              </div>
            ) : (
              <Shelf12 layout={layout}>
                {shownAddons.map((a, i) => <DrawerTile key={a.id} a={a} layout={layout} onOpen={onOpen} onTileMenu={onTileMenu} first={i === 0} />)}
              </Shelf12>
            )}
          </div>

        </div>
      </div>
    </React.Fragment>
  );
}

/* ---------- dock ---------- */
function DockTile({ it, on, running, onOpen, onMenu, setHover, drag, s = 1 }) {
  const lp = useLongPress((pt) => onMenu && onMenu(it, pt));
  const IVICONS = window.IVICONS;
  const key = it.art || it.id;
  const art = IVICONS && IVICONS.hasIcon(key);
  const d = drag || {};
  const px = (n) => Math.round(n * s);
  /* The name is not printed under the tile; it appears above it on hover, as
     a small dark tag. It is portalled to the body because the tray scrolls
     sideways when it is full, and a scrolling box clips anything outside it. */
  const tileRef = React.useRef(null);
  const tagAt = on && !d.dragging && tileRef.current && typeof document !== 'undefined' ? tileRef.current.getBoundingClientRect() : null;
  return (
    <span
      ref={tileRef}
      draggable={!!d.onDragStart}
      onDragStart={d.onDragStart}
      onDragOver={d.onDragOver}
      onDrop={d.onDrop}
      onDragEnd={d.onDragEnd}
      style={{
        position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', width: px(48), flex: '0 0 auto', overflow: 'visible',
        opacity: d.dragging ? 0.4 : 1,
        transform: d.over ? 'translateY(-4px)' : 'none',
        transition: 'transform var(--dur-fast) var(--ease-standard), opacity var(--dur-fast) var(--ease-standard)',
      }}
      {...lp.handlers}
      onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); if (onMenu) onMenu(it, { x: e.clientX, y: e.clientY }); }}
    >
      <button
        type="button"
        aria-label={it.label}
        onClick={() => { if (lp.fired()) return; if (onOpen) onOpen(it.id); }}
        onMouseEnter={() => setHover(it.id)}
        onMouseLeave={() => setHover(null)}
        style={Object.assign({
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          width: px(48), height: px(48), padding: 0,
          cursor: 'pointer',
          transform: on ? 'translateY(-3px) scale(1.07)' : 'none',
          transition: 'transform var(--dur-base) var(--ease-out-soft), box-shadow var(--dur-base) var(--ease-standard)',
        }, art ? {
          /* the object is the icon: no tile, no border, nothing behind it */
          background: 'transparent', border: 'none', boxShadow: 'none',
        } : {
          background: 'var(--paper-' + (it.tint || 'cream') + ')',
          color: 'var(--ink-' + (it.tint || 'cream') + ')',
          border: '1px solid rgb(var(--shadow-ink) / .10)',
          borderRadius: 'var(--radius-md)',
          boxShadow: on ? 'var(--highlight-top), var(--shadow-md)' : 'var(--highlight-soft), var(--shadow-xs)',
        })}
      >
        {art ? <IVICONS.AppIcon lift app={key} size={px(48)} ground={it.ground} /> : <Icon name={it.icon || 'circle'} size={px(24)} />}
        {it.badge ? <span style={{ position: 'absolute', top: 2, right: 2, minWidth: 17, height: 17, padding: '0 4px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 999, background: 'var(--status-overdue)', color: 'var(--surface-paper)', fontFamily: 'var(--font-sans)', fontSize: 10, fontWeight: 'var(--fw-semibold)' }}>{it.badge}</span> : null}
      </button>
      {/* the open-app dot sits in the tray's bottom padding, so it never pushes the icons off centre */}
      {running ? <span style={{ position: 'absolute', left: '50%', bottom: -7, width: 4, height: 4, marginLeft: -2, borderRadius: '50%', background: 'var(--text-secondary)' }} /> : null}
      {tagAt ? ReactDOM.createPortal(
        <span role="tooltip" style={{ position: 'fixed', left: tagAt.left + tagAt.width / 2, top: tagAt.top - 12, transform: 'translate(-50%, -100%)', zIndex: Z.modal + 80, pointerEvents: 'none', padding: '5px 10px', borderRadius: 'var(--radius-sm)', background: 'var(--surface-inverse)', color: 'var(--text-inverse)', fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: 'var(--fw-medium)', lineHeight: 1.2, whiteSpace: 'nowrap', boxShadow: 'var(--shadow-md)' }}>{it.label}</span>,
        document.body
      ) : null}
    </span>
  );
}

function Dock2({ items, onOpen, onItemMenu, activeId, onReorder, style }) {
  /* A dock that outgrows its desk used to clip, and the casualties were the
     last tiles — which is exactly where the furniture everyone needs lives.
     It compresses instead: tiles and gaps shrink together down to a floor
     where a 34px target is still comfortably clickable, and only past that
     does the tray scroll. Nothing is ever unreachable. */
  const trayRef = React.useRef(null);
  const [scale, setScale] = React.useState(1);
  const tileCount = items.filter((x) => !x.divider).length;
  const dividerCount = items.length - tileCount;
  React.useEffect(() => {
    const el = trayRef.current;
    if (!el || !el.parentElement) return undefined;
    const measure = () => {
      const avail = el.parentElement.clientWidth * 0.96 - 26 - items.length;
      const natural = tileCount * 48 + dividerCount * 9 + Math.max(0, items.length - 1) * 6;
      const next = avail > 0 && natural > avail ? Math.max(0.7, avail / natural) : 1;
      setScale((p) => (Math.abs(p - next) > 0.005 ? next : p));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el.parentElement);
    return () => ro.disconnect();
  }, [tileCount, dividerCount, items.length]);

  const [hover, setHover] = React.useState(null);
  const [held, setHeld] = React.useState(null);
  const [over, setOver] = React.useState(null);

  /* Reordering is expressed on the pinned ids only: the divider and the fixed
     utility tiles after it are not part of the arrangement, so a drop index is
     computed against the reorderable run rather than the rendered list. */
  const movable = items.filter((x) => !x.divider && !x.fixed).map((x) => x.id);
  const drop = (targetId) => {
    if (!onReorder || !held || held === targetId) return;
    const next = movable.filter((id) => id !== held);
    const at = next.indexOf(targetId);
    if (at === -1) return;
    next.splice(at + (movable.indexOf(held) < movable.indexOf(targetId) ? 1 : 0), 0, held);
    onReorder(next);
  };
  return (
    <div
      data-part="dock-tray"
      ref={trayRef}
      style={{
        display: 'flex', alignItems: 'center', gap: Math.round(6 * scale), padding: '8px 8px 11px',
        background: 'rgb(255 253 249 / .38)',
        backdropFilter: 'blur(26px) saturate(1.8)',
        WebkitBackdropFilter: 'blur(26px) saturate(1.8)',
        border: '1px solid var(--border-glass)',
        borderRadius: 'var(--radius-xl)',
        boxShadow: 'var(--highlight-top), var(--shadow-float)',
        userSelect: 'none', maxWidth: '96%', overflowX: 'auto', overflowY: 'visible',
        scrollbarWidth: 'none',
        ...style,
      }}
    >
      {items.map((it, i) => {
        if (it.divider) return <span key={'d' + i} style={{ width: 1, height: Math.round(30 * scale), margin: '0 4px', flex: '0 0 auto', background: 'var(--border-subtle)', alignSelf: 'center' }} />;
        return (
          <DockTile
            key={it.key || it.id}
            it={it}
            s={scale}
            on={hover === it.id}
            running={it.running || it.id === activeId}
            onOpen={onOpen}
            onMenu={onItemMenu}
            setHover={setHover}
            drag={onReorder && !it.fixed ? {
              dragging: held === it.id,
              over: over === it.id && held !== it.id,
              onDragStart: (e) => { setHeld(it.id); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', it.id); },
              onDragOver: (e) => { if (!held) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setOver(it.id); },
              onDrop: (e) => { e.preventDefault(); drop(it.id); setHeld(null); setOver(null); },
              onDragEnd: () => { setHeld(null); setOver(null); },
            } : null}
          />
        );
      })}
    </div>
  );
}

/* ---------- spotlight ----------
   One field over the desktop that reaches everything: projects, clients,
   invoices, time entries, the apps themselves and the settings inside them.
   Arrow keys move, Enter opens, Escape closes — and the mouse works too. */
function Spotlight({ items, onClose }) {
  const [q, setQ] = React.useState('');
  const [i, setI] = React.useState(0);
  const listRef = React.useRef(null);
  const rowsRef = React.useRef([]);

  const query = q.trim().toLowerCase();
  const hits = (query
    ? items.filter((it) => (it.label + ' ' + (it.meta || '') + ' ' + (it.kind || '')).toLowerCase().indexOf(query) !== -1)
    : items.filter((it) => it.suggested)
  ).slice(0, 40);

  React.useEffect(() => { setI(0); }, [q]);

  /* keep the active row in view without scrollIntoView, which fights the
     window manager's own scroll containers */
  React.useEffect(() => {
    const box = listRef.current, row = rowsRef.current[i];
    if (!box || !row) return;
    const top = row.offsetTop, bottom = top + row.offsetHeight;
    if (top < box.scrollTop) box.scrollTop = top - 6;
    else if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight + 6;
  }, [i, q]);

  const pick = (it) => { if (it) { onClose(); it.action(); } };
  const key = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setI((n) => Math.min(hits.length - 1, n + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setI((n) => Math.max(0, n - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(hits[i]); }
    else if (e.key === 'Escape') { e.preventDefault(); onClose(); }
  };

  let lastKind = null;
  return (
    <React.Fragment>
      <div onPointerDown={onClose} onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); onClose(); }} style={{ position: 'absolute', inset: 0, zIndex: Z.spotlight, background: 'var(--scrim, rgb(var(--shadow-ink) / .22))', backdropFilter: 'blur(6px)', WebkitBackdropFilter: 'blur(6px)', animation: 'iv-fade var(--dur-fast) var(--ease-standard) both' }} />
      <div style={{ position: 'absolute', top: 64, left: 0, right: 0, zIndex: Z.spotlight + 1, display: 'flex', justifyContent: 'center', pointerEvents: 'none' }}>
        <div style={{ width: 'min(92%, 620px)', pointerEvents: 'auto', background: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sheet)', boxShadow: 'var(--highlight-soft), var(--shadow-float)', overflow: 'hidden', animation: 'iv-sheet-in var(--dur-base) var(--ease-out-soft) both' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 12px 14px 18px', borderBottom: '1px solid var(--border-hairline)' }}>
            <Icon name="search" size={19} color="var(--text-muted)" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={key}
              placeholder="Search projects, clients, invoices, time, settings"
              style={{ flex: 1, minWidth: 0, height: 30, border: 'none', outline: 'none', background: 'transparent', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)' }}
            />
            <IconButton icon="x" label="Close search" variant="ghost" size="md" onClick={onClose} />
          </div>

          <div ref={listRef} style={{ maxHeight: 372, overflowY: 'auto', padding: 6 }}>
            {hits.length === 0 ? (
              <div style={{ padding: '26px 14px', textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--text-muted)' }}>Nothing matches that.</div>
            ) : hits.map((it, n) => {
              const head = it.kind !== lastKind ? it.kind : null;
              lastKind = it.kind;
              const on = n === i;
              return (
                <React.Fragment key={it.id}>
                  {head ? (
                    <div style={{ padding: '9px 10px 5px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>{head}</div>
                  ) : null}
                  <button
                    ref={(el) => { rowsRef.current[n] = el; }}
                    type="button"
                    onMouseEnter={() => setI(n)}
                    onClick={() => pick(it)}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 12, width: '100%', minHeight: 44, padding: '6px 10px',
                      border: 'none', borderRadius: 'var(--radius-sm)',
                      background: on ? 'var(--surface-sunken)' : 'transparent',
                      textAlign: 'left', cursor: 'pointer',
                    }}
                  >
                    {it.app && window.IVICONS.AppIcon ? (
                      <span style={{ display: 'flex', flex: '0 0 auto' }}><window.IVICONS.AppIcon app={it.app} size={30} /></span>
                    ) : (
                      <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 30, height: 30, flex: '0 0 auto', borderRadius: 'var(--radius-sm)', background: 'var(--paper-' + (it.tint || 'cream') + ')', color: 'var(--ink-' + (it.tint || 'cream') + ')', border: '1px solid rgb(var(--shadow-ink) / .10)' }}>
                        <Icon name={it.icon || 'circle'} size={16} />
                      </span>
                    )}
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.label}</span>
                      {it.meta ? <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.meta}</span> : null}
                    </span>
                    {it.right ? <span style={{ flex: '0 0 auto', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontVariantNumeric: 'tabular-nums', color: 'var(--text-secondary)' }}>{it.right}</span> : null}
                    {on ? <Icon name="corner-down-left" size={14} color="var(--text-faint)" /> : null}
                  </button>
                </React.Fragment>
              );
            })}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '9px 16px', borderTop: '1px solid var(--border-hairline)', background: 'var(--surface-sunken)', fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>
            <span>↑↓ to move</span><span>↵ to open</span><span>esc to close</span>
            <span style={{ flex: 1 }} />
            <span>{hits.length} {hits.length === 1 ? 'result' : 'results'}</span>
          </div>
        </div>
      </div>
    </React.Fragment>
  );
}

/* ---------- window overview ----------
   Each card carries a live, scaled render of the window's own screen: the
   point of an overview is recognising the window, which a description of it
   cannot do. */
const CARD_W = 236;

function MissionControl({ wins, titleFor, appFor, renderScreen, onFocus, onClose, onCloseAll, onDismiss }) {
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: Z.overview, display: 'flex', flexDirection: 'column', background: 'var(--scrim, rgb(var(--shadow-ink) / .30))', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)', animation: 'iv-fade var(--dur-base) var(--ease-standard) both' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '18px 22px' }}>
        <span style={{ flex: 1, fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--surface-paper)' }}>
          {wins.length ? wins.length + (wins.length === 1 ? ' open window' : ' open windows') : 'No open windows'}
        </span>
        {wins.length ? <Button size="sm" variant="secondary" iconLeft="x" onClick={onCloseAll}>Close all</Button> : null}
        <IconButton icon="x" label="Close overview" variant="secondary" size="md" onClick={onDismiss} />
      </div>
      <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '6px 22px 34px' }}>
        {wins.length === 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '70%', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', color: 'var(--surface-paper)', opacity: 0.8 }}>Open something from the dock.</div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,' + CARD_W + 'px)', gap: 18, justifyContent: 'center' }}>
            {wins.map((w) => {
              const base = Math.max(360, w.geom.w);
              const scale = CARD_W / base;
              const shotH = Math.min(184, Math.round(w.geom.h * scale));
              const meta = appFor(w.app);
              return (
                <div key={w.key} style={{ position: 'relative', width: CARD_W, borderRadius: 'var(--radius-card)', overflow: 'hidden', background: 'var(--surface-paper)', border: '1px solid var(--border-subtle)', boxShadow: 'var(--highlight-top), var(--shadow-float)' }}>
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onFocus(w.key)}
                    onKeyDown={(e) => { if (e.key === 'Enter') onFocus(w.key); }}
                    style={{ cursor: 'pointer' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9, padding: '10px 12px', background: 'var(--paper-' + (meta.tint || 'cream') + ')', color: 'var(--ink-' + (meta.tint || 'cream') + ')' }}>
                      <Icon name={meta.icon || 'app-window'} size={16} />
                      <span style={{ flex: 1, minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-semibold)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{titleFor(w.app, w.record)}</span>
                    </div>
                    <div style={{ position: 'relative', height: shotH, overflow: 'hidden', background: 'var(--bg-page)', borderTop: '1px solid var(--border-hairline)' }}>
                      <div style={{ position: 'absolute', top: 0, left: 0, width: base, height: w.geom.h, transform: 'scale(' + scale + ')', transformOrigin: 'top left', pointerEvents: 'none', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                        {renderScreen ? renderScreen(w) : null}
                      </div>
                    </div>
                  </div>
                  <span style={{ position: 'absolute', top: 7, right: 8 }}>
                    <IconButton icon="x" label="Close window" variant="ghost" size="sm" onClick={() => onClose(w.key)} />
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/* ---------- currencies ---------- */
const CURRENCIES = [
  { code: 'USD', symbol: '$', name: 'US dollar' },
  { code: 'EUR', symbol: '€', name: 'Euro' },
  { code: 'GBP', symbol: '£', name: 'Pound sterling' },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss franc' },
  { code: 'SEK', symbol: 'kr', name: 'Swedish krona' },
  { code: 'NOK', symbol: 'kr', name: 'Norwegian krone' },
  { code: 'DKK', symbol: 'kr', name: 'Danish krone' },
  { code: 'PLN', symbol: 'zł', name: 'Polish złoty' },
  { code: 'CZK', symbol: 'Kč', name: 'Czech koruna' },
  { code: 'CAD', symbol: '$', name: 'Canadian dollar' },
  { code: 'AUD', symbol: '$', name: 'Australian dollar' },
  { code: 'NZD', symbol: '$', name: 'New Zealand dollar' },
  { code: 'JPY', symbol: '¥', name: 'Japanese yen' },
  { code: 'CNY', symbol: '¥', name: 'Chinese yuan' },
  { code: 'HKD', symbol: '$', name: 'Hong Kong dollar' },
  { code: 'SGD', symbol: '$', name: 'Singapore dollar' },
  { code: 'INR', symbol: '₹', name: 'Indian rupee' },
  { code: 'AED', symbol: 'د.إ', name: 'UAE dirham' },
  { code: 'ILS', symbol: '₪', name: 'Israeli shekel' },
  { code: 'ZAR', symbol: 'R', name: 'South African rand' },
  { code: 'BRL', symbol: 'R$', name: 'Brazilian real' },
  { code: 'MXN', symbol: '$', name: 'Mexican peso' },
  { code: 'ARS', symbol: '$', name: 'Argentine peso' },
  { code: 'KRW', symbol: '₩', name: 'South Korean won' },
  { code: 'TRY', symbol: '₺', name: 'Turkish lira' },
  { code: 'THB', symbol: '฿', name: 'Thai baht' },
  { code: 'IDR', symbol: 'Rp', name: 'Indonesian rupiah' },
  { code: 'PHP', symbol: '₱', name: 'Philippine peso' },
  { code: 'NGN', symbol: '₦', name: 'Nigerian naira' },
  { code: 'KES', symbol: 'KSh', name: 'Kenyan shilling' },
];
const currencyOptions = CURRENCIES.map((c) => ({ value: c.code, label: c.code + ' · ' + c.name, meta: c.symbol }));

/* ---------- dropdown, built from the design system rather than the OS ----------
   The native <select> hands its list to the operating system, which is the one
   surface in the app that cannot be styled. This is the replacement: a paper
   trigger, a raised panel, tabular metadata and — past ten options — a filter. */
function PickerField({ id, label, hint, error, value, onChange, options, placeholder, searchable, disabled, panelWidth, size }) {
  const [open, setOpen] = React.useState(false);
  /* the row under the pointer, shaded in the accent as the desk's menus are */
  const [hot, setHot] = React.useState(null);
  const [q, setQ] = React.useState('');
  const [focus, setFocus] = React.useState(false);
  const ref = React.useRef(null);
  const opts = (options || []).map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
  const sel = opts.filter((o) => o.value === value)[0];
  const filter = searchable == null ? opts.length > 10 : searchable;
  const shown = q ? opts.filter((o) => (o.label + ' ' + (o.meta || '')).toLowerCase().indexOf(q.toLowerCase()) !== -1) : opts;
  const h = size === 'sm' ? 36 : 44;
  const pop = React.useRef(null);
  const [at, setAt] = React.useState(null);

  /* Portalled, for the reason DateField above is: inside a dialog this panel
     sat under the dialog's overflow:hidden and its scrolling body, and a clip
     is not something z-index climbs out of. It was left alone once on the
     grounds that it happened to fit — which it does until a list is long
     enough or a dialog short enough, and then it is cut off exactly like the
     calendar was. Measuring one case is not the same as the shape being safe. */
  const place = React.useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const b = el.getBoundingClientRect();
    const below = window.innerHeight - b.bottom;
    const tall = (pop.current && pop.current.firstChild && pop.current.firstChild.getBoundingClientRect().height) || 300;
    const up = below < tall + 12 && b.top > below;
    setAt({
      /* Bottom-anchored when it opens upwards, so the panel's own height never
         has to be guessed at — see the calendar for what guessing costs. */
      top: up ? 'auto' : b.bottom + 6,
      bottom: up ? Math.max(8, window.innerHeight - b.top + 6) : 'auto',
      left: b.left,
      width: panelWidth || b.width,
    });
  }, [panelWidth]);

  React.useLayoutEffect(() => {
    if (!open) return undefined;
    place();
    const t = window.requestAnimationFrame(place);
    return () => window.cancelAnimationFrame(t);
  }, [open, place, shown.length]);

  React.useEffect(() => {
    if (!open) return;
    /* The panel is not a descendant of the field any more, so "outside" has to
       mean outside both or choosing an option would dismiss it first. */
    const away = (e) => {
      const inField = ref.current && ref.current.contains(e.target);
      const inPop = pop.current && pop.current.contains(e.target);
      if (!inField && !inPop) { setOpen(false); setQ(''); }
    };
    const key = (e) => { if (e.key === 'Escape') { setOpen(false); setQ(''); } };
    /* A scroll or a resize moves the field away from its panel, so the panel
       goes. But on a phone Safari scrolls and resizes for reasons of its own:
       a tap nudges the page, the toolbar collapses, the list itself scrolls.
       Each closed the list before the tap that chose a member could land, so
       on an iPhone a picker could be opened and never answered. What still
       closes it: a scroll outside the list, a change of WIDTH, and nothing
       in the first moment after it opened. */
    const opened = Date.now();
    const width = window.innerWidth;
    const settled = () => Date.now() - opened > 450;
    const onScroll = (e) => {
      if (!settled()) return;
      if (pop.current && e.target && e.target.nodeType === 1 && pop.current.contains(e.target)) return;
      setOpen(false); setQ('');
    };
    const onResize = () => { if (settled() && window.innerWidth !== width) { setOpen(false); setQ(''); } };
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', key);
    /* Capture: the dialog's body scrolls without the window ever hearing. */
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('pointerdown', away);
      window.removeEventListener('keydown', key);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  return (
    <Field label={label} hint={hint} error={error} htmlFor={id}>
      <div ref={ref} data-field-open={open ? '1' : undefined} style={{ position: 'relative', zIndex: open ? 60 : 'auto' }}>
        <button
          type="button"
          id={id}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          onClick={() => setOpen(!open)}
          style={{
            display: 'flex', alignItems: 'center', gap: 10, width: '100%', height: h,
            padding: '0 12px 0 14px', textAlign: 'left',
            background: 'var(--field-bg, var(--surface-paper))',
            border: '1px solid ' + (error ? 'var(--danger)' : open || focus ? 'var(--border-focus)' : 'var(--border-subtle)'),
            borderRadius: 'var(--radius-input)',
            boxShadow: open || focus ? 'var(--ring), var(--shadow-xs)' : 'var(--shadow-inset-hairline)',
            fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)',
            color: sel ? 'var(--text-body)' : 'var(--text-faint)',
            cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.55 : 1,
            transition: 'box-shadow var(--dur-base) var(--ease-standard), border-color var(--dur-fast) var(--ease-standard)',
          }}
        >
          {/* `lead`: a picture before the label (a member's face), in the field and in the list */}
          {sel && sel.lead ? <span style={{ display: 'inline-flex', flex: '0 0 auto', marginLeft: -4 }}>{sel.lead}</span> : null}
          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{sel ? sel.label : (placeholder || 'Choose')}</span>
          {sel && sel.meta ? <span style={{ fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', fontVariantNumeric: 'tabular-nums' }}>{sel.meta}</span> : null}
          <Icon name="chevron-down" size={16} color="var(--text-muted)" />
        </button>
        {open && at && typeof document !== 'undefined' ? ReactDOM.createPortal(
          <div ref={pop} style={{ position: 'fixed', top: at.top, bottom: at.bottom, left: at.left, minWidth: at.width, width: panelWidth || at.width, /* over the dialog that contains the field */ zIndex: Z.modal + 80 }}>
            <Panel width={panelWidth || '100%'} style={{ padding: 6, maxHeight: 288, overflowY: 'auto' }}>
              {filter ? (
                <div style={{ padding: '2px 4px 6px', position: 'sticky', top: -6, background: 'var(--surface-raised)' }}>
                  <input
                    autoFocus
                    value={q}
                    onChange={(e) => setQ(e.target.value)}
                    placeholder="Filter"
                    style={{ width: '100%', height: 34, padding: '0 10px', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-xs)', background: 'var(--surface-paper)', outline: 'none', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-body)' }}
                  />
                </div>
              ) : null}
              {shown.length === 0 ? (
                <div style={{ padding: '10px 10px 12px', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Nothing matches that</div>
              ) : shown.map((o) => (
                <button
                  key={o.value}
                  type="button"
                  role="option"
                  aria-selected={o.value === value}
                  onClick={() => { if (onChange) onChange(o.value); setOpen(false); setQ(''); setHot(null); }}
                  onMouseEnter={() => setHot(o.value)}
                  onMouseLeave={() => setHot((h) => (h === o.value ? null : h))}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10, width: '100%', minHeight: 32, padding: '5px 10px',
                    border: 'none', borderRadius: 'var(--radius-xs)',
                    /* the accent is the pale blue, so 16% of it (the menus'
                       amount) barely showed on the white panel */
                    background: hot === o.value
                      ? 'color-mix(in oklab, var(--accent) 55%, transparent)'
                      : o.value === value ? 'var(--surface-sunken)' : 'transparent',
                    transition: 'background var(--dur-fast) var(--ease-standard)',
                    color: 'var(--text-body)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-table)',
                    textAlign: 'left', cursor: 'pointer',
                  }}
                >
                  <span style={{ display: 'flex', width: 15, flex: '0 0 auto', marginTop: 1, color: 'var(--text-muted)' }}>{o.value === value ? <Icon name="check" size={14} /> : null}</span>
                  {o.lead ? <span style={{ display: 'inline-flex', flex: '0 0 auto' }}>{o.lead}</span> : null}
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.label}</span>
                    {o.sub ? <span style={{ display: 'block', marginTop: 1, fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{o.sub}</span> : null}
                  </span>
                  {o.meta ? <span style={{ flex: '0 0 auto', fontSize: 'var(--fs-body-sm)', color: 'var(--text-faint)', fontVariantNumeric: 'tabular-nums' }}>{o.meta}</span> : null}
                </button>
              ))}
            </Panel>
          </div>,
          document.body
        ) : null}
      </div>
    </Field>
  );
}

/* Same control, holding its own value — for the settings-style pickers that
   have no external state to own them. */
function StatePicker(props) {
  const first = props.options && props.options.length ? (typeof props.options[0] === 'string' ? props.options[0] : props.options[0].value) : '';
  const [v, setV] = React.useState(props.defaultValue != null ? props.defaultValue : first);
  return <PickerField {...props} value={v} onChange={(x) => { setV(x); if (props.onChange) props.onChange(x); }} />;
}

/* ---------- date field: the system's calendar, in a paper popover ---------- */
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const iso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const pretty = (v) => {
  if (!v) return '';
  const d = new Date(v);
  if (isNaN(d.getTime())) return v;
  return d.getDate() + ' ' + MONTHS_SHORT[d.getMonth()] + ' ' + d.getFullYear();
};

/* The calendar's own width, and a first guess at its height used only to
   decide which side of the field to open on. The height is measured for real
   as soon as it is on screen — see `place` — because a guess that is too
   large opens it too early, and a guess used for POSITIONING would leave a
   gap exactly as wide as the guess was wrong. */
const CAL_W = 296;
const CAL_H_GUESS = 300;

function DateField({ id, label, hint, error, value, onChange, align, disabled, size }) {
  const [open, setOpen] = React.useState(false);
  const [focus, setFocus] = React.useState(false);
  const ref = React.useRef(null);
  const pop = React.useRef(null);
  const [at, setAt] = React.useState(null);
  const h = size === 'sm' ? 36 : 44;

  /* WHY THIS IS A PORTAL.

     The calendar used to be position:absolute inside the field, and inside the
     Add time dialog that put it under two clipping ancestors — the dialog's
     own overflow:hidden and its scrolling body. A clip is not something
     z-index can climb out of, so the calendar was cut off at the modal's edge
     however high it was stacked. The only fix is to leave the subtree.

     Measured from the button each time it opens, and flipped above when there
     is no room below. Fixed rather than absolute, so it needs no scroll
     offsets — and it closes on scroll rather than drifting away from the
     field it belongs to. */
  const place = React.useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const b = el.getBoundingClientRect();
    const below = window.innerHeight - b.bottom;
    /* Its real height once it exists; the guess only for the first frame. */
    const tall = (pop.current && pop.current.firstChild && pop.current.firstChild.getBoundingClientRect().height) || CAL_H_GUESS;
    const up = below < tall + 12 && b.top > below;
    const left = align === 'right' ? b.right - CAL_W : b.left;
    setAt({
      /* Opening upwards anchors the popover's BOTTOM edge to just above the
         field rather than computing a top from an assumed height — which is
         what left it floating a long way off, by exactly the amount the
         assumption was wrong. Anchored this way the gap is 6px whatever the
         calendar turns out to measure. */
      top: up ? 'auto' : b.bottom + 6,
      bottom: up ? Math.max(8, window.innerHeight - b.top + 6) : 'auto',
      left: Math.max(8, Math.min(left, window.innerWidth - CAL_W - 8)),
    });
  }, [align]);

  /* Twice: once to put it somewhere, and again once it is on screen and can
     be measured. The second pass is what turns the guess into the truth. */
  React.useLayoutEffect(() => {
    if (!open) return undefined;
    place();
    const t = window.requestAnimationFrame(place);
    return () => window.cancelAnimationFrame(t);
  }, [open, place]);

  React.useEffect(() => {
    if (!open) return;
    /* The calendar is no longer a descendant of the field, so "outside" has to
       mean outside BOTH or every click on a date would dismiss it. */
    const away = (e) => {
      const inField = ref.current && ref.current.contains(e.target);
      const inPop = pop.current && pop.current.contains(e.target);
      if (!inField && !inPop) setOpen(false);
    };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    const shut = () => setOpen(false);
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', key);
    /* Capture: the scroll that matters is the dialog's body, which does not
       bubble to the window. */
    window.addEventListener('scroll', shut, true);
    window.addEventListener('resize', shut);
    return () => {
      window.removeEventListener('pointerdown', away);
      window.removeEventListener('keydown', key);
      window.removeEventListener('scroll', shut, true);
      window.removeEventListener('resize', shut);
    };
  }, [open]);
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id}>
      <div ref={ref} data-field-open={open ? '1' : undefined} style={{ position: 'relative' }}>
        <button
          type="button"
          id={id}
          disabled={disabled}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          onClick={() => setOpen(!open)}
          style={{
            display: 'flex', alignItems: 'center', gap: 10, width: '100%', height: h,
            padding: '0 12px 0 14px', textAlign: 'left',
            background: 'var(--field-bg, var(--surface-paper))',
            border: '1px solid ' + (error ? 'var(--danger)' : open || focus ? 'var(--border-focus)' : 'var(--border-subtle)'),
            borderRadius: 'var(--radius-input)',
            boxShadow: open || focus ? 'var(--ring), var(--shadow-xs)' : 'var(--shadow-inset-hairline)',
            fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)',
            color: value ? 'var(--text-body)' : 'var(--text-faint)',
            fontVariantNumeric: 'tabular-nums', cursor: 'pointer',
          }}
        >
          <span style={{ flex: 1, minWidth: 0 }}>{value ? pretty(value) : 'Pick a date'}</span>
          <Icon name="calendar-days" size={16} color="var(--text-muted)" />
        </button>
        {open && at && typeof document !== 'undefined' ? ReactDOM.createPortal(
          <div
            ref={pop}
            style={{
              position: 'fixed', top: at.top, bottom: at.bottom, left: at.left, width: CAL_W,
              /* Above the timer sheet, which sits at Z.modal + 40: a field's
                 own popover belongs over the dialog that contains it. */
              zIndex: Z.modal + 80,
            }}
          >
            <DatePicker value={value} onChange={(d) => { if (onChange) onChange(iso(d)); setOpen(false); }} style={{ animation: 'iv-enter-up var(--dur-fast) var(--ease-out-soft) both' }} />
          </div>,
          document.body
        ) : null}
      </div>
    </Field>
  );
}

/* ---------- the timer editor ----------
   Starting a timer, adding time by hand and correcting an entry are the same
   decision — which project, what was the work, when did it happen — so they
   are the same panel. Only the primary action changes with the state:
   Start for a new sitting, Save for one that already exists. */
function TimerSheetFields({ mode, value, onChange, liveMinutes }) {
  const IV = window.IV;
  const v = value;
  const set = (patch) => onChange(Object.assign({}, v, patch));
  const project = IV.projectById(v.project);
  const durMins = v.minutes == null ? 0 : v.minutes;
  /* EMPTY IS A VALUE HERE, and it is the one that starts the clock.
     "0h 00m" sitting in the field on open would mean the sheet could never
     be asked to start anything, because nothing is what asks. A new sheet
     therefore opens with the field blank; an entry that exists shows its
     own length, zero included. */
  const hm = (m) => Math.floor(m / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'm';
  const text = (m) => (!v.id && !m ? '' : hm(m));
  /* The duration is typed as freely as the times are, so it keeps its own
     text — on the draft, where everything that reads it can see it — and is
     tidied into the app's spelling when the field is left. */
  const shownMins = v.running && v.minutes == null ? Math.max(0, Math.round(liveMinutes || 0)) : (durMins == null ? 0 : durMins);
  const durText = typeof v.durText === 'string' ? v.durText : text(shownMins);
  const commitDur = () => {
    const mins = parseSheetDur(durText);
    set({ minutes: mins, durText: text(mins) });
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div>
        <PickerField id="ts-project" label="Project" value={v.project} onChange={(x) => set({ project: x })} options={IV.timeProjectOptions || IV.projectOptions} searchable />
        {project ? (
          <span style={{ display: 'flex', alignItems: 'center', gap: 7, marginTop: 7, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)' }}>
            <span style={{ width: 8, height: 8, flex: '0 0 auto', borderRadius: 2, background: 'var(--mount-' + (project.tint || 'sky') + ')' }} />
            {project.client}
          </span>
        ) : null}
      </div>

      <Input
        id="ts-what"
        label="What are you working on?"
        hint="This is the line your client reads on the invoice."
        value={v.description}
        onChange={(e) => set({ description: e.target.value })}
        placeholder="Hero section"
      />

      {/* Always here, both of them. The duration used to be absent when the
          sheet was opened to start something, which is what made starting a
          separate screen; it is the field that decides now, so hiding it
          would hide the choice. */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(148px,1fr))', gap: 14 }}>
        <DateField id="ts-date" label="Date" value={v.date} onChange={(x) => set({ date: x })} />
        <DurationInput
          id="ts-dur"
          label={v.running ? 'Time so far' : 'How long'}
          hint={sheetIntent(v) === 'start' ? 'Leave it empty to start the clock' : '1:30, 1h 30m or 1.5'}
          value={durText}
          onChange={(e) => set({ durText: e.target.value })}
          onBlur={commitDur}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitDur(); } }}
        />
      </div>

      <Toggle id="ts-billable" checked={v.billable} onChange={(x) => set({ billable: x })} label="Billable" description="Counts towards this project's unbilled value" />
    </div>
  );
}

/* A blank sheet, seeded for the context that opened it. */
function timerSheetDraft(spec) {
  const IV = window.IV;
  const s = spec || {};
  const mode = s.mode || 'add';
  const e = s.entry;
  if (e) {
    return {
      mode: mode,
      id: e.id,
      running: !!e.running,
      project: e.project,
      description: e.description || '',
      date: IV.entryIso(e),
      minutes: e.minutes || 0,
      billable: e.billable !== false,
    };
  }
  /* The project a freelancer means is almost always the one they last touched.
     Every fallback here has to be one the picker will actually show, or the
     sheet opens naming a project that is not on its own list — which is what
     happened when the last project touched was a fixed-price one. */
  const tracks = (id) => { const p = id && IV.projectById(id); return !!p && p.model === 'hourly'; };
  const recent = (IV.entries.filter((e) => e.running)[0] || IV.entries[IV.entries.length - 1] || {}).project;
  const firstHourly = (IV.projects.filter((p) => p.model === 'hourly')[0] || {}).id || '';
  return {
    mode: mode,
    id: null,
    running: false,
    project: (tracks(s.project) && s.project) || (tracks(recent) ? recent : '') || firstHourly || '',
    description: s.description || '',
    date: s.date || IV.isoForDay('today'),
    minutes: 0,
    billable: s.billable != null
      ? s.billable !== false
      : !(window.IV_TRACK && window.IV_TRACK.billable === false),
  };
}

/* "1:30", "1h 30m", "1.5" and "90" are all ninety minutes. */
function parseSheetDur(text) {
  var t = String(text == null ? '' : text).trim();
  if (!t) return 0;
  var mins = 0;
  if (t.indexOf(':') !== -1) {
    var bits = t.split(':');
    mins = (parseInt(bits[0], 10) || 0) * 60 + (parseInt(bits[1], 10) || 0);
  } else {
    var h = t.match(/(\d+(?:\.\d+)?)\s*h/i);
    var m = t.match(/(\d+)\s*m/i);
    if (h || m) mins = Math.round((h ? parseFloat(h[1]) * 60 : 0) + (m ? parseInt(m[1], 10) : 0));
    else { var num = parseFloat(t); mins = isNaN(num) ? 0 : Math.round(num * 60); }
  }
  return Math.max(0, Math.min(1439, mins));
}

/* How long the sitting a sheet describes lasted.
 *
 * WHAT IS ON SCREEN WINS. The duration field keeps its own text while it is
 * being typed into and only committed it on blur, which was survivable when
 * the length was all that depended on it: press the button without leaving
 * the field and you filed the old number. It is not survivable now, because
 * the length decides WHICH act the button performs — typing "1:30" and
 * pressing straight away would have read zero and started a clock instead
 * of writing down the hour and a half. So the raw text travels on the draft
 * and every reader parses it. */
function sheetMinutes(v) {
  if (v && typeof v.durText === 'string') return parseSheetDur(v.durText);
  return Math.max(0, Math.round(Number((v || {}).minutes) || 0));
}

/* WHAT THE SHEET IS ABOUT TO DO, decided from the length and nothing else.
 *
 * Starting a timer and writing down an hour already worked were two screens
 * that asked the same questions, reached by two different buttons, and the
 * difference between them is one fact: whether the work has happened yet.
 * The sheet can read that fact off the duration field. Empty means it has
 * not happened — start the clock. A length means it has — file it.
 *
 * ONE FUNCTION, because the button's words and the act behind them must not
 * be able to disagree. A label computed here and an action computed at the
 * call site is the same two-places-for-one-value that had a project card
 * disagreeing with its own project page.
 *
 * A clock can only start now, so a date that is not today is a statement
 * that the work is already done; the sheet keeps to Add entry there and
 * waits for a length rather than offering to start something in the past. */
function sheetIntent(v) {
  if (!v) return 'add';
  if (v.id) return 'save';
  if (sheetMinutes(v) > 0) return 'add';
  var IV = window.IV;
  var today = IV && IV.isoForDay ? IV.isoForDay('today') : null;
  return !v.date || v.date === today ? 'start' : 'add';
}

/* Time is tracked against an hourly project, so the sheet needs one to
   exist before it can offer anything at all. A fixed-price project bills
   against its value — see IV.timeProjectOptions, which is what every
   picker in the app draws from. */
function canTrackTime() {
  var IV = window.IV;
  if (!IV) return false;
  return ((IV.timeProjectOptions || IV.projectOptions) || []).length > 0;
}

/* Said once, in the same words, wherever the answer is no: an empty picker
   above a button that will not press explains nothing. */
function NoHourlyProject({ compact }) {
  const IV = window.IV;
  const any = IV && IV.projects ? IV.projects.length > 0 : false;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: compact ? 6 : 8, padding: compact ? '14px 10px' : '18px 8px' }}>
      <Icon name="timer" size={compact ? 18 : 22} color="var(--text-faint)" />
      <span style={{ fontFamily: 'var(--font-serif)', fontSize: compact ? 'var(--fs-body-md)' : 'var(--fs-title-sm)', color: 'var(--text-title)' }}>
        No hourly project to track against
      </span>
      <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.6, color: 'var(--text-secondary)', maxWidth: 300 }}>
        {any
          ? 'Time is tracked by the hour, and every project you have is priced at a fixed value. Add an hourly project and the clock has somewhere to go.'
          : 'Time is tracked by the hour. Add an hourly project and the clock has somewhere to go.'}
      </span>
    </div>
  );
}

/* The panel itself: one modal, three primary actions. */
function TimerSheet({ draft, liveMinutes, onCancel, onSubmit }) {
  const [v, setV] = React.useState(() => draft);
  React.useEffect(() => { setV(draft); }, [draft]);
  React.useEffect(() => {
    const key = (e) => { if (e.key === 'Escape') onCancel(); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onCancel]);
  const mode = v.mode;
  /* The heading follows the duration field the same way the button does, so
     the sheet never says "Start a timer" over a button that adds an entry. */
  const intent = sheetIntent(v);
  const tracks = canTrackTime();
  /* With nothing to track against there is no choice to describe, so the
     sheet stops promising one: the heading said "Start a timer" over a
     notice explaining that no timer can be started. */
  const shut = !tracks && !v.id;
  const title = shut ? 'Track time' : intent === 'save' ? 'Edit time entry' : intent === 'start' ? 'Start a timer' : 'Add time';
  const blurb = shut ? ''
    : intent === 'save' ? 'Change any of it. The entry keeps its place in the day.'
    : intent === 'start' ? 'The clock starts now. Give it a length instead to log work already done.'
    : 'Work you have already done.';
  const primary = intent === 'save' ? 'Save' : intent === 'start' ? 'Start' : 'Add entry';
  const ready = !!v.project && (intent !== 'add' || !!v.id || sheetMinutes(v) > 0);
  const submit = () => { if (ready) onSubmit(Object.assign({}, v, { mode: intent === 'start' ? 'start' : v.mode })); };
  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: Z.modal + 40,
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
        background: 'rgb(18 16 12 / .28)',
      }}
      onPointerDown={(e) => { if (e.target === e.currentTarget) onCancel(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={{ width: 460, maxWidth: '100%', maxHeight: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden', background: 'var(--surface-paper)', border: '1px solid var(--border-hairline)', borderRadius: 'var(--radius-sheet)', boxShadow: 'var(--highlight-top), var(--shadow-float)', animation: 'iv-sheet-in var(--dur-slow) var(--ease-out-soft) both' }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div style={{ flex: '0 0 auto', padding: '22px 22px 0' }}>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-lg)', lineHeight: 'var(--lh-title-lg)', letterSpacing: 'var(--ls-title-lg)', fontWeight: 'var(--fw-regular)', color: 'var(--text-title)' }}>{title}</h2>
          {blurb ? <p style={{ marginTop: 7, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', lineHeight: 1.6, color: 'var(--text-secondary)' }}>{blurb}</p> : null}
        </div>
        <div style={{ flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '20px 22px' }}>
          {tracks || v.id ? (
            <TimerSheetFields mode={mode} value={v} onChange={setV} liveMinutes={liveMinutes} />
          ) : <NoHourlyProject />}
        </div>
        <div style={{ flex: '0 0 auto', display: 'flex', justifyContent: 'flex-end', gap: 9, padding: '16px 22px 22px', borderTop: '1px solid var(--border-hairline)' }}>
          <Button variant="secondary" onClick={onCancel}>{tracks || v.id ? 'Cancel' : 'Close'}</Button>
          {tracks || v.id ? (
            <Button iconLeft={intent === 'start' ? 'play' : undefined} onClick={submit} disabled={!ready}>{primary}</Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/* ---------- what build this is ----------
 *
 * THE ONE PLACE THE APP'S VERSION IS WRITTEN. About Involets reads it and
 * nothing else sets it, so bumping it here is the whole of releasing.
 *
 * 1.M.mm. The 1 does not move. The middle digit is a medium update; the
 * last two are a minor one, and they count 01, 02 … 09, 10 rather than
 * rolling over at nine. It is a string on purpose: "1.0.00" is not a number
 * and the trailing zero is part of how it is read.
 *
 * NOT the same line as the Chrome extension and the Mac app, which share
 * their own out of extension/manifest.json — macos/build.sh reads that file
 * for CFBundleShortVersionString. Merging them looked tidy and is a trap:
 * Chrome refuses an extension whose version went down, and it reads 1.0.00
 * as 1.0.0, which is below the 1.0.5 already installed.
 *
 * Bump this in the same commit as the change it describes. A version that
 * moves only when somebody remembers is worse than no version at all. */
const APP_VERSION = '1.16.09';
const APP_COPYRIGHT = '© 2026 Space Cherries LLC';

const LOGO_FULL = 'app/logo/involets-full.svg';
const LOGO_MARK = 'app/logo/involets-mark.svg';
const LOGO_RATIO = 1481 / 298;

function Wordmark({ height, mark, title }) {
  const h = height || 19;
  const src = mark ? LOGO_MARK : LOGO_FULL;
  return (
    <span
      role="img"
      aria-label={title || 'Involets'}
      style={{
        display: 'inline-block', flex: '0 0 auto',
        height: h, width: mark ? Math.round(h * (296 / 298)) : Math.round(h * LOGO_RATIO),
        background: 'currentColor',
        WebkitMaskImage: 'url(' + src + ')', maskImage: 'url(' + src + ')',
        WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center', maskPosition: 'center',
        WebkitMaskSize: 'contain', maskSize: 'contain',
      }}
    />
  );
}

/* ---------- About Involets ----------
   The mark, the version and who owns it, and nothing else. An About box is
   read twice a year and the only question it ever answers is "which build
   am I on" — usually asked by somebody trying to say what went wrong. So
   the version is the part set to be read out loud and copied, not the
   smallest line on the card.

   Centred and dismissed by Escape or a press outside, the way Keyboard
   shortcuts and the widget gallery already are: this is the same kind of
   thing, and a third way to close a panel is one too many. */
function About({ onClose }) {
  React.useEffect(() => {
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [onClose]);
  const [copied, setCopied] = React.useState(false);
  return (
    <React.Fragment>
      <div onPointerDown={onClose} style={{ position: 'absolute', inset: 0, zIndex: 1200, background: 'var(--scrim, rgb(var(--shadow-ink) / .26))', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', animation: 'iv-fade var(--dur-fast) var(--ease-standard) both' }} />
      <div style={{ position: 'absolute', inset: 0, zIndex: 1201, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', padding: 40 }}>
        <div
          role="dialog"
          aria-modal="true"
          aria-label="About Involets"
          style={{ position: 'relative', width: 'min(92%, 330px)', pointerEvents: 'auto', textAlign: 'center', padding: '34px 28px 24px', background: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-sheet)', boxShadow: 'var(--highlight-soft), var(--shadow-float)', animation: 'iv-sheet-in var(--dur-base) var(--ease-out-soft) both' }}
        >
          <span style={{ position: 'absolute', top: 10, right: 10 }}>
            <IconButton icon="x" label="Close" variant="ghost" size="sm" onClick={onClose} />
          </span>

          <span style={{ display: 'block', color: 'var(--text-title)' }}>
            <Wordmark height={30} title="Involets" />
          </span>

          <span style={{ display: 'block', marginTop: 8, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
            Time tracking and invoicing for freelancers and small teams.
          </span>

          {/* Selectable, and one press copies it: the version exists to be
              quoted to somebody else. */}
          <button
            type="button"
            title="Copy the version"
            onClick={() => {
              const write = navigator.clipboard && navigator.clipboard.writeText;
              if (write) navigator.clipboard.writeText('Involets ' + APP_VERSION).then(() => setCopied(true), () => setCopied(false));
              setCopied(!!write);
            }}
            /* alignSelf, not inline-flex. A [role="dialog"] is laid out as a
               column flex container here, and a flex container BLOCKIFIES
               its children: the inline-flex asked for below comes back out
               of getComputedStyle as plain flex, stretched the full width of
               the card with its contents huddled at the left end. Nothing in
               the override block is doing it and no !important is involved —
               it is what a flex parent does to any child. */
            style={{ display: 'inline-flex', alignSelf: 'center', alignItems: 'center', gap: 7, marginTop: 20, padding: '5px 11px', border: '1px solid var(--border-hairline)', borderRadius: 'var(--radius-pill)', background: 'var(--surface-sunken)', font: 'inherit', cursor: 'pointer' }}
          >
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>Version</span>
            <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', color: 'var(--text-title)', fontVariantNumeric: 'tabular-nums' }}>{APP_VERSION}</span>
            <Icon name={copied ? 'check' : 'copy'} size={13} color={copied ? 'var(--accent)' : 'var(--text-faint)'} />
          </button>

          <span style={{ display: 'block', marginTop: 22, paddingTop: 14, borderTop: '1px solid var(--border-hairline)', fontFamily: 'var(--font-sans)', fontSize: 11, lineHeight: 1.7, color: 'var(--text-faint)' }}>
            {APP_COPYRIGHT}
            <br />
            Free for personal use. Team is $6 a month for the whole team.
          </span>
        </div>
      </div>
    </React.Fragment>
  );
}

/* A fixed element resolves against the viewport only if nothing above it makes
   a containing block. Windows, modal sheets and drawer overlays all carry a
   transform or a backdrop blur, which does — so viewport coordinates land the
   panel somewhere else entirely. Find that origin, and its scale, and work
   relative to it. */
function originOf(el) {
  for (let n = el.parentElement; n && n !== document.documentElement; n = n.parentElement) {
    const s = window.getComputedStyle(n);
    const makes = (s.transform && s.transform !== 'none')
      || (s.filter && s.filter !== 'none')
      || ((s.backdropFilter || s.webkitBackdropFilter) && (s.backdropFilter || s.webkitBackdropFilter) !== 'none')
      || (s.perspective && s.perspective !== 'none')
      || (s.contain && /paint|layout|strict|content/.test(s.contain))
      || (s.willChange && /transform|filter|perspective/.test(s.willChange));
    if (makes) {
      const b = n.getBoundingClientRect();
      const sx = n.offsetWidth ? b.width / n.offsetWidth : 1;
      const sy = n.offsetHeight ? b.height / n.offsetHeight : 1;
      return { left: b.left, top: b.top, sx: sx || 1, sy: sy || 1 };
    }
  }
  return { left: 0, top: 0, sx: 1, sy: 1 };
}

function liftDsMenus() {
  if (window.__ivMenuLift) return;
  window.__ivMenuLift = true;

  /* windows raised for an open menu, and the z-index each had before */
  const raised = new Map();

  const holderOf = (el) => {
    let n = el.parentElement;
    while (n) {
      if (n.getAttribute && n.getAttribute('data-part') === 'window') return n;
      n = n.parentElement;
    }
    return null;
  };

  const restore = () => {
    raised.forEach((was, win) => { win.style.zIndex = was; });
    raised.clear();
  };

  const lift = (el) => {
    const cs = window.getComputedStyle(el);
    if (cs.position !== 'absolute' || cs.zIndex !== '65') return;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;

    const margin = 8;
    /* The usable band. The dock sits outside the wallpaper and the menubar
       above everything, so both paint over any window however high the panel
       is raised; a window's titlebar and a sheet's top edge bound it too. */
    const boxOf = (sel, root) => {
      const n = (root || document).querySelector(sel);
      const b = n && n.getBoundingClientRect();
      return b && b.height ? b : null;
    };
    const dockBox = boxOf('[data-part="dock"]');
    let floor = dockBox ? dockBox.top : window.innerHeight;

    const trig = el.previousElementSibling;
    const a = trig ? trig.getBoundingClientRect() : { top: r.top, bottom: r.top };
    /* the kit's panel sits a few px below its button, plus whatever baseline
       space the inline button leaves under it — that slack is band we can
       give back to the rows */
    const gap = Math.min(Math.max(0, r.top - a.bottom), 6);

    let ceiling = margin;
    const barBox = boxOf('[data-part="menubar"]');
    if (barBox) ceiling = Math.max(ceiling, barBox.bottom);
    const host = el.closest && el.closest('[role="dialog"], [data-part="window"]');
    if (host) {
      const hb = host.getBoundingClientRect();
      ceiling = Math.max(ceiling, hb.top);
      /* past its own window the panel is over the wallpaper, which paints on
         top of it — the window's edges bound it as firmly as the dock does */
      floor = Math.min(floor, hb.bottom);
      /* every bar above the field is a ceiling: the titlebar and the sticky
         screen header both live in their own subtree and paint over the panel
         however high it is raised */
      const bars = host.querySelectorAll('header, [data-part="titlebar"]');
      for (let i = 0; i < bars.length; i += 1) {
        const bb = bars[i].getBoundingClientRect();
        if (bb.height && bb.bottom <= a.top) ceiling = Math.max(ceiling, bb.bottom);
      }
    }
    ceiling += margin;

    /* Anchored to its trigger and shrunk to the band rather than flipped out
       of it: the panel scrolls now, so height is the thing to give up. Going
       up is for when there is genuinely no room below and more of it above. */
    const below = floor - margin - (a.bottom + gap);
    const above = (a.top - gap) - ceiling;
    const up = below < 140 && above > below;
    const height = Math.min(r.height, Math.max(0, up ? above : below));
    const top = up ? Math.max(ceiling, a.top - gap - height) : a.bottom + gap;
    const left = Math.max(margin, Math.min(r.left, window.innerWidth - r.width - margin));
    const o = originOf(el);
    el.style.position = 'fixed';
    el.style.left = ((left - o.left) / o.sx) + 'px';
    el.style.top = ((top - o.top) / o.sy) + 'px';
    /* right:auto would let the panel shrink-wrap; it keeps its field's width */
    el.style.width = (r.width / o.sx) + 'px';
    /* It has just left the scroller that used to reach its lower options, so
       it has to fit the band itself. The kit caps the option list inside a
       child, and an outer clamp only layers a second viewport over that — so
       shrink the list, and let the panel be as tall as its contents. */
    let scroller = null;
    const kids = el.querySelectorAll('*');
    for (let i = 0; i < kids.length; i += 1) {
      const kc = window.getComputedStyle(kids[i]);
      if (/auto|scroll/.test(kc.overflowY) && kids[i].scrollHeight > kids[i].clientHeight) { scroller = kids[i]; break; }
    }
    if (scroller && height < r.height) {
      const overhead = r.height - scroller.clientHeight;
      /* snapped to whole rows, so the list never ends on a half-cut option */
      const row = scroller.querySelector('[role="option"]');
      const rh = row ? row.getBoundingClientRect().height / o.sy : 0;
      let listH = Math.max(0, (height - overhead) / o.sy);
      if (rh > 8) listH = Math.max(rh, Math.floor(listH / rh) * rh);
      scroller.style.maxHeight = listH + 'px';
      el.style.overflowY = 'visible';
    } else if (!scroller) {
      el.style.maxHeight = (height / o.sy) + 'px';
      el.style.overflowY = 'auto';
    }
    el.style.right = 'auto';
    el.style.bottom = 'auto';
    el.style.margin = '0';
    el.style.zIndex = String(Z.menu);

    /* and lift the whole window with it, since that is what the dock and the
       widgets are actually competing against */
    const win = holderOf(el);
    if (win && !raised.has(win)) {
      raised.set(win, win.style.zIndex || '');
      win.style.zIndex = String(Z.menu);
    }
  };

  const scan = (node, fn) => {
    if (!node || node.nodeType !== 1) return;
    fn(node);
    const kids = node.querySelectorAll ? node.querySelectorAll('*') : [];
    for (let i = 0; i < kids.length; i += 1) fn(kids[i]);
  };

  const mo = new MutationObserver((records) => {
    let closed = false;
    for (let i = 0; i < records.length; i += 1) {
      const rec = records[i];
      for (let k = 0; k < rec.addedNodes.length; k += 1) scan(rec.addedNodes[k], lift);
      /* the kit unmounts the panel on close, which is our cue to put the
         window back where it belongs */
      for (let k = 0; k < rec.removedNodes.length; k += 1) {
        scan(rec.removedNodes[k], (n) => {
          if (n.style && n.style.position === 'fixed' && n.style.zIndex === String(Z.menu)) closed = true;
        });
      }
    }
    if (closed) restore();
  });
  mo.observe(document.body, { childList: true, subtree: true });
}

/* installed once, as early as the module runs */
/* Defined as a getter, not assigned: the kit re-registers into this
   namespace after this module runs, and a plain assignment was silently
   reverted. A getter survives Object.assign. */
try {
  Object.defineProperty(DS, 'DropdownMenu', {
    configurable: true,
    enumerable: true,
    get: function () { return DropdownAnywhere; },
    set: function () { /* the kit's own re-registration is ignored */ },
  });
} catch (e) {
  DS.DropdownMenu = DropdownAnywhere;
}

if (typeof document !== 'undefined') {
  try {
    if (document.body) liftDsMenus();
    else document.addEventListener('DOMContentLoaded', liftDsMenus);
  } catch (e) { /* no observer here, but nothing after this is lost */ }
}

function DropdownAnywhere({ trigger, items = [], align = 'end', open: openProp, onOpenChange, width = 200, style, ...rest }) {
  const [ownOpen, setOwnOpen] = React.useState(false);
  const open = openProp !== undefined ? openProp : ownOpen;
  const setOpen = (v) => { if (openProp === undefined) setOwnOpen(v); if (onOpenChange) onOpenChange(v); };
  const holder = React.useRef(null);
  const [at, setAt] = React.useState(null);

  const place = () => {
    const el = holder.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const h = Math.min(items.length * 34 + 14, 320);
    /* clamped to the viewport, and flipped above the trigger when there is
       not room below it */
    const left = align === 'start' ? r.left : Math.max(8, r.right - width);
    /* a window or sheet with its own transform makes `fixed` resolve against
       that box, not the viewport — state the placement in its units */
    const o = originOf(el);
    setAt({
      left: (Math.min(left, window.innerWidth - width - 8) - o.left) / o.sx,
      top: ((r.bottom + 6 + h > window.innerHeight - 8 ? Math.max(8, r.top - 6 - h) : r.bottom + 6) - o.top) / o.sy,
    });
  };

  React.useEffect(() => {
    if (!open) return undefined;
    place();
    const away = (e) => { if (holder.current && !holder.current.contains(e.target)) setOpen(false); };
    const esc = (e) => { if (e.key === 'Escape') setOpen(false); };
    const move = () => setOpen(false);
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    window.addEventListener('resize', move);
    /* a scroll would leave the panel behind, since it is no longer in flow */
    window.addEventListener('scroll', move, true);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
      window.removeEventListener('resize', move);
      window.removeEventListener('scroll', move, true);
    };
  }, [open]);

  return (
    <span ref={holder} style={Object.assign({ display: 'inline-flex', position: 'relative' }, style)} {...rest}>
      <span onClick={() => setOpen(!open)}>{trigger}</span>
      {open && at ? (
        <span
          role="menu"
          style={{ position: 'fixed', left: at.left, top: at.top, zIndex: Z.menu, width: width }}
          onClick={() => setOpen(false)}
        >
          <Panel width={width}>
            <MenuItems items={items} onClose={() => setOpen(false)} />
          </Panel>
        </span>
      ) : null}
    </span>
  );
}

/* A dialog opened from inside a window still belongs to the desktop: its scrim
   should cover the whole desk, and the app's !important dialog rules size
   dialogs against the viewport. So screens render theirs into the desk's own
   modal layer rather than into their window's clipped content box. */
function DeskModal(node, open) {
  const host = typeof document !== 'undefined' && document.getElementById('iv-desk-modals');
  if (!host) return node;
  return ReactDOM.createPortal(
    React.createElement('div', { style: { position: 'absolute', inset: 0, zIndex: Z.modal, pointerEvents: open ? 'auto' : 'none' } }, node),
    host
  );
}

/* Filled in place: five other files capture window.IVC at evaluation time,
   and with separate files this one may well evaluate after them. */
Object.assign(window.IVC, {
  FOLDER_COLOURS, FOLDER_ALIAS, folderOf, folderHex, randomFolder, paletteTint,
  DeskModal, Wordmark, About, APP_VERSION, APP_COPYRIGHT, TimerPanel, useLongPress, ContextMenu, Panel, MenuItems, BarMenu, AnalogClock, LiveClock, deskZone, zonedParts, MiniCalendar, WindowFrame2, WindowTabs, Crumbs, DesktopWidget2, DesktopIcon2, Dock2, MissionControl, Spotlight, AppDrawer, NotificationCentre, Shortcuts, DeskNote, TimerFace, Z, TimerSheet, timerSheetDraft, sheetMinutes, sheetIntent, canTrackTime, NoHourlyProject, PickerField, StatePicker, DateField, CURRENCIES, currencyOptions, coarse,
});
})();
