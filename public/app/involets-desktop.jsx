/* Involets — The window manager and the desk itself — window.IVS.Desktop.

   Split out of the single 1,092 KB involets-app.113.jsx on 18 September 2026.
   Each of these files is one of that file’s own IIFEs, unchanged: they never
   shared a lexical scope, only window globals, which is what made the split
   safe.

   The guards below are the one addition. Every namespace these files share is
   pre-created, and each defining file fills its own IN PLACE rather than
   assigning a fresh object — so a module that captures `window.IVC` at
   evaluation time holds the same object the chrome file fills a moment later,
   and the order the seventeen fetches settle in cannot matter. Replacing one
   of these with `window.IVC = {…}` reintroduces the race. */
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


/* ===== desktop.jsx =====
   The window manager. Geometry is derived from the desktop furniture (see the
   constants below), never hand-picked, and every window's size now lives in
   the manager's state so it can be dragged, resized and reset.

   Touch parity: everything that a mouse reaches by right-clicking is also
   reachable by touch and hold, by a visible "⋯" button on the object, and from
   the menu bar — so the same desktop works on an iPad. */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const { Wallpaper, Duration, Money, Button, IconButton, TimerButton, Icon, Logo, Avatar, Modal, ConfirmDialog, Input, MoneyInput, Textarea, Radio, Combobox, StatusIndicator, Toast, Card, Field, SegmentedControl, Alert, EmptyState } = DS;
const C = window.IVC;
const S = window.IVS;
const D = window.IVDELIGHT;

const APPS = {
  dashboard: { solo: true, label: 'Overview', icon: 'layout-dashboard', tint: 'lavender', w: 980, h: 620 },
  time: { solo: true, label: 'Timesheet', icon: 'clock', tint: 'sky', w: 940, h: 600 },
  projects: { solo: true, label: 'Projects', icon: 'folder', tint: 'butter', w: 960, h: 600 },
  clients: { solo: true, label: 'Clients', icon: 'building-2', tint: 'peach', w: 940, h: 580 },
  invoices: { solo: true, label: 'Invoices', icon: 'file-text', tint: 'sage', w: 980, h: 620 },
  reports: { solo: true, label: 'Reports', icon: 'chart-no-axes-column', tint: 'cream', w: 940, h: 600 },
  settings: { solo: true, label: 'Settings', icon: 'settings', tint: 'cream', w: 900, h: 580 },
  /* Full-screen rather than windowed: a gallery you arrange from and close,
     so it never takes a window of its own. */
  widgets: { solo: true, fullscreen: true, label: 'Widgets', icon: 'layout-dashboard', tint: 'sage', w: 0, h: 0 },
  brand: { solo: true, label: 'Brand', icon: 'palette', tint: 'peach', w: 1040, h: 660 },
  trash: { solo: true, label: 'Trash', icon: 'trash-2', tint: 'cream', w: 880, h: 600 },
  appstore: { solo: true, label: 'App Store', icon: 'store', tint: 'sky', w: 1020, h: 700 },
  /* Support and the two legal documents are part of the product, not a link
     off it: signed in, they open as ordinary windows and cannot be
     uninstalled. Signed out, the same documents are public pages at their own
     URLs. They stay out of DOCK_ALL because a permanent fixture is not
     something to pin, unpin or remove. */
  /* Support is a conversation with Involets, so it is an app on the desk like
     any other — pinnable, in the drawer, and carrying the thread. The two
     legal documents stay out of DOCK_ALL: a permanent fixture is not
     something to pin, unpin or remove. */
  support: { solo: true, label: 'Support', icon: 'life-buoy', tint: 'sage', w: 880, h: 680 },
  privacy: { solo: true, label: 'Privacy policy', icon: 'shield', tint: 'sky', w: 800, h: 660 },
  terms: { solo: true, label: 'Terms of service', icon: 'scale', tint: 'cream', w: 800, h: 660 },

  projectDetail: { icon: 'folder', tint: 'sky', label: 'Project', w: 940, h: 620, title: (r) => (r ? r.name : 'Project') },
  clientDetail: { icon: 'building-2', tint: 'peach', label: 'Client', w: 940, h: 600, title: (r) => (r ? r.name : 'Client') },
  createInvoice: { icon: 'file-plus', tint: 'butter', label: 'New invoice', w: 1000, h: 660, title: (r) => (r ? 'New invoice for ' + r.name : 'New invoice') },
  /* wide and tall enough for the sheet at Fit scale plus the 300px rail */
  invoicePreview: { icon: 'receipt-text', tint: 'cream', label: 'Invoice', w: 1180, h: 780, title: (r) => (r ? r.id : 'Invoice') },
};

const DOC_APPS = ['support', 'privacy', 'terms'];

/* The documents live in their own file, because the public pages at
   /privacy, /terms and /support render exactly the same components. It
   arrives as a separate script, so the window waits for it rather than
   assuming it is already there. */
function DocWindow({ kind, onOpen }) {
  const [, bump] = React.useState(0);
  React.useEffect(() => {
    if (window.IVPAGES) return undefined;
    const t = setInterval(() => { if (window.IVPAGES) { clearInterval(t); bump((n) => n + 1); } }, 120);
    return () => clearInterval(t);
  }, []);
  const P = window.IVPAGES;
  if (!P) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
        Opening…
      </div>
    );
  }
  const View = kind === 'privacy' ? P.Privacy : kind === 'terms' ? P.Terms : P.Support;
  return <View embedded onOpen={onOpen} />;
}

const ALIAS = { 'create-invoice': 'createInvoice', 'project-detail': 'projectDetail', 'client-detail': 'clientDetail', 'invoice-preview': 'invoicePreview' };

function titleFor(app, record) {
  const meta = APPS[app];
  if (!meta) return 'Involets';
  return meta.title ? meta.title(record) : meta.label;
}

/* Furniture geometry — everything else is derived from these. */
const GRID = 8;
const WIDGETS = { x: 24, width: 226, gutter: 24, top: 24 };
const SPAWN_X = WIDGETS.x + WIDGETS.width + WIDGETS.gutter;
const PINNED = { width: 84, right: 18, gutter: 24 };
const PINNED_RESERVE = PINNED.width + PINNED.right + PINNED.gutter;
const CONTENT_FLOOR = window.MIN.invoiceRowCompact + 72 + 2;
/* Above this a window manager is usable; at or below it a phone shell is.
   560 rather than 768, because a 700px tablet window still drags and stacks
   comfortably — it is the one-hand reach that fails, not the width. */
const PHONE_MAX = 560;

const MIN_DESKTOP = SPAWN_X + CONTENT_FLOOR + PINNED_RESERVE;
const DOCK = { bottom: 12, height: 70 };
const DOCK_RESERVE = DOCK.bottom + DOCK.height;
const WIDGET_H = [330, 221, 137];
const WIDGET_GAP = 30;
const WIDGET_SLOTS = WIDGET_H.reduce((acc, h, i) => acc.concat([i ? acc[i - 1] + WIDGET_H[i - 1] + WIDGET_GAP : 24]), []);
const BAR_H = 38;
/* How far a window sits from the menu bar above and the dock below. */
const WINDOW_INSET = 15;

/* A desk in a room takes the colour of the light in it. Four moods, chosen by
   the hour, laid over the wallpaper at 7–13% — enough that a late session feels
   different from a morning one, never enough to touch legibility. The window
   surfaces are untouched: this is the light in the room, not a theme. */
const DAY_MOODS = [
  { id: 'night', from: 22, wash: 'radial-gradient(120% 90% at 50% 110%, rgba(60,66,120,.30) 0%, rgba(20,22,40,.18) 60%, rgba(0,0,0,0) 100%)', a: 0.13, note: 'Late' },
  { id: 'dawn', from: 5, wash: 'radial-gradient(120% 80% at 12% 0%, rgba(240,178,140,.34) 0%, rgba(240,200,170,.12) 55%, rgba(0,0,0,0) 100%)', a: 0.10, note: 'Early' },
  { id: 'day', from: 10, wash: 'radial-gradient(120% 80% at 30% 0%, rgba(255,252,244,.5) 0%, rgba(255,250,238,.1) 60%, rgba(0,0,0,0) 100%)', a: 0.07, note: 'Midday' },
  { id: 'dusk', from: 17, wash: 'radial-gradient(130% 90% at 82% 8%, rgba(232,150,96,.30) 0%, rgba(214,140,120,.12) 58%, rgba(0,0,0,0) 100%)', a: 0.12, note: 'Evening' },
];
function moodFor(hour) {
  if (hour >= 22 || hour < 5) return DAY_MOODS[0];
  if (hour < 10) return DAY_MOODS[1];
  if (hour < 17) return DAY_MOODS[2];
  return DAY_MOODS[3];
}
/* Desktop icons live on their own lattice — free to drag, but they land on it. */
const lattice = (v, step) => Math.max(8, Math.round((v - 8) / step) * step + 8);

/* an icon ground built from a project's own folder colour */
function folderGround(tint) {
  const hex = tint && window.IVC && window.IVC.folderHex ? window.IVC.folderHex(tint) : null;
  if (!hex) return null;
  const n = parseInt(hex.slice(1), 16);
  const dim = (v) => Math.max(0, Math.round(v * 0.9)).toString(16).padStart(2, '0');
  return [hex, '#' + dim((n >> 16) & 255) + dim((n >> 8) & 255) + dim(n & 255)];
}

/* The list itself is in involets-chrome.jsx now -- the phone can make a
   project too, and does not load this file. Read at CALL time, never at
   module scope: seventeen files load in parallel and IVC is filled by one of
   them a moment after this one evaluates. */
const folders = () => (window.IVC && window.IVC.FOLDER_COLOURS) || [];
const folderHex = (id) => (window.IVC && window.IVC.folderHex ? window.IVC.folderHex(id) : '#B0E1F5');
const randomFolder = () => (window.IVC && window.IVC.randomFolder ? window.IVC.randomFolder() : 'sky');

/* The wallpapers are photographs, in app/wallpapers. Involets Bliss is the
   default (its id is still the file's name, which saved desks carry); the
   other four came in October 2026 as 6K WebP and are served as they came on
   a desktop, with a 4K WebP cut for tablets and phones. Adding another is
   its cuts there, a line here, and its line in app.html's power-on script
   (PAPERS). `ground` is the colour behind the photo while it loads, taken
   from the photo itself; `edges` are the colours Safari paints its bars
   with on a phone (see .iv-edge in app.html), measured from the 4K cut at
   390x844. A new desk, or one saved with a wallpaper that is no longer
   offered (Meadow, Hills and Blue hills went in October 2026), gets the
   default. */
const wallCuts = (id) => ({ desk: 'app/wallpapers/' + id + '-6k.webp', small: 'app/wallpapers/' + id + '-4k.webp', thumb: 'app/wallpapers/' + id + '-thumb.jpg' });
const WALLPAPERS = [
  { id: 'bliss-mls-1', label: 'Involets Bliss', src: 'app/wallpapers/bliss-mls-1-6k.jpg', ground: 'linear-gradient(180deg, #4DB2EF 0%, #8FD0F5 70%, #5FAE33 100%)', isDefault: true,
    cuts: { desk: 'app/wallpapers/bliss-mls-1-6k.jpg', small: 'app/wallpapers/bliss-mls-1-4k.jpg', thumb: 'app/wallpapers/bliss-mls-1-thumb.jpg' }, avif: true, edges: { top: '#50BCF6', foot: '#73A539' } },
  { id: 'dreamy-hills', label: 'Dreamy hills', src: wallCuts('dreamy-hills').desk, cuts: wallCuts('dreamy-hills'), ground: 'linear-gradient(180deg, #43BBFD 0%, #64BCB4 70%, #2A9C95 100%)', edges: { top: '#3AB9FE', foot: '#1588BF' } },
  { id: 'misty-mountains', label: 'Misty mountains', src: wallCuts('misty-mountains').desk, cuts: wallCuts('misty-mountains'), ground: 'linear-gradient(180deg, #4CB5FE 0%, #99D1EF 70%, #ADD5F8 100%)', edges: { top: '#49B3FE', foot: '#CAE1F7' } },
  { id: 'serene-hills', label: 'Serene hills', src: wallCuts('serene-hills').desk, cuts: wallCuts('serene-hills'), ground: 'linear-gradient(180deg, #36AFFD 0%, #88BE64 70%, #599210 100%)', edges: { top: '#37AEFD', foot: '#5F9613' } },
  { id: 'sunny-hills', label: 'Sunny hills', src: wallCuts('sunny-hills').desk, cuts: wallCuts('sunny-hills'), ground: 'linear-gradient(180deg, #26A8FE 0%, #619E3C 70%, #75A411 100%)', edges: { top: '#27A7FE', foot: '#82AF11' } },
];
const DEFAULT_WALL = WALLPAPERS.filter((w) => w.isDefault)[0] || WALLPAPERS[0];

/* The photo is anchored to the foot of the desk so the hills stay in view at
   any window shape. The same layers render the desktop and the chooser's
   thumbnails, so a preview cannot drift. */
/* A wallpaper with `cuts` comes in sizes made from its original: 6K (about 6144px)
   for a desktop, 4K for a tablet or phone, and a small one for a preview
   (the chooser's tiles, the console). Whether this is a desktop is a fact
   about the screen, read once. */
const WALL_DESKTOP = (function () {
  try { return window.matchMedia('(pointer: fine)').matches && Math.min(window.screen.width, window.screen.height) >= 768; } catch (e) { return true; }
}());
function wallSrc(w, thumb) {
  if (!w.cuts) return w.src;
  if (thumb) return w.cuts.thumb;
  return WALL_DESKTOP ? w.cuts.desk : w.cuts.small;
}

/* The 6K and 4K cuts also come as AVIF (a third of the bytes, the same
   picture), offered with the JPEG beside it where the browser understands
   image-set's type(); elsewhere the JPEG alone. Read once. */
const IMAGE_SET_TYPES = (function () {
  try { return !!(window.CSS && CSS.supports('background-image', 'image-set(url("a.avif") type("image/avif"))')); } catch (e) { return false; }
}());
function wallImage(w, thumb) {
  const src = wallSrc(w, thumb);
  if (!w.avif || thumb || !IMAGE_SET_TYPES || !/\.jpg$/.test(src)) return 'url("' + src + '")';
  return 'image-set(url("' + src.replace(/\.jpg$/, '.avif') + '") type("image/avif"), url("' + src + '") type("image/jpeg"))';
}

function WallLayers({ w, thumb }) {
  const layer = { position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none' };
  return (
    <React.Fragment>
      <span aria-hidden="true" data-part="wall-layer" style={{ ...layer, background: w.ground || 'var(--bg-page-deep)' }} />
      <span aria-hidden="true" data-part="wall-layer" style={{ ...layer, background: wallImage(w, thumb) + ' center bottom / cover no-repeat' }} />
    </React.Fragment>
  );
}

/* "Now", for a desk that has to be two things.
 *
 * This was a constant — 7 September 2026, 14:20 — and everything dated on the
 * desk hangs off it: the menu bar, the clock face, the calendar's today, the
 * greeting, and which day an entry counts towards. Frozen is right for a
 * design that must look identical in every screenshot, and wrong for somebody
 * tracking time on a Tuesday in another timezone: the clock read 2:20 PM, the
 * calendar highlighted a day in September 2026, and the dropdown quoted a
 * "today" total belonging to the sample.
 *
 * So it stays frozen where there is no backend — off disk, in the design host
 * — and is the reader's own clock everywhere else. Called rather than read,
 * because "now" that was captured when a module evaluated is just a slower
 * kind of frozen. */
const FROZEN_DATE = new Date(2026, 8, 7, 14, 20, 0);
const baseDate = () => ((window.IVDB && window.IVDB.online) ? new Date() : FROZEN_DATE);

/* Every app that can live on the dock, in drawer order. The dock holds a
   subset; the drawer is the full set, so pinning is a membership question and
   nothing can become unreachable. */
/* One line each, for the drawer's list view — a grid of tiles does not need
   them, a list of rows looks bare without them. */
const PAY_SEED = [
  { id: 'pay-bank', type: 'bank', default: true, bank: 'Berliner Sparkasse', holder: 'Mira Alvarez', iban: 'DE89 3704 0044 0532 0130 00', swift: 'BELADEBE', extra: 'Please use the invoice number as the payment reference.' },
  { id: 'pay-wise', type: 'wise', link: 'wise.com/pay/mira-alvarez' },
];

const CORE_LINES = {
  "admin": "Staff console",
  "dashboard": "The day at a glance",
  "trash": "Put back what you deleted",
  "time": "Track and edit your hours",
  "projects": "Folders, rates and billing",
  "clients": "Everyone you invoice",
  "invoices": "Drafts, sent, paid",
  "reports": "Where the money came from",
  "settings": "Your business and this desk",
  "brand": "Logo, colors and type",
  "wallpaper": "The picture behind your desk",
  "appstore": "Add more to the desk",
  "widgets": "Choose what sits on your desk",
  "support": "Write to us and read our replies"
};

/* Apps that belong to Involets rather than to the freelancer. The staff
   console used to be the only one; it now lives at its own URL, off the
   desktop entirely, so nothing here belongs to the desk any more. */
const STAFF_ONLY = [];

const DOCK_ALL = ['dashboard', 'time', 'projects', 'clients', 'invoices', 'reports', 'appstore', 'widgets', 'settings', 'brand', 'support'];
const PHONE_TABS = ['dashboard', 'time', 'projects', 'invoices'];

/* THE SIX, IN THE ORDER YOU WORK THROUGH THEM.
 *
 * Overview to see where you are, Clients and Projects to say who and what,
 * Timesheet to put the hours somewhere, Invoices to ask for the money,
 * Reports to see what came of it. One sequence, used twice: these are the
 * tabs in the strip and the tiles in the dock, in this order, and they are
 * the same six so they should not be two lists that can drift. */
const CORE = ['dashboard', 'clients', 'projects', 'time', 'invoices', 'reports'];
/* WHERE A RECORD LIVES. A project opens inside Projects, an invoice inside
   Invoices — the strip is the six and only the six, so drilling in never adds
   a tab and never renames one. The tab keeps its name and its icon while it
   shows the record, and Back walks out of it, which is what the per-tab
   history already modelled. */
const HOME = {
  projectDetail: 'projects', clientDetail: 'clients',
  invoicePreview: 'invoices', createInvoice: 'invoices',
};
const homeOf = (app) => HOME[app] || (CORE.indexOf(app) !== -1 ? app : null);
/* Bumped when the six are given a new order, which is the only thing that
   lets an existing dock be rearranged ONCE without the desk overruling every
   arrangement made since. */
const DOCK_ORDER = 1;
const DOCK_DEFAULT = CORE.concat(['appstore']);

/* The six the product IS. They are always in the dock and the menu does not
   offer to take them out: "Remove from dock" was drawn for them and then
   refused — it only ever disabled itself once the dock was down to its last
   tile — so it read as something you could do and then did nothing. The App
   Store is deliberately not here; it is the one default you may put away. */
const DOCK_FIXED = CORE;

/* An installed app becomes a first-class window: same frame, same history,
   same dock behaviour. Registering them in APPS at load is what makes that
   true without a single special case in the window manager. */
const registerAddon = (a) => {
  /* minW/minH are OPTIONAL and usually absent: a window stops at 460×300
     unless its listing says it is happy to go smaller. */
  APPS['addon:' + a.id] = { solo: true, label: a.name, icon: a.icon, tint: a.tint, w: a.w, h: a.h, minW: a.minW, minH: a.minH, addon: a.id, art: a.art || a.id };
};
const syncAddons = () => ((window.IVADD && window.IVADD.CATALOG) || []).forEach(registerAddon);
/* Best effort, and only that: this file can evaluate before the catalog's own
   files have, in which case there is nothing here yet to register. The sweep
   that counts runs once the desk has armed — see Desktop below. */
syncAddons();
/* A listing published or duplicated while the desk is running is a window the
   manager has never heard of, so the registry follows the catalog rather than
   being read once at load. */
const watchCatalog = () => {
  if (!window.IVMETA) { setTimeout(watchCatalog, 60); return; }
  window.IVMETA.subscribe(syncAddons);
};
watchCatalog();
const UPDATE_MESSAGES = [
  'Fetching the new version…',
  'Checking what changed…',
  'Swapping it in…',
  'Almost ready…',
];

const INSTALL_MESSAGES = [
  'Preparing files…',
  'Setting things up…',
  'Making some space on your desk…',
  'Adding to your workspace…',
  'Almost ready…',
];

const BRAND_DEFAULT = { mode: 'default', logo: 'none', logoName: '', primary: '#4F5CB2', accent: '#3B6E96', background: '#FAF7F1', heading: 'Recoleta', body: 'Public Sans' };

/* Google Fonts, fetched once per family, so a custom brand's type is real
   wherever it is applied — not only inside the Brand window. */
function loadFont(family) {
  if (!family || family === 'Recoleta' || family === 'Public Sans') return;
  const id = 'gf-' + family.replace(/\s+/g, '-').toLowerCase();
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = 'https://fonts.googleapis.com/css2?family=' + family.replace(/\s+/g, '+') + ':wght@400;500;600;700&display=swap';
  document.head.appendChild(link);
}

/* ---------- what the desktop remembers between visits ---------- */
/* v2: the widget slots changed, so a v1 session would restore the old, cramped
   column. Bumping the key retires it rather than migrating three numbers. */
const STORE = 'involet.desktop.v7';
function readSaved() {
  try { const raw = window.localStorage.getItem(STORE); return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
}
/* Whether this browser's picture has been carried up to the account yet,
   per address, so two accounts in one browser are each carried once. After
   that the account's picture is the one the desk opens with. */
/* v2 since the uploaded photo moved too: a browser already carried under v1
   sent its drawn picture and not its photo, and opening from the account's
   (empty) photo would have taken the face off that desk. */
const AVATAR_MOVED = 'involet.avatar.moved.v2';
function avatarKey() { return String((window.IV_SESSION && window.IV_SESSION.email) || '').toLowerCase(); }
function readAvatarMoved() {
  try { return !!(JSON.parse(window.localStorage.getItem(AVATAR_MOVED) || '{}')[avatarKey()]); } catch (e) { return false; }
}
/* An uploaded photo, made small enough to live on the account: a 256px
   square, centre-cropped, as JPEG. The original can be megabytes and the
   profile holds 200 KB at most (profiles_avatar_photo_shape). Null when the
   image cannot be read, so a failure is never written as "no photo". */
function shrinkPhoto(url) {
  return new Promise((resolve) => {
    if (!url) { resolve(''); return; }
    const img = new Image();
    img.onload = () => {
      try {
        const S = 256;
        const c = document.createElement('canvas');
        c.width = S; c.height = S;
        const side = Math.min(img.naturalWidth, img.naturalHeight);
        const sx = (img.naturalWidth - side) / 2, sy = (img.naturalHeight - side) / 2;
        const g = c.getContext('2d');
        g.fillStyle = '#FFFFFF';
        g.fillRect(0, 0, S, S);
        g.drawImage(img, sx, sy, side, side, 0, 0, S, S);
        resolve(c.toDataURL('image/jpeg', 0.85));
      } catch (e) { resolve(null); }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}
function markAvatarMoved() {
  try {
    const all = JSON.parse(window.localStorage.getItem(AVATAR_MOVED) || '{}');
    if (all[avatarKey()]) return;
    all[avatarKey()] = true;
    window.localStorage.setItem(AVATAR_MOVED, JSON.stringify(all));
  } catch (e) { /* storage refused: the carry is simply tried again */ }
}
/* ---------- which apps share a window ----------

   Timesheet, Projects, Clients and Invoices are the four you move between all
   day, and each of them used to take a window — then a project detail took a
   fifth and an invoice a sixth, and the desk was a pile. They are tabs in one
   window now. A detail view is NOT a new tab by default: it is a navigation
   inside the tab that opened it, which is what the per-window history already
   modelled, so back still walks Projects -> a project -> an invoice.

   Overview and Reports joined them. The note here used to argue the opposite —
   that they are places you visit and leave rather than records you hold side
   by side — and that reasoning was sound about Reports and wrong about how
   the desk is actually used: Overview is the first thing open and the thing
   you come back to between every other, which is the definition of a tab
   rather than a window you dismiss.

   Settings, the App Store and the add-ons still keep their own windows. They
   are the ones you genuinely finish with, and folding everything in would
   make the strip a second dock. */
const TABBED = {
  dashboard: 1, time: 1, projects: 1, clients: 1, invoices: 1, reports: 1,
  projectDetail: 1, clientDetail: 1, invoicePreview: 1, createInvoice: 1,
};
/* One shared window, with a key that never moves. A window whose key changed
   as you navigated — which is what every other window here does — would pull
   the strip out from under itself on the first click. */
const WORKSPACE = 'workspace';
/* Which tab a record belongs in: the same invoice opened twice raises the tab
   already showing it rather than stacking a second copy. */
function tabKeyOf(app, record) {
  return app + ':' + ((record && (record.id || record.name)) || 'new');
}

function refFor(app, record) {
  if (!record) return null;
  if (app === 'clientDetail') return { kind: 'client', id: record.id };
  if (app === 'invoicePreview') return { kind: 'invoice', id: record.id };
  return { kind: 'project', id: record.id };
}
function recordFrom(ref, clients) {
  const IV = window.IV;
  if (!ref) return undefined;
  if (ref.kind === 'client') return (clients || IV.clients).filter((c) => c.id === ref.id)[0];
  if (ref.kind === 'invoice') return IV.invoices.filter((i) => i.id === ref.id)[0];
  return IV.projectById(ref.id) || undefined;
}

/* ---------- wallpaper chooser, as a window with real previews ---------- */
/* Involets' own wallpapers only. A photo upload meant carrying a
   multi-megabyte data URL in the session on every save. The wallpaper never
   changes the app's colours: those are the brand palette (app/skin.css). */
function WallpaperScreen({ current, onPick, embedded }) {

  return (
    <React.Fragment>
      {embedded ? null : <S.ScreenHeader flows title="Wallpaper" />}
      <S.Scroll width={860}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(228px,1fr))', gap: 18 }}>
          {WALLPAPERS.map((w) => {
            const on = w.id === current;
            return (
              <button
                key={w.id}
                type="button"
                onClick={() => onPick(w.id)}
                style={{
                  display: 'block', width: '100%', padding: 10, textAlign: 'left',
                  background: 'var(--surface-card)',
                  border: '1px solid ' + (on ? 'var(--border-strong)' : 'var(--border-hairline)'),
                  borderRadius: 'var(--radius-card)',
                  boxShadow: on ? 'var(--highlight-soft), var(--shadow-md)' : 'var(--highlight-soft), var(--shadow-sm)',
                  cursor: 'pointer', transition: 'var(--t-tactile)',
                }}
              >
                <span style={{ display: 'block', position: 'relative', height: 128, borderRadius: 'var(--radius-md)', overflow: 'hidden', background: 'var(--bg-page-deep)', outline: '1px solid rgb(var(--shadow-ink) / .1)', outlineOffset: -1 }}>
                  <WallLayers w={w} thumb />
                  <span style={{ position: 'absolute', left: 10, top: 10, width: 52, height: 34, borderRadius: 6, background: 'var(--surface-glass-strong)', border: '1px solid var(--border-glass)', zIndex: 1 }} />
                  <span style={{ position: 'absolute', left: 72, top: 16, right: 12, bottom: 26, borderRadius: 7, background: 'var(--surface-paper)', border: '1px solid var(--border-hairline)', boxShadow: 'var(--shadow-xs)', zIndex: 1 }} />
                  <span style={{ position: 'absolute', left: '50%', bottom: 8, marginLeft: -34, width: 68, height: 14, borderRadius: 999, background: 'var(--surface-glass-strong)', border: '1px solid var(--border-glass)', zIndex: 1 }} />
                </span>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 4px 2px' }}>
                  <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{w.label}</span>
                  {w.isDefault ? <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>Default</span> : null}
                  {on ? <Icon name="check" size={16} color="var(--accent)" /> : null}
                </span>
              </button>
            );
          })}
        </div>
      </S.Scroll>
    </React.Fragment>
  );
}

function spawnAt(n, deskW) {
  const step = n % 6;
  const wanted = SPAWN_X + step * 30;
  const limit = deskW ? deskW - CONTENT_FLOOR - 16 : wanted;
  return { x: Math.max(SPAWN_X, Math.min(wanted, limit)), y: WINDOW_INSET };
}

/* Apps that ship WITH Involets rather than being fetched from the store, and
   the sharper question of which of those may be sent away again.

   `preinstalled` is on the desk from the first sitting and can be uninstalled
   like anything else. `bundled` is part of the product: it arrives the same
   way and has no uninstall anywhere. Every surface — the desk, the drawer,
   the store — asks the catalog, so there is one answer rather than a list
   here that would drift away from it. */
const shippedIds = () => ((window.IVADD && window.IVADD.CATALOG) || []).filter((a) => a.bundled || a.preinstalled).map((a) => a.id);
const isBundled = (id) => {
  const a = window.IVADD && window.IVADD.byId(id);
  return !!(a && a.bundled);
};

/* The desk cannot draw without these, and they arrive as separate files. */
const NEEDS = [
  ['IVC', 'WindowFrame2'], ['IVS', 'DashboardScreen'], ['IVICONS', 'AppIcon'],
  ['IVAV', 'pick'], ['IVBOOT', 'useBootStage'],
  ['IVDELIGHT', 'PlayfulEmpty'], ['IVWIDGETS', 'WidgetManager'], ['IVPAY', 'titleOf'],
  ['IVADD', 'byId'], ['IVSTORE', 'AppStoreScreen'], ['IVGAMES', 'CATALOG'],
  /* The store: the first render hands it the deleted-project list. */
  ['IV', 'setDeletedProjects'],
];
/* IVADD2 is an ARRAY assigned wholesale, so it cannot be checked by naming a
   member the way the rest are: an empty one would read as "not here yet" and
   the desk would wait for ever. Array.isArray answers the question actually
   being asked — has that file run? */
const ready = () => NEEDS.every(([ns, member]) => window[ns] && window[ns][member])
  && Array.isArray(window.IVADD2);

function Waiting() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', minHeight: 320, background: 'var(--bg-page)' }}>
      <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
        Waking up your workspace…
      </span>
    </div>
  );
}

/* ---------- a recurring project's schedule, in the project sheet ----------
   How much, how often, from when, until when, the terms, and the words on
   the line. Every invoice is a DRAFT dated the first day of its period, and
   the sheet says so, because nothing here ever reaches a client by itself. */
const recAmount = (d) => Number(String(d.amount || '').replace(/[^0-9.]/g, '')) || 0;
function recurringReady(d) {
  if (!(recAmount(d) > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(d.start || '')) return false;
  if (d.every === 'days' && !(parseInt(d.days, 10) >= 1)) return false;
  if (d.ends === 'after' && !(parseInt(d.endAfter, 10) >= 1)) return false;
  if (d.ends === 'on' && !(/^\d{4}-\d{2}-\d{2}$/.test(d.endOn || '') && d.endOn >= d.start)) return false;
  return true;
}
const REC_TERMS = [['', null], ['On receipt', 0], ['7 days', 7], ['14 days', 14], ['30 days', 30], ['60 days', 60]];
function RecurringFields({ draft, setDraft }) {
  const DS = window.DaylineDesignSystem_8d2489;
  const C = window.IVC;
  const IV = window.IV;
  const set = (o) => setDraft(Object.assign({}, draft, o));
  const fallback = (IV.business && IV.business.paymentTerms) || '14 days';
  const termsLabel = (t) => (t === '' ? 'Your default (' + fallback.toLowerCase() + ')' : (REC_TERMS.filter((x) => String(x[1]) === String(t))[0] || ['14 days'])[0]);
  const termsOptions = REC_TERMS.map((x) => (x[0] === '' ? termsLabel('') : x[0]));
  const EVERY = { week: 'Weekly', month: 'Monthly', days: 'Every few days' };
  const ENDS = { never: 'Never', after: 'After a number', on: 'On a date' };
  const lab = { display: 'block', marginBottom: 8, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' };
  const ready = recurringReady(draft);
  const when = draft.start && IV.shortDate ? IV.shortDate(draft.start) : draft.start;
  return (
    <div data-recurring-fields="" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <DS.MoneyInput id="np-amount" label="Amount per invoice" value={draft.amount} onChange={(e) => set({ amount: e.target.value })} placeholder="500.00" hint="Before tax. Your tax rate from Settings is added on each invoice." />
      <div>
        <span style={lab}>Repeats</span>
        <DS.SegmentedControl size="sm" value={EVERY[draft.every]} options={[EVERY.week, EVERY.month, EVERY.days]}
          onChange={(v) => set({ every: v === EVERY.week ? 'week' : v === EVERY.days ? 'days' : 'month' })} />
        {draft.every === 'days' ? (
          <div style={{ marginTop: 12, maxWidth: 200 }}>
            <DS.Input id="np-days" label="Every how many days" value={draft.days} onChange={(e) => set({ days: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
          </div>
        ) : null}
      </div>
      <C.DateField id="np-start" label="First invoice" value={draft.start} onChange={(v) => set({ start: v })}
        hint={draft.every === 'month' ? 'Then the same day each month, or the last day of a shorter month.' : 'Each invoice is dated the first day of its period.'} />
      <div>
        <span style={lab}>Ends</span>
        <DS.SegmentedControl size="sm" value={ENDS[draft.ends]} options={[ENDS.never, ENDS.after, ENDS.on]}
          onChange={(v) => set({ ends: v === ENDS.after ? 'after' : v === ENDS.on ? 'on' : 'never' })} />
        {draft.ends === 'after' ? (
          <div style={{ marginTop: 12, maxWidth: 200 }}>
            <DS.Input id="np-count" label="Number of invoices" value={draft.endAfter} onChange={(e) => set({ endAfter: e.target.value.replace(/\D/g, '').slice(0, 3) })} />
          </div>
        ) : null}
        {draft.ends === 'on' ? (
          <div style={{ marginTop: 12 }}>
            <C.DateField id="np-end" label="Last invoice on or before" value={draft.endOn} onChange={(v) => set({ endOn: v })} />
          </div>
        ) : null}
      </div>
      <C.StatePicker id="np-terms" label="Payment terms" options={termsOptions} value={termsLabel(draft.terms)}
        onChange={(v) => { const x = typeof v === 'string' ? v : (v && v.target ? v.target.value : v); const hit = REC_TERMS.filter((t) => t[0] === x)[0]; set({ terms: hit && hit[1] !== null ? String(hit[1]) : '' }); }} />
      <DS.Input id="np-line" label="Invoice line" value={draft.line} onChange={(e) => set({ line: e.target.value })}
        hint="{month} becomes October 2026, {period} becomes 1 Oct – 31 Oct 2026, and {project} is the project's name." />
      <p style={{ margin: 0, padding: '10px 12px', borderRadius: 'var(--radius-md)', background: 'var(--accent-surface)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.5, color: 'var(--text-body)', textWrap: 'pretty' }}>
        {ready
          ? ((draft.start < (IV.isoForDay ? IV.isoForDay('today') : draft.start)
              ? 'We draft the invoice for the current period when you save, and offer the earlier periods on the project page. After that, '
              : 'The first draft is dated ' + when + ', then ') + (draft.every === 'week' ? 'every week' : draft.every === 'days' ? 'every ' + (parseInt(draft.days, 10) || 30) + ' days' : 'every month') + '. Each one waits in Invoices as a draft for you to review and send. Recurring projects do not track time.')
          : 'Give it an amount and a first date. Each invoice it makes waits in Invoices as a draft for you to review and send.'}
      </p>
    </div>
  );
}

function Desktop(props) {
  /* Seventeen files load in parallel, so the desk may render before the ones
     it calls into during its own first render have finished evaluating. It
     waits rather than reaching into a half-filled namespace. */
  const [armed, setArmed] = React.useState(ready);
  React.useEffect(() => {
    if (armed) return undefined;
    const t = setInterval(() => { if (ready()) { clearInterval(t); setArmed(true); } }, 40);
    return () => clearInterval(t);
  }, [armed]);
  /* All three waves are in by the time this runs, so this is the registration
     that counts — during render rather than in an effect, because Desk reads
     APPS while it renders. Idempotent: registerAddon writes the same entries
     over the same keys. */
  React.useMemo(() => { if (armed) syncAddons(); }, [armed]);
  if (!armed) return <Waiting />;
  return <Desk {...props} />;
}

function Desk(props) {
  const IV = window.IV;
  /* A brand-new desk: no projects, no time, no clients, no invoices — and
     nothing remembered from a previous sitting either, since a new user has no
     previous sitting. The swap happens before anything below reads IV, and
     nothing this session touches is written back to storage, so a real desk
     survives being looked at this way. */
  const blank = !!(props && props.fresh);
  /* The desk seeds itself from the sample whenever nothing is saved: a timer
     reading 2:17 against project 'wr', desktop folders for Website Rewrite and
     Northgate Clinic, and Mira Alvarez's bank details in payMethods — which
     then get SAVED, so a real invoice carries somebody else's IBAN.
     `blank` was always the flag for "no sample, please"; it just never knew
     about a server. With one, the account is the truth and there is no sample
     to fall back to. */
  const noSample = blank || !!(window.IVDB && window.IVDB.online);
  React.useMemo(() => {
    if (IV.setData) IV.setData(blank ? 'empty' : 'seed');
    /* Whoever just signed up, written onto the business. The rule moved into
       the store when the phone gained a sign-in and needed the same one --
       IV.adoptAccount in involets-store.jsx, which is also where the comment
       explaining it now lives. */
    if (IV.adoptAccount) IV.adoptAccount(blank);
    return blank;
  }, [blank]);
  /* ?app=time, and the three shortcuts in manifest.webmanifest — /?app=time,
     /?app=invoices, /?app=projects — which have named this parameter since
     the PWA shipped with nothing on the desk reading it. The extension's Open
     Timesheet asks for it too.

     Read ONCE, here, and spent on the way: left in the address bar it would
     reopen the app on every reload, over whatever you had moved on to. */
  /* &tab= goes with ?app=settings: the phone apps' Delete account opens
     Settings on its Account tab (/app?app=settings&tab=account). */
  const linkedTab = React.useRef('');
  const linked = React.useRef(function () {
    var want = '';
    try {
      var q = new URLSearchParams(window.location.search);
      want = q.get('app') || '';
      linkedTab.current = q.get('tab') || '';
    } catch (e) { return ''; }
    if (!want) return '';
    try {
      var url = new URL(window.location.href);
      url.searchParams.delete('app');
      url.searchParams.delete('tab');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch (e) { /* no history to rewrite; the parameter simply stays */ }
    return (ALIAS[want] || want);
  }()).current;
  const boot = (props && APPS[props.startApp] && APPS[props.startApp].solo) ? props.startApp
    : (APPS[linked] ? linked : 'dashboard');
  const [deskRef, , deskW, deskH, measured] = window.useFold();
  /* read once: the desktop resumes exactly where it was left */
  const saved = React.useRef(blank ? null : readSaved()).current;
  const hydrated = React.useRef(false);
  const firstProps = React.useRef(true);

  const [wins, setWins] = React.useState([]);
  const [focus, setFocus] = React.useState(null);
  const [running, setRunning] = React.useState(blank ? false : (saved && typeof saved.running === 'boolean' ? saved.running : (noSample ? false : (!props || props.running !== false))));
  /* One sitting, not one epoch: twelve hours is the most a single running
     entry may claim, so it cannot grow past the day it belongs to and take
     every total with it. */
  const TIMER_CEILING = 720;
  const [minutes, setMinutes] = React.useState(blank ? 0 : (saved && saved.minutes ? Math.min(TIMER_CEILING, saved.minutes) : (noSample ? 0 : 137)));
  /* When the running sitting began, in wall-clock time. Elapsed minutes are
     derived from this rather than counted, which is what makes them real. */
  const [startedAt, setStartedAt] = React.useState(() => {
    if (blank) return Date.now();
    if (saved && saved.startedAt) return saved.startedAt;
    const seed = saved && saved.minutes ? Math.min(TIMER_CEILING, saved.minutes) : 137;
    return Date.now() - seed * 60000;
  });
  /* Starting or resuming: the anchor is placed so the clock reads `seed` now
     and grows from there in real time. */
  const startClock = (seed) => {
    const from = Math.max(0, Math.min(TIMER_CEILING, Math.round(seed || 0)));
    setStartedAt(Date.now() - from * 60000);
    setMinutes(from);
  };
  const [timerProject, setTimerProject] = React.useState(blank ? '' : ((saved && saved.timerProject) || (noSample ? '' : 'wr')));
  const [toast, setToast] = React.useState(null);

  const [paper, setPaper] = React.useState(() => {
    /* a new desk, or one saved with a wallpaper no longer offered, gets the default */
    const p = saved && saved.paper;
    return WALLPAPERS.some((w) => w.id === p) ? p : DEFAULT_WALL.id;
  });
  /* A wallpaper picked on another device (the iPhone and iPad app writes the
     same `paper`) arrives when this desk next saves its state and the merge
     brings it back (involets-backend.js); taken up here, or that save's
     successor would put this desk's old one back on the server. */
  React.useEffect(() => {
    const onMerged = (ev) => {
      const d = ev && ev.detail;
      const p = d && d.key === 'involet.desktop.v7' && d.state ? d.state.paper : null;
      if (p && WALLPAPERS.some((w) => w.id === p)) setPaper(p);
    };
    window.addEventListener('involets:desk-merged', onMerged);
    return () => window.removeEventListener('involets:desk-merged', onMerged);
  }, []);
  /* A save that met a newer invoice, or a number already used
     (convex/lib/invoiceSave.ts): say what happened to it. */
  React.useEffect(() => {
    const onInvoices = (ev) => {
      const d = (ev && ev.detail) || {};
      const m = (d.moved || [])[0];
      const kept = d.kept || [];
      if (m) {
        setToast({ tone: 'warning', message: m.id + ' was already taken, so your invoice is now ' + m.to + '. If you\u2019ve sent it, send it again with the new number.' });
      } else if (kept.length) {
        setToast({ tone: 'warning', message: kept.length === 1
          ? kept[0] + ' changed somewhere else, so we kept that version.'
          : kept.length + ' invoices changed somewhere else, so we kept those versions.' });
      }
    };
    window.addEventListener('involets:invoices-changed', onInvoices);
    return () => window.removeEventListener('involets:invoices-changed', onInvoices);
  }, []);
  const [sort, setSort] = React.useState((saved && saved.sort) || 'activity');
  const [widgetPos, setWidgetPos] = React.useState((saved && saved.widgetPos) || {});
  const [onTop, setOnTop] = React.useState((saved && saved.onTop) || {});
  /* The desk's single timer editor. Every entry point — the menu bar, the
     widget, a project, the timesheet — hands it a draft and nothing else. */
  const [sheet, setSheet] = React.useState(null);
  const liveEntry = () => IV.entries.filter((e) => e.running)[0] || null;
  const openSheet = (spec) => setSheet(C.timerSheetDraft(spec));
  /* Editing "the timer" means editing the entry it is running against; with
     nothing running there is nothing to correct, so it starts one instead. */
  /* Play on a sitting that exists resumes it; the desk's clock picks up where
     that sitting left off rather than starting a second one beside it. */
  const resumeEntry = (e) => {
    if (!e) return;
    /* Another day's entry is not picked up — a new one starts today (see
       IV.resumeEntry) — so the clock starts from whatever is really running. */
    const live = IV.resumeEntry(e.id) || e;
    setTimerProject(live.project);
    setTimerWhat(live.description || '');
    startClock(live.minutes || 0);
    setRunning(true);
  };
  const editTimer = (entry) => {
    const e = entry || liveEntry();
    openSheet(e ? { mode: 'edit', entry: e } : { mode: 'start', project: timerProject });
  };
  const submitSheet = (v) => {
    const mins = C.sheetMinutes(v);
    /* The sheet's own reading of itself, so the button's words and what
       happens when it is pressed cannot come apart. */
    if (C.sheetIntent(v) === 'start') {
      IV.startTimer(v.project, v.description);
      setTimerProject(v.project);
      setTimerWhat(v.description);
      startClock(0);
      setRunning(true);
      setToast({ tone: 'success', message: 'Timer started' });
    } else if (v.id) {
      const patch = { project: v.project, description: v.description, date: v.date, minutes: mins, billable: v.billable };
      IV.updateEntry(v.id, patch);
      setWhatFor((prev) => Object.assign({}, prev, { [v.id]: v.description }));
      /* Editing the running entry's duration moves the anchor with it, so the
         clock carries on from the figure that was just typed. */
      if (v.running) { setTimerProject(v.project); setTimerWhat(v.description); startClock(mins); }
      setToast({ tone: 'success', message: 'Time entry saved' });
    } else {
      IV.addEntry({ project: v.project, description: v.description, date: v.date, minutes: mins, billable: v.billable });
      setToast({ tone: 'success', message: 'Time entry added' });
    }
    setSheet(null);
  };
  /* No desktop shortcuts, and none restored: a saved session from before
     this still carries `items` and `itemPos`, and reading them would put the
     icons back on the desk of everybody who had any. */
  const [selected, setSelected] = React.useState(null);
  const [menu, setMenu] = React.useState(null);
  /* A menu drawn over everything (dialogs included), in page coordinates:
     the fallback right-click menu (see the contextmenu listener below). */
  const [topMenu, setTopMenu] = React.useState(null);
  const [overview, setOverview] = React.useState(false);
  const [newProject, setNewProject] = React.useState(false);
  /* In a team's space a project has an owner, picked from its members. Read
     at render time: the space changes under the desk when it is switched. */
  const inTeam = !!(window.IVDB && window.IVDB.team);
  const myMemberId = () => (window.IVDB && window.IVDB.auth && window.IVDB.auth.userId ? window.IVDB.auth.userId() : '');
  /* Back from Stripe's checkout (api/billing/checkout.js): ?team=welcome
     after paying, ?team=cancelled after backing out. The plan itself is
     switched on by Stripe's webhook, a moment later; Settings → Plan shows it
     arrive. */
  React.useEffect(() => {
    let back = '';
    try { back = new URLSearchParams(window.location.search).get('team') || ''; } catch (e) { return; }
    if (!back) return;
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('team');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch (e) { /* leave the address as it is */ }
    if (window.IVDB && window.IVDB.space && window.IVDB.space() && window.IVDB.setSpace) window.IVDB.setSpace('');
    setSettingsTab('plan');
    open('settings');
    setToast(back === 'welcome'
      ? { tone: 'success', message: 'Payment received. Your Company plan switches on in a moment.' }
      : { tone: 'neutral', message: 'Checkout canceled. We didn\u2019t charge you.' });
  }, []);
  /* A recurring project's schedule lives in the draft beside the project's
     own facts: how much, how often, from when, until when, the terms and the
     words on the invoice line. */
  const REC_BLANK = () => ({ every: 'month', days: '30', amount: '', start: IV.isoForDay ? IV.isoForDay('today') : new Date().toISOString().slice(0, 10), ends: 'never', endAfter: '12', endOn: '', terms: '', line: '{project}, {month}' });
  const [draft, setDraft] = React.useState(Object.assign({ name: '', client: noSample ? '' : 'northgate', model: 'hourly', rate: '75.00', price: '', tint: randomFolder() }, REC_BLANK()));
  /* Editing is the same sheet as creating, prefilled — a project has the same
     four facts whether it is new or twenty invoices old. */
  const [editing, setEditing] = React.useState(null);
  const editProject = (pr) => {
    setEditing(pr.id);
    const sch = IV.scheduleOf ? IV.scheduleOf(pr.id) : null;
    setDraft(Object.assign({ name: pr.name, client: pr.clientId, model: pr.model, rate: String(pr.rate || '75.00'), price: String(pr.price || ''), tint: pr.tint || randomFolder(), owner: pr.owner || '' },
      REC_BLANK(),
      sch ? {
        every: sch.every, days: String(sch.days || 30), amount: String(sch.amount), start: sch.start,
        ends: sch.endAfter ? 'after' : (sch.endOn ? 'on' : 'never'), endAfter: String(sch.endAfter || 12), endOn: sch.endOn || '',
        terms: sch.terms == null ? '' : String(sch.terms), line: sch.line || '{project}, {month}',
      } : null));
    setNewProject(true);
  };
  /* Save a recurring project's schedule, then say what happened: this
     period's draft made, or when the first one will be. The draft itself
     arrives with the next update of the desk's rows. */
  const saveSchedule = (pr, d, existed) => {
    const R = window.IVDB && window.IVDB.recurring;
    if (!R) return;
    const z = (IV.business && IV.business.timeZone) || '';
    const zone = /\//.test(z) || z === 'UTC' ? z : ((Intl.DateTimeFormat().resolvedOptions() || {}).timeZone || 'UTC');
    const spec = { every: d.every, amount: recAmount(d), start: d.start, line: d.line || '{project}, {month}', zone: zone };
    if (d.every === 'days') spec.days = Math.max(1, parseInt(d.days, 10) || 30);
    if (d.ends === 'after') spec.endAfter = Math.max(1, parseInt(d.endAfter, 10) || 1);
    if (d.ends === 'on' && d.endOn) spec.endOn = d.endOn;
    if (d.terms !== '' && d.terms != null) spec.terms = parseInt(d.terms, 10) || 0;
    setToast({ tone: 'neutral', message: existed ? 'Saving the schedule…' : 'Setting up ' + (pr.name || 'the project') + '…' });
    R.save(pr.id, spec).then((r) => {
      if (r && r.drafted) {
        setToast({ tone: 'success', message: r.drafted + ' is drafted for this period. Review it before you send it.', actionLabel: 'Open', onAction: () => openInvoiceSoon(r.drafted) });
      } else {
        setToast({ tone: 'success', message: existed ? 'Schedule saved' : (pr.name || 'Project') + ' created. Its first invoice is drafted on ' + (IV.shortDate ? IV.shortDate(d.start) : d.start) + '.' });
      }
    }, (e) => setToast({ tone: 'danger', message: (e && e.message) || 'We couldn\u2019t save the schedule. Try again.' }));
  };
  /* A draft the server just made reaches this desk a moment later. */
  const openInvoiceSoon = (id, tries) => {
    const inv = (IV.invoices || []).filter((i) => i.id === id)[0];
    if (inv) { open('invoicePreview', inv); return; }
    if ((tries || 0) > 12) { open('invoices'); return; }
    setTimeout(() => openInvoiceSoon(id, (tries || 0) + 1), 250);
  };

  /* A copy carries the billing and the client, never the tracked time — the
     point of duplicating is the setup, not the history. */
  const duplicateProject = (pr, winKey) => {
    const copy = IV.addProject({
      name: pr.name + ' (copy)', clientId: pr.clientId, model: pr.model,
      rate: pr.rate, price: pr.price, tint: pr.tint,
    });
    /* Land on the copy: a toast alone looks like nothing happened. */
    if (winKey) navigate(winKey, 'projectDetail', copy);
    else open('projectDetail', copy);
    setToast({ tone: 'success', message: copy.name + ' created' });
  };
  const [extraClients, setExtraClients] = React.useState((saved && saved.extraClients) || []);
  const [clientModal, setClientModal] = React.useState(null);
  /* A project waiting for a client: the picker offers the ones that exist and
     a way to make one when none do. */
  const [clientPick, setClientPick] = React.useState(null);
  const assignClient = (pr, cid) => {
    IV.updateProject(pr.id, { clientId: cid });
    const c = IV.clientById(cid);
    setClientPick(null);
    setToast({ tone: 'success', message: (c ? c.name : 'Client') + ' added to ' + pr.name });
  };
  const [clientDraft, setClientDraft] = React.useState({ name: '', contact: '', email: '', address: '', currency: 'USD', logo: '' });
  const [confirm, setConfirm] = React.useState(null);
  const [readNotes, setReadNotes] = React.useState((saved && saved.readNotes) || []);
  const [hoverNote, setHoverNote] = React.useState(null);
  const [spotlight, setSpotlight] = React.useState(false);
  const [projectState, setProjectState] = React.useState(
    blank ? { archived: [], deleted: [] } : ((saved && saved.projectState) || { archived: ['p15', 'p22', 'p29'], deleted: [] })
  );
  const [biz, setBiz] = React.useState(() => {
    const fromAccount = {
      name: IV.business.name,
      ownerName: IV.business.ownerName || IV.business.name || '',
      address: IV.business.address,
      email: IV.business.email, phone: IV.business.phone,
      timeZone: IV.business.timeZone || '',
      occupation: IV.business.occupation || '',
      /* Both of these are printed on every invoice, and both were edit boxes
         that saved nothing. They belong here rather than with the invoice
         defaults: this is the object the desk actually persists. */
      payment: IV.business.payment || '',
      footer: IV.business.footer || '',
      /* Who signs for the business, and in what capacity. Printed under the
         business name on the invoice — a company is not a person, and a client
         chasing one wants a name to chase. */
      contactName: IV.business.contactName || '',
      contactTitle: IV.business.contactTitle || '',
    };
    /* The account outranks the cache. saved.biz is a copy the desk keeps so a
       prototype with no server still has a business to put on an invoice —
       but with a server, business_settings is the record and this is a stale
       duplicate of it. Preferring the copy is how a desk kept showing Mira
       Alvarez and a Berlin address while the account plainly said otherwise. */
    if (noSample) return fromAccount;

    const saved0 = (saved && saved.biz) || null;
    if (!saved0) return fromAccount;
    /* sample data from before the rename, never edited by hand */
    const restored = saved0.email === 'mira@involet.app'
      ? Object.assign({}, saved0, { email: IV.business.email })
      : saved0;
    /* A desk saved before a field existed has no key for it, and the cache is
       returned whole — so Settings read `undefined` and drew an empty box for
       a value the dashboard was still showing from the account. Underneath,
       not over: anything actually saved here outranks the account, which is
       the whole point of the branch above. */
    return Object.assign({
      timeZone: fromAccount.timeZone, occupation: fromAccount.occupation,
      payment: fromAccount.payment, footer: fromAccount.footer,
      contactName: fromAccount.contactName, contactTitle: fromAccount.contactTitle,
    }, restored, {
      /* Your name and the business name were one field until now, so a desk
         saved before the split has only `name`. Seed the personal one from it
         — the menu bar must not change under somebody who changed nothing —
         and from here the two move independently. Read off `restored`, not
         the account: the account still holds the seed at this point. */
      ownerName: restored.ownerName || restored.name || fromAccount.ownerName,
    });
  });
  /* every screen reads IV.business, so the edited copy is published back to it
     — and persisted, or the change survives exactly as long as the tab does.
     The first pass is skipped: publishing the value we just read back as an
     edit would write the sample into the account before pull() has answered. */
  const bizFirst = React.useRef(true);
  React.useEffect(() => {
    /* In a company's space IV.business is the company's: only the person's
       own name and occupation (what the menu bar and greeting say) go on
       it, and the backend never saves those as the company's. */
    if (window.IVDB && window.IVDB.team) Object.assign(IV.business, { ownerName: biz.ownerName, occupation: biz.occupation });
    else Object.assign(IV.business, biz);
    if (bizFirst.current) { bizFirst.current = false; return; }
    if (IV.bump) IV.bump();
  }, [biz]);

  /* The desk mounts before the backend has finished answering, so the state
     above was initialised from whatever was cached — which on a desk that had
     ever run the sample is the sample. When the account's own record lands,
     take it. Once: after that the field belongs to whoever is typing in it. */
  const bizAdopted = React.useRef(false);
  React.useEffect(() => {
    if (!window.IVDB || !window.IVDB.subscribe) return undefined;
    const adopt = () => {
      if (!window.IVDB.online || !window.IVDB.auth || !window.IVDB.auth.session()) return;
      /* Once, from the personal space's own record: a company's details are
         never the desk's personal copy. A desk that opens in a company waits
         until it is back in the personal space. */
      if (bizAdopted.current || window.IVDB.team || !window.IVDB.hydrated) return;
      bizAdopted.current = true;
      setBiz({
        name: IV.business.name,
        ownerName: IV.business.ownerName || IV.business.name || '',
        address: IV.business.address,
        email: IV.business.email, phone: IV.business.phone,
        timeZone: IV.business.timeZone || '',
        occupation: IV.business.occupation || '',
        payment: IV.business.payment || '',
        footer: IV.business.footer || '',
        contactName: IV.business.contactName || '',
        contactTitle: IV.business.contactTitle || '',
      });
    };
    if (window.IVDB.ready) window.IVDB.ready.then(adopt);
    return window.IVDB.subscribe(adopt);
  }, []);

  const [brand, setBrand] = React.useState(Object.assign({}, BRAND_DEFAULT, (saved && saved.brand) || {}));
  /* A dock arrangement is the user's, so it is never rebuilt — but an app that
     did not exist when they arranged it has to arrive somewhere. New core apps
     are appended once, tracked by a marker, so unpinning them stays sticky. */
  const [dock, setDock] = React.useState(() => {
    const saw = (saved && saved.dockSeen) || [];
    /* Against APPS, not DOCK_ALL. DOCK_ALL is the CORE list, so filtering a
       saved dock through it threw away every add-on someone had pinned —
       "Add to Dock" worked until the next reload and then quietly undid
       itself. APPS is the real question being asked: is this still something
       the desk can open? It holds the add-ons too, because the catalog sweep
       has run by the time this does. */
    let kept = ((saved && saved.dock) || DOCK_DEFAULT).filter((id) => !!APPS[id]);
    DOCK_DEFAULT.forEach((id) => {
      if (kept.indexOf(id) === -1 && saw.indexOf(id) === -1) kept = kept.concat([id]);
    });
    if (!kept.length) return DOCK_DEFAULT;
    /* ONCE, AND THEN NEVER AGAIN.

       The six are a sequence now — Overview, Clients, Projects, Timesheet,
       Invoices, Reports — and a desk arranged before that rule existed is
       sitting in whatever order it grew in. So they are lifted to the front,
       in that order, the first time this desk opens after the change, and
       everything else keeps its own order behind them.

       `dockOrder` is what stops it there. Without a marker this would run on
       every load, and a dock is the user's: rearranging it and finding it
       rearranged back is the desk saying its idea of the order beats yours.
       With one, the sweep happens on the load after the change and an
       arrangement made afterwards survives everything. */
    if ((saved && saved.dockOrder) === DOCK_ORDER) return kept;
    const six = DOCK_FIXED.filter((id) => kept.indexOf(id) !== -1);
    return six.concat(kept.filter((id) => DOCK_FIXED.indexOf(id) === -1));
  });
  const [drawer, setDrawer] = React.useState(false);
  /* The phone opens on its home screen, not on whatever window was open last. */
  const [phoneHome, setPhoneHome] = React.useState(true);
  /* A project on its way to another space: { project, to } while the dialog is up. */
  const [moveAsk, setMoveAsk] = React.useState(null);
  /* Kept with the rest of the desk's preferences rather than inside the drawer,
     which is unmounted whenever it is shut. */
  const [drawerLayout, setDrawerLayout] = React.useState((saved && saved.drawerLayout) || 'List');
  /* A caller can hand the projects screen a filter to open with — the unbilled
     widget does, so its button lands on exactly those projects. */
  const [projectFilter, setProjectFilter] = React.useState(null);
  /* id → { text, share }. An override, so the sample data stays the sample
     data and only what the user actually wrote is stored. */
  const NOTES_KEY = 'involets.notes.v1';
  /* The note a screen should show: what the user wrote if they wrote
     anything, otherwise whatever the entry shipped with. */
  /* Recently used is the whole reason a 160-row list stays usable, so it is
     remembered with the session rather than per screen. */
  const [recentCur, setRecentCur] = React.useState((saved && saved.recentCur) || ['USD']);
  const useCurrency = (code) => {
    IV.business.currencyCode = code;
    IV.business.currency = window.IVCUR.symbol(code);
    /* Writing to IV.business is not a save. Every other edit on this desk goes
       through bump(), which is what the store's subscriber turns into a
       persist — without it the choice lasted exactly as long as the tab. */
    if (IV.bump) IV.bump();
    setRecentCur((prev) => [code].concat(prev.filter((x) => x !== code)).slice(0, 5));
    setToast({ tone: 'success', message: window.IVCUR.get(code).name + ' set as your currency' });
  };
  /* One of the twenty is assigned on first run and then kept; a photo, once
     uploaded, wins over it. */
  const [avatar, setAvatar] = React.useState(() => {
    /* A picture chosen during sign-up is the first thing the desk should
       honour; after that it is whatever the desk was left with. */
    const p = blank && window.IV_NEWACCOUNT;
    if (p && p.avatar) return p.avatar;
    /* With an account, the account's picture — it is what the extension
       and the Mac panel show. The one exception is the first load after
       the picture began to live there: this browser's own choice is the one
       the person has been looking at, so it is kept and sent up (below)
       rather than swapped for whatever sign-up recorded. */
    const acct = noSample && window.IV_SESSION && window.IV_SESSION.avatar;
    if (acct && readAvatarMoved()) return acct;
    return (saved && saved.avatar) || acct || window.IVAV.pick();
  });
  const [avatarPhoto, setAvatarPhoto] = React.useState(() => {
    const p = blank && window.IV_NEWACCOUNT;
    if (p && p.avatarPhoto) return p.avatarPhoto;
    /* The account's photo once this browser has been carried up — the same
       rule as the drawn picture above. */
    if (noSample && window.IV_SESSION && readAvatarMoved()) return window.IV_SESSION.avatarPhoto || '';
    return (saved && saved.avatarPhoto) || '';
  });
  /* The picture belongs to the account: the drawn one and the uploaded
     photo together. Every change — and the first load, which carries this
     browser's choice up once — is written to the profile, so the extension
     shows the same face as the desk. */
  React.useEffect(() => {
    if (!noSample || !window.IVDB || !window.IVDB.online || !window.IVDB.auth || !window.IVDB.auth.setAvatar) return;
    let gone = false;
    shrinkPhoto(avatarPhoto).then((small) => {
      if (gone || small === null) return;
      return window.IVDB.auth.setAvatar(avatar, small).then(() => markAvatarMoved());
    }).catch(() => { /* kept locally; the next change tries again */ });
    return () => { gone = true; };
  }, [avatar, avatarPhoto]);
  /* Saved payment methods are reusable stationery. An invoice keeps its own
     copy of whatever it was made with, so editing one of these never rewrites
     a document that has already gone to a client. */
  /* Two time-tracking preferences, and only two — both are honoured below. */
  const [track, setTrack] = React.useState((saved && saved.track) || { billable: true, round: false });
  const patchTrack = (patch) => setTrack((prev) => Object.assign({}, prev, patch));
  /* The sheet draft is built by a helper outside this component, so the
     preference is published rather than threaded through six call sites. */
  React.useEffect(() => { window.IV_TRACK = track; }, [track]);
  const [payMethods, setPayMethods] = React.useState(blank ? [] : ((saved && saved.payMethods) || (noSample ? [] : PAY_SEED)));
  /* A COMPANY HAS ITS OWN BRANDING AND PAYMENT METHODS. The personal space's
     live in the desk's own state (brand, payMethods above), as they always
     have; a company's are on its business record (IV.business.brand and
     .payMethods), loaded and saved with the space. Everything that draws or
     changes either goes through these, never the state directly. Only the
     company's owner and admins change them; the server keeps it so. */
  const companyNow = (window.IVDB && window.IVDB.team) || null;
  const companyEdit = !companyNow || companyNow.role === 'owner' || companyNow.role === 'admin';
  const companyRefuse = () => setToast({ tone: 'warning', message: 'Only ' + companyNow.name + "'s owner and admins can change this." });
  const brandNow = companyNow ? Object.assign({}, BRAND_DEFAULT, IV.business.brand || {}) : brand;
  const setBrandNow = (next) => {
    if (!companyNow) { setBrand(next); return; }
    if (!companyEdit) { companyRefuse(); return; }
    const v = typeof next === 'function' ? next(brandNow) : next;
    /* the record has a 1MB ceiling, and a logo is most of it */
    if (v && v.logoFile && String(v.logoFile).length > 600000) { setToast({ tone: 'warning', message: 'Keep a company logo under 400KB' }); return; }
    IV.business.brand = Object.assign({}, v);
    if (IV.bump) IV.bump();
  };
  const payNow = companyNow ? (IV.business.payMethods || []) : payMethods;
  const setPayNow = (fn) => {
    if (!companyNow) { setPayMethods(fn); return; }
    if (!companyEdit) { companyRefuse(); return; }
    IV.business.payMethods = typeof fn === 'function' ? fn(payNow) : fn;
    if (IV.bump) IV.bump();
  };
  const [payDraft, setPayDraft] = React.useState(null);
  const [payPicking, setPayPicking] = React.useState(false);
  /* Shown once per page load, never again from a state change. */
  const [booting, setBooting] = React.useState(true);
  /* Every widget is removable, core ones included — so the desk keeps a list
     of what it is holding rather than assuming the three it shipped with. */
  const [coreOff, setCoreOff] = React.useState((saved && saved.coreOff) || []);
  const [gallery, setGallery] = React.useState(false);
  /* Events are the half of the centre that cannot be derived from data: an
     install happened, and nothing in the catalog remembers when. */
  const [events, setEvents] = React.useState((saved && saved.events) || []);
  const [notif, setNotif] = React.useState(Object.assign({ on: true, overdue: true, unbilled: true, timer: true, apps: true, fromApps: true, badge: true, toast: true, keep: 150, mailWeekly: true, mailOverdue: true, mailPaid: true, mailNews: false }, (saved && saved.notif) || {}));
  const logEvent = (e) => setEvents((prev) => [Object.assign({ id: 'ev' + Date.now() + Math.round(Math.random() * 999), when: 'just now' }, e)].concat(prev).slice(0, 60));
  /* Rebuild the action from the stored reference, since a function cannot be
     serialised — this is what makes a restored install notice still open its
     app rather than doing nothing. */
  const eventNotes = events.map((e) => {
    let opens = e.opens;
    if (!opens) {
      const hit = window.IVADD.CATALOG.filter((a) => e.title && e.title.indexOf(a.name) === 0)[0];
      if (hit) opens = 'addon:' + hit.id;
    }
    return Object.assign({}, e, { action: opens ? () => open(opens) : (e.action || (() => {})) });
  });
  /* An installed app remembers the version it was installed at, which is the
     only way "an update is available" can be a fact rather than a flag. */
  const [appVersions, setAppVersions] = React.useState((saved && saved.appVersions) || {});
  /* The store is the one surface that genuinely depends on the network, so it
     reads the real connection rather than pretending. */
  /* One slot per moment. They are separate because they can legitimately
     overlap — a first payment is a cha-ching AND a celebration — and because
     each clears itself on its own clock. */
  const [printing, setPrinting] = React.useState(null);
  /* A4 unless the preview's Page size says otherwise, and remembered with the
     desk, so the phone and the next session export at the same size. */
  const [docPageSize, setDocPageSize] = React.useState((saved && saved.docPageSize === 'Letter') ? 'Letter' : 'A4');
  /* Each sitting has its own description, so two rows on one project can be
     told apart. Keyed by entry id, over the sample entries' own text. */
  const [whatFor, setWhatFor] = React.useState((saved && saved.whatFor) || {});
  const [timerWhat, setTimerWhat] = React.useState(() => {
    const was = saved && saved.timerWhat;
    return blank ? '' : (was ? was : 'Homepage hero revisions');
  });
  /* Firsts are only firsts once, so they are remembered with the session. */
  const [milestones, setMilestones] = React.useState((saved && saved.milestones) || {});
  /* a counter, so a shredded invoice re-renders every screen that lists them */
  const [deletedTick, setDeletedTick] = React.useState(0);
  const [online, setOnline] = React.useState(typeof navigator === 'undefined' || navigator.onLine !== false);
  const [shortcuts, setShortcuts] = React.useState(false);
  /* aboutApp, not about: `about` is already taken a few lines down by the
     App Store's "about this app" record, which holds a listing or null. */
  const [aboutApp, setAboutApp] = React.useState(false);
  const [note, setNote] = React.useState(null);
  const [, forceRender] = React.useState(0);
  const dockRef = React.useRef(null);
  const [dockH, setDockH] = React.useState(DOCK.height);
  /* Apps are removable; the core app is not. Everything about an app
     lives in these three pieces of state, so uninstalling is a matter of
     forgetting rather than unwinding.

     Except for the ones that ship WITH Involets, and those come in two
     strengths. A `bundled` app is merged in on EVERY mount, because it cannot
     be uninstalled and so can never be legitimately absent. A `preinstalled`
     one is merged in ONCE: it should be there the first time you open the
     desk, and if you then remove it, removing it has to mean something — a
     blanket merge would quietly reinstall it on the next reload.

     `seeded` is what makes "once" possible: the ids this desk has already
     been offered. An app added to the catalog later is not in that list, so
     an existing desk gets it too. */
  const ship = React.useMemo(() => {
    const was = (saved && saved.installed) || [];
    const seen = (saved && saved.seeded) || [];
    const ships = shippedIds();
    const add = ships.filter((id) => was.indexOf(id) === -1 && (isBundled(id) || seen.indexOf(id) === -1));
    return { installed: was.concat(add), seeded: seen.concat(ships.filter((id) => seen.indexOf(id) === -1)) };
  }, []);
  const seeded = ship.seeded;
  const [installed, setInstalled] = React.useState(ship.installed);
  const [addonData, setAddonData] = React.useState((saved && saved.addonData) || {});
  const [addonWidgets, setAddonWidgets] = React.useState((saved && saved.addonWidgets) || []);
  const [installing, setInstalling] = React.useState(null);
  const [sizes, setSizes] = React.useState((saved && saved.sizes) || {});
  const [about, setAbout] = React.useState(null);
  const [settingsTab, setSettingsTab] = React.useState(linked === 'settings' && linkedTab.current ? linkedTab.current : 'business');
  /* Who this desk belongs to. The auth window records it on the way in; a desk
     opened straight from the seed belongs to the sample account, which is also
     the account the seeded support threads were written by. */
  const session = React.useMemo(
    () => window.IV_SESSION || { name: (IV.business && (IV.business.ownerName || IV.business.name)) || 'Mira Alvarez', email: 'mira@studio.com' },
    []
  );
  /* The address this desk is SIGNED IN with, read at call time and never
     memoised. window.IV_SESSION is written when the account is adopted, which
     happens after this component first renders — so a value captured once is
     the sample's, not yours.

     IV.business.email is the LAST resort and means "no backend, no login":
     it is the Company tab's address, the one printed on invoices, and showing
     it as the account you are signed in as is what made the user menu name an
     address that cannot sign in. */
  const signInEmail = () =>
    (window.IVDB && window.IVDB.auth && window.IVDB.auth.email && window.IVDB.auth.email())
    || (window.IV_SESSION && window.IV_SESSION.email)
    || IV.business.email
    || '';

  /* null for a freelancer, 'support' or 'admin' for Involets staff. */
  const [staffRole, setStaffRole] = React.useState(() => {
    try {
      if (/[?&]staff=1/.test(window.location.search)) return 'admin';
    } catch (e) { /* no location in some hosts */ }
    return saved && Object.prototype.hasOwnProperty.call(saved, 'staffRole') ? saved.staffRole : 'admin';
  });
  const [storeView, setStoreView] = React.useState(null);
  const seq = React.useRef(10);

  React.useEffect(() => {
    if (!running) return undefined;
    const read = () => setMinutes(Math.max(0, Math.min(TIMER_CEILING, Math.floor((Date.now() - startedAt) / 60000))));
    read();
    /* A second, so the minute turns over when it actually turns over. The
       figure is read from the clock each time, so a throttled tick loses
       nothing — and coming back to the tab reads it again immediately. */
    const t = setInterval(read, 1000);
    const back = () => { if (!document.hidden) read(); };
    document.addEventListener('visibilitychange', back);
    window.addEventListener('focus', back);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', back);
      window.removeEventListener('focus', back);
    };
  }, [running, startedAt]);
  /* Every screen reads window.IV directly, so one redraw here is enough for a
     change made anywhere to show up everywhere. */
  const [, restate] = React.useReducer((x) => x + 1, 0);
  React.useEffect(() => (IV.subscribe ? IV.subscribe(restate) : undefined), []);

  /* THE IDLE CLOCK WAS A NUMBER THE DESK KEPT, not the entry it is showing.

     Only the RUNNING clock is derived — from startedAt, which is what makes
     it survive a sleeping laptop. The idle one is plain state, written into
     the saved session and restored from it, and it never reconciled with the
     store. So once the entry behind it changed anywhere else — the extension
     editing 32 minutes to 33 — the face and the menu bar went on reading 32
     while the row underneath, the day's total and the timer's own popover all
     read 33. Two numbers for one fact, in one window.

     While a timer runs, startedAt is the truth and this leaves it alone. */
  React.useEffect(() => {
    if (running) return;
    /* Mid-hydration the store still holds the sample, and reading the face
       off that would be worse than leaving it. */
    if (window.IVDB && window.IVDB.online && !window.IVDB.hydrated) return;
    const rows = (IV && IV.entries) || [];
    const showing = rows.filter((e) => e.running)[0]
      || rows.filter((e) => e.project === timerProject && (e.description || '') === (timerWhat || ''))[0]
      || (timerProject ? rows.filter((e) => e.project === timerProject)[0] : null);
    /* The face is today's last sitting. One from an earlier day is not
       "the sitting just stopped", and the menu bar read 0:34 on a day with
       nothing tracked; before a timer has run today it reads 0:00. Nothing
       to follow at all reads 0:00 too: leaving the face alone kept whatever
       the saved desk held, and the phone showed 0:34 that way. */
    const ofToday = !!showing && (!IV.onToday || IV.onToday(showing));
    const real = ofToday ? Math.max(0, Math.min(TIMER_CEILING, Math.round(showing.minutes || 0))) : 0;
    setMinutes((was) => (was === real ? was : real));
  });

  /* The backend announces its own state on the same channel the desk already
     listens to, so a push starting or finishing redraws the bar like any
     other change. Without a backend it is never true and nothing appears. */
  const [syncing, setSyncing] = React.useState(false);
  React.useEffect(() => {
    if (!window.IVDB || !window.IVDB.subscribe) return undefined;
    const read = () => setSyncing(!!window.IVDB.syncing);
    read();
    return window.IVDB.subscribe(read);
  }, []);
  /* 3.6 seconds on screen, counted from when the power-on screen (#iv-boot in
     app.html) is out of the way: a message set as the desk mounts would
     otherwise come and go behind it. */
  React.useEffect(() => {
    if (!toast) return;
    let t;
    const count = () => {
      const covered = document.querySelector('#iv-boot:not(.is-open):not(.is-gone)');
      t = covered ? setTimeout(count, 200) : setTimeout(() => setToast(null), 3600);
    };
    count();
    return () => clearTimeout(t);
  }, [toast]);

  /* A TIMER STARTED OR STOPPED SOMEWHERE ELSE — the Mac app, the toolbar
     extension, another tab. The account's entries arrive through the live
     query (involets-backend.js), but the clock is this desk's own state, set
     only by its own buttons; a timer started on the Mac showed in the day's
     totals and never in the menu bar until the page was reloaded. So the
     clock follows the account: an entry running there runs here, from its
     own anchor (banked minutes before its start), so a stop pressed here
     banks the same figure the Mac would; none running there, none here.
     Only for a signed-in account — the sample's clock is its own. */
  React.useEffect(() => {
    if (!window.IVDB || !window.IVDB.subscribe) return undefined;
    const follow = () => {
      if (!window.IVDB.online || !window.IVDB.hydrated || window.IVDB.needs2fa) return;
      if (!window.IVDB.auth || !window.IVDB.auth.session()) return;
      const e = liveEntry();
      if (!e) { setRunning((was) => (was ? false : was)); return; }
      const since = e.startedAt ? Date.parse(e.startedAt) : NaN;
      const anchor = Number.isFinite(since) ? since - (Number(e.minutes) || 0) * 60000 : null;
      setRunning((was) => (was ? was : true));
      if (e.project) setTimerProject((p) => (p === e.project ? p : e.project));
      if (e.description) setTimerWhat((w) => (w === e.description ? w : e.description));
      if (anchor !== null) setStartedAt((a) => (Math.abs(a - anchor) > 1500 ? anchor : a));
    };
    follow();
    return window.IVDB.subscribe(follow);
  }, []);

  React.useEffect(() => {
    /* the tweak drives the timer, but never overrides a resumed session */
    if (firstProps.current) { firstProps.current = false; return; }
    setRunning(!props || props.running !== false);
  }, [props && props.running]);

  React.useEffect(() => {
    /* Losing a connection is worth saying once, plainly, and then getting out
       of the way — the work is local either way. */
    const up = () => {
      setOnline((was) => {
        if (was === false) setToast({ tone: 'success', icon: 'wifi', message: 'You\u2019re back online' });
        return true;
      });
    };
    const down = () => {
      setOnline((was) => {
        if (was !== false) setToast({ tone: 'neutral', icon: 'cloud-off', message: 'You\u2019re offline. Your workspace is still here.' });
        return false;
      });
    };
    window.addEventListener('online', up);
    window.addEventListener('offline', down);
    return () => { window.removeEventListener('online', up); window.removeEventListener('offline', down); };
  }, []);

  React.useEffect(() => {
    const el = dockRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      const h = Math.round(el.getBoundingClientRect().height);
      if (h) setDockH(h);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const dockReserve = DOCK.bottom + dockH;
  const mood = moodFor(baseDate().getHours());

  /* Advances only once the desk is genuinely ready; see boot.jsx. */
  const bootStage = window.IVBOOT.useBootStage(() => setBooting(false));

  /* One instance, for the life of the desk — see the note on Logo below. */
  const logoMark = React.useMemo(
    () => <span style={{ display: 'inline-flex', color: 'var(--text-title)' }}><C.Wordmark height={18} /></span>,
    []
  );

  const roomy = measured && deskW >= MIN_DESKTOP;
  const phone = measured && deskW > 0 && deskW <= PHONE_MAX;
  /* THE WIDGETS SIT ON A GRID THAT FOLLOWS THE SCREEN.
   *
   * The packer below always answered to the desk's size, but only for a
   * widget nobody had moved: a dragged one kept the exact pixel it was
   * dropped on, for good. A narrower window left it off the edge or on top
   * of another, and a wider one never brought the right-hand column back to
   * the right-hand edge.
   *
   * Now the desk is a set of widget-wide columns, worked out for the width it
   * has right now — as many as fit, the first half counted from the left edge
   * and the rest from the right, so the two edges keep their widgets however
   * wide the screen is. Each widget is given a slot on that grid:
   *
   *   - one that was dragged keeps its PLACE, not its pixel: which side it
   *     was dropped nearest, how far in from that side, and how far down.
   *     It lands in the nearest column to that and the nearest free height,
   *     snapped to the grid, and moves to the next nearest slot when the
   *     screen is too small for where it was — going back when there is room.
   *   - the rest are packed as before: the timer on the left, the day's
   *     figures on the right, apps' widgets wherever there is most room.
   *
   * Heights are the widgets' own, measured once they have drawn, so a
   * widget whose content grows pushes the one below it rather than sliding
   * underneath. A widget with nowhere to go is left off rather than stacked. */
  const [widgetH, setWidgetH] = React.useState({});
  React.useLayoutEffect(() => {
    const next = {};
    let changed = false;
    document.querySelectorAll('[data-widget]').forEach((el) => {
      const key = el.getAttribute('data-widget');
      const box = el.firstElementChild;
      const h = box ? Math.round(box.offsetHeight) : 0;
      if (!h) return;
      next[key] = h;
      if (Math.abs((widgetH[key] || 0) - h) > 1) changed = true;
    });
    if (changed) setWidgetH((prev) => Object.assign({}, prev, next));
  });
  const heightOf = (key) => {
    if (widgetH[key]) return widgetH[key];
    if (key === 'timer') return WIDGET_H[0];
    if (key === 'unbilled') return WIDGET_H[1];
    if (key === 'today') return WIDGET_H[2];
    const aid = key.slice(3);
    const a = window.IVADD.byId(aid);
    return a ? window.IVADD.widgetHeight(a, addonData[aid]) : WIDGET_H[1];
  };
  /* A remembered place, back into pixels for the desk as it is now. A place
     saved before this (a bare {x, y}) is read as measured from the left. */
  const placeOf = (pref) => {
    if (!pref) return null;
    if (pref.side === 'r') return { x: deskW - pref.dx - WIDGETS.width, y: pref.y };
    if (pref.side === 'l') return { x: pref.dx, y: pref.y };
    return { x: pref.x, y: pref.y };
  };
  const widgetLayout = React.useMemo(() => {
    const out = {};
    if (!measured) return out;
    const top = WIDGETS.top;
    const maxY = deskH - dockReserve - 8;
    const step = WIDGETS.width + WIDGET_GAP;
    const n = Math.max(1, Math.floor((deskW - WIDGETS.x * 2 + WIDGET_GAP) / step));
    const leftN = Math.ceil(n / 2);
    const cols = [];
    for (let i = 0; i < leftN; i += 1) cols.push(WIDGETS.x + i * step);
    for (let j = 0; j < n - leftN; j += 1) cols.push(deskW - WIDGETS.x - WIDGETS.width - j * step);
    cols.sort((a, b) => a - b);
    const snapY = (y) => top + Math.max(0, Math.round((y - top) / GRID) * GRID);

    const placed = [];
    const free = (x, y, h) => y >= top && y + h <= maxY
      && !placed.some((r) => r.x === x && y < r.y + r.h + WIDGET_GAP && r.y < y + h + WIDGET_GAP);
    /* The free height in a column nearest the one asked for: down first,
       then up. */
    const nearestY = (x, h, want) => {
      const start = Math.min(Math.max(snapY(want), top), Math.max(top, snapY(maxY - h)));
      for (let d = 0; start + d + h <= maxY || start - d >= top; d += GRID) {
        if (free(x, start + d, h)) return start + d;
        if (d && free(x, start - d, h)) return start - d;
      }
      return null;
    };
    const take = (key, x, y, h) => { placed.push({ x: x, y: y, h: h }); out[key] = { x: x, y: y }; };

    const visible = [];
    if (coreOff.indexOf('timer') === -1) visible.push('timer');
    if (coreOff.indexOf('today') === -1) visible.push('today');
    if (coreOff.indexOf('unbilled') === -1) visible.push('unbilled');
    addonWidgets.forEach((aid) => {
      const a = window.IVADD.byId(aid);
      if (a && a.widget && installed.indexOf(aid) !== -1) visible.push('aw:' + aid);
    });

    /* Moved by hand first: they said where they want to be. */
    visible.forEach((key) => {
      const want = placeOf(widgetPos[key]);
      if (!want) return;
      const h = heightOf(key);
      const byNearness = cols.slice().sort((a, b) => Math.abs(a - want.x) - Math.abs(b - want.x));
      for (const x of byNearness) {
        const y = nearestY(x, h, want.y);
        if (y != null) { take(key, x, y, h); return; }
      }
      out[key] = null;
    });
    /* Then the rest, packed the way the desk always packed them. */
    const firstFree = (key, order) => {
      const h = heightOf(key);
      for (const x of order) {
        const y = nearestY(x, h, top);
        if (y != null) { take(key, x, y, h); return; }
      }
      out[key] = null;
    };
    const leftFirst = cols.slice();
    const rightFirst = cols.slice().reverse();
    visible.forEach((key) => {
      if (key in out) return;
      if (key === 'timer') { firstFree(key, leftFirst); return; }
      if (key === 'today' || key === 'unbilled') { firstFree(key, rightFirst); return; }
      /* an app's widget: whichever edge column has more room left */
      const fill = (x) => placed.filter((r) => r.x === x).reduce((m, r) => Math.max(m, r.y + r.h), top);
      const l = cols[0];
      const r = cols[cols.length - 1];
      firstFree(key, fill(r) <= fill(l) ? rightFirst : leftFirst);
    });
    return out;
  }, [measured, deskW, deskH, dockReserve, addonWidgets, installed, coreOff, addonData, widgetPos, widgetH]);

  /* Dragging draws the widget under the pointer; letting go records the
     PLACE — which side, how far in, how far down — and the grid snaps it. */
  const [dragging, setDragging] = React.useState(null);
  const widgetAt = (key) => (dragging && dragging.key === key ? dragging.pos : widgetLayout[key]);
  const moveWidget = (key) => (pos, done) => {
    if (!done) { setDragging({ key: key, pos: pos }); return; }
    setDragging(null);
    const right = pos.x + WIDGETS.width / 2 > deskW / 2;
    const place = right
      ? { side: 'r', dx: Math.max(0, deskW - pos.x - WIDGETS.width), y: pos.y }
      : { side: 'l', dx: Math.max(0, pos.x), y: pos.y };
    setWidgetPos(Object.assign({}, widgetPos, { [key]: place }));
  };

  const slotFits = (i) => !!widgetLayout[['timer', 'unbilled', 'today'][i]];
  const nextZ = (list) => list.reduce((m, x) => Math.max(m, x.z), 0) + 1;

  const fitFor = (meta, spawn, app) => {
    if (!roomy) return { x: spawn.x, y: spawn.y, w: meta.w, h: meta.h };
    const kept = app && sizes[app];
    /* A window's default box is the whole desk between the menu bar and the
       dock, inset 15px from each. Height is therefore not a per-screen figure
       at all — every screen scrolls, and a short window just wastes desk. The
       cascade offsets horizontally only, because a full-height window has
       nowhere to go vertically. */
    const full = Math.max(300, deskH - dockReserve - WINDOW_INSET * 2);
    const h = Math.min(kept ? kept.h : full, deskH - dockReserve - WINDOW_INSET);
    const w = Math.min(kept ? kept.w : meta.w, Math.max(460, deskW - 32));
    return {
      w: w,
      h: h,
      x: Math.max(16, Math.min(spawn.x, deskW - w - 16)),
      y: WINDOW_INSET,
    };
  };
  const sizeFor = (meta, spawn) => fitFor(meta, spawn);


  /* …and writes it back, debounced, so closing the tab loses nothing.

     The debounce needed something behind it for that to be true. A name typed
     into Settings and a refresh pressed in the same breath raced a 320ms
     timer that the unloading page then threw away — the edit was on screen,
     in the store, and never written. The flush below is what the sentence
     above had been claiming all along. */
  const flushSave = React.useRef(null);
  React.useEffect(() => {
    /* a first-run session is never written back over a real one */
    if (!hydrated.current || blank) return;
    const write = () => {
      try {
        window.localStorage.setItem(STORE, JSON.stringify({
          wins: wins.map((w) => ({
            key: w.key, app: w.app, ref: refFor(w.app, w.record), geom: w.geom, z: w.z, max: w.max,
            spawnIndex: w.spawnIndex, hist: w.hist, hi: w.hi, sized: w.sized, detached: w.detached,
            /* Records go in as references, the same way history does, so a
               restored session resolves them against current data rather than
               reviving a copy of a project that has since changed. */
            at: w.at,
            /* `home` goes with it. Without it a restore had to guess which of
               the six a tab was from whatever it happened to be SHOWING — so
               a Projects tab left on a project matched nothing, and the strip
               came back reordered and renamed. It is the one field that says
               what a tab IS rather than what is in it. */
            tabs: w.tabs ? w.tabs.map((t) => ({ id: t.id, app: t.app, home: t.home, ref: refFor(t.app, t.record), hist: t.hist, hi: t.hi })) : undefined,
          })),
          focus: focus, widgetPos: widgetPos, onTop: onTop, paper: paper, sort: sort, drawerLayout: drawerLayout,
          running: running, minutes: minutes, startedAt: startedAt, track: track, timerProject: timerProject, timerWhat: timerWhat, whatFor: whatFor, extraClients: extraClients, readNotes: readNotes,
          projectState: projectState, brand: brand, biz: biz, dock: dock, dockSeen: DOCK_DEFAULT, dockOrder: DOCK_ORDER, staffRole: staffRole, appVersions: appVersions, notif: notif, payMethods: payMethods, recentCur: recentCur, avatar: avatar, avatarPhoto: avatarPhoto, events: events.map((e) => ({ id: e.id, icon: e.icon, tint: e.tint, title: e.title, body: e.body, when: e.when, opens: e.opens })), coreOff: coreOff,
          milestones: milestones, docPageSize: docPageSize,
          installed: installed, seeded: seeded, addonData: addonData, addonWidgets: addonWidgets, sizes: sizes,
        }));
      } catch (e) {
        /* Private mode and a full quota are the expected failures and the desk
           still works through both. A ReferenceError is not: `items` outlived
           the state it named by a whole commit, every save threw on it, and
           the catch that was here swallowed it — so nothing the desk did was
           written down for as long as that line stood, and the only symptom
           was work quietly not being there after a reload. Say so. */
        if (window.console) console.warn('Involets: the desk could not be saved.', e);
      }
    };
    flushSave.current = write;
    const t = setTimeout(write, 320);
    return () => clearTimeout(t);
  }, [drawerLayout, wins, focus, widgetPos, onTop, paper, sort, running, minutes, startedAt, track, timerProject, timerWhat, whatFor, extraClients, projectState, brand, biz, readNotes, dock, appVersions, events, notif, payMethods, recentCur, avatar, avatarPhoto, coreOff, milestones, installed, addonData, addonWidgets, sizes, staffRole, docPageSize]);

  /* pagehide rather than beforeunload: it fires on a reload, on a close, and
     on the back/forward cache, which beforeunload does not reliably do. The
     visibility check catches a tab put away and never come back to. */
  React.useEffect(() => {
    const flush = () => { if (flushSave.current) flushSave.current(); };
    const onHidden = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, []);

  /* Archiving and deleting are the environment's business, because every screen
     reads the same project list: keep the full set aside once, then publish the
     visible one. Deleted projects leave the app; archived ones stay, flagged,
     so their time and invoices remain readable. */
  /* a project also counts as archived while its client is (IV.clientArchived) */
  const archivedClientsKey = (IV.clients || []).filter((c) => c.archived).map((c) => c.id).join(',');
  React.useEffect(() => {
    /* the master is owned by the store; this only derives the view from it */
    IV.projectsAll.forEach((pr) => { pr.archived = projectState.archived.indexOf(pr.id) !== -1 || IV.clientArchived(pr.clientId); });
    /* The deleted list is applied BY THE STORE, on every recount — see
       IV.setDeletedProjects. Filtering IV.projects here held only until the
       next pull or restore rebuilt it from the master list, which is how a
       deleted project came back into every figure after a reload. */
    IV.setDeletedProjects(projectState.deleted);
    if (IV.bump) IV.bump();
  }, [projectState, archivedClientsKey]);


  React.useEffect(() => {
    /* Published the way the edited business is, so anything that draws a
       document can find it. The PDF exporter had to be HANDED the brand, and
       the phone build called it with no arguments at all — so an invoice
       exported from a phone came out in the product's default face however
       the brand was set. One place to read it from fixes that caller and the
       next one. */
    IV.brand = brandNow;
    if (brandNow.mode !== 'custom') return;
    loadFont(brandNow.heading);
    loadFont(brandNow.body);
  }, [JSON.stringify(brandNow)]);

  /* ⌘K / Ctrl-K anywhere on the desktop. */
  React.useEffect(() => {
    const key = (e) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); setSpotlight(true); return; }
      /* "?" opens the shortcut sheet, unless the person is typing */
      if (e.key === '?' && !e.metaKey && !e.ctrlKey && !/^(INPUT|TEXTAREA)$/.test((e.target.tagName || ''))) { e.preventDefault(); setShortcuts((v) => !v); return; }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  const raise = (key) => {
    setFocus(key);
    setWins((prev) => prev.map((x) => (x.key === key ? Object.assign({}, x, { z: nextZ(prev) }) : x)));
  };

  /* The single gate. Every route onto the desk passes through here or through
     the two filters below, so no entry point has to remember the rule. */
  const mayOpen = (app) => STAFF_ONLY.indexOf(app) === -1 || !!staffRole;

  const open = (id, record) => {
    const app = ALIAS[id] || id;
    if (!mayOpen(app)) return;
    if (app === 'mission') { setOverview(true); return; }
    if (app === 'search') { setSpotlight(true); return; }
    if (app === 'drawer') { setDrawer(true); return; }
    /* the gallery is not a window: it takes the screen and hands it back */
    if (app === 'widgets') { setGallery(true); return; }
    const meta = APPS[app];
    if (!meta) return;
    /* The dock, the drawer, spotlight and every in-app link all come through
       here, so routing the tabbed apps at this one point is enough — no caller
       has to know a window from a tab. */
    if (TABBED[app]) { openTab(app, record); return; }
    const key = meta.solo ? app : app + ':' + ((record && (record.id || record.name)) || 'new');
    setFocus(key);
    setOverview(false);
    setWins((prev) => {
      if (prev.some((w) => w.key === key)) return prev.map((x) => (x.key === key ? Object.assign({}, x, { z: nextZ(prev) }) : x));
      const g = fitFor(meta, spawnAt(prev.length, measured ? deskW : 0), app);
      return prev.concat([{ key: key, app: app, record: record, z: nextZ(prev), max: false, geom: g, spawnIndex: prev.length, hist: [{ app: app, ref: refFor(app, record) }], hi: 0 }]);
    });
  };

  /* Closing must hand focus on, or a cramped desktop — which only paints the
     focused window — would go blank behind a stale key. */
  const close = (key) => {
    setWins((prev) => {
      const next = prev.filter((x) => x.key !== key);
      setFocus((f) => (f === key ? (next.length ? next.reduce((a, b) => (a.z > b.z ? a : b)).key : null) : f));
      return next;
    });
  };
  const closeAll = () => { setWins([]); setFocus(null); };
  const patch = (key, k) => setWins((prev) => prev.map((x) => (x.key === key ? Object.assign({}, x, k) : x)));

  /* A window keeps its own history, like a Finder window: navigating inside it
     pushes an entry, back and forward walk it, and a breadcrumb is just another
     way to go up. Entries store a record REFERENCE rather than the object, so a
     restored session resolves them against current data. */
  const entryOf = (app, record) => ({ app: app, ref: refFor(app, record) });
  const keyOf = (app, record) => (APPS[app] && APPS[app].solo ? app : app + ':' + ((record && (record.id || record.name)) || 'new'));

  /* ---------- tabs ----------

     A tab is what a window used to be: an app, a record, and its own history.
     The window keeps `tabs` and `at`, and MIRRORS the active tab onto its own
     app/record/hist/hi — so the title, the icon, the screen, the dock, the
     overview, back and forward all keep reading exactly what they read before
     and none of them had to learn about tabs. */
  const tabSeq = React.useRef(0);
  const makeTab = (app, record) => ({
    id: 'tb' + (tabSeq.current += 1), app: app, record: record,
    /* Which of the six this tab is, whatever it happens to be showing. The
       label and the icon come from here, so walking into a project does not
       rename the Projects tab. */
    home: homeOf(app),
    fixed: CORE.indexOf(homeOf(app)) !== -1,
    hist: [entryOf(app, record)], hi: 0,
  });
  /* THE SIX ARE THE STRIP, AND THEY ARE ALWAYS IN IT, ALWAYS IN THIS ORDER.
   *
   * Given whatever tabs a window has, this returns the strip it should have:
   * the six in CORE order at the front, each keeping its own history if it
   * already had one, and everything else — a project, an invoice being
   * written — after them in the order it was opened. Every path that builds
   * or restores the workspace goes through here, so there is one answer to
   * what the strip looks like rather than four that can drift. */
  const withCore = (existing) => {
    const had = existing || [];
    const core = CORE.map((app) => {
      const mine = had.filter((t) => (t.home || t.app) === app)[0];
      return mine ? Object.assign({}, mine, { home: app, fixed: true }) : makeTab(app, null);
    });
    /* Anything that belongs in one of the six is not kept beside them: a
       session saved while records opened as their own tabs comes back with
       the strip it should have, not with the leftovers of that shape. What
       the tab was showing is a click away in its home. Only a tab with no
       home at all — nothing today — would survive here. */
    return core.concat(had.filter((t) => !homeOf(t.home || t.app)));
  };
  /* The one place the mirror is written. Every tab mutation goes through it,
     so the window and its active tab can never disagree. */
  const mirrored = (w, tabs, at) => {
    const list = tabs || w.tabs;
    const i = Math.max(0, Math.min(at == null ? w.at : at, list.length - 1));
    const t = list[i];
    return Object.assign({}, w, { tabs: list, at: i, app: t.app, record: t.record, hist: t.hist, hi: t.hi });
  };
  /* Write the window's own app/record/hist back into the tab it came from. */
  const intoTab = (w, patch) => {
    const t = Object.assign({}, w.tabs[w.at], patch);
    return mirrored(w, w.tabs.map((x, n) => (n === w.at ? t : x)), w.at);
  };

  const openTab = (app, record, forceNew) => {
    setFocus(WORKSPACE);
    setOverview(false);
    setWins((prev) => {
      const top = nextZ(prev);
      const me = prev.filter((w) => w.key === WORKSPACE)[0];
      if (!me) {
        const g = fitFor(APPS[app], spawnAt(prev.length, measured ? deskW : 0), app);
        const w = { key: WORKSPACE, z: top, max: false, geom: g, spawnIndex: prev.length };
        /* Even opened by asking for one app, the strip arrives whole. */
        const tabs = withCore(record || CORE.indexOf(app) === -1 ? [makeTab(app, record)] : []);
        const want = tabKeyOf(app, record);
        return prev.concat([mirrored(w, tabs, Math.max(0, tabs.map((t) => tabKeyOf(t.app, t.record)).indexOf(want)))]);
      }
      const raised = Object.assign({}, me, { z: top });
      /* A record goes into the tab it belongs to, pushing onto that tab's own
         history so Back walks out of it. The tab is not renamed and no tab is
         added: the strip is the six. */
      const home = homeOf(app);
      const at0 = home ? me.tabs.map((t) => t.home || t.app).indexOf(home) : -1;
      if (at0 !== -1) {
        const t = me.tabs[at0];
        const same = t.app === app && tabKeyOf(t.app, t.record) === tabKeyOf(app, record);
        if (same) return prev.map((w) => (w.key === WORKSPACE ? mirrored(raised, me.tabs, at0) : w));
        const base = t.hist || [entryOf(t.app, t.record)];
        const hist = base.slice(0, (t.hi == null ? base.length - 1 : t.hi) + 1).concat([entryOf(app, record)]);
        const tabs = me.tabs.map((x, i) => (i === at0
          ? Object.assign({}, x, { app: app, record: record, hist: hist, hi: hist.length - 1 })
          : x));
        return prev.map((w) => (w.key === WORKSPACE ? mirrored(raised, tabs, at0) : w));
      }
      const want = tabKeyOf(app, record);
      const at = me.tabs.map((t) => tabKeyOf(t.app, t.record)).indexOf(want);
      const next = (!forceNew && at !== -1)
        ? mirrored(raised, me.tabs, at)
        : (function () { const tabs = me.tabs.concat([makeTab(app, record)]); return mirrored(raised, tabs, tabs.length - 1); }());
      return prev.map((w) => (w.key === WORKSPACE ? next : w));
    });
  };

  /* OPEN IN NEW WINDOW, MEANING IT.
   *
   * Every record routes to its home tab now, so open() could no longer be the
   * thing behind a menu item promising a window — it put the record in the
   * strip like an ordinary click and the item was a lie. This is the one path
   * that makes a window: its own key, so two records can sit side by side,
   * and `detached` so the restore that folds loose windows into the strip
   * leaves it where the person put it. */
  const openWindow = (app, record) => {
    if (!APPS[app]) return;
    const key = keyOf(app, record);
    setWins((prev) => {
      const top = nextZ(prev);
      if (prev.some((w) => w.key === key)) {
        setFocus(key);
        return prev.map((w) => (w.key === key ? Object.assign({}, w, { z: top }) : w));
      }
      const g = fitFor(APPS[app], spawnAt(prev.length, measured ? deskW : 0), app);
      setFocus(key);
      return prev.concat([{
        key: key, app: app, record: record, z: top, max: false, geom: g,
        spawnIndex: prev.length, hist: [entryOf(app, record)], hi: 0, detached: true,
      }]);
    });
  };

  const selectTab = (n) => setWins((prev) => prev.map((w) => (w.key === WORKSPACE && w.tabs ? mirrored(w, w.tabs, n) : w)));

  const closeTab = (n) => {
    setWins((prev) => {
      const me = prev.filter((w) => w.key === WORKSPACE)[0];
      if (!me || !me.tabs) return prev;
      /* The strip has no close button on these, but middle-click, the tab
         menu and a keyboard shortcut all arrive here too. */
      if (me.tabs[n] && me.tabs[n].fixed) return prev;
      /* The last tab IS the window. */
      if (me.tabs.length <= 1) {
        const next = prev.filter((w) => w.key !== WORKSPACE);
        setFocus((f) => (f === WORKSPACE ? (next.length ? next.reduce((a, b) => (a.z > b.z ? a : b)).key : null) : f));
        return next;
      }
      const tabs = me.tabs.filter((t, i) => i !== n);
      /* Closing the active tab lands on its neighbour, the way it does in a
         browser — not back at the first tab. */
      const at = n < me.at ? me.at - 1 : Math.min(me.at, tabs.length - 1);
      return prev.map((w) => (w.key === WORKSPACE ? mirrored(w, tabs, at) : w));
    });
  };

  /* Keeps the six, drops the rest — "close others" cannot empty the strip of
     the things that are always in it. */
  const closeOtherTabs = (n) => setWins((prev) => prev.map((w) => {
    if (w.key !== WORKSPACE || !w.tabs) return w;
    const keep = withCore(w.tabs[n].fixed ? [] : [w.tabs[n]]);
    const at = Math.max(0, keep.map((t) => t.id).indexOf(w.tabs[n].id));
    return mirrored(w, keep, at);
  }));

  const moveTabOut = (n) => setWins((prev) => {
    const me = prev.filter((w) => w.key === WORKSPACE)[0];
    if (!me || !me.tabs || me.tabs.length <= 1) return prev;
    /* Pulling one of the six out would take it out of the strip, which is the
       one thing the strip promises never happens. */
    if (me.tabs[n] && me.tabs[n].fixed) return prev;
    const t = me.tabs[n];
    const tabs = me.tabs.filter((x, i) => i !== n);
    const at = n < me.at ? me.at - 1 : Math.min(me.at, tabs.length - 1);
    const g = fitFor(APPS[t.app], spawnAt(prev.length, measured ? deskW : 0), t.app);
    const solo = { key: keyOf(t.app, t.record), app: t.app, record: t.record, z: nextZ(prev), max: false, geom: g, spawnIndex: prev.length, hist: t.hist, hi: t.hi, detached: true };
    if (prev.some((w) => w.key === solo.key)) return prev;
    setFocus(solo.key);
    return prev.map((w) => (w.key === WORKSPACE ? mirrored(w, tabs, at) : w)).concat([solo]);
  });

  const navigate = (key, app, record) => {
    if (!APPS[app]) return;
    /* See the note below. */
    const here = wins.filter((x) => x.key === key)[0];
    if (here && here.tabs && homeOf(app)) { openTab(app, record); return; }
    const nextKey = keyOf(app, record);
    setWins((prev) => {
      const me = prev.filter((x) => x.key === key)[0];
      if (!me) return prev;
      /* Inside a tabbed window the tab navigates, not the window: the key
         stays WORKSPACE so the strip keeps its place, and the history that
         back and forward walk is the tab's own. */
      if (me.tabs) {
        /* But a record goes to the tab it belongs to, wherever it was clicked
           from. An invoice opened off a project used to appear INSIDE the
           Projects tab, so the strip said Projects while the screen said
           INV-0142 — two answers to where you are. openTab puts it in
           Invoices and selects that tab, and the breadcrumb says how you got
           there. Handled above, outside setWins, so it is one code path
           whether the home tab is this one or another. */
        const base = me.hist || [entryOf(me.app, me.record)];
        const hist = base.slice(0, (me.hi == null ? base.length - 1 : me.hi) + 1).concat([entryOf(app, record)]);
        return prev.map((x) => (x.key === key ? intoTab(x, { app: app, record: record, hist: hist, hi: hist.length - 1 }) : x));
      }
      if (prev.some((x) => x.key === nextKey && x.key !== key)) {
        const top = prev.reduce((mx, x) => Math.max(mx, x.z), 0) + 1;
        setFocus(nextKey);
        return prev.filter((x) => x.key !== key).map((x) => (x.key === nextKey ? Object.assign({}, x, { z: top }) : x));
      }
      const base = me.hist || [entryOf(me.app, me.record)];
      const hist = base.slice(0, (me.hi == null ? base.length - 1 : me.hi) + 1).concat([entryOf(app, record)]);
      setFocus(nextKey);
      return prev.map((x) => (x.key === key ? Object.assign({}, x, { key: nextKey, app: app, record: record, hist: hist, hi: hist.length - 1 }) : x));
    });
  };

  const step = (key, delta) => {
    setWins((prev) => {
      const me = prev.filter((x) => x.key === key)[0];
      if (!me || !me.hist) return prev;
      const at = (me.hi == null ? me.hist.length - 1 : me.hi) + delta;
      if (at < 0 || at >= me.hist.length) return prev;
      const e = me.hist[at];
      const record = recordFrom(e.ref, IV.clients.concat(extraClients));
      if (me.tabs) return prev.map((x) => (x.key === key ? intoTab(x, { app: e.app, record: record, hi: at }) : x));
      const nextKey = keyOf(e.app, record);
      if (prev.some((x) => x.key === nextKey && x.key !== key)) {
        const top = prev.reduce((mx, x) => Math.max(mx, x.z), 0) + 1;
        setFocus(nextKey);
        return prev.filter((x) => x.key !== key).map((x) => (x.key === nextKey ? Object.assign({}, x, { z: top }) : x));
      }
      setFocus(nextKey);
      return prev.map((x) => (x.key === key ? Object.assign({}, x, { key: nextKey, app: e.app, record: record, hi: at }) : x));
    });
  };

  /* First window opens once the wallpaper has been measured, so its geometry is
     derived from the real box rather than an optimistic first frame. A saved
     session is restored here for the same reason. */
  React.useEffect(() => {
    if (!measured || wins.length || hydrated.current) return;
    hydrated.current = true;
    /* 460x300 is where a window stops, unless the app says otherwise -- and
       the apps that say otherwise are the reason this had to change. Sticky
       Notes sets minW 276 precisely so it can be dragged down to a square of
       paper in a corner; every reload put it back to 460 and the size the
       person chose was gone. The floor is the app's own, and 460 only for the
       screens that never asked for another. */
    const clamp = (g, meta) => ({
      x: Math.max(0, Math.min(g.x, Math.max(0, deskW - 240))),
      y: Math.max(0, Math.min(g.y, Math.max(0, deskH - dockReserve - 120))),
      w: Math.max((meta && meta.minW) || 460, Math.min(g.w, deskW - 8)),
      h: Math.max((meta && meta.minH) || 300, Math.min(g.h, deskH - dockReserve - 8)),
    });
    if (saved && saved.wins && saved.wins.length) {
      const list = saved.wins
        .filter((w) => APPS[w.app])
        /* a staff window in an old session is dropped, not restored */
        .filter((w) => STAFF_ONLY.indexOf(w.app) === -1 || !!staffRole)
        .map((w) => {
          /* Only a window the freelancer resized keeps its own box; every
             other one comes back at the default, in the place it was left. */
          const def = fitFor(APPS[w.app], spawnAt(w.spawnIndex || 0, deskW), w.app);
          const geom = w.sized ? clamp(w.geom, APPS[w.app]) : Object.assign({}, def, { x: clamp(w.geom, APPS[w.app]).x });
          const back = Object.assign({}, w, { geom: geom, record: recordFrom(w.ref, IV.clients.concat(extraClients)) });
          if (!w.tabs || !w.tabs.length) return back;
          /* A tab whose app has since been withdrawn (staff, or an uninstalled
             add-on) is dropped rather than restored as an empty frame. */
          const tabs = w.tabs
            .filter((t) => APPS[t.app])
            .map((t) => Object.assign({}, t, {
              record: recordFrom(t.ref, IV.clients.concat(extraClients)),
              /* A session saved before `home` existed has none; fall back to
                 where what it is showing belongs. */
              home: t.home || homeOf(t.app),
              fixed: CORE.indexOf(t.home || homeOf(t.app)) !== -1,
            }));
          if (!tabs.length) return null;
          tabs.forEach((t) => { const n = Number(String(t.id).replace(/\D/g, '')); if (n > tabSeq.current) tabSeq.current = n; });
          const i = Math.max(0, Math.min(w.at || 0, tabs.length - 1));
          const t = tabs[i];
          return Object.assign(back, { tabs: tabs, at: i, app: t.app, record: t.record, hist: t.hist, hi: t.hi });
        })
        .filter(Boolean);

      /* A session saved before the four apps shared a window comes back as
         four windows. Fold them, once: the point of the change is that the
         desk stops being a pile, and a restore that rebuilds the pile would
         hide the feature behind "close everything first". A tab the person
         deliberately pulled out keeps its own window. */
      const loose = list.filter((w) => !w.tabs && TABBED[w.app] && !w.detached);
      const folded = loose.length ? (function () {
        const keep = list.filter((w) => loose.indexOf(w) === -1);
        const already = keep.filter((w) => w.key === WORKSPACE)[0];
        const made = loose.map((w) => Object.assign(makeTab(w.app, w.record), { hist: w.hist || undefined, hi: w.hi }));
        const tabs = (already ? already.tabs : []).concat(made).map((t) => (t.hist ? t : Object.assign({}, t, { hist: [entryOf(t.app, t.record)], hi: 0 })));
        const base = already || Object.assign({}, loose.reduce((a, b) => (a.z > b.z ? a : b)), { key: WORKSPACE });
        return keep.filter((w) => w.key !== WORKSPACE).concat([mirrored(base, tabs, tabs.length - 1)]);
      }()) : list;
      /* However the session was shaped — folded from loose windows, or a
         workspace saved before the six were fixed, or no workspace at all —
         it comes back with the six in it, in order. */
      const whole = (function () {
        const ws = folded.filter((w) => w.key === WORKSPACE)[0];
        if (ws && ws.tabs) {
          const tabs = withCore(ws.tabs);
          const id = ws.tabs[ws.at] && ws.tabs[ws.at].id;
          const at = Math.max(0, tabs.map((t) => t.id).indexOf(id));
          return folded.map((w) => (w.key === WORKSPACE ? mirrored(w, tabs, at) : w));
        }
        const g = fitFor(APPS.dashboard, spawnAt(folded.length, deskW), 'dashboard');
        const made = { key: WORKSPACE, z: 1, max: false, geom: g, spawnIndex: folded.length };
        return folded.concat([mirrored(made, withCore([]), 0)]);
      }());

      if (whole.length) {
        const list2 = whole;
        setWins(list2);
        setFocus(saved.focus && list2.some((w) => w.key === saved.focus) ? saved.focus : list2.reduce((a, b) => (a.z > b.z ? a : b)).key);
        /* A link asked for an app, and this restore has just replaced every
           window with the ones from last time. Opening it before this point
           is what made ?app= appear to do nothing: the window was there and
           then it was not. */
        if (APPS[linked]) open(linked);
        return;
      }
    }
    /* A first sitting opens on Overview, and Overview is a tab now — so the
       first window is the shared one with a single tab in it, not a loose
       window that would fold into the strip on the next reload and jump. */
    if (TABBED[boot]) {
      const g = fitFor(APPS[boot], spawnAt(0, deskW), boot);
      const tabs = withCore([]);
      const at = Math.max(0, tabs.map((t) => t.app).indexOf(boot));
      setWins([mirrored({ key: WORKSPACE, z: 1, max: false, geom: g, spawnIndex: 0 }, tabs, at)]);
      setFocus(WORKSPACE);
      return;
    }
    setWins([{ key: boot, app: boot, z: 1, max: false, geom: fitFor(APPS[boot], spawnAt(0, deskW), boot), spawnIndex: 0, hist: [{ app: boot, ref: null }], hi: 0 }]);
    setFocus(boot);
  }, [measured]);
  /* A link to one invoice (takeLink in involets-backend.js), opened once the
     windows from last time are back, for the reason given above. */
  React.useEffect(() => {
    const link = measured && window.IVDB && window.IVDB.invoiceLink;
    if (!link) return;
    window.IVDB.invoiceLink = null;
    setPhoneHome(false);
    const inv = link.denied ? null : (IV.invoices || []).filter((i) => i.id === link.id)[0];
    if (inv) { open('invoicePreview', inv); return; }
    open('invoices');
    setToast({ tone: 'warning', message: link.denied
      ? 'You don\u2019t have access to the space ' + link.id + ' is in. Check which account you\u2019re signed in with.'
      : 'We couldn\u2019t find ' + link.id + ' in ' + ((window.IVDB.team && window.IVDB.team.name) || 'your personal space') + '. It may have been deleted.' });
  }, [measured]);


  const setGeom = (key, g) => setWins((prev) => prev.map((x) => {
    if (x.key !== key) return x;
    const geom = Object.assign({}, x.geom, g);
    const resized = geom.w !== x.geom.w || geom.h !== x.geom.h;
    /* Keyed on the window, not on whichever tab happens to be in front, or
       resizing once would save that size against one of four apps at random. */
    if (resized) setSizes((prev) => Object.assign({}, prev, { [x.tabs ? WORKSPACE : x.app]: { w: geom.w, h: geom.h } }));
    return Object.assign({}, x, { geom: geom, sized: x.sized || resized });
  }));
  const resetGeom = (key) => setWins((prev) => prev.map((x) => {
    if (x.key !== key) return x;
    setSizes((prev) => { const next = Object.assign({}, prev); delete next[x.tabs ? WORKSPACE : x.app]; return next; });
    x = Object.assign({}, x, { sized: false });
    return Object.assign({}, x, { max: false, geom: fitFor(APPS[x.app], spawnAt(x.spawnIndex || 0, measured ? deskW : 0), null) });
  }));

  const toLocal = (pt) => {
    const r = deskRef.current ? deskRef.current.getBoundingClientRect() : { left: 0, top: 0 };
    return { x: pt.x - r.left, y: pt.y - r.top };
  };
  const openMenu = (pt, spec) => {
    /* These three own the desk and must be answered first. The drawer and the
       store are browsable, and their rows carry menus of their own. */
    if (newProject || confirm || clientModal) return;
    setMenu(Object.assign({}, spec, toLocal(pt)));
  };

  const p = IV.projectById(timerProject) || IV.projectById('wr') || IV.projects[0] || { id: '', name: 'No project', client: '', tint: 'sky', model: 'hourly', rate: 0 };

  /* Tracked minutes per calendar day. The sample data keys its entries to
     relative days, so anchor those to baseDate() and let the rest of the month
     answer honestly: nothing tracked. */
  const dayTotals = React.useMemo(() => {
    const map = {};
    const key = (dt) => dt.getFullYear() + '-' + dt.getMonth() + '-' + dt.getDate();
    IV.days.forEach((day, i) => {
      const iso = IV.isoForDay(day.key);
      const parsed = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(iso + 'T00:00:00') : null;
      const dt = parsed && !isNaN(parsed)
        ? parsed
        : (function (b) { return new Date(b.getFullYear(), b.getMonth(), b.getDate() - i); })(baseDate());
      const mins = IV.entries.filter((e) => e.day === day.key).reduce((s, e) => s + (e.running ? minutes : e.minutes), 0);
      if (mins) map[key(dt)] = (map[key(dt)] || 0) + mins;
    });
    return map;
  }, [minutes]);
  const minutesOn = (dt) => dayTotals[dt.getFullYear() + '-' + dt.getMonth() + '-' + dt.getDate()] || 0;
  const unbilledProjects = IV.projects.filter((x) => IV.unbilledValue(x) > 0);
  const unbilled = IV.projects.reduce((s, x) => s + IV.unbilledValue(x), 0);
  /* Today, counted rather than quoted: the widget carried a fixed 347 minutes,
     which was wrong the moment anything was tracked and absurd on an empty
     desk. */
  const todayEntries = IV.entries.filter(IV.onToday);
  const todayTracked = todayEntries.reduce((s, e) => s + (e.running && running ? minutes : e.minutes), 0);
  const todayProjectCount = todayEntries.reduce((keys, e) => (keys.indexOf(e.project) === -1 ? keys.concat([e.project]) : keys), []).length;
  const todayNonBillable = todayEntries.filter((e) => !e.billable).reduce((s, e) => s + (e.running ? minutes : e.minutes), 0);
  const todayCaption = !todayTracked
    ? 'Nothing tracked today'
    : todayProjectCount + (todayProjectCount === 1 ? ' project' : ' projects')
      + (todayNonBillable ? ' \u00b7 ' + (todayNonBillable >= 60 ? Math.floor(todayNonBillable / 60) + 'h ' : '') + (todayNonBillable % 60) + 'm non-billable' : '');
  /* an archived client's invoices raise no notices */
  const overdue = IV.invoices.filter((i) => i.status === 'overdue' && !(IV.invoiceArchived && IV.invoiceArchived(i)));
  const focused = wins.find((w) => w.key === focus);
  /* z-order as a position in a band: the raise counter can grow forever, and a
     window whose z-index passed 800 used to paint over the context menu. */
  const zOrder = wins.slice().sort((a, b) => a.z - b.z).map((w) => w.key);
  /* A window kept on top sits in the pinned band, above the ordinary stack. */
  const windowZ = (w) => (onTop['win:' + w.app]
    ? C.Z.widgetPinned - 1
    : Math.min(C.Z.windowTop, C.Z.windowBase + Math.max(0, zOrder.indexOf(w.key))));
  /* An app with a tab open is open, even when another tab is in front — the
     dock dot would otherwise go out as soon as you switched tabs.
     A tab is counted as the app it IS, not the page it happens to be showing:
     the Projects tab stays the Projects tab while you read a project inside
     it, so its dock tile keeps its dot instead of going dark. */
  const openApps = wins.reduce((list, w) => list.concat(w.tabs ? w.tabs.map((t) => t.home || t.app) : [w.app]), []);
  /* the dock only ever shows what this account may open */
  const dockShown = dock.filter((id) => STAFF_ONLY.indexOf(id) === -1 || !!staffRole);
  const wall = WALLPAPERS.filter((w) => w.id === paper)[0] || DEFAULT_WALL;
  /* The phone's page behind the desk and Safari's two bars follow the
     wallpaper: app.html reads these three off the root (.iv-edge). */
  React.useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty('--iv-wall-phone', wallImage({ ...wall, cuts: { ...wall.cuts, desk: wall.cuts.small } }));
    root.setProperty('--iv-edge-top', wall.edges.top);
    root.setProperty('--iv-edge-foot', wall.edges.foot);
  }, [wall.id]);

  /* Notifications: the four things that would actually make a freelancer act,
     each one opening the record it is about. */
  /* What staff have announced, read straight from the table. RLS hands an
     ordinary account only the live ones, so nothing in draft can leak out of
     the console. The console's own copy promises these land in the
     Notification Centre — before this they landed nowhere. */
  const [announcements, setAnnouncements] = React.useState([]);
  React.useEffect(() => {
    let alive = true;
    const db = window.IVDB;
    if (!db || !db.online || !db.auth || !db.auth.announcements) return undefined;
    db.auth.announcements()
      .then((list) => { if (alive) setAnnouncements(list || []); })
      .catch(() => {});
    return () => { alive = false; };
  }, []);
  /* Who a line is for. Every audience the console offers is answered here;
     one it could not answer would be a promise the desk quietly drops. */
  const forMe = (a) => {
    const who = a.who || 'Everyone';
    if (who === 'Active workspaces only') return IV.projects.length > 0;
    if (who === 'Workspaces that invoice in EUR') return (IV.business.currencyCode || '') === 'EUR';
    if (who === 'New this month') {
      const me = window.IVDB && window.IVDB.auth && window.IVDB.auth.me && window.IVDB.auth.me();
      if (!me || !me.onboarded_at) return false;
      const d = new Date(me.onboarded_at);
      const now = new Date();
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    }
    return true;
  };
  const newsNotes = announcements.filter((a) => a.state !== 'draft' && forMe(a)).slice(0, 5).map((a) => ({
    id: 'an-' + a.id,
    kind: 'news',
    icon: 'megaphone',
    tint: 'lavender',
    title: a.title,
    body: a.body || '',
    when: a.when ? new Date(a.when).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '',
    action: () => undefined,
  }));

  /* The most recently settled invoice, read off the record rather than named
     in the source. This line used to be the sample's INV-0139 for $856.80
     from Northgate Clinic, printed for anybody whose fourth invoice existed. */
  const lastPaid = IV.invoices
    .filter((i) => i.status === 'paid')
    .slice()
    .sort((a, b) => String(b.paidAt || '').localeCompare(String(a.paidAt || '')))[0] || null;
  /* The hourly project with the most time tracked but not yet invoiced. This
     was the sample's Website Rewrite with its 8h 15m, hard-coded. */
  const topUnbilled = IV.projects
    .filter((x) => x.model === 'hourly' && (x.trackedMinutes || 0) - (x.billedMinutes || 0) >= 30)
    .map((x) => {
      const mins = (x.trackedMinutes || 0) - (x.billedMinutes || 0);
      return { p: x, mins: mins, value: Math.round((mins / 60) * Number(x.rate || 0) * 100) / 100 };
    })
    .sort((a, b) => b.mins - a.mins)[0] || null;
  const coreNotes = [
    overdue.length ? { id: 'n-overdue', kind: 'overdue', icon: 'clock-alert', tint: 'coral', title: overdue[0].id + ' is ' + overdue[0].daysOverdue + ' days late', body: overdue[0].client, when: overdue[0].due && IV.shortDate ? 'due ' + IV.shortDate(overdue[0].due) : 'today', action: () => open('invoicePreview', overdue[0]) } : null,
    lastPaid ? { id: 'n-paid-' + lastPaid.id, icon: 'circle-check', tint: 'sage', title: lastPaid.id + ' was marked paid', body: window.IVCUR.format(lastPaid.amount, lastPaid.currency || IV.business.currency) + ' \u00b7 ' + lastPaid.client, when: lastPaid.paidOn || 'recently', action: () => open('invoicePreview', lastPaid) } : null,
    topUnbilled ? { id: 'n-unbilled-' + topUnbilled.p.id, kind: 'unbilled', icon: 'circle-dashed', tint: 'butter', title: topUnbilled.p.name + ' has ' + Math.floor(topUnbilled.mins / 60) + 'h ' + String(topUnbilled.mins % 60).padStart(2, '0') + 'm unbilled', body: window.IVCUR.format(topUnbilled.value, IV.business.currency) + ' ready to invoice', when: 'today', action: () => open('createInvoice', topUnbilled.p) } : null,
    running ? { id: 'n-timer', kind: 'timer', icon: 'timer', tint: 'lavender', title: 'The timer has been running ' + Math.floor(minutes / 60) + 'h ' + String(minutes % 60).padStart(2, '0') + 'm', body: p.name, when: 'now', action: () => open('time') } : null,
  ].filter(Boolean);
  /* A recurring project drafted an invoice: one notice per draft still
     waiting to be reviewed, newest first, for the last six weeks of them.
     The server also emails it, unless that is switched off. */
  const recurringNotes = (IV.invoices || [])
    .filter((i) => i.schedule && i.status === 'draft' && i.issued && i.issued >= (IV.isoForDay ? (() => { const d = new Date(IV.isoForDay('today') + 'T00:00:00'); d.setDate(d.getDate() - 42); return d.toISOString().slice(0, 10); })() : '0000'))
    .sort((a, b) => String(b.issued).localeCompare(String(a.issued)))
    .slice(0, 6)
    .map((i) => ({
      id: 'r-' + i.id, kind: 'recurring', icon: 'repeat', tint: 'sky',
      title: i.id + ' is ready to review',
      body: (IV.invoiceProjectLine ? IV.invoiceProjectLine(i) : i.project) + ' \u00b7 drafted by its schedule',
      when: IV.shortDate ? IV.shortDate(i.issued) : i.issued,
      action: () => open('invoicePreview', i),
    }));
  /* A support reply belongs in the centre like anything else waiting on you,
     and opens the thread it is about. */
  const supportNotes = (window.IVSUP ? window.IVSUP.mine(session.email) : [])
    .filter((t) => window.IVSUP.isUnread(t, 'user'))
    .slice(0, 3)
    .map((t) => {
      const last = t.messages[t.messages.length - 1];
      return {
        id: 's-' + t.id + '-' + last.id, kind: 'support', icon: 'life-buoy', tint: 'sage',
        title: 'Involets replied on ' + t.id,
        body: last.body.length > 90 ? last.body.slice(0, 87) + '…' : last.body,
        when: last.when,
        action: () => open('support'),
      };
    });
  /* An installed app may add one line to the centre — the same shape as the
     core notices, so it reads as part of the app rather than a plug-in panel. */
  const addonNotes = installed.map((id) => {
    const a = window.IVADD.byId(id);
    if (!a || !a.notify) return null;
    const n = a.notify(addonData[id]);
    return n ? Object.assign({ id: 'a-' + id, action: () => open('addon:' + id) }, n) : null;
  }).filter(Boolean);
  /* An available update is something waiting on you, so it reads as a notice
     like any other — and opens the product page that can act on it. */
  const updateNotes = installed.map((id) => {
    const a = window.IVADD.byId(id);
    if (!a || !a.update) return null;
    if ((appVersions[id] || a.version) === a.update.version) return null;
    return {
      id: 'u-' + id, icon: 'circle-fading-arrow-up', tint: a.tint,
      title: a.name + ' ' + a.update.version + ' is available',
      body: a.update.notes[0],
      when: a.update.updated,
      action: () => { setStoreView(id); open('appstore'); },
    };
  }).filter(Boolean);
  /* Each switch removes a source rather than hiding rows after the fact, so a
     silenced category never counts toward the badge either. */
  const notes = (notif.on === false ? [] : []
    .concat(newsNotes)
    .concat(notif.apps === false ? [] : eventNotes)
    .concat(supportNotes)
    .concat(notif.recurring === false ? [] : recurringNotes)
    .concat(coreNotes.filter((n) => {
      if (n.kind === 'overdue') return notif.overdue !== false;
      if (n.kind === 'unbilled') return notif.unbilled !== false;
      if (n.kind === 'timer') return notif.timer !== false;
      return true;
    }))
    .concat(notif.apps === false ? [] : updateNotes)
    .concat(notif.fromApps === false ? [] : addonNotes));
  const fresh = notes.filter((n) => readNotes.indexOf(n.id) === -1).slice(0, 50);
  const readList = notes.filter((n) => readNotes.indexOf(n.id) !== -1).slice(0, notif.keep || 150);
  const unread = fresh.length;
  const markRead = (id) => setReadNotes((prev) => (prev.indexOf(id) === -1 ? prev.concat([id]) : prev));

  /* Clients can be created and edited from the desktop, including from inside
     the new-project dialog — which steps aside and comes back with the new
     client selected. */
  /* archived clients stay out of every picker and search */
  const allClients = IV.clients.filter((c) => !c.archived).concat(extraClients);
  const openClientModal = (spec) => {
    const c = spec.client;
    setClientDraft({
      name: c ? c.name : (typeof spec.prefillName === 'string' ? spec.prefillName : ''),
      contact: c && c.contact ? c.contact : '',
      email: c && c.email ? c.email : '',
      address: c && c.address ? c.address : '',
      phone: c && c.phone ? c.phone : '',
      website: c && c.website ? c.website : '',
      currency: (c && c.currency) || 'USD',
      logo: (c && c.logo) || '',
    });
    setClientModal({ mode: spec.mode, client: c || null, returnTo: spec.returnTo || null, forProject: spec.forProject || null });
  };
  const closeClientModal = () => {
    const back = clientModal && clientModal.returnTo === 'project';
    setClientModal(null);
    if (back) setNewProject(true);
  };
  const saveClient = () => {
    const spec = clientModal;
    if (!spec) return;
    if (spec.mode === 'new') {
      const c = IV.addClient(clientDraft);
      if (spec.returnTo === 'project') setDraft((d) => Object.assign({}, d, { client: c.id }));
      if (spec.returnTo === 'assign' && spec.forProject) {
        IV.updateProject(spec.forProject.id, { clientId: c.id });
        setClientPick(null);
        setToast({ tone: 'success', message: c.name + ' added to ' + spec.forProject.name });
      } else {
        setToast({ tone: 'success', message: c.name + ' added' });
      }
    } else {
      if (spec.client) IV.updateClient(spec.client.id, clientDraft);
      setToast({ tone: 'success', message: (clientDraft.name || 'Client') + ' updated' });
    }
    setClientModal(null);
    if (spec.returnTo === 'project') setNewProject(true);
  };

  /* The desktop no longer holds shortcuts. Dragging a project onto it to
     keep it there, the icons that made, and everything that pinned, resolved,
     drew or removed one are all gone: only widgets live on the desk now. */

  /* ---------- projects: archive, restore, delete ---------- */
  const archiveProject = (pr) => {
    setProjectState((st) => ({ archived: st.archived.indexOf(pr.id) === -1 ? st.archived.concat([pr.id]) : st.archived, deleted: st.deleted }));
    setToast({ tone: 'neutral', message: pr.name + ' archived', actionLabel: 'Undo' });
  };
  const restoreProject = (pr) => {
    setProjectState((st) => ({ archived: st.archived.filter((id) => id !== pr.id), deleted: st.deleted.filter((id) => id !== pr.id) }));
    setToast({ tone: 'success', message: pr.name + ' restored' });
  };
  /* What a window showed is gone. The one with the tabs goes back to the list;
     closing it would take Overview, Timesheet and the rest away too. */
  const leaveRecord = (id, list) => wins.filter((w) => w.record && w.record.id === id)
    .forEach((w) => (w.tabs ? navigate(w.key, list) : close(w.key)));
  const deleteProject = (pr) => setConfirm({
    title: 'Delete ' + pr.name + '?',
    description: 'It goes to the trash with its time entries and invoices. Its numbers drop out of every total until you put it back.',
    confirmLabel: 'Delete project',
    cancelLabel: 'Keep it',
    onConfirm: () => {
      IV.trashAdd('project', { id: pr.id, name: pr.name, client: pr.client });
      /* Now, not on the next render: the store carries the project's entries
         and invoices into the item just made. */
      IV.deleteProjects([pr.id]);
      setProjectState((st) => ({ archived: st.archived.filter((id) => id !== pr.id), deleted: st.deleted.concat([pr.id]) }));
      leaveRecord(pr.id, 'projects');
      setToast({ tone: 'neutral', message: pr.name + ' deleted', actionLabel: 'Undo' });
    },
  });
  const purgeProject = (pr) => setConfirm({
    title: 'Delete ' + pr.name + ' for good?',
    description: 'Its time entries go with it. You can\u2019t undo this.',
    confirmLabel: 'Delete for good',
    cancelLabel: 'Keep it',
    tone: 'danger',
    onConfirm: () => {
      IV.purgeProject(pr.id);
      setProjectState((st) => ({ archived: st.archived.filter((id) => id !== pr.id), deleted: st.deleted.filter((id) => id !== pr.id) }));
      setToast({ tone: 'neutral', message: pr.name + ' is gone' });
    },
  });

  /* ---------- trash ----------
     Restoring has to undo the deletion the same way it was made: an invoice
     goes back into its list, a project comes off the deleted register, and a
     client brings back the projects that went with it. */
  const restoreTrash = (t) => {
    const e = IV.trashTake(t.tid);
    if (!e) return;
    if (e.kind === 'invoice') IV.invoices.unshift(e.rec);
    if (e.kind === 'client') {
      IV.clients.push(e.rec);
      /* Its projects come back with the time and invoices they took. */
      IV.restoreProjects(e.projects || [], e);
      if (e.projects && e.projects.length) {
        setProjectState((st) => ({ archived: st.archived, deleted: st.deleted.filter((id) => e.projects.indexOf(id) === -1) }));
      }
    }
    if (e.kind === 'project') {
      IV.restoreProjects([e.rec.id], e);
      setProjectState((st) => ({ archived: st.archived, deleted: st.deleted.filter((id) => id !== e.rec.id) }));
    }
    IV.recount();
    IV.bump();
    setToast({ tone: 'success', message: (e.rec.name || e.rec.id) + ' is back' });
  };
  const purgeTrash = (t) => setConfirm({
    title: 'Delete ' + (t.rec.name || t.rec.id) + ' for good?',
    description: 'You can\u2019t undo this.',
    confirmLabel: 'Delete for good',
    cancelLabel: 'Keep it',
    tone: 'danger',
    onConfirm: () => {
      const gone = t.kind === 'project' ? [t.rec.id] : t.kind === 'client' ? (t.projects || []) : [];
      gone.forEach((id) => IV.purgeProject(id));
      if (gone.length) setProjectState((st) => ({ archived: st.archived.filter((id) => gone.indexOf(id) === -1), deleted: st.deleted.filter((id) => gone.indexOf(id) === -1) }));
      IV.trashPurge(t.tid);
      setToast({ tone: 'neutral', message: (t.rec.name || t.rec.id) + ' is gone' });
    },
  });
  const emptyTrash = () => setConfirm({
    title: 'Empty the trash?',
    description: (IV.trash || []).length + ((IV.trash || []).length === 1 ? ' item goes' : ' items go') + ' for good. You can\u2019t undo this.',
    confirmLabel: 'Empty trash',
    cancelLabel: 'Keep it',
    tone: 'danger',
    onConfirm: () => {
      const gone = [];
      (IV.trash || []).forEach((t) => {
        if (t.kind === 'project') gone.push(t.rec.id);
        if (t.kind === 'client') (t.projects || []).forEach((id) => gone.push(id));
      });
      gone.forEach((id) => IV.purgeProject(id));
      if (gone.length) setProjectState((st) => ({ archived: st.archived.filter((id) => gone.indexOf(id) === -1), deleted: st.deleted.filter((id) => gone.indexOf(id) === -1) }));
      IV.trashEmpty();
      setToast({ tone: 'neutral', message: 'Trash emptied' });
    },
  });
  /* Archiving a client takes its projects and invoices out of the lists with
     it; unarchiving brings them back. A running timer on one of its projects
     has to stop first. */
  const archiveClient = (c) => {
    const own = (IV.projectsAll || IV.projects).filter((p) => p.clientId === c.id && projectState.deleted.indexOf(p.id) === -1);
    if (own.some((p) => running && timerProject === p.id)) { setToast({ tone: 'warning', message: 'Stop the timer on ' + c.name + "'s project first" }); return; }
    const bills = IV.invoices.filter((i) => i.clientId === c.id).length;
    const parts = [own.length ? own.length + (own.length === 1 ? ' project' : ' projects') : '', bills ? bills + (bills === 1 ? ' invoice' : ' invoices') : ''].filter(Boolean);
    setConfirm({
      title: 'Archive ' + c.name + '?',
      description: (parts.length ? 'Its ' + parts.join(' and ') + ' are archived with it. ' : '') + 'Its earnings still count in Reports, and you can unarchive it any time from Clients → Archived.',
      confirmLabel: 'Archive client',
      cancelLabel: 'Keep it',
      tone: 'neutral',
      onConfirm: () => {
        IV.setClientArchived(c.id, true);
        setToast({ tone: 'neutral', message: c.name + ' archived', actionLabel: 'Undo', onAction: () => IV.setClientArchived(c.id, false) });
      },
    });
  };
  const unarchiveClient = (c) => {
    IV.setClientArchived(c.id, false);
    setToast({ tone: 'success', message: c.name + ' is back, with its projects and invoices' });
  };
  const deleteClient = (c) => {
    const own = (IV.projectsAll || IV.projects).filter((p) => p.clientId === c.id && projectState.deleted.indexOf(p.id) === -1);
    setConfirm({
      title: 'Delete ' + c.name + '?',
      description: own.length
        ? 'Its ' + own.length + (own.length === 1 ? ' project goes' : ' projects go') + ' to the trash too. You can put all of it back.'
        : 'It moves to the trash. You can put it back.',
      confirmLabel: 'Delete client',
      cancelLabel: 'Keep it',
      onConfirm: () => {
        IV.trashAdd('client', c, { projects: own.map((p) => p.id) });
        IV.clients = IV.clients.filter((x) => x.id !== c.id);
        if (own.length) IV.deleteProjects(own.map((p) => p.id));
        if (own.length) setProjectState((st) => ({ archived: st.archived, deleted: st.deleted.concat(own.map((p) => p.id)) }));
        leaveRecord(c.id, 'clients');
        IV.recount();
        IV.bump();
        setToast({ tone: 'neutral', message: c.name + ' moved to the trash' });
      },
    });
  };

  /* ---------- everything, searchable ---------- */
  const activeProjects = (IV.projectsAll || IV.projects).filter((pr) => projectState.deleted.indexOf(pr.id) === -1);
  const spotlightItems = []
    .concat(['dashboard', 'time', 'projects', 'clients', 'invoices', 'reports', 'settings', 'brand'].map((id) => ({
      id: 'app:' + id, kind: 'Apps', app: id, label: APPS[id].label, meta: 'Open the ' + APPS[id].label.toLowerCase() + ' window',
      icon: APPS[id].icon, tint: APPS[id].tint, suggested: true, action: () => open(id),
    })))
    .concat(installed.map((id) => {
      const a = window.IVADD.byId(id);
      if (!a) return null;
      return { id: 'addon:' + id, kind: 'Apps', app: 'addon:' + id, label: a.name, meta: a.tagline, icon: a.icon, tint: a.tint, action: () => open('addon:' + id) };
    }).filter(Boolean))
    .concat(activeProjects.map((pr) => ({
      id: 'proj:' + pr.id, kind: 'Projects', label: pr.name + (pr.archived ? ' · archived' : ''), meta: pr.client + ' · ' + (pr.model === 'hourly' ? IV.business.currency + pr.rate + '/hour' : 'fixed ' + IV.business.currency + Number(pr.price).toLocaleString('en-US')),
      icon: 'folder', tint: pr.tint, right: IV.unbilledValue(pr) ? IV.business.currency + Math.round(IV.unbilledValue(pr)).toLocaleString('en-US') : '',
      suggested: pr.id === timerProject, action: () => open('projectDetail', pr),
    })))
    .concat(allClients.map((c) => ({
      id: 'cl:' + c.id, kind: 'Clients', label: c.name, meta: (c.contact || '') + (c.email ? ' · ' + c.email : ''),
      icon: 'building-2', tint: 'peach', action: () => open('clientDetail', c),
    })))
    .concat(IV.invoices.map((inv) => ({
      id: 'inv:' + inv.id, kind: 'Invoices', label: inv.id + ' · ' + inv.client, meta: inv.project + ' · ' + inv.status,
      icon: 'receipt-text', tint: inv.status === 'overdue' ? 'coral' : 'cream', right: IV.business.currency + inv.total.toLocaleString('en-US'),
      suggested: inv.status === 'overdue', action: () => open('invoicePreview', inv),
    })))
    .concat(IV.entries.map((e) => {
      const pr = IV.projectById(e.project) || { name: '', tint: 'sky' };
      return {
        id: 'ent:' + e.id, kind: 'Time', label: e.description, meta: pr.name + ' · ' + (IV.days.filter((d) => d.key === e.day)[0] || { label: '' }).label,
        icon: 'clock', tint: pr.tint, right: Math.floor(e.minutes / 60) + 'h ' + String(e.minutes % 60).padStart(2, '0') + 'm',
        action: () => open('time'),
      };
    }))
    .concat([
      { id: 'set:business', kind: 'Settings', label: 'Business details', meta: 'Name, address, contact', icon: 'building-2', tint: 'cream', action: () => open('settings') },
      { id: 'set:invoicing', kind: 'Settings', label: 'Invoicing defaults', meta: 'Numbering, currency, tax, payment', icon: 'file-text', tint: 'cream', action: () => open('settings') },
      { id: 'set:tracking', kind: 'Settings', label: 'Time tracking', meta: 'Billable default, rounding, formats', icon: 'clock', tint: 'cream', action: () => open('settings') },
      { id: 'set:account', kind: 'Settings', label: 'Account and security', meta: 'Password, two-step, devices', icon: 'user', tint: 'cream', action: () => open('settings') },
      { id: 'set:brand', kind: 'Settings', label: 'Brand and appearance', meta: 'Logo, colors, fonts', icon: 'palette', tint: 'peach', action: () => open('brand') },
      { id: 'set:wall', kind: 'Settings', label: 'Change wallpaper', meta: 'The picture behind your desk', icon: 'image', tint: 'lavender', action: () => { setSettingsTab('wallpaper'); open('settings'); } },
    ]);

  /* The host contract every app receives: real data, and the actions that
     reach back into the core app. */
  const addonCtx = {
    get projects() { return IV.projects; },
    get clients() { return allClients; },
    get invoices() { return IV.invoices; },
    currency: IV.business.currency,
    /* These were two literals -- 9 September 2026, 14:20 -- which disagreed
       with the frozen date the REST of the desk uses by two days, and with
       the reader's own clock by however long it has been. An add-on asking
       the desk what day it is got a different answer from the menu bar above
       it. baseDate() is that one answer, and the phone's ctx already reads
       the store the same way. Getters, so an app that keeps its ctx does not
       keep a "now" from whenever the desk mounted. */
    get today() { return IV.isoForDay('today'); },
    get now() { return baseDate().getTime(); },
    openClient: (c) => c && open('clientDetail', c),
    openProject: (p) => p && open('projectDetail', p),
    openInvoice: (i) => i && open('invoicePreview', i),
    newInvoice: () => open('createInvoice'),
    toast: setToast,
    /* the whole data module, for apps that need business settings or the
       derived helpers rather than just the three lists */
    get IV() { return IV; },
    /* window and timer control, used by Terminal */
    open: (id, record) => open(id, record),
    get running() { return running; },
    get minutes() { return minutes; },
    toggleTimer: () => toggleTimer(),
  };
  const addonState = (id) => {
    if (installing && installing.id === id) return { phase: installing.phase, pct: installing.pct, message: installing.message, mode: installing.mode };
    const app = window.IVADD.byId(id);
    if (app && app.unavailable) return { phase: 'unavailable' };
    /* A bundled app is installed as a matter of fact, not as a matter of
       record: it does not depend on the saved list having caught up. */
    if (installed.indexOf(id) === -1 && !isBundled(id)) return { phase: 'available' };
    /* Installed, and possibly behind: the version on disk against the version
       the catalog now publishes. */
    const have = appVersions[id] || (app && app.version);
    const stale = !!(app && app.update && have !== app.update.version);
    return { phase: 'installed', version: have, update: stale ? app.update : null };
  };
  const dataFor = (id) => addonData[id];
  const saveAddon = (id) => (next) => setAddonData((prev) => Object.assign({}, prev, { [id]: next }));

  /* Installing is instant, and that is exactly why it is paced: a desktop app
     that appears with no ceremony does not feel installed. Four to eight
     seconds, with the messages a real installer would show.

     One pipeline runs installs and updates, because they are the same job with
     different copy and a different ending — and either can fail, so failure is
     a phase of this machine rather than a special case bolted beside it. */
  const runInstall = (app, mode) => {
    const updating = mode === 'update';
    const target = updating ? app.update : null;
    const total = 4000 + Math.random() * 4000;
    const started = Date.now();
    /* An app that fetches on install cannot succeed with no connection. The
       failure is decided up front but shown at a believable point, because a
       real installer discovers it partway through. */
    const failAt = (!online && app.needsNetwork) ? 55 + Math.random() * 20 : null;
    setInstalling({ id: app.id, phase: updating ? 'updating' : 'installing', pct: 0, message: (updating ? UPDATE_MESSAGES : INSTALL_MESSAGES)[0], mode: mode });
    const tick = setInterval(() => {
      const t = Math.min(1, (Date.now() - started) / total);
      /* eased, so the bar slows near the end rather than stalling at 100 */
      const pct = Math.round((1 - Math.pow(1 - t, 2)) * 100);
      const set = updating ? UPDATE_MESSAGES : INSTALL_MESSAGES;
      const msg = set[Math.min(set.length - 1, Math.floor(t * set.length))];
      if (failAt !== null && pct >= failAt) {
        clearInterval(tick);
        setInstalling({
          id: app.id, phase: 'failed', pct: pct, mode: mode,
          message: app.name + ' needs a connection to finish ' + (updating ? 'updating' : 'installing') + '.',
        });
        return;
      }
      setInstalling((cur) => (cur && cur.id === app.id ? Object.assign({}, cur, { pct: pct, message: msg }) : cur));
      if (t >= 1) {
        clearInterval(tick);
        if (updating) {
          setAppVersions((prev) => Object.assign({}, prev, { [app.id]: target.version }));
          setInstalling(null);
          setToast({ tone: 'success', message: app.name + ' updated to ' + target.version });
          logEvent({ icon: app.icon, tint: app.tint, title: app.name + ' updated to ' + target.version, body: target.notes[0], opens: 'addon:' + app.id });
        } else {
          setInstalled((prev) => (prev.indexOf(app.id) === -1 ? prev.concat([app.id]) : prev));
          setAppVersions((prev) => Object.assign({}, prev, { [app.id]: app.version }));
          setInstalling(null);
          setToast({ tone: 'success', message: app.name + ' installed · added to your App Drawer' });
          logEvent({ icon: app.icon, tint: app.tint, title: app.name + ' installed', body: 'Added to your App Drawer · click to open', opens: 'addon:' + app.id });
        }
      }
    }, 220);
  };

  const installAddon = (app) => {
    if (installing || installed.indexOf(app.id) !== -1) return;
    if (!window.IVADD.installable(app)) return;
    runInstall(app, 'install');
  };
  const updateAddon = (app) => {
    if (installing || !app.update) return;
    runInstall(app, 'update');
  };
  const retryInstall = () => {
    if (!installing || installing.phase !== 'failed') return;
    const app = window.IVADD.byId(installing.id);
    const mode = installing.mode;
    setInstalling(null);
    /* a beat, so the retry reads as a new attempt rather than a stutter */
    setTimeout(() => runInstall(app, mode), 160);
  };
  const dismissFailure = () => setInstalling(null);

  /* However the request arrives. Every surface below hides the control for a
     bundled app, but a hidden control is not a guarded one. */
  const uninstallAddon = (app) => ((app && isBundled(app.id)) ? undefined : setConfirm({
    title: 'Uninstall ' + app.name + '?',
    description: 'You can install it again anytime from the App Store.',
    confirmLabel: 'Uninstall',
    cancelLabel: 'Keep it',
    onConfirm: () => {
      setInstalling({ id: app.id, phase: 'uninstalling', pct: 100, message: 'Removing…' });
      setTimeout(() => {
        setInstalled((prev) => prev.filter((x) => x !== app.id));
        setAddonWidgets((prev) => prev.filter((x) => x !== app.id));
        setDock((prev) => prev.filter((x) => x !== 'addon:' + app.id));
        wins.filter((w) => w.app === 'addon:' + app.id).forEach((w) => close(w.key));
        setInstalling(null);
        setToast({ tone: 'neutral', message: app.name + ' uninstalled' });
      }, 700);
    },
  }));

  const toggleAddonWidget = (id) => setAddonWidgets((prev) => {
    const on = prev.indexOf(id) !== -1;
    const app = window.IVADD.byId(id);
    setToast({ tone: 'neutral', message: on ? app.name + ' widget removed' : app.name + ' widget added to the desk' });
    return on ? prev.filter((x) => x !== id) : prev.concat([id]);
  });

  /* A tile's menu is derived from the tile: only an installed app can be
     uninstalled, only a widget-bearing one offers a widget, and the last
     dock tile cannot be removed. */
  const tileMenuFor = (a) => {
    const items = [
      { id: 'open', label: 'Open ' + a.label, icon: a.icon, onSelect: () => { setDrawer(false); open(a.id); } },
      { divider: true },
      a.pinned
        ? (DOCK_FIXED.indexOf(a.id) === -1
          ? { id: 'unpin', label: 'Remove from Dock', icon: 'pin-off', onSelect: () => unpinApp(a.id) }
          : null)
        : { id: 'pin', label: 'Add to Dock', icon: 'pin', onSelect: () => pinApp(a.id) },
    ].filter(Boolean);
    if (a.hasWidget) {
      items.push({ id: 'widget', label: a.widgetOn ? 'Remove desk widget' : 'Add desk widget', icon: 'layout-dashboard', onSelect: () => toggleAddonWidget(a.addon) });
    }
    if (a.addon && !isBundled(a.addon)) {
      items.push({ divider: true });
      items.push({ id: 'uninstall', label: 'Uninstall', icon: 'trash-2', danger: true, onSelect: () => { setDrawer(false); uninstallAddon(window.IVADD.byId(a.addon)); } });
    }
    return items;
  };

  const pinApp = (id) => {
    if (dock.indexOf(id) !== -1) return;
    setDock((prev) => prev.concat([id]));
    setToast({ tone: 'success', message: APPS[id].label + ' pinned to the dock' });
  };
  const unpinApp = (id) => {
    /* However the request arrives. The menus no longer offer it for these
       six, but the dock is also handed this as onUnpin for its own drag-off
       gesture, and a guard on the menu is not a guard on the behaviour. */
    if (DOCK_FIXED.indexOf(id) !== -1) return;
    if (dock.length <= 1) return;
    setDock((prev) => prev.filter((x) => x !== id));
    setToast({ tone: 'neutral', message: APPS[id].label + ' removed from the dock', actionLabel: 'Undo' });
  };

  /* The one sanctioned script moment in the app: when nothing is outstanding,
     the desk says so in handwriting. It is not a badge and not a score — it
     appears once, on the event, and is torn off. */
  /* Marking an invoice paid is the best thing that happens in this product, so
     it gets three things at once: the stamp on the document, coins into the
     wallet, and — the first time ever, and again when a month beats every
     month before it — a short celebration. */
  const unmarkPaid = (inv) => {
    /* What it says depends on where the invoice landed: back to outstanding
       if it had been sent, back to a draft if the payment was recorded
       against a document that never went out. */
    const back = IV.unmarkPaid(inv.id);
    setToast({
      tone: 'neutral',
      message: inv.id + (back && back.status === 'draft' ? ' is a draft again' : ' is outstanding again'),
    });
  };
  const markPaid = (inv) => {
    /* Through the store, not by hand. This used to set status on whatever
       object it was handed and stamp a fixed '9 Sep 2026' — and once the desk
       syncs, IV.invoices holds fresh objects, so the one the window is
       carrying is a stale copy that is not in the array. The status changed on
       screen, the array never did, and the next write put the old value back.
       markInvoicePaid finds it by id and dates it today. */
    IV.markInvoicePaid(inv.id);
    /* Just the note: no coins, no celebration (October 2026). */
    setToast({ tone: 'success', message: inv.id + ' marked paid' });
  };

  /* Exporting builds the PDF straight away. It used to wait for a printer
     animation to finish first, and that animation restarted its timers on
     every redraw of the desk (the menu-bar clock redraws it each second), so
     it never finished and the export hung on "Preparing document…". */
  const exportInvoice = (inv, onDone) => {
    if (printing) return;
    const live = IV.invoices.filter((i) => i.id === inv.id)[0] || inv;
    const p = { id: live.id, done: onDone, record: live };
    setPrinting(p);
    setToast({ tone: 'neutral', message: 'Exporting ' + live.id + '.pdf…' });
    (() => {
      const inv = p.record;
      if (!window.IVPDF) {
        setToast({ tone: 'danger', message: 'We couldn\u2019t make the PDF' });
        setPrinting(null);
        if (p.done) p.done();
        return;
      }
      window.IVPDF.download(inv, {
        business: IV.business,
        brand: brandNow,
        client: IV.clients.filter((c) => c.id === inv.clientId)[0] || {},
        payMethods: payNow,
        pageSize: docPageSize,
        /* No currencySymbol: the invoice's own currency decides (involets-pdf.js). */
        issued: inv.issued,
        due: inv.due,
      }).then(() => {
        setToast({ tone: 'success', message: p.id + '.pdf saved to your downloads' });
      }).catch((e) => {
        /* Named, because "something went wrong" on an invoice a client is
           waiting for is not an answer. */
        setToast({ tone: 'danger', message: 'We couldn\u2019t make the PDF: ' + (e && e.message ? e.message : 'unknown error') });
      }).then(() => { setPrinting(null); if (p.done) p.done(); });
    })();
  };

  /* Deleting an invoice asks first, plainly (the shredder went in October
     2026). It goes to the trash, where it can be restored. */
  const deleteInvoice = (inv) => setConfirm({
    title: 'Delete ' + inv.id + '?',
    description: 'It moves to the trash, where you can restore it.',
    confirmLabel: 'Delete',
    cancelLabel: 'Keep it',
    onConfirm: () => {
      IV.trashAdd('invoice', inv);
      IV.invoices = IV.invoices.filter((i) => i.id !== inv.id);
      if (IV.bump) IV.bump();
      leaveRecord(inv.id, 'invoices');
      setDeletedTick((n) => n + 1);
    },
  });

  /* Creating an invoice: the first one is a moment worth marking. */
  const noteInvoiceCreated = () => {
    if (milestones.firstInvoice) return;
    setMilestones((m) => Object.assign({}, m, { firstInvoice: true }));
  };



  const toggleTimer = () => {
    const stopping = running;
    /* Time is tracked against a project. With none on the desk the store
       drops the entry it is handed and the clock ticks against nothing, so
       starting is refused and the first real move is offered instead. */
    let pid = timerProject;
    if (!stopping && !IV.projectById(pid)) {
      if (!IV.projects.length) {
        setNewProject(true);
        setToast({ tone: 'neutral', message: 'You track time against a project. Create one first.' });
        return;
      }
      pid = IV.projects[0].id;
      setTimerProject(pid);
    }
    setRunning(!running);
    if (stopping) {
      /* Rounding is a stop-time courtesy: a figure you typed yourself is left
         exactly as you typed it. */
      const kept = track.round ? Math.max(15, Math.round(minutes / 15) * 15) : minutes;
      IV.commitTimer(pid, kept, timerWhat);
    } else {
      IV.startTimer(pid, timerWhat);
      startClock(0);
    }
  };

  const P = window.IVWIDGETS;
  const widgetGroups = React.useMemo(() => {
    if (!P) return [];
    const timerP = IV.projectById(timerProject) || IV.projects[0] || { id: '', name: 'No project', client: '', tint: 'sky', model: 'hourly', rate: 0 };
    const todayMins = IV.entries.filter(IV.onToday).reduce((s2, e) => s2 + (e.running ? minutes : e.minutes), 0);
    const todayDay = IV.days.filter((d) => d.key === 'today')[0] || IV.days[0];
    const unbilledTotal = IV.projects.reduce((s2, pr) => s2 + IV.unbilledValue(pr), 0);
    const unbilledCount = IV.projects.filter((pr) => IV.unbilledValue(pr) > 0).length;

    const core = [
      { app: 'Time', iconApp: 'time', tint: 'lavender', widgets: [{
        id: 'timer', core: true, name: 'Timer', about: 'The running clock and the project it\u2019s on.',
        preview: (
          <P.Preview tint="lavender" title={running ? 'Tracking' : 'Timer'} icon="clock" height={150}>
            <Duration minutes={minutes} size="timer" format="clock" style={{ display: 'block', marginBottom: 10 }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-semibold)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{timerP.name}</span>
                <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 11, opacity: .75 }}>{timerP.client}</span>
              </span>
              <TimerButton running={running} size="sm" />
            </div>
          </P.Preview>
        ),
      }] },
      { app: 'Invoices', iconApp: 'invoices', tint: 'butter', widgets: [{
        id: 'unbilled', core: true, name: 'Unbilled', about: 'What you could invoice right now.',
        preview: (
          <P.Preview tint="butter" title="Unbilled" icon="circle-dashed" height={150}>
            <Money amount={unbilledTotal} size="lg" />
            <div style={{ marginTop: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', opacity: .8 }}>across {unbilledCount} projects</div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, height: 32, marginTop: 12, borderRadius: 'var(--radius-pill)', background: 'var(--surface-paper)', border: '1px solid rgb(var(--shadow-ink) / .10)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-semibold)' }}>
              <Icon name="folder-open" size={14} />Unbilled projects
            </div>
          </P.Preview>
        ),
      }] },
      { app: 'Overview', iconApp: 'dashboard', tint: 'sage', widgets: [{
        id: 'today', core: true, name: 'Today', about: 'Hours tracked so far today.',
        preview: (
          <P.Preview tint="sage" title="Today" icon="calendar-days" height={150}>
            <Duration minutes={todayMins} size="lg" />
            <div style={{ marginTop: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', opacity: .8 }}>{todayDay.label}, {todayDay.date}</div>
          </P.Preview>
        ),
      }] },
    ];

    /* an installed app's widget renders the real component, at its real size */
    const fromApps = installed.map((aid) => {
      const a = window.IVADD.byId(aid);
      if (!a || !a.widget) return null;
      const W = a.widget;
      return {
        app: a.name, iconApp: 'addon:' + aid, tint: a.tint, store: true,
        widgets: [{
          id: 'aw:' + aid, name: a.widgetTitle || a.name, about: a.tagline,
          preview: (
            <P.Preview tint={a.tint} title={a.widgetTitle || a.name} icon={a.widgetIcon || a.icon} height={Math.max(120, (a.widgetH || 140) + 10)}>
              <W data={addonData[aid]} ctx={addonCtx} />
            </P.Preview>
          ),
        }],
      };
    }).filter(Boolean);

    return core.concat(fromApps);
  }, [P, running, minutes, timerProject, installed, addonData, coreOff]);

  const onDeskWidgets = ['timer', 'unbilled', 'today']
    .filter((k) => coreOff.indexOf(k) === -1)
    .concat(addonWidgets.map((aid) => 'aw:' + aid));

  const addWidget = (w) => {
    if (w.core) {
      setCoreOff((prev) => prev.filter((k) => k !== w.id));
      setToast({ tone: 'success', message: w.name + ' added to your desk' });
      return;
    }
    const aid = w.id.slice(3);
    setAddonWidgets((prev) => (prev.indexOf(aid) === -1 ? prev.concat([aid]) : prev));
    setToast({ tone: 'success', message: w.name + ' added to your desk' });
  };
  const removeWidget = (w) => {
    if (w.core) {
      setCoreOff((prev) => (prev.indexOf(w.id) === -1 ? prev.concat([w.id]) : prev));
      setToast({ tone: 'neutral', message: w.name + ' taken off your desk', actionLabel: 'Undo' });
      return;
    }
    const aid = w.id.slice(3);
    setAddonWidgets((prev) => prev.filter((x) => x !== aid));
    setToast({ tone: 'neutral', message: w.name + ' taken off your desk', actionLabel: 'Undo' });
  };

  const savePayMethod = (m) => {
    const id = m.id || 'pay-' + Math.random().toString(36).slice(2, 8);
    const row = Object.assign({}, m, { id: id, save: undefined });
    if (companyNow && !companyEdit) { companyRefuse(); return; }
    setPayNow((prev) => (prev.some((x) => x.id === id) ? prev.map((x) => (x.id === id ? row : x)) : prev.concat([row])));
    setToast({ tone: 'success', message: window.IVPAY.titleOf(row) + ' saved' });
  };
  const deletePayMethod = (m) => setConfirm({
    title: 'Delete ' + window.IVPAY.titleOf(m) + '?',
    description: 'Invoices you\u2019ve already made keep these details. Only new invoices change.',
    confirmLabel: 'Delete',
    cancelLabel: 'Keep it',
    onConfirm: () => {
      setPayNow((prev) => prev.filter((x) => x.id !== m.id));
      setToast({ tone: 'neutral', message: window.IVPAY.titleOf(m) + ' deleted' });
    },
  });
  const setPayDefault = (id) => setPayNow((prev) => prev.map((x) => Object.assign({}, x, { default: x.id === id })));

  /* Straight to the extension's page on the Chrome Web Store, where Add to
     Chrome is one press; the address is CHROME_STORE in site/layout.mjs too. */
  const CHROME_STORE = 'https://chromewebstore.google.com/detail/involets/nfpnodnmfkdggjkoabhlpjnllkikemma';
  const getExtension = () => {
    try { window.open(CHROME_STORE, '_blank', 'noopener,noreferrer'); } catch (e) {}
    setToast({ tone: 'neutral', message: 'The Chrome Web Store opened in a new tab' });
  };
  /* The iPhone and iPad app's App Store page. PLACEHOLDER until the listing
     is public: the same address is APP_STORE in site/layout.mjs; change both. */
  const APP_STORE = 'https://apps.apple.com/app/involets/id0000000000';
  const getIos = () => {
    try { window.open(APP_STORE, '_blank', 'noopener,noreferrer'); } catch (e) {}
    setToast({ tone: 'neutral', message: 'The App Store opened in a new tab' });
  };
  /* The Mac app is one file (macos/build.sh --dmg, MAC_DMG in
     site/legal.mjs), so this downloads it rather than sending you to a page
     to press another button. The page is a click away in the toast. */
  const getMac = () => {
    try {
      const a = document.createElement('a');
      a.href = '/downloads/Involets.dmg';
      a.download = 'Involets.dmg';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (e) {}
    setToast({ tone: 'neutral', message: 'Involets.dmg is downloading. Open it and drag Involets into Applications.', actionLabel: 'How to install', onAction: () => { try { window.open('/help/use-the-mac-app', '_blank', 'noopener,noreferrer'); } catch (e) {} } });
  };

  const resetDesktop = () => {
    setWidgetPos({});
    setOnTop({});
    setToast({ tone: 'neutral', message: 'Widgets back in place' });
  };

  /* ---------- menus ---------- */
  /* A client's right-click menu, on its card in Clients. */
  const clientMenuItems = (c, w) => {
    const go = (app, rec) => (w ? navigate(w.key, app, rec) : open(app, rec));
    if (c.none) return [
      { id: 'open', label: 'Open', icon: 'folder-open', onSelect: () => go('clientDetail', c) },
      { id: 'newp', label: 'New project', icon: 'plus', onSelect: () => { setDraft((d) => Object.assign({}, d, { client: '' })); setNewProject(true); } },
    ];
    if (c.archived) return [
      { id: 'open', label: 'Open', icon: 'folder-open', onSelect: () => go('clientDetail', c) },
      { id: 'unarch', label: 'Unarchive client', icon: 'archive-restore', onSelect: () => unarchiveClient(c) },
    ];
    const first = (IV.projects || []).filter((p) => p.clientId === c.id && !p.archived)[0];
    return [
      { id: 'open', label: 'Open', icon: 'folder-open', onSelect: () => go('clientDetail', c) },
      { id: 'win', label: 'Open in new window', icon: 'app-window', onSelect: () => openWindow('clientDetail', c) },
      { divider: true },
      { id: 'edit', label: 'Edit client', icon: 'pencil', onSelect: () => openClientModal({ mode: 'edit', client: c }) },
      { id: 'newp', label: 'New project', icon: 'plus', onSelect: () => { setDraft((d) => Object.assign({}, d, { client: c.id })); setNewProject(true); } },
      { id: 'newi', label: 'New invoice', icon: 'file-text', disabled: !first, onSelect: () => go('createInvoice', first) },
      { divider: true },
      { id: 'arch', label: 'Archive client', icon: 'archive', onSelect: () => archiveClient(c) },
      { id: 'del', label: 'Delete client', icon: 'trash-2', danger: true, onSelect: () => deleteClient(c) },
    ];
  };

  const desktopMenuItems = [].concat([
    { id: 'wall', label: 'Change wallpaper…', icon: 'image', onSelect: () => { setSettingsTab('wallpaper'); open('settings'); } },
    { id: 'reset', label: 'Reset desktop', icon: 'grid-2x2', hint: 'snap to grid', onSelect: resetDesktop },
    { divider: true },
    { id: 'overview', label: 'Window overview', icon: 'layout-grid', onSelect: () => setOverview(true) },
    { id: 'widgets', label: 'Widgets…', icon: 'layout-dashboard', onSelect: () => setGallery(true) },
    { id: 'shortcuts', label: 'Keyboard shortcuts', icon: 'command', hint: '?', onSelect: () => setShortcuts(true) },
    { id: 'ios', label: 'Get the iPhone and iPad app', icon: 'smartphone', onSelect: getIos },
    { id: 'mac', label: 'Download for Mac', icon: 'laptop', onSelect: getMac },
    { id: 'ext', label: 'Get Chrome extension', icon: 'chrome', onSelect: getExtension },
    { id: 'settings', label: 'Settings', icon: 'settings', onSelect: () => open('settings') },
    { divider: true },
    { id: 'about', label: 'About Involets', icon: 'info', onSelect: () => setAboutApp(true) },
  ]).filter(Boolean);

  /* One project menu, wherever a project folder is drawn.

     It lived inline on the Projects screen, so the folders on the dashboard
     and on a client's own page had no menu at all — same folder, none of the
     actions. Built here and handed to all three, so adding an item adds it
     everywhere rather than in one of three places. */
  const projectMenuItems = (pr, w) => [
    { id: 'open', label: 'Open project', icon: 'folder', onSelect: () => (w ? navigate(w.key, 'projectDetail', pr) : open('projectDetail', pr)) },
    { id: 'openNew', label: 'Open in new window', icon: 'copy-plus', onSelect: () => openWindow('projectDetail', pr) },
    { divider: true },
    { id: 'edit', label: 'Edit project', icon: 'pencil', onSelect: () => editProject(pr) },
    { id: 'invoice', label: 'Create invoice', icon: 'file-text', onSelect: () => open('createInvoice', pr) },
    /* to another space, with its time and invoices (IVTEAM.MoveProjectDialog) */
    ...((window.IVTEAM && window.IVTEAM.moveTargets ? window.IVTEAM.moveTargets(pr) : []).map((t) => ({ id: 'mv:' + t.id, label: 'Move to ' + t.name, icon: 'folder-input', onSelect: () => setMoveAsk({ project: pr, to: t }) }))),
    { divider: true },
    pr.archived
      ? { id: 'restore', label: 'Restore project', icon: 'rotate-ccw', onSelect: () => restoreProject(pr) }
      : { id: 'archive', label: 'Archive project', icon: 'archive', onSelect: () => archiveProject(pr) },
    { id: 'delete', label: 'Delete project', icon: 'trash-2', danger: true, onSelect: () => deleteProject(pr) },
  ];
  const openProjectMenu = (pr, pt, w) => openMenu(pt, { title: pr.name, items: projectMenuItems(pr, w) });

  const histAt = (w, delta) => {
    if (!w.hist) return null;
    const at = (w.hi == null ? w.hist.length - 1 : w.hi) + delta;
    if (at < 0 || at >= w.hist.length) return null;
    const e = w.hist[at];
    return titleFor(e.app, recordFrom(e.ref, IV.clients.concat(extraClients)));
  };
  const backLabelFor = (w) => { const t = histAt(w, -1); return t ? 'Back to ' + t : 'Back'; };
  const forwardLabelFor = (w) => { const t = histAt(w, 1); return t ? 'Forward to ' + t : 'Forward'; };

  /* Every app can say what it is: the store's catalog entry for an installed
     app, and the product's own version for the core screens. */
  const aboutFor = (w) => {
    const a = APPS[w.app] && APPS[w.app].addon ? window.IVADD.byId(APPS[w.app].addon) : null;
    return a
      ? { app: w.app, title: a.name, lines: [['Version', a.version], ['Last updated', a.updated], ['Size', a.size], ['Publisher', a.publisher], ['Category', a.category]], icon: a.icon, tint: a.tint, blurb: a.bundled ? a.blurb + ' It comes with Involets, so you can\u2019t uninstall it.' : a.blurb }
      : { app: w.app, title: (APPS[w.app] || {}).label || 'Involets', lines: [['Version', 'Involets ' + (window.IVC.APP_VERSION || '')], ['Part of', 'Involets core'], ['Publisher', 'Involets'], ['Compatibility', 'Desktop and mobile']], icon: (APPS[w.app] || {}).icon || 'circle', tint: (APPS[w.app] || {}).tint || 'cream', blurb: 'Part of Involets itself, so you can\u2019t uninstall it.' };
  };
  /* Which apps have settings of their own, and where those settings live. */
  const SETTINGS_FOR = { dashboard: 'business', time: 'tracking', invoices: 'invoicing', clients: 'business', projects: 'business', reports: 'invoicing', brand: 'brand', wallpaper: 'wallpaper' };

  const windowMenuItems = (w) => [
    { id: 'back', label: backLabelFor(w), icon: 'chevron-left', disabled: !histAt(w, -1), onSelect: () => step(w.key, -1) },
    { id: 'fwd', label: forwardLabelFor(w), icon: 'chevron-right', disabled: !histAt(w, 1), onSelect: () => step(w.key, 1) },
    { divider: true },
    { id: 'reset', label: 'Reset size', icon: 'minimize-2', onSelect: () => resetGeom(w.key) },
    { id: 'max', label: w.max ? 'Restore' : 'Fill the desktop', icon: 'maximize-2', disabled: !roomy, onSelect: () => patch(w.key, { max: !w.max }) },
    SETTINGS_FOR[w.app] ? { divider: true } : null,
    SETTINGS_FOR[w.app] ? { id: 'prefs', label: ((APPS[w.app] || {}).label || 'App') + ' settings', icon: 'settings', onSelect: () => { setSettingsTab(SETTINGS_FOR[w.app]); open('settings'); } } : null,
    { divider: true },
    { id: 'about', label: 'About ' + ((APPS[w.app] || {}).label || 'this app'), icon: 'info', onSelect: () => setAbout(aboutFor(w)) },
    { id: 'close', label: 'Close app', icon: 'x', danger: true, onSelect: () => close(w.key) },
  ].filter(Boolean);

  /* A window holds the record it was opened with. That was a live reference
     while the arrays only ever changed in place — but a sync REPLACES them
     with fresh objects, so the copy a window is carrying stops being the one
     the store knows about. Marking an invoice paid then changed a detached
     object: the screen updated, the array did not, and the next write put the
     old value back.

     Resolved by id at render, so a window always shows the live record. */
  const liveRecord = (w) => {
    const r = w && w.record;
    if (!r || !r.id) return r;
    const pools = {
      invoicePreview: IV.invoices,
      projectDetail: IV.projectsAll || IV.projects,
      clientDetail: IV.clients,
      createInvoice: IV.projectsAll || IV.projects,
    };
    const pool = pools[w.app];
    if (!pool) return r;
    const live = pool.filter((x) => x && x.id === r.id)[0];
    /* Not found means deleted; the window keeps what it had rather than
       blanking out from under somebody mid-read. */
    return live || r;
  };

  const screenFor = (w) => {
    w = (w && w.record) ? Object.assign({}, w, { record: liveRecord(w) }) : w;
    /* where the breadcrumb's parent lives for each detail screen */
    const parent = { projectDetail: 'projects', clientDetail: 'clients', createInvoice: 'invoices', invoicePreview: 'invoices' }[w.app];
    const back = () => (parent ? navigate(w.key, parent) : close(w.key));
    if (w.app === 'time') return <S.TimeScreen onOpenSheet={openSheet} onResumeEntry={resumeEntry} onRowMenu={openMenu} onNewProject={() => setNewProject(true)} onOpenProject={(pr) => navigate(w.key, 'projectDetail', pr)} timerMinutes={minutes} running={running} onToggleRunning={toggleTimer} onToast={setToast} onConfirm={setConfirm} />;
    if (w.app === 'projects') return <S.ProjectsScreen billingFilter={projectFilter} onFilterApplied={() => setProjectFilter(null)} onNewFirst={() => setNewProject(true)} running={running} timerProject={timerProject} onOpenProject={(pr) => navigate(w.key, 'projectDetail', pr)} onOpenInNewWindow={(pr) => openWindow('projectDetail', pr)} onToast={setToast} onNewProject={(cl) => { if (cl && cl.id) setDraft((d) => Object.assign({}, d, { client: cl.id })); setNewProject(true); }} projectState={projectState} onArchive={archiveProject} onRestore={restoreProject} onDelete={deleteProject} onPurge={purgeProject} onProjectMenu={(pr, pt) => openMenu(pt, { title: pr.name, items: [
      ...projectMenuItems(pr, w),
    ] })} />;
    if (w.app === 'clients') return <S.ClientsScreen onOpenClient={(c) => navigate(w.key, 'clientDetail', c)} onNewClient={() => openClientModal({ mode: 'new' })} onEditClient={(c) => openClientModal({ mode: 'edit', client: c })} onUnarchiveClient={unarchiveClient} onClientMenu={(c, pt) => openMenu(pt, { title: c.name, items: clientMenuItems(c, w) })} />;
    if (w.app === 'brand') return <BrandScreen brand={brandNow} onChange={setBrandNow} onToast={setToast} />;
    if (w.app === 'appstore') return (
      <S.AppStoreScreen
        view={storeView}
        onView={setStoreView}
        stateOf={addonState}
        ctx={addonCtx}
        dataFor={dataFor}
        installing={installing}
        online={online}
        onInstall={installAddon}
        onUpdate={updateAddon}
        onRetry={retryInstall}
        onDismissFailure={dismissFailure}
        onOpen={(app) => open('addon:' + app.id)}
        onUninstall={(app) => (app && isBundled(app.id) ? undefined : uninstallAddon(app))}
      />
    );
    if (APPS[w.app] && APPS[w.app].addon) {
      const a = window.IVADD.byId(APPS[w.app].addon);
      if (!a) return null;
      const View = a.view;
      const topKey = 'win:' + w.app;
      const ctx = Object.assign({}, addonCtx, {
        alwaysOnTop: () => !!onTop[topKey],
        setAlwaysOnTop: (v) => setOnTop(Object.assign({}, onTop, { [topKey]: v })),
      });
      return <View data={addonData[a.id]} save={saveAddon(a.id)} ctx={ctx} />;
    }
    if (w.app === 'invoices') return <S.InvoicesScreen onRowMenu={openMenu} key={'inv' + deletedTick} onOpenInvoice={(i) => navigate(w.key, 'invoicePreview', i)} onOpenInvoiceTab={(i) => openWindow('invoicePreview', i)} onCreateInvoice={() => navigate(w.key, 'createInvoice')} onMarkPaid={markPaid} onUnmarkPaid={unmarkPaid} onExport={exportInvoice} onDelete={deleteInvoice} onToast={setToast} />;
    /* Support is a conversation now, not only a page: the threads, the emails
       Involets sent, and the help articles that were already here. */
    if (w.app === 'support' && window.IVSUPUI) {
      return <window.IVSUPUI.SupportScreen user={session} onOpen={(k) => open(k)} />;
    }
    if (DOC_APPS.indexOf(w.app) !== -1) return <DocWindow kind={w.app} onOpen={(k) => open(k)} />;
    if (w.app === 'trash') return <S.TrashScreen onRestore={restoreTrash} onPurge={purgeTrash} onEmpty={emptyTrash} onToast={setToast} />;
    if (w.app === 'reports') return <S.ReportsScreen recentCur={recentCur} />;
    if (w.app === 'settings') return (
      <S.SettingsScreen
        recentCur={recentCur}
        onCurrency={useCurrency}
        onToast={setToast}
        onGetExtension={getExtension}
        onGetMac={getMac}
        onGetIos={getIos}
        tab={settingsTab}
        onTab={setSettingsTab}
        biz={biz}
        onBiz={(patch) => setBiz((cur) => Object.assign({}, cur, patch))}
        brand={brandNow}
        onBrand={setBrandNow}
        track={track}
        onTrack={patchTrack}
        avatar={avatar}
        avatarPhoto={avatarPhoto}
        onAvatar={(id) => { setAvatar(id); setAvatarPhoto(''); setToast({ tone: 'success', message: 'Picture changed' }); }}
        onAvatarPhoto={(url) => { setAvatarPhoto(url); setToast({ tone: url ? 'success' : 'neutral', message: url ? 'Photo set' : 'Photo removed' }); }}
        payMethods={payNow}
        onPayAdd={() => (companyNow && !companyEdit ? companyRefuse() : setPayPicking(true))}
        onPayEdit={(m) => setPayDraft(Object.assign({}, m))}
        onPayDelete={deletePayMethod}
        onPayDefault={setPayDefault}
        notif={notif}
        onNotif={(patch) => {
          if (patch.$markAll) { setReadNotes(notes.map((n) => n.id)); setToast({ tone: 'neutral', message: 'Everything marked read' }); return; }
          if (patch.$clear) { setEvents([]); setReadNotes([]); setToast({ tone: 'neutral', message: 'Notification record cleared' }); return; }
          setNotif((prev) => Object.assign({}, prev, patch));
        }}
        wallpaper={<WallpaperScreen current={paper} onPick={setPaper} embedded />}
      />
    );
    if (w.app === 'projectDetail') return <S.ProjectDetailScreen onEditProject={editProject} onMove={(pr, t) => setMoveAsk({ project: pr, to: t })} onDuplicate={(pr) => duplicateProject(pr, w.key)} onAssignClient={(pr) => setClientPick(pr)} onOpenSheet={openSheet} onResumeEntry={resumeEntry} onToggleRunning={toggleTimer} onRowMenu={openMenu} onToast={setToast} onConfirm={setConfirm} project={w.record} running={running} timerMinutes={minutes} onBack={back} onCreateInvoice={(pr) => navigate(w.key, 'createInvoice', pr)} onOpenInvoice={(i) => navigate(w.key, 'invoicePreview', i)} onOpenInNewWindow={(pr) => openWindow('projectDetail', pr)} archived={!!(w.record && projectState.archived.indexOf(w.record.id) !== -1)} onArchive={archiveProject} onRestore={restoreProject} onDelete={deleteProject} />;
    if (w.app === 'clientDetail') return <S.ClientDetailScreen client={w.record} onBack={back} onOpenProject={(pr) => navigate(w.key, 'projectDetail', pr)} onOpenInvoice={(i) => navigate(w.key, 'invoicePreview', i)} onEditClient={(c) => openClientModal({ mode: 'edit', client: c })} onDeleteClient={deleteClient} onArchiveClient={archiveClient} onUnarchiveClient={unarchiveClient} onNewProject={(cl) => { setDraft((d) => Object.assign({}, d, { client: cl.id || '' })); setNewProject(true); }} onCreateInvoice={(pr) => navigate(w.key, 'createInvoice', pr)} running={running} timerProject={timerProject} onOpenInNewWindow={(pr) => openWindow('projectDetail', pr)} onProjectMenu={(pr, pt) => openProjectMenu(pr, pt, w)} onArchiveProject={archiveProject} onToast={setToast} />;
    if (w.app === 'createInvoice') return <S.CreateInvoiceScreen onNewProject={() => setNewProject(true)} recentCur={recentCur} savedPay={payNow} onSavePay={savePayMethod} project={w.record} onBack={back} onToast={setToast} onCreated={noteInvoiceCreated} onPreview={(inv) => navigate(w.key, 'invoicePreview', inv && inv.id ? inv : IV.invoices[0])} />;
    if (w.app === 'invoicePreview') return <S.InvoicePreviewScreen invoice={w.record} savedPay={payNow} brand={brandNow} onBack={back} onToast={setToast} onMarkPaid={markPaid} onUnmarkPaid={unmarkPaid} onExport={exportInvoice} onDelete={deleteInvoice} pageSize={docPageSize} onPageSize={setDocPageSize} />;
    return <S.DashboardScreen onAddTime={() => openSheet({ mode: 'add' })} onNewProject={() => setNewProject(true)} onStartTimer={(pid) => { setTimerProject(pid); setRunning(true); }} avatar={avatar} avatarPhoto={avatarPhoto} timerMinutes={minutes} running={running} timerProject={timerProject} onView={open} onOpenProject={(pr) => open('projectDetail', pr)} onOpenInvoice={(i) => open('invoicePreview', i)} running={running} timerProject={timerProject} onOpenInNewWindow={(pr) => openWindow('projectDetail', pr)} onProjectMenu={(pr, pt) => openProjectMenu(pr, pt, w)} onArchiveProject={archiveProject} onToast={setToast} />;
  };

  const barBtn = { display: 'inline-flex', alignItems: 'center', gap: 5, height: 22, padding: '0 7px', border: 'none', borderRadius: 'var(--radius-xs)', background: 'transparent', color: 'var(--text-secondary)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', whiteSpace: 'nowrap', cursor: 'pointer' };
  const locked = newProject || !!confirm || !!clientModal;

  /* A custom brand, when the freelancer asks for it in the app, comes down to
     four tokens — everything else in the design system is derived from them. */


  const activeWin = wins.filter((w) => w.key === focus)[0] || wins[wins.length - 1];

  /* NO BROWSER MENU ON THE DESK (October 2026). Every right-click the desk's
     own parts do not answer (they call preventDefault) is answered here, with
     the desk's menu for where it landed: a text field gets Cut, Copy, Paste and
     Select all; selected text gets Copy; a link gets Open and Copy link; inside
     a window, that window's menu; anywhere else, the desktop's. It is drawn in
     its own layer (topMenu) so it opens over dialogs too. The listener reads
     the latest render through a ref. */
  const fallbackMenu = React.useRef(null);
  fallbackMenu.current = (e) => {
    const t = e.target && e.target.nodeType === 1 ? e.target : (e.target && e.target.parentElement);
    if (!t) return;
    const pt = { x: e.clientX, y: e.clientY };
    const field = t.closest('textarea, [contenteditable=""], [contenteditable="true"], input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="file"]):not([type="button"]):not([type="submit"]):not([type="color"])');
    if (field) {
      const isInput = field.tagName === 'INPUT' || field.tagName === 'TEXTAREA';
      const start = isInput ? field.selectionStart : null;
      const end = isInput ? field.selectionEnd : null;
      const picked = isInput ? String(field.value || '').slice(start || 0, end || 0) : String(window.getSelection() || '');
      const editable = !(field.readOnly || field.disabled || field.getAttribute('aria-readonly') === 'true');
      const back = () => { try { field.focus(); if (isInput && start != null) field.setSelectionRange(start, end); } catch (err) { /* gone */ } };
      setTopMenu({ x: pt.x, y: pt.y, items: [
        { id: 'cut', label: 'Cut', icon: 'scissors', disabled: !picked || !editable || field.type === 'password', onSelect: () => { back(); document.execCommand('cut'); } },
        { id: 'copy', label: 'Copy', icon: 'copy', disabled: !picked || field.type === 'password', onSelect: () => { back(); document.execCommand('copy'); } },
        { id: 'paste', label: 'Paste', icon: 'clipboard-paste', disabled: !editable || !(navigator.clipboard && navigator.clipboard.readText), onSelect: () => {
          navigator.clipboard.readText().then((text) => { back(); document.execCommand('insertText', false, text); }, () => setToast({ tone: 'neutral', message: 'Your browser blocked pasting from this menu. Use ⌘V or Ctrl+V.' }));
        } },
        { divider: true },
        { id: 'all', label: 'Select all', icon: 'text-select', onSelect: () => { try { field.focus(); if (isInput) field.select(); else document.execCommand('selectAll'); } catch (err) { /* gone */ } } },
      ] });
      return;
    }
    const items = [];
    const sel = String(window.getSelection() || '').trim();
    if (sel) items.push({ id: 'copysel', label: 'Copy', icon: 'copy', onSelect: () => { try { navigator.clipboard.writeText(sel); } catch (err) { document.execCommand('copy'); } } });
    const link = t.closest('a[href]');
    if (link && !/^#|^javascript:/i.test(link.getAttribute('href') || '')) {
      items.push(
        { id: 'openlink', label: 'Open link in new tab', icon: 'external-link', onSelect: () => { try { window.open(link.href, '_blank', 'noopener,noreferrer'); } catch (err) { /* blocked */ } } },
        { id: 'copylink', label: 'Copy link', icon: 'link', onSelect: () => { try { navigator.clipboard.writeText(link.href); setToast({ tone: 'neutral', message: 'Link copied' }); } catch (err) { /* blocked */ } } },
      );
    }
    const winEl = t.closest('[data-win-key]');
    const w = winEl ? wins.filter((x) => x.key === winEl.getAttribute('data-win-key'))[0] : null;
    const rest = w ? windowMenuItems(w) : (t.closest('[role="dialog"]') ? [] : desktopMenuItems);
    const all = items.concat(items.length && rest.length ? [{ divider: true }] : [], rest);
    if (!all.length) return;
    setTopMenu({ x: pt.x, y: pt.y, title: w ? titleFor(w.app, w.record) : undefined, items: all });
  };
  React.useEffect(() => {
    const onCtx = (e) => {
      if (e.defaultPrevented) return;
      e.preventDefault();
      if (fallbackMenu.current) fallbackMenu.current(e);
    };
    document.addEventListener('contextmenu', onCtx);
    return () => document.removeEventListener('contextmenu', onCtx);
  }, []);

  /* ---------- the phone (October 2026) ----------
     A home screen on the wallpaper, as a phone has: the space switcher and
     notifications in a floating bar, the timer and today's figures, and
     every app in a grid. No dock and no widgets: the dock sat under Safari's
     own toolbar, and a widget floated over every app. An app opens full
     screen over it, with the desk's own screens, so the phone has
     everything the desk has; Back walks the app's history and then comes
     home. */
  const phoneGo = (id, record) => { setPhoneHome(false); open(id, record); };
  const phoneGrid = DOCK_ALL.filter((id) => id !== 'widgets' && APPS[id])
    .map((id) => ({ id: id, label: APPS[id].label }))
    .concat(installed.filter((aid) => window.IVADD.byId(aid)).map((aid) => ({ id: 'addon:' + aid, label: window.IVADD.byId(aid).name })));
  const phoneWho = String(IV.business.ownerName || (window.IV_SESSION && window.IV_SESSION.name) || '').split(' ')[0];
  const phoneHour = baseDate().getHours();
  const phoneHello = (phoneHour < 12 ? 'Good morning' : phoneHour < 18 ? 'Good afternoon' : 'Good evening') + (phoneWho ? ', ' + phoneWho : '');
  /* The account menu: the menu bar's on a desk, the avatar's on a phone,
     where the downloads for the Mac and Chrome and "Close all apps" have
     nothing to do. */
  const accountMenu = (dismiss, onPhone) => (
    <React.Fragment>
      <div style={{ padding: '6px 10px 8px', borderBottom: '1px solid var(--border-hairline)', marginBottom: 4 }}>
        <div style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{IV.business.ownerName || IV.business.name}</div>
        <div style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>{signInEmail()}</div>
      </div>
      <C.MenuItems
        onClose={dismiss}
        items={[
          { id: 'settings', label: 'Settings', icon: 'settings', onSelect: () => (onPhone ? phoneGo('settings') : open('settings')) },
          { divider: true },
        ].concat(onPhone ? [
          { id: 'ios', label: 'Get the iPhone and iPad app', icon: 'smartphone', onSelect: getIos },
        ] : [
          { id: 'ios', label: 'Get the iPhone and iPad app', icon: 'smartphone', onSelect: getIos },
          { id: 'mac', label: 'Download for Mac', icon: 'laptop', onSelect: getMac },
          { id: 'ext', label: 'Get Chrome extension', icon: 'chrome', onSelect: getExtension },
        ], [
          { id: 'support', label: 'Support', icon: 'life-buoy', onSelect: () => (onPhone ? phoneGo('support') : open('support')) },
          { id: 'privacy', label: 'Privacy policy', icon: 'shield', onSelect: () => (onPhone ? phoneGo('privacy') : open('privacy')) },
          { id: 'terms', label: 'Terms of service', icon: 'scale', onSelect: () => (onPhone ? phoneGo('terms') : open('terms')) },
          { divider: true },
        ], onPhone ? [] : [
          { id: 'closeall', label: 'Close all apps', icon: 'layers', disabled: !wins.length, onSelect: closeAll },
        ], [
          { id: 'logout', label: 'Log out', icon: 'log-out', danger: true, onSelect: () => (props.onSignOut ? props.onSignOut() : setToast({ tone: 'neutral', message: 'Signed out' })) },
        ])}
      />
    </React.Fragment>
  );
  const phoneBell = (onGlass) => (
    <C.BarMenu
      align="right"
      panelWidth={296}
      label={
        <span data-phone-round={onGlass ? '' : undefined} style={{ position: 'relative', display: 'inline-flex', width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 999, background: onGlass ? 'rgb(255 255 255 / .82)' : 'transparent', color: 'var(--text-title)' }}>
          <Icon name="bell" size={18} />
          {unread && notif.badge !== false ? <span style={{ position: 'absolute', top: 7, right: 8, width: 8, height: 8, borderRadius: '50%', background: 'var(--status-overdue)', border: '2px solid var(--p-white)' }} /> : null}
        </span>
      }
      render={(dismiss) => (
        <C.NotificationCentre
          fresh={fresh}
          read={readList}
          onOpen={(n) => { markRead(n.id); setPhoneHome(false); n.action(); dismiss(); }}
          onMarkAll={() => setReadNotes(notes.map((n) => n.id))}
        />
      )}
    />
  );
  const phoneCard = { position: 'relative', borderRadius: 22, background: 'var(--p-white)', boxShadow: 'var(--shadow-sm)', color: 'var(--text-title)' };
  /* One bar for the home screen and for every app: a white pill floating
     clear of the status bar and the sides, the same size in both places.
     It is positioned, so the menus that open from it (the spaces,
     notifications) hang below it rather than off the top of the screen. */
  const PHONE_BAR_H = 56;
  const phoneBar = { position: 'absolute', zIndex: 900, top: 'calc(env(safe-area-inset-top, 0px) + 8px)', left: 12, right: 12, display: 'flex', alignItems: 'center', gap: 6, height: PHONE_BAR_H, padding: '0 8px' };
  const phoneBelowBar = 'calc(env(safe-area-inset-top, 0px) + ' + (8 + PHONE_BAR_H + 12) + 'px)';
  const showHome = phoneHome || !activeWin;

  const phoneShell = (
    <div data-phone-shell="" style={{ position: 'absolute', inset: 0, zIndex: 1, overflow: 'hidden', background: 'var(--bg-page)' }}>
      {/* ---- home ---- */}
      <div data-phone-home="" aria-hidden={showHome ? undefined : 'true'} style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', visibility: showHome ? 'visible' : 'hidden' }}>
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}><WallLayers w={wall} /></div>
        <div data-part="menubar" data-phone-bar="" data-phone-top="" style={phoneBar}>
          {window.IVTEAM && window.IVTEAM.SpaceMenu ? (
            <window.IVTEAM.SpaceMenu onManage={(t) => { if (t === 'plan' && window.IVDB.space && window.IVDB.space()) window.IVDB.setSpace(''); setSettingsTab(t || 'business'); phoneGo('settings'); }} onToast={setToast} />
          ) : <span style={{ display: 'inline-flex', paddingLeft: 8 }}><C.Wordmark height={20} /></span>}
          <span style={{ flex: 1 }} />
          {phoneBell(false)}
          <C.BarMenu
            align="right"
            panelWidth={240}
            label={<span aria-label="Account" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}><window.IVAV.UserAvatar round id={avatar} photo={avatarPhoto} size={34} /></span>}
            render={(dismiss) => accountMenu(dismiss, true)}
          />
        </div>
        <div data-phone-scroll="" style={{ position: 'relative', flex: 1, minHeight: 0, overflowY: 'auto', WebkitOverflowScrolling: 'touch', padding: phoneBelowBar + ' 16px calc(env(safe-area-inset-bottom, 0px) + 96px)' }}>
          <div style={{ margin: '6px 4px 16px' }}>
            <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 13, fontWeight: 'var(--fw-medium)', color: 'var(--p-black)' }}>
              {baseDate().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
            </span>
            <span style={{ display: 'block', marginTop: 2, fontFamily: 'var(--font-serif)', fontSize: 28, lineHeight: 1.15, letterSpacing: '-0.02em', color: 'var(--p-black)' }}>{phoneHello}</span>
          </div>

          {/* the timer, compact: the clock, what it is on, and one big button */}
          <div data-phone-widget="timer" style={Object.assign({}, phoneCard, { padding: '16px 16px 12px' })}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-sans)', fontSize: 13, fontWeight: 'var(--fw-medium)' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: running ? 'var(--status-running)' : 'var(--border-strong)' }} />
                  {running ? 'Tracking' : 'Timer'}
                </span>
                <Duration minutes={minutes} size="timer" format="clock" style={{ display: 'block', marginTop: 6 }} />
                <button type="button" onClick={() => editTimer()} style={{ display: 'block', maxWidth: '100%', marginTop: 2, padding: 0, border: 'none', background: 'transparent', fontFamily: 'var(--font-sans)', fontSize: 13, color: 'var(--text-secondary)', textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', cursor: 'pointer' }}>
                  {running && p.id ? p.name + ' · ' + p.client : (IV.projects.length ? 'Choose what to track' : 'Nothing running')}
                </button>
              </div>
              <TimerButton running={running} size="lg" onClick={toggleTimer} label={running ? 'Stop timer' : 'Start timer'} />
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--rule)' }}>
              <Button size="sm" variant="ghost" iconLeft="plus" onClick={() => openSheet({ mode: 'add' })}>Add time</Button>
              <span style={{ flex: 1 }} />
              <Button size="sm" variant="ghost" iconLeft="clock" onClick={() => phoneGo('time')}>Timesheet</Button>
            </div>
          </div>

          {/* every app */}
          <div data-phone-grid="" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '18px 6px', marginTop: 22 }}>
            {phoneGrid.map((a) => (
              <button key={a.id} type="button" onClick={() => phoneGo(a.id)} aria-label={a.label}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, minWidth: 0, padding: 0, border: 'none', background: 'transparent', cursor: 'pointer' }}>
                <window.IVICONS.AppIcon app={a.id.replace(/^addon:/, '')} icon={a.id.indexOf('addon:') === 0 && window.IVADD.byId(a.id.slice(6)) ? window.IVADD.byId(a.id.slice(6)).icon : undefined} size={58} lift />
                <span data-phone-label="" style={{ maxWidth: '100%', fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: 'var(--fw-medium)', lineHeight: 1.2, color: 'var(--p-black)', textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', padding: '1px 6px', borderRadius: 999, background: 'rgb(255 255 255 / .62)' }}>{a.label}</span>
              </button>
            ))}
          </div>
          {/* today and unbilled, side by side */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 24 }}>
            <button type="button" data-phone-widget="today" onClick={() => phoneGo('time')} style={Object.assign({}, phoneCard, { padding: 16, border: 'none', textAlign: 'left', cursor: 'pointer' })}>
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 13, fontWeight: 'var(--fw-medium)', marginBottom: 8 }}>Today</span>
              <Duration minutes={todayTracked} size="lg" />
              <span style={{ display: 'block', marginTop: 4, fontFamily: 'var(--font-sans)', fontSize: 12, color: 'var(--text-secondary)' }}>{todayCaption}</span>
            </button>
            <button type="button" data-phone-widget="unbilled" onClick={() => { setProjectFilter('Unbilled'); phoneGo('projects'); }} style={Object.assign({}, phoneCard, { padding: 16, border: 'none', textAlign: 'left', cursor: 'pointer', background: 'var(--paper-butter)' })}>
              <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 13, fontWeight: 'var(--fw-medium)', marginBottom: 8 }}>Unbilled</span>
              <Money amount={unbilled} size="lg" />
              <span style={{ display: 'block', marginTop: 4, fontFamily: 'var(--font-sans)', fontSize: 12, color: 'var(--text-secondary)' }}>
                {unbilledProjects.length ? 'across ' + unbilledProjects.length + (unbilledProjects.length === 1 ? ' project' : ' projects') : 'everything is billed'}
              </span>
            </button>
          </div>

        </div>

      </div>

      {/* ---- an app, full screen ---- */}
      {!showHome && activeWin ? (
        <div data-phone-app-view="" style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', background: 'var(--bg-page)' }}>
          <div data-part="menubar" data-phone-bar="" style={phoneBar}>
            <button
              type="button"
              aria-label={histAt(activeWin, -1) ? (backLabelFor(activeWin) || 'Back') : 'Home'}
              onClick={() => (histAt(activeWin, -1) ? step(activeWin.key, -1) : setPhoneHome(true))}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 2, height: 40, padding: '0 10px 0 4px', flex: '0 0 auto', border: 'none', borderRadius: 999, background: 'transparent', color: 'var(--text-title)', fontFamily: 'var(--font-sans)', fontSize: 15, cursor: 'pointer' }}
            >
              <Icon name="chevron-left" size={22} />
              {histAt(activeWin, -1) ? 'Back' : 'Home'}
            </button>
            <span style={{ flex: 1, minWidth: 0, textAlign: 'center', fontFamily: 'var(--font-sans)', fontSize: 16, fontWeight: 'var(--fw-semibold)', color: 'var(--text-title)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {titleFor(activeWin.app, activeWin.record)}
            </span>
            {running ? (
              <button type="button" aria-label="Open the timesheet" data-live-timer="" onClick={() => open('time')}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 34, padding: '0 10px', flex: '0 0 auto', border: 'none', borderRadius: 999, background: 'var(--paper-sage)', color: 'var(--text-title)', cursor: 'pointer' }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--status-running)' }} />
                <Duration minutes={minutes} format="clock" size="sm" />
              </button>
            ) : <span style={{ width: 74, flex: '0 0 auto' }} />}
          </div>
          <div key={activeWin.key} data-phone-screen="" style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', paddingTop: phoneBelowBar }}>
            {screenFor(activeWin)}
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <div data-phone={phone ? '' : undefined} data-boot={booting ? bootStage : undefined} style={Object.assign({ position: 'relative', display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--bg-page-deep)' }, phone ? { '--screen-gutter': '16px' } : null)}>
      {phone ? phoneShell : null}
      {booting ? <window.IVBOOT.BootCaption stage={bootStage} /> : null}

      {/* The widget gallery is a full-screen app, not a window: it takes the
          whole screen, menu bar included, and hands it back on close. */}
      {gallery && P ? (
        <P.WidgetManager
          groups={widgetGroups}
          onDesk={onDeskWidgets}
          full={roomy}
          onAdd={addWidget}
          onRemove={removeWidget}
          onStore={() => { setGallery(false); open('appstore'); }}
          onClose={() => setGallery(false)}
        />
      ) : null}
      {/* The room's art, full height, painted once behind BOTH the bar and the
          window area. The bar looked solid because it is a flex sibling above
          the wallpaper — deliberately, so a window can never slide under it —
          which left only flat page colour behind its glass. Windows are still
          confined to the wallpaper child, so that guarantee is unchanged. */}
      {phone ? null : (
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 0, pointerEvents: 'none', overflow: 'hidden' }}>
          <WallLayers w={wall} />
        </div>
      )}

      {/* ---------- menu bar ---------- */}
      {phone ? null : (
      <div data-part="menubar" style={{
        position: 'relative', zIndex: 900, display: 'flex', alignItems: 'center', gap: 14,
        height: BAR_H, padding: '0 12px 0 14px', flex: '0 0 auto',
        background: 'rgb(255 253 249 / .38)',
        backdropFilter: 'blur(26px) saturate(1.8)',
        WebkitBackdropFilter: 'blur(26px) saturate(1.8)',
        borderBottom: '1px solid var(--border-glass)',
        boxShadow: 'var(--highlight-top), var(--bar-drop, 0 .5px 0 rgb(var(--shadow-ink) / .012), 0 5px 10px -6px rgb(var(--shadow-ink) / .09))',
        fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)',
        userSelect: 'none', opacity: locked ? 0.5 : 1, pointerEvents: locked ? 'none' : 'auto',
      }}>
        <C.BarMenu
          label={logoMark}
          panelWidth={228}
          render={(dismiss) => <C.MenuItems items={desktopMenuItems} onClose={dismiss} />}
        />

        {/* Which space the desk is in: your own, or a team's (involets-team.jsx). */}
        {window.IVTEAM && window.IVTEAM.SpaceMenu ? (
          <window.IVTEAM.SpaceMenu onManage={(t) => { if (t === 'plan' && window.IVDB.space && window.IVDB.space()) window.IVDB.setSpace(''); setSettingsTab(t || 'business'); open('settings'); }} onToast={setToast} />
        ) : null}

        {/* the focused window, not a generic File / Edit / View row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
          {focused ? (
            <span aria-hidden="true" style={{ width: 1, height: 15, flex: '0 0 auto', background: 'var(--border-subtle)' }} />
          ) : null}
          {focused ? (
            <C.BarMenu
              active
              /* The fourth place the same name was appearing, and the last
                 one still changing: it read "Retainer — Editing support"
                 beside a wordmark that already says Involets. For the
                 workspace it names the SECTION — the tab you are in — which
                 is what a menu bar is for, and it stops moving when you open
                 a record. A window of its own still names itself. */
              label={<span style={{ display: 'inline-flex', alignItems: 'center' }}>
                {focused.tabs
                  ? (APPS[(focused.tabs[focused.at] || {}).home || focused.app] || {}).label
                  : titleFor(focused.app, focused.record)}
              </span>}
              panelWidth={222}
              render={(dismiss) => <C.MenuItems items={windowMenuItems(focused)} onClose={dismiss} />}
            />
          ) : null}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {/* Something in flight looks different from something landed.

              The desk saves by mirroring the whole store a beat after each
              change, and until this there was no difference on screen between
              "written" and "on its way" — so a change that had not reached the
              server yet looked exactly like one that had. It shows only while
              a push is actually running, which on a quick change is a blink
              and on a slow connection is the honest answer.

              It leads the right-hand cluster rather than sitting between the
              bell and the clock: appearing and vanishing mid-row shunted the
              three menus beside it sideways every time the desk saved. At the
              head of the row it pushes from the edge, and nothing that was
              already there moves under the pointer. */}
          {syncing ? (
            <span
              title="Saving your changes"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginRight: 2, color: 'var(--text-muted)' }}
            >
              <span
                className="iv-spin"
                aria-hidden="true"
                style={{
                  width: 11, height: 11, borderRadius: '50%',
                  border: '1.5px solid currentColor', borderTopColor: 'transparent',
                }}
              />
              <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)' }}>Saving</span>
            </span>
          ) : null}

          {/* timer */}
          <C.BarMenu
            align="right"
            panelWidth={330}
            flushPanel
            label={<span data-live-timer="" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontVariantNumeric: 'tabular-nums', color: running ? 'var(--status-running)' : 'var(--text-secondary)' }}>
              {running ? <span className="iv-pulse" style={{ width: 6, height: 6, borderRadius: '50%', background: 'currentColor' }} /> : <Icon name="clock" size={13} />}
              {Math.floor(minutes / 60)}:{String(minutes % 60).padStart(2, '0')}
            </span>}
            onOpenChange={() => {}}
            render={(dismiss) => (
              <div style={{ padding: 12 }}>
                {(
                  <C.TimerPanel what={timerWhat} whatFor={whatFor}
                    onNewProject={() => setNewProject(true)}
                    running={running}
                    minutes={minutes}
                    project={timerProject}
                    onToggle={toggleTimer}
                    onPick={(id) => { openSheet({ mode: 'start', project: id }); dismiss(); }}
                    onResume={resumeEntry}
                    onEdit={(row) => { editTimer(row && row.target); dismiss(); }}
                    onAdd={(pid, iso) => { openSheet({ mode: 'add', project: pid, date: iso }); dismiss(); }}
                    onOpenTime={() => { open('time'); dismiss(); }}
                    onDeleteEntry={(e, p) => setConfirm({
                      title: 'Delete this time entry?',
                      description: Math.floor(e.minutes / 60) + 'h ' + (e.minutes % 60) + 'm on ' + p.name + '. This can\u2019t be undone.',
                      confirmLabel: 'Delete',
                      cancelLabel: 'Keep it',
                      onConfirm: () => { IV.deleteEntry(e.id); setToast({ tone: 'neutral', message: 'Time entry deleted' }); },
                    })}
                  />
                )}
              </div>
            )}
          />

          {/* notifications */}
          <C.BarMenu
            align="right"
            panelWidth={306}
            label={<span style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
              <Icon name="bell" size={15} />
              {unread && notif.badge !== false ? <span style={{ position: 'absolute', top: -3, right: -5, minWidth: 15, height: 15, padding: '0 4px', display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 999, background: 'var(--status-overdue)', color: 'var(--surface-paper)', fontSize: 9, fontWeight: 'var(--fw-semibold)' }}>{unread}</span> : null}
            </span>}
            render={(dismiss) => (
              <C.NotificationCentre
                fresh={fresh}
                read={readList}
                onOpen={(n) => { markRead(n.id); n.action(); dismiss(); }}
                onMarkAll={() => setReadNotes(notes.map((n) => n.id))}
              />
            )}
          />

          {/* clock */}
          <C.BarMenu
            align="right"
            panelWidth={252}
            label={window.IVC && window.IVC.LiveClock ? <window.IVC.LiveClock /> : null}
            render={(dismiss) => (
              <div style={{ padding: 12 }}>
                <C.AnalogClock base={baseDate()} />
                <div style={{ height: 1, background: 'var(--border-hairline)', margin: '14px 0' }} />
                <C.MiniCalendar base={baseDate()} minutesFor={minutesOn} onOpenDay={() => { open('time'); dismiss(); }} />
              </div>
            )}
          />

          {/* account */}
          <C.BarMenu
            align="right"
            panelWidth={214}
            label={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
              <window.IVAV.UserAvatar round id={avatar} photo={avatarPhoto} size={20} />
              <span data-menu-name="" style={{ color: 'var(--text-title)', fontWeight: 'var(--fw-medium)' }}>{String(IV.business.ownerName || IV.business.name || '').trim().split(' ')[0] || 'You'}</span>
            </span>}
            render={(dismiss) => accountMenu(dismiss, false)}
          />
        </div>
      </div>
      )}

      {/* ---------- wallpaper ---------- */}
      <div
        data-part="wallpaper"
        ref={deskRef}
        style={phone
          ? { position: 'relative', flex: 1, minHeight: 0, overflow: 'hidden' }
          : { position: 'relative', flex: 1, minHeight: 0, overflow: 'hidden', isolation: 'isolate' }}
        onContextMenu={(e) => {
          /* the desktop's own menu only on the desktop itself; a dialog, a
             field or anything else is answered by the fallback (below) */
          if (e.target.closest('section,[data-widget],[data-desk-item],[role="dialog"],input,textarea,select,[contenteditable]')) return;
          if (newProject || confirm || clientModal) return;
          e.preventDefault();
          setSelected(null);
          openMenu({ x: e.clientX, y: e.clientY }, { items: desktopMenuItems });
        }}
        onPointerDown={(e) => { if (!e.target.closest('section,[data-widget],[data-desk-item]')) setSelected(null); }}
      >
        {/* the light in the room */}
        <span aria-hidden="true" data-part="daylight" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', background: mood.wash, opacity: mood.a, transition: 'opacity 1.2s var(--ease-standard)' }} />
        {/* timer widget */}
        {roomy && widgetLayout.timer ? (
          <div data-widget="timer">
            <C.DesktopWidget2
              title={running ? 'Tracking' : 'Timer'}
              icon="clock"
              pos={widgetAt('timer')}
              width={WIDGETS.width}
              tint="lavender"
              grid={GRID}
              bounds={{ w: deskW, h: deskH }}
              zIndex={sheet ? C.Z.widgetActive : (onTop.timer ? C.Z.widgetPinned : C.Z.widget)}
              pinned={!!onTop.timer}
              onPin={() => setOnTop(Object.assign({}, onTop, { timer: !onTop.timer }))}
              onMove={moveWidget('timer')}
              onMenu={(pt) => openMenu(pt, { title: 'Timer', items: [
                { id: 'edit', label: 'Change project or time', icon: 'pencil', onSelect: () => editTimer() },
                { id: 'toggle', label: running ? 'Stop the timer' : 'Start the timer', icon: running ? 'square' : 'play', onSelect: toggleTimer },
                { id: 'top', label: onTop.timer ? 'Stop keeping on top' : 'Always on top', icon: 'pin', onSelect: () => setOnTop(Object.assign({}, onTop, { timer: !onTop.timer })) },
                { divider: true },
                { id: 'open', label: 'Open Timesheet', icon: 'clock', onSelect: () => open('time') },
                { divider: true }, { id: 'off', label: 'Remove from desktop', icon: 'minus', onSelect: () => removeWidget({ id: 'timer', core: true, name: 'Timer' }) }, { id: 'gallery', label: 'All widgets…', icon: 'layout-grid', onSelect: () => setGallery(true) },
              ] })}
              actions={<IconButton icon="pencil" label="Change project or time" variant="ghost" size="sm" onClick={() => editTimer()} />}
            >
              <Duration minutes={minutes} size="timer" format="clock" style={{ display: 'block', marginBottom: 4 }} />
              <span style={{ display: 'block', marginBottom: 10, fontFamily: 'var(--font-sans)', fontSize: 11, opacity: 0.75, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {running && p.id ? p.name + ' · ' + p.client : 'Nothing running'}
              </span>
              <C.TimerPanel what={timerWhat} whatFor={whatFor}
                onNewProject={() => setNewProject(true)}
                compact
                dense
                running={running}
                minutes={minutes}
                project={timerProject}
                onToggle={toggleTimer}
                onPick={(id) => openSheet({ mode: 'start', project: id })}
                onResume={resumeEntry}
                onEdit={(row) => editTimer(row && row.target)}
                onAdd={(pid, iso) => openSheet({ mode: 'add', project: pid, date: iso })}
                onOpenTime={() => open('time')}
                onRowMenu={openMenu}
                    onDeleteEntry={(e, p) => setConfirm({
                  title: 'Delete this time entry?',
                  description: Math.floor(e.minutes / 60) + 'h ' + (e.minutes % 60) + 'm on ' + p.name + '. This can\u2019t be undone.',
                  confirmLabel: 'Delete',
                  cancelLabel: 'Keep it',
                  onConfirm: () => { IV.deleteEntry(e.id); setToast({ tone: 'neutral', message: 'Time entry deleted' }); },
                })}
              />


            </C.DesktopWidget2>
          </div>
        ) : null}

        {roomy && widgetLayout.unbilled ? (
          <div data-widget="unbilled">
            <C.DesktopWidget2
              title="Unbilled" icon="circle-dashed" pos={widgetAt('unbilled')} width={WIDGETS.width} grid={GRID}
              bounds={{ w: deskW, h: deskH }} zIndex={onTop.unbilled ? C.Z.widgetPinned : C.Z.widget} pinned={!!onTop.unbilled}
              onPin={() => setOnTop(Object.assign({}, onTop, { unbilled: !onTop.unbilled }))}
              onMove={moveWidget('unbilled')}
              onMenu={(pt) => openMenu(pt, { title: 'Unbilled', items: unbilledProjects.map((pr) => ({ id: pr.id, icon: 'folder', label: pr.name, hint: IV.business.currency + Math.round(IV.unbilledValue(pr)).toLocaleString('en-US'), onSelect: () => open('projectDetail', pr) })).concat([{ divider: true }, { id: 'off', label: 'Remove from desktop', icon: 'minus', onSelect: () => removeWidget({ id: 'unbilled', core: true, name: 'Unbilled' }) }, { id: 'gallery', label: 'All widgets…', icon: 'layout-grid', onSelect: () => setGallery(true) }]).concat([{ divider: true }, { id: 'inv', icon: 'file-text', label: 'Create invoice', onSelect: () => open('createInvoice') }]) })}
            >
              <Money amount={unbilled} size="lg" />
              <div style={{ marginTop: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                {unbilledProjects.length
                  ? 'across ' + unbilledProjects.length + (unbilledProjects.length === 1 ? ' project' : ' projects')
                  : IV.projects.length ? 'everything is billed' : 'nothing tracked to bill'}
              </div>
              {unbilledProjects.length ? (
                <Button size="sm" variant="secondary" fullWidth iconLeft="folder-open" style={{ marginTop: 12 }} onClick={() => { setProjectFilter('Unbilled'); open('projects'); }}>Unbilled projects</Button>
              ) : !IV.projects.length ? (
                <Button size="sm" variant="secondary" fullWidth iconLeft="plus" style={{ marginTop: 12 }} onClick={() => setNewProject(true)}>New project</Button>
              ) : null}
            </C.DesktopWidget2>
          </div>
        ) : null}

        {roomy && widgetLayout.today ? (
          <div data-widget="today">
            <C.DesktopWidget2
              title="Today" icon="calendar-days" pos={widgetAt('today')} width={WIDGETS.width} grid={GRID}
              bounds={{ w: deskW, h: deskH }} zIndex={onTop.today ? C.Z.widgetPinned : C.Z.widget} pinned={!!onTop.today}
              onPin={() => setOnTop(Object.assign({}, onTop, { today: !onTop.today }))}
              onMove={moveWidget('today')}
              onMenu={(pt) => openMenu(pt, { title: 'Today', items: [{ id: 'time', icon: 'clock', label: 'Open Timesheet', onSelect: () => open('time') }, { id: 'reports', icon: 'chart-no-axes-column', label: 'Open Reports', onSelect: () => open('reports') }, { divider: true }, { id: 'off', label: 'Remove from desktop', icon: 'minus', onSelect: () => removeWidget({ id: 'today', core: true, name: 'Today' }) }, { id: 'gallery', label: 'All widgets…', icon: 'layout-grid', onSelect: () => setGallery(true) }] })}
            >
              <Duration minutes={todayTracked} size="lg" />
              <div style={{ marginTop: 6, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{todayCaption}</div>
            </C.DesktopWidget2>
          </div>
        ) : null}

        {/* pinned records */}
        {/* windows */}
        {(phone ? [] : roomy ? wins : wins.filter((w) => w.key === focus)).map((w) => (
          <C.WindowFrame2
            key={w.key}
            winKey={w.key}
            /* The workspace is the product, so its title bar says so and
               stays saying so. It used to name whatever was on screen —
               "Grant Application" — which put the same answer in three places
               at once, each of them changing: the title, the tab, and the
               breadcrumb. The tab says which of the six you are in and the
               breadcrumb says where inside it; the title has nothing left to
               add but the name of the thing you are using.

               Windows that are not the workspace still name themselves. A
               Settings window saying Involets would be a window with no
               label at all. */
            /* The workspace's title bar carries no title. The tab strip
               directly under it already names every section the window can
               show, and the menu bar names the one in front — a fixed
               "Involets" between them was a third label saying less than
               either. A window of its own still names itself, because nothing
               else in it does. */
            title={w.app === 'admin' ? <StaffTitle /> : w.tabs ? '' : titleFor(w.app, w.record)}
            icon={w.tabs ? undefined : APPS[w.app].icon}
            /* Built here rather than by each screen, so there is one of them
               and it is the same shape everywhere: the section you are in,
               then the record. Only when you are actually inside something —
               a list is not below anything. */
            crumbs={(function () {
              const home = homeOf(w.app);
              if (!home || home === w.app || !w.record) return null;
              return (
                <C.Crumbs
                  home={(APPS[home] || {}).label}
                  icon={(APPS[home] || {}).icon}
                  here={titleFor(w.app, w.record)}
                  onHome={() => (w.tabs ? openTab(home, null) : navigate(w.key, home))}
                />
              );
            }())}
            geom={w.geom}
            bounds={{ w: deskW, h: deskH }}
            active={focus === w.key}
            zIndex={windowZ(w)}
            maximized={w.max || !roomy}
            snug={!roomy && !w.max}
            bottomInset={DOCK_RESERVE}
            resizable={roomy}
            /* Absent for almost everything, which leaves WindowFrame2's own
               460×300 in place. An app that says it reads smaller gets to. */
            minWidth={(APPS[w.app] || {}).minW}
            minHeight={(APPS[w.app] || {}).minH}
            app={w.tabs ? undefined : w.app}
            onFocus={() => raise(w.key)}
            onClose={() => close(w.key)}
            onGeom={(g) => setGeom(w.key, g)}
            onReset={() => resetGeom(w.key)}
            onMenu={(pt) => openMenu(pt, { title: titleFor(w.app, w.record), items: windowMenuItems(w) })}
            canBack={!!histAt(w, -1)}
            canForward={!!histAt(w, 1)}
            backLabel={backLabelFor(w)}
            forwardLabel={forwardLabelFor(w)}
            onBack={() => step(w.key, -1)}
            onForward={() => step(w.key, 1)}
            tabStrip={w.tabs && C.WindowTabs ? (
              <C.WindowTabs
                /* Name and icon from the tab's home, not from what it is
                   showing — walking Invoices into an invoice leaves the tab
                   saying Invoices. Only a tab with no home (nothing has one
                   today) is named after its contents. */
                tabs={w.tabs.map((t) => {
                  const h = t.home || t.app;
                  return { id: t.id, app: h, fixed: !!t.fixed, icon: (APPS[h] || {}).icon,
                    label: t.home ? (APPS[h] || {}).label : titleFor(t.app, t.record) };
                })}
                at={w.at}
                active={focus === w.key}
                onSelect={selectTab}
                onClose={closeTab}
                onMenu={(n, pt) => openMenu(pt, { title: w.tabs[n].home ? (APPS[w.tabs[n].home] || {}).label : titleFor(w.tabs[n].app, w.tabs[n].record), items: [
                  { id: 'sel', label: 'Show this tab', icon: 'eye', disabled: n === w.at, onSelect: () => selectTab(n) },
                  { id: 'out', label: 'Move to its own window', icon: 'external-link', disabled: w.tabs.length <= 1 || w.tabs[n].fixed, onSelect: () => moveTabOut(n) },
                  { divider: true },
                  { id: 'others', label: 'Close other tabs', icon: 'x', disabled: !w.tabs.some((t, i) => i !== n && !t.fixed), onSelect: () => closeOtherTabs(n) },
                  /* Greyed rather than missing on the six: the item is where
                     it always is, and says plainly that it does not apply. */
                  { id: 'close', label: 'Close tab', icon: 'x', danger: true, disabled: w.tabs[n].fixed, onSelect: () => closeTab(n) },
                ] })}
              />
            ) : null}
          >
            {screenFor(w)}
          </C.WindowFrame2>
        ))}

        {/* window overview */}
        {overview ? (
          <C.MissionControl
            wins={wins.slice().sort((a, b) => b.z - a.z)}
            titleFor={titleFor}
            appFor={(a) => APPS[a] || {}}
            renderScreen={screenFor}
            onFocus={(k) => { raise(k); setOverview(false); }}
            onClose={close}
            onCloseAll={() => { closeAll(); setOverview(false); }}
            onDismiss={() => setOverview(false)}
          />
        ) : null}

        {/* One timer editor for the whole desk: start a timer, add time by hand,
            or correct an entry — same panel, different primary action. */}
        {sheet ? (
          <C.TimerSheet
            draft={sheet}
            liveMinutes={minutes}
            onCancel={() => setSheet(null)}
            onSubmit={submitSheet}
          />
        ) : null}
        {menu ? <C.ContextMenu menu={menu} bounds={{ w: deskW, h: deskH }} onClose={() => setMenu(null)} /> : null}
        {topMenu ? (
          <div style={{ position: 'fixed', inset: 0, zIndex: C.Z.spotlight + 400 }}>
            <C.ContextMenu menu={topMenu} bounds={{ w: window.innerWidth, h: window.innerHeight }} onClose={() => setTopMenu(null)} />
          </div>
        ) : null}

        {/* About: one shape for every app, whether it shipped with Involets or
            came from the store. */}
        <div data-plate="about" style={{ position: 'absolute', inset: 0, zIndex: C.Z.modal + 20, pointerEvents: about ? 'auto' : 'none' }}>
        <Modal open={!!about} onClose={() => setAbout(null)} title={about ? 'About ' + about.title : ''} size="sm">
          {about ? (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
                {about.app && window.IVICONS && window.IVICONS.hasIcon(about.app) ? (
                  <window.IVICONS.AppIcon app={about.app} size={58} />
                ) : (
                  <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 54, height: 54, flex: '0 0 auto', borderRadius: 'var(--radius-md)', background: 'var(--paper-' + about.tint + ')', color: 'var(--ink-' + about.tint + ')', border: '1px solid rgb(var(--shadow-ink) / .10)', boxShadow: 'var(--highlight-soft)' }}>
                    <Icon name={about.icon} size={26} />
                  </span>
                )}
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: 'block', fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-md)', color: 'var(--text-title)' }}>{about.title}</span>
                  <span style={{ display: 'block', marginTop: 3, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', textWrap: 'pretty' }}>{about.blurb}</span>
                </span>
              </div>
              {about.lines.map((row) => (
                <div key={row[0]} style={{ display: 'flex', alignItems: 'baseline', gap: 12, padding: '8px 0', borderTop: '1px solid var(--border-hairline)' }}>
                  <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>{row[0]}</span>
                  <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-secondary)', textAlign: 'right' }}>{row[1]}</span>
                </div>
              ))}
            </div>
          ) : null}
        </Modal>
        </div>

        {spotlight ? <C.Spotlight items={spotlightItems} onClose={() => setSpotlight(false)} /> : null}


        {shortcuts ? <C.Shortcuts onClose={() => setShortcuts(false)} /> : null}
        {aboutApp && C.About ? <C.About onClose={() => setAboutApp(false)} /> : null}

        {note ? <C.DeskNote text={note} onClose={() => setNote(null)} /> : null}

        <div style={{ position: 'fixed', inset: 0, zIndex: 4200, pointerEvents: payPicking || payDraft ? 'auto' : 'none' }}>
        <window.IVPAY.MethodPicker
          open={payPicking}
          onClose={() => setPayPicking(false)}
          onPick={(type) => { setPayPicking(false); setPayDraft({ type: type, id: null }); }}
          onUseSaved={() => setPayPicking(false)}
        />
        <window.IVPAY.MethodForm
          open={!!payDraft}
          draft={payDraft}
          onChange={setPayDraft}
          onClose={() => setPayDraft(null)}
          onSave={() => { savePayMethod(payDraft); setPayDraft(null); }}
        />
        </div>

        {/* On the modal layer, as the other dialogs are: inside the wallpaper
            without it, the dialog opened under the windows. */}
        {moveAsk && window.IVTEAM && window.IVTEAM.MoveProjectDialog ? (
          <div style={{ position: 'absolute', inset: 0, zIndex: C.Z.modal + 10 }}>
            <window.IVTEAM.MoveProjectDialog project={moveAsk.project} to={moveAsk.to} onClose={() => setMoveAsk(null)} onToast={setToast}
              onDone={() => setMoveAsk(null)} />
          </div>
        ) : null}
        {drawer ? (
          <C.AppDrawer
            layout={drawerLayout}
            onLayout={setDrawerLayout}
            apps={DOCK_ALL.map((id) => ({ id: id, label: APPS[id].label, tagline: CORE_LINES[id], icon: APPS[id].icon, tint: APPS[id].tint, pinned: dock.indexOf(id) !== -1, running: openApps.indexOf(id) !== -1 }))}
            addons={installed.map((aid) => {
              const key = 'addon:' + aid;
              const a = window.IVADD.byId(aid);
              return { id: key, label: a.name, tagline: a.tagline, icon: a.icon, tint: a.tint, pinned: dock.indexOf(key) !== -1, running: openApps.indexOf(key) !== -1, addon: aid, bundled: !!a.bundled, hasWidget: !!a.widget, widgetOn: addonWidgets.indexOf(aid) !== -1 };
            })}
            onStore={() => { setDrawer(false); open('appstore'); }}
            onUninstall={(aid) => { if (isBundled(aid)) return; setDrawer(false); uninstallAddon(window.IVADD.byId(aid)); }}
            onToggleWidget={toggleAddonWidget}
            onTileMenu={(a, pt) => openMenu(pt, { title: a.label, items: tileMenuFor(a) })}
            canUnpin={dock.length > 1}
            onOpen={(id) => { setDrawer(false); open(id); }}
            onPin={pinApp}
            onUnpin={unpinApp}
            onReset={() => { setDock(DOCK_DEFAULT); setToast({ tone: 'neutral', message: 'Dock reset' }); }}
            onClose={() => setDrawer(false)}
          />
        ) : null}

        {toast ? (
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: DOCK_RESERVE + 12, display: 'flex', justifyContent: 'center', zIndex: C.Z.toast }}>
            <Toast tone={toast.tone} message={toast.message} actionLabel={toast.actionLabel} onAction={toast.onAction ? () => { toast.onAction(); setToast(null); } : undefined} onDismiss={() => setToast(null)} />
          </div>
        ) : null}

        {/* App widgets: optional, removable, and stacked below the core
            three on the same lattice, so the column stays a column. A phone
            has no widgets: on a 390px screen one floats over every app. */}
        {(phone ? [] : addonWidgets).map((aid) => {
          const a = window.IVADD.byId(aid);
          if (!a || !a.widget || installed.indexOf(aid) === -1) return null;
          const key = 'aw:' + aid;
          const pos = widgetAt(key);
          if (!pos) return null;
          const W = a.widget;
          return (
            <div key={key} data-widget={key}>
              <C.DesktopWidget2
                title={a.widgetTitle || a.name}
                icon={a.widgetIcon || a.icon}
                pos={pos}
                width={WIDGETS.width}
                tint={a.tint}
                grid={GRID}
                bounds={{ w: deskW, h: deskH }}
                zIndex={onTop[key] ? C.Z.widgetPinned : C.Z.widget}
                pinned={!!onTop[key]}
                onPin={() => setOnTop(Object.assign({}, onTop, { [key]: !onTop[key] }))}
                onMove={moveWidget(key)}
                onMenu={(pt) => openMenu(pt, { title: a.widgetTitle || a.name, items: [
                  { id: 'open', label: 'Open ' + a.name, icon: a.icon, onSelect: () => open('addon:' + aid) },
                  { id: 'gallery', label: 'All widgets…', icon: 'layout-grid', onSelect: () => setGallery(true) },
                  { divider: true },
                  { id: 'remove', label: 'Remove this widget', icon: 'trash-2', danger: true, onSelect: () => toggleAddonWidget(aid) },
                ] })}
              >
                <W data={addonData[aid]} save={saveAddon(aid)} ctx={addonCtx} />
              </C.DesktopWidget2>
            </div>
          );
        })}

        {phone ? null : (
        <div ref={dockRef} data-part="dock" style={{ position: 'absolute', left: 0, right: 0, bottom: DOCK.bottom, display: 'flex', justifyContent: 'center', zIndex: C.Z.dock, opacity: locked ? 0.5 : 1, pointerEvents: locked ? 'none' : 'auto' }}>
          <C.Dock2
            activeId={focused ? focused.app : null}
            onOpen={open}
            onItemMenu={(it, pt) => {
              if (it.id === 'mission') { openMenu(pt, { title: 'Windows', items: [{ id: 'ov', label: 'Open the overview', icon: 'layout-grid', onSelect: () => setOverview(true) }, { id: 'closeall', label: 'Close all windows', icon: 'x', disabled: !wins.length, danger: true, onSelect: closeAll }] }); return; }
              if (it.id === 'drawer') { openMenu(pt, { title: 'All apps', items: [{ id: 'open', label: 'Show all apps', icon: 'grid-2x2', onSelect: () => setDrawer(true) }, { id: 'reset', label: 'Reset the dock', icon: 'rotate-ccw', onSelect: () => { setDock(DOCK_DEFAULT); setToast({ tone: 'neutral', message: 'Dock reset' }); } }] }); return; }
              if (it.id === 'search') { openMenu(pt, { title: 'Search', items: [{ id: 'open', label: 'Search everything', icon: 'search', hint: '⌘K', onSelect: () => setSpotlight(true) }] }); return; }
              if (it.id === 'trash') { openMenu(pt, { title: 'Trash', items: [{ id: 'open', label: 'Open the trash', icon: 'trash-2', onSelect: () => open('trash') }, { id: 'empty', label: 'Empty the trash', icon: 'trash-2', disabled: !(IV.trash || []).length, danger: true, onSelect: emptyTrash }] }); return; }
              const openOnes = wins.filter((w) => w.app === it.id);
              openMenu(pt, { title: it.label, items: [
                { id: 'open', label: openOnes.length ? 'Bring to front' : 'Open ' + it.label, icon: it.icon, onSelect: () => open(it.id) },
                { divider: true },
                dock.indexOf(it.id) === -1
                  ? { id: 'pin', label: 'Keep in dock', icon: 'pin', onSelect: () => pinApp(it.id) }
                  : (DOCK_FIXED.indexOf(it.id) === -1
                    ? { id: 'unpin', label: 'Remove from dock', icon: 'pin-off', onSelect: () => unpinApp(it.id) }
                    : null),
                { id: 'close', label: 'Close app', icon: 'x', disabled: !openOnes.length, danger: true, onSelect: () => openOnes.forEach((w) => close(w.key)) },
              ].filter(Boolean) });
            }}
            onReorder={setDock}
            items={(function () {
              /* A window onto one record is that record on the dock: its own
                 name under the tile, its own colour behind the icon. */
              /* A tile is earned by a WINDOW, not by a page. A project read
                 inside the workspace is the Projects tab looking at a project
                 — that tab is already one of the six tiles, and growing a
                 second one beside it says the desk has two things open when it
                 has one. So a record only reaches the dock when somebody asks
                 for it in a window of its own, which is exactly what "Open in
                 new window" is for.
                 That is also what makes an invoice safe to include now. It was
                 excluded because a morning of reading them used to silt the
                 dock up with INV-0139, INV-0140, INV-0141 until the apps were
                 pushed off the end; detaching one is deliberate and rare. */
              const RECORD = { projectDetail: 1, clientDetail: 1, invoicePreview: 1 };
              /* a window opened without a record shows the first of its kind,
                 so the tile names that one rather than falling back to "Project" */
              const standIn = { projectDetail: IV.projects[0], clientDetail: IV.clients[0], invoicePreview: IV.invoices[0] };
              const tileFor = (id) => ({ id: id, label: APPS[id].label, icon: APPS[id].icon, tint: APPS[id].tint, running: openApps.indexOf(id) !== -1, badge: id === 'invoices' && overdue.length ? overdue.length : undefined });
              const opened = [];
              wins.forEach((w) => {
                if (!APPS[w.app] || dock.indexOf(w.app) !== -1) return;
                /* Trash keeps a permanent tile in the dock's own furniture, so
                   an open trash window must not raise a second one beside it. */
                if (w.app === 'trash') return;
                /* Inside the workspace: the tab it is on answers for it. */
                if (w.tabs) return;
                /* A new invoice has no identity to name a tile after. */
                if (w.app === 'createInvoice') return;
                const rec = RECORD[w.app] ? (w.record || standIn[w.app]) : null;
                if (rec) {
                  /* The record's own identity, so a second window onto the same
                     project raises no second folder. */
                  const key = 'w:' + w.app + ':' + (rec.id || rec.name || 'new');
                  if (opened.some((x) => x.key === key)) return;
                  const tint = rec.tint || APPS[w.app].tint;
                  opened.push({ key: key, id: w.app, label: rec.name || rec.id || APPS[w.app].label, icon: APPS[w.app].icon, tint: tint, ground: folderGround(tint), running: true });
                } else if (!opened.some((x) => x.id === w.app)) {
                  opened.push(tileFor(w.app));
                }
              });
              return dockShown.map(tileFor)
              .concat(opened.filter((x) => x.id.indexOf('addon:') !== 0))
              .concat(opened.filter((x) => x.id.indexOf('addon:') === 0))
              .concat([
                { divider: true },
                { id: 'drawer', label: 'All apps', icon: 'grid-2x2', tint: 'cream', fixed: true, running: drawer },
                { id: 'search', label: 'Search', icon: 'search', tint: 'lavender', fixed: true, running: spotlight },
                { id: 'mission', label: 'Windows', icon: 'layout-grid', tint: 'lavender', fixed: true, running: overview },
                { id: 'trash', label: 'Trash', icon: 'trash-2', tint: 'cream', fixed: true, running: openApps.indexOf('trash') !== -1 },
              ]);
            })()}
          />
        </div>
        )}

        {/* Desktop-level dialogs: they belong to the environment, not to the
            window that asked for them, and they lock everything behind them. */}
        {/* Screens portal their own dialogs in here (see C.DeskModal). */}
        <div id="iv-desk-modals" style={{ position: 'absolute', inset: 0, zIndex: C.Z.modal, pointerEvents: 'none' }}></div>
        <div style={{ position: 'absolute', inset: 0, zIndex: C.Z.modal, pointerEvents: newProject ? 'auto' : 'none' }}>
        <Modal
          open={newProject}
          title={editing ? 'Edit project' : 'New project'}
          description={editing ? 'Changing how it bills leaves the invoices you\u2019ve made as they are.' : 'Pick how it bills. You can change this later.'}
          onClose={() => { setNewProject(false); setEditing(null); }}
          width={480}
          style={{ zIndex: C.Z.modal }}
          footer={
            <React.Fragment>
              <Button variant="secondary" onClick={() => { setNewProject(false); setEditing(null); }}>Cancel</Button>
              <Button disabled={draft.model === 'recurring' && !recurringReady(draft)} onClick={() => {
                const was = editing ? IV.projectById(editing) : null;
                const patch = {
                  name: draft.name, tint: draft.tint, model: draft.model,
                  clientId: draft.client,
                  rate: draft.model === 'hourly' ? draft.rate : undefined,
                  price: draft.model === 'fixed' ? draft.price : (draft.model === 'recurring' ? 0 : undefined),
                  /* in a team's space, the member it belongs to; a new
                     project is the person's who made it until they pick */
                  owner: inTeam ? (draft.owner || myMemberId()) : undefined,
                };
                /* read before the save: updateProject changes `was` in place */
                const wasOwner = was ? was.owner : undefined;
                const saved = editing ? IV.updateProject(editing, patch) : IV.addProject(patch);
                /* its drafts still naming the old owner name the new one */
                if (was && inTeam && window.IVTEAM && window.IVTEAM.draftsFollowOwner) window.IVTEAM.draftsFollowOwner(was.id, wasOwner, patch.owner);
                setNewProject(false);
                setEditing(null);
                const name = draft.name || 'Project';
                if (saved && draft.model === 'recurring') {
                  saveSchedule(saved, draft, !!was);
                } else {
                  /* no longer recurring: the schedule goes, its drafts stay */
                  if (was && was.model === 'recurring' && window.IVDB && window.IVDB.recurring) window.IVDB.recurring.remove(was.id).catch(() => {});
                  setToast({ tone: 'success', message: was ? 'Project saved' : name + ' created' });
                }
                setDraft(Object.assign({ name: '', client: draft.client, model: 'hourly', rate: '75.00', price: '', tint: randomFolder() }, REC_BLANK()));
              }}>{editing ? 'Save changes' : 'Create project'}</Button>
            </React.Fragment>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <Input id="np-name" label="Project name" placeholder="Manuscript edit" value={draft.name} onChange={(e) => setDraft(Object.assign({}, draft, { name: e.target.value }))} />
            {inTeam && window.IVTEAM && window.IVTEAM.OwnerSelect ? (
              <window.IVTEAM.OwnerSelect id="np-owner" existing={!!editing} value={draft.owner || myMemberId()} onChange={(v) => setDraft(Object.assign({}, draft, { owner: v }))} />
            ) : null}
            <Combobox id="np-client" label="Client" value={draft.client} onChange={(v) => setDraft(Object.assign({}, draft, { client: v }))} allowCreate onCreate={(v) => { setNewProject(false); openClientModal({ mode: 'new', prefillName: v, returnTo: 'project' }); }}
              options={allClients.map((c) => {
                /* counted from the same active list the Projects screen groups
                   by, so the figure here matches the heading there */
                const st = projectState || { archived: [], deleted: [] };
                const n = (IV.projectsAll || IV.projects).filter((p) => p.clientId === c.id
                  && st.archived.indexOf(p.id) === -1
                  && st.deleted.indexOf(p.id) === -1).length;
                return { value: c.id, label: c.name, meta: n + (n === 1 ? ' project' : ' projects') };
              })} />
            <div>
              <span style={{ display: 'block', marginBottom: 8, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>Folder color</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10,1fr)', gap: 7 }}>
                {folders().map((c) => {
                  const on = C.folderOf(draft.tint || 'sky').id === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-label={c.label}
                      title={c.label}
                      onClick={() => setDraft(Object.assign({}, draft, { tint: c.id }))}
                      style={{
                        position: 'relative', overflow: 'hidden',
                        width: '100%', aspectRatio: '1', padding: 0, borderRadius: 'var(--radius-sm)',
                        /* The folder as the card draws it (ProjectCard): the
                           body's paper with the tab's edge across the top
                           left. It showed c.hex, the full-strength colour,
                           which no folder is painted in. */
                        background: 'var(--paper-' + c.id + ')', cursor: 'pointer',
                        border: '2px solid ' + (on ? 'var(--text-title)' : 'transparent'),
                        boxShadow: on ? 'var(--shadow-sm)' : 'inset 0 0 0 1px rgb(0 0 0 / .08)',
                        transition: 'var(--t-tactile)',
                      }}
                    >
                      <span aria-hidden="true" style={{ position: 'absolute', top: 0, left: 0, width: '62%', height: '34%', background: 'var(--edge-' + c.id + ')', borderBottomRightRadius: 3 }} />
                    </button>
                  );
                })}
              </div>
            </div>
            <Radio value={draft.model} onChange={(v) => setDraft(Object.assign({}, draft, { model: v }))} options={[
              { value: 'hourly', label: 'Hourly', description: 'Bill tracked time at a rate' },
              { value: 'fixed', label: 'Fixed price', description: 'Bill against a total project value' },
            ].concat(window.IVDB && window.IVDB.online ? [
              { value: 'recurring', label: 'Recurring', description: 'Draft an invoice for a set amount every week, month or few days' },
            ] : [])} />
            {draft.model === 'hourly'
              ? <MoneyInput id="np-rate" label="Hourly rate" value={draft.rate} onChange={(e) => setDraft(Object.assign({}, draft, { rate: e.target.value }))} suffix="/hour" />
              : draft.model === 'recurring'
                ? <RecurringFields draft={draft} setDraft={setDraft} />
                : <MoneyInput id="np-price" label="Project value" value={draft.price} onChange={(e) => setDraft(Object.assign({}, draft, { price: e.target.value }))} placeholder="3,000.00" />}
          </div>
        </Modal>
        </div>

        <div style={{ position: 'absolute', inset: 0, zIndex: C.Z.modal, pointerEvents: clientPick ? 'auto' : 'none' }}>
        <Modal
          open={!!clientPick}
          title="Add a client"
          description={clientPick ? 'Whoever pays for ' + clientPick.name + '. It prints on every invoice for this project.' : ''}
          onClose={() => setClientPick(null)}
          width={480}
          style={{ zIndex: C.Z.modal }}
          footer={
            <React.Fragment>
              <Button variant="secondary" onClick={() => setClientPick(null)}>Cancel</Button>
              <Button
                iconLeft="plus"
                onClick={() => openClientModal({ mode: 'new', returnTo: 'assign', forProject: clientPick })}
              >
                New client
              </Button>
            </React.Fragment>
          }
        >
          {allClients.length === 0 ? (
            <EmptyState
              icon="users"
              tint="sky"
              title="No clients yet"
              description="Add your first client and it goes on this project."
            />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', maxHeight: 340, overflowY: 'auto', margin: '0 -4px' }}>
              {allClients.map((c, i) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => clientPick && assignClient(clientPick, c.id)}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '11px 12px',
                    border: 'none', borderTop: i ? '1px solid var(--border-hairline)' : 'none',
                    background: 'transparent', borderRadius: 'var(--radius-sm)',
                    textAlign: 'left', cursor: 'pointer', color: 'inherit',
                  }}
                  onMouseEnter={(e) => { e.currentTarget.style.background = 'var(--surface-sunken)'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                >
                  <Avatar name={c.name} src={c.logo || undefined} size="sm" />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', textWrap: 'pretty' }}>{c.name}</span>
                    <span style={{ display: 'block', marginTop: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>
                      {c.contact || c.email || 'No contact on file'}
                    </span>
                  </span>
                  <Icon name="chevron-right" size={15} color="var(--text-faint)" />
                </button>
              ))}
            </div>
          )}
        </Modal>
      </div>

      <div style={{ position: 'absolute', inset: 0, zIndex: C.Z.modal, pointerEvents: clientModal ? 'auto' : 'none' }}>
        <Modal
          open={!!clientModal}
          title={clientModal && clientModal.mode === 'edit' ? 'Edit client' : 'New client'}
          description={clientModal && clientModal.mode === 'edit' ? 'Changes apply to future invoices.' : 'Only the name is required. You can add the rest later.'}
          onClose={closeClientModal}
          width={520}
          style={{ zIndex: C.Z.modal }}
          footer={
            <React.Fragment>
              {/* Delete lives here, at the far left, away from Save */}
              {clientModal && clientModal.mode === 'edit' && clientModal.client ? (
                <span style={{ marginRight: 'auto' }}>
                  <Button variant="ghost" iconLeft="trash-2" onClick={() => { const c = clientModal.client; closeClientModal(); deleteClient(c); }}>Delete client</Button>
                </span>
              ) : null}
              <Button variant="secondary" onClick={closeClientModal}>Cancel</Button>
              <Button onClick={saveClient}>{clientModal && clientModal.mode === 'edit' ? 'Save client' : 'Add client'}</Button>
            </React.Fragment>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {/* The client's logo, square: cut to 128px as it is chosen. */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <Avatar name={clientDraft.name || 'Client'} src={clientDraft.logo || undefined} size="lg" />
              <label style={{ display: 'inline-flex' }}>
                <span className="iv-pick-logo" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, height: 34, padding: '0 14px', borderRadius: 999, border: '1px solid var(--border-subtle)', background: 'var(--surface-paper)', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', cursor: 'pointer' }}>
                  <Icon name="image-plus" size={14} />{clientDraft.logo ? 'Change logo' : 'Add a logo'}
                </span>
                <input type="file" accept="image/png,image/jpeg,image/webp" aria-label="Upload the client's logo" style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files && e.target.files[0];
                    e.target.value = '';
                    if (!file || !/^image\//.test(file.type) || !window.IVTEAM || !window.IVTEAM.squareImage) return;
                    window.IVTEAM.squareImage(file, 128).then((url) => setClientDraft((d) => Object.assign({}, d, { logo: url })),
                      (err) => setToast({ tone: 'danger', message: err.message }));
                  }} />
              </label>
              {clientDraft.logo ? <Button size="sm" variant="ghost" onClick={() => setClientDraft(Object.assign({}, clientDraft, { logo: '' }))}>Remove</Button> : null}
              <span style={{ flex: 1, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)' }}>Square works best</span>
            </div>
            <Input id="cl-name" label="Client name" placeholder="Northgate Clinic" value={clientDraft.name} onChange={(e) => setClientDraft(Object.assign({}, clientDraft, { name: e.target.value }))} />
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(196px,1fr))', gap: 16 }}>
              <Input id="cl-contact" label="Contact person" placeholder="Ivy Chen" value={clientDraft.contact} onChange={(e) => setClientDraft(Object.assign({}, clientDraft, { contact: e.target.value }))} />
              <Input id="cl-email" label="Email" placeholder="ivy@northgate.co" value={clientDraft.email} onChange={(e) => setClientDraft(Object.assign({}, clientDraft, { email: e.target.value }))} />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(196px,1fr))', gap: 16 }}>
              <Input id="cl-phone" label="Phone" type="tel" placeholder="Optional" value={clientDraft.phone || ''} onChange={(e) => setClientDraft(Object.assign({}, clientDraft, { phone: e.target.value }))} />
              <Input id="cl-web" label="Website" placeholder="Optional" value={clientDraft.website || ''} onChange={(e) => setClientDraft(Object.assign({}, clientDraft, { website: e.target.value }))} />
            </div>
                        <Textarea id="cl-addr" label="Billing address" rows={3} value={clientDraft.address} onChange={(e) => setClientDraft(Object.assign({}, clientDraft, { address: e.target.value }))} />
            <C.PickerField
              id="cl-currency"
              label="Billing currency"
              hint="Every invoice for this client is issued in it"
              value={clientDraft.currency}
              onChange={(v) => setClientDraft(Object.assign({}, clientDraft, { currency: v }))}
              options={C.currencyOptions}
              searchable
            />
          </div>
        </Modal>
        </div>

        <div style={{ position: 'absolute', inset: 0, zIndex: C.Z.modal + 10, pointerEvents: confirm ? 'auto' : 'none' }}>
        <ConfirmDialog
          open={!!confirm}
          title={confirm ? confirm.title : ''}
          description={confirm ? confirm.description : ''}
          confirmLabel={confirm ? confirm.confirmLabel : 'Delete'}
          cancelLabel={confirm ? confirm.cancelLabel || 'Keep it' : 'Keep it'}
          tone={confirm ? confirm.tone : undefined}
          style={{ zIndex: C.Z.modal + 10 }}
          onCancel={() => setConfirm(null)}
          onConfirm={() => { const c = confirm; setConfirm(null); if (c && c.onConfirm) c.onConfirm(); }}
        />
        </div>
      </div>
    </div>
  );
}

function StaffTitle() {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
      Admin
      <span style={{ display: 'inline-flex', alignItems: 'center', height: 16, padding: '0 6px', borderRadius: 'var(--radius-xs)', background: '#14161B', color: '#B0E1F5', fontFamily: 'var(--font-sans)', fontSize: 9.5, letterSpacing: '.1em', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)' }}>
        Staff
      </span>
    </span>
  );
}

Object.assign(window, { Desktop, APPS });
Object.assign(window.IVS, {
  Desktop: Desktop, APPS: APPS,
  /* so the landing page can paint the app's real wallpaper rather than an
     imitation of it */
  WallLayers: WallLayers, WALLPAPERS: WALLPAPERS,
  defaultWall: DEFAULT_WALL,
  /* a 0×0 mount, so the login screen can load this module without mounting a
     desk — it needs the wallpaper and the currency table */
  Loader: () => null,
});
})();
