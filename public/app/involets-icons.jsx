/* Involets — The drawn icon set and the sixteen avatars — window.IVICONS, window.IVAV.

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




/* The screens used to be snapshotted here — window.DashboardScreen and the
   rest, read at this file's evaluation time. That was a race with a wrong
   answer available: the design system bundle publishes its own TEMPLATE
   screens under those exact global names, so whichever file landed first won
   and the app could render the design system's demo dashboard instead of its
   own. Each screen now fills window.IVS itself, in involets-screens.jsx. */

/* ===== icons.jsx =====
   The Involets icon language.

   Modern first, dimensional second, skeuomorphic only as a whisper. The three
   rules that produce that balance, and the reason the previous set missed it:

   1. THE TILE IS THE ICON. A ground is a strong colour field, not a pale holder
      with an object placed on it. Colour carries recognition at 24px, before
      any shape is legible — which is why grounds are assigned by app and never
      repeated within a neighbouring pair on the dock.

   2. ONE METAPHOR, DRAWN BOLDLY. Each composition is a silhouette plus at most
      two supporting layers. Depth comes from overlap and a soft offset shadow
      under a floating layer, never from bevels, specular bands or material
      rendering. If a detail is not readable at 24px it is not drawn.

   3. COMPOSITION VARIES BY APP. Circular for the timers, a vertical sheet for
      documents, a horizontal folder for projects, ascending bars for reports, a
      storefront for the shop. Same family, different construction — that is
      what stops nine icons reading as one template with the middle swapped.

   Light comes from the upper left in every icon: the ground darkens toward the
   lower right, a 1px inner lip catches the top edge, and offset shadows fall
   down and slightly right. Three grounds exist — colour, paper (for documents)
   and ink (for the utilities) — so the family has range without losing unity.

   Everything draws inside a 64×64 box on top of its ground. No grain, no
   gloss, no photographic light. */
(function () {
const W = '#FFFFFF';
const INK = '#14171C';

/* The palette: the Involets stationery hues taken up to app-icon saturation.
   Periwinkle stays the house colour, so it leads. */
/* Every ground is a folder colour from the stationery set, taken one step
   darker for the foot of the tile. Nothing here is invented: an icon and the
   project folder it stands beside are the same hue. */
/* The grounds, retuned for the October 2026 look: brighter and more
   saturated, lit from the top, so the drawn icons sit beside the supplied
   artwork of the seven core apps. Whites are white and blacks are cool;
   nothing is cream or brown-ink any more. */
const GROUNDS = {
  indigo: ['#5B6CFF', '#2F45EA'],
  sky: ['#55AEFF', '#2A7CF2'],
  green: ['#34D484', '#11A65C'],
  gold: ['#FFD54F', '#F6A91C'],
  coral: ['#FF806C', '#F0503A'],
  violet: ['#9473FF', '#6A45F2'],
  teal: ['#33D7E6', '#10AEC6'],
  ink: ['#3B3F47', '#15171C'],
  slate: ['#8E99A8', '#5D697A'],
  paper: ['#FFFFFF', '#EBF0F5'],
  clay: ['#DD9268', '#B8653C'],
  amber: ['#FFB84D', '#F4861C'],
  orange: ['#FFA057', '#F2702A'],
  red: ['#FF6352', '#E6362A'],
  purple: ['#9473FF', '#6A45F2'],
  pink: ['#FF80AC', '#EB4D86'],
  grey: ['#8E99A8', '#5D697A'],
  blue: ['#55AEFF', '#2A7CF2'],
  emerald: ['#34D484', '#11A65C'],
  sea: ['#33D7E6', '#10AEC6'],
  periwinkle: ['#95A2FF', '#6474F4'],
  moss: ['#93D057', '#5EA230'],
  ocean: ['#42A2EE', '#1C6CC6'],
  wine: ['#D05A82', '#9E2E57'],
  mist: ['#F1F4F8', '#DCE3EA'],
  cream: ['#FFF4D8', '#FCE1A2'],
  mint: ['#BDF2D7', '#8EE0B6'],
  blush: ['#FFE3E8', '#FFC6D2'],
};

/* Supporting colours, used inside compositions rather than as grounds. */
const C = {
  ink: '#1A1C21',
  inkSoft: '#3E434B',
  paper: '#FFFFFF',
  paperEdge: '#DCE3EA',
  gold: '#FDCA41',
  coral: '#FF6B57',
  sky: '#4FA3F5',
  green: '#1DCB78',
  violet: '#7C5CFF',
  indigo: '#4A5CF5',
  rose: '#F25C8E',
  clay: '#C9774E',
};

/* A gradient, always upper-left to lower-right so the family shares one light. */
function Grad({ id, from, to, x2, y2 }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2={x2 == null ? 0.4 : x2} y2={y2 == null ? 1 : y2}>
      <stop offset="0" stopColor={from} />
      <stop offset="1" stopColor={to} />
    </linearGradient>
  );
}

/* Depth, the only way it is made: a copy of the shape sitting 1.5px lower in
   translucent ink. Cheap, deterministic, and it never reads as a render. */
function Drop({ children, dy, o }) {
  return (
    <g transform={'translate(0 ' + (dy || 1.2) + ')'} opacity={o ? o * 0.62 : 0.1} style={{ fill: INK }}>
      {children}
    </g>
  );
}

/* ---------- core apps ---------- */

/* Overview — a stack of dashboard cards, the front one carrying a figure */
function Overview({ id }) {
  return (
    <g>
      <rect x="17" y="12" width="30" height="9" rx="3.5" fill={W} opacity=".34" />
      <rect x="14" y="18" width="36" height="10" rx="3.5" fill={W} opacity=".52" />
      <Drop><rect x="11" y="25" width="42" height="27" rx="5" /></Drop>
      <rect x="11" y="25" width="42" height="27" rx="5" fill={W} />
      <rect x="16" y="31" width="14" height="3.4" rx="1.7" fill={C.indigo} opacity=".45" />
      <rect x="16" y="39" width="5.5" height="8" rx="2" fill={C.indigo} opacity=".9" />
      <rect x="24.5" y="35.5" width="5.5" height="11.5" rx="2" fill={C.indigo} opacity=".55" />
      <rect x="33" y="41.5" width="5.5" height="5.5" rx="2" fill={C.indigo} opacity=".35" />
      <circle cx="45" cy="33" r="4.5" fill={C.gold} />
    </g>
  );
}

/* Time — a circular timer: ring, two hands, one button at the crown */
function Time({ id }) {
  return (
    <g>
      <defs><Grad id={id + '-f'} from="#FFFFFF" to="#E9EEF6" /></defs>
      <Drop o=".22"><circle cx="32" cy="33" r="21" /></Drop>
      <circle cx="32" cy="33" r="21" fill={C.ink} />
      <circle cx="32" cy="33" r="17.5" fill={`url(#${id}-f)`} />
      {/* the family's one light, along the top of the rim */}
      <path d="M19 22a17.5 17.5 0 0 1 22-4.6" stroke={W} strokeWidth="2" strokeLinecap="round" fill="none" opacity=".8" />
      <path d="M32 33V21.5" stroke={C.indigo} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M32 33h8.5" stroke={C.ink} strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="33" r="2.4" fill={C.ink} />
    </g>
  );
}

function Projects({ id }) {
  return (
    <g>
      <rect x="21" y="13" width="24" height="14" rx="3" fill={W} opacity=".5" />
      <Drop><path d="M11 20h13.5l4 5H53a4 4 0 014 4v18a4 4 0 01-4 4H11a4 4 0 01-4-4V24a4 4 0 014-4z" /></Drop>
      <path d="M11 20h13.5l4 5H53a4 4 0 014 4v18a4 4 0 01-4 4H11a4 4 0 01-4-4V24a4 4 0 014-4z" fill={W} />
      <rect x="14" y="34" width="20" height="3.6" rx="1.8" fill={C.gold} opacity=".55" />
      <rect x="14" y="41" width="12" height="3.6" rx="1.8" fill={C.gold} opacity=".35" />
    </g>
  );
}

/* Clients — a contact card behind a second layer, with a strong avatar */
function Clients({ id }) {
  return (
    <g>
      <rect x="16" y="12" width="32" height="10" rx="3.5" fill={W} opacity=".42" />
      <Drop><rect x="10" y="19" width="44" height="32" rx="5" /></Drop>
      <rect x="10" y="19" width="44" height="32" rx="5" fill={W} />
      <circle cx="24" cy="31" r="6.2" fill={C.coral} />
      <path d="M15.6 45c1.2-4.6 4.4-7 8.4-7s7.2 2.4 8.4 7z" fill={C.coral} opacity=".72" />
      <rect x="36" y="27" width="13" height="3.4" rx="1.7" fill={C.coral} opacity=".5" />
      <rect x="36" y="34" width="10" height="3.4" rx="1.7" fill={C.coral} opacity=".3" />
    </g>
  );
}

/* Invoices — a vertical sheet with a folded corner and a currency mark */
function Invoices({ id }) {
  return (
    <g>
      <Drop><path d="M15 7h21l13 13v33a4 4 0 01-4 4H19a4 4 0 01-4-4V11a4 4 0 014-4z" /></Drop>
      <path d="M15 7h21l13 13v33a4 4 0 01-4 4H19a4 4 0 01-4-4V11a4 4 0 014-4z" fill={W} />
      <path d="M36 7l13 13H39.5A3.5 3.5 0 0136 16.5z" fill={C.green} opacity=".28" />
      <rect x="21" y="27" width="22" height="3.6" rx="1.8" fill={C.green} opacity=".5" />
      <rect x="21" y="34" width="15" height="3.6" rx="1.8" fill={C.green} opacity=".3" />
      <Drop o=".18"><circle cx="41" cy="46" r="9" /></Drop>
      <circle cx="41" cy="46" r="9" fill={C.gold} />
      <path d="M41 41.4v9.2" stroke={W} strokeWidth="1.9" strokeLinecap="round" />
      <path d="M44 43.4c0-1.3-1.3-2.1-3-2.1s-3 .8-3 2.1 1.3 2 3 2.4 3 1.1 3 2.4-1.3 2.1-3 2.1-3-.8-3-2.1" stroke={W} strokeWidth="1.9" strokeLinecap="round" fill="none" />
    </g>
  );
}

/* Reports — three ascending bars, the whole silhouette a chart */
function Reports({ id }) {
  return (
    <g>
      <Drop o=".12">
        <g>
          <rect x="13" y="32" width="10" height="16" rx="4" />
          <rect x="27" y="23" width="10" height="25" rx="4" />
          <rect x="41" y="14" width="10" height="34" rx="4" />
        </g>
      </Drop>
      <rect x="13" y="32" width="10" height="16" rx="4" fill={C.gold} />
      <rect x="27" y="23" width="10" height="25" rx="4" fill={C.sky} />
      <rect x="41" y="14" width="10" height="34" rx="4" fill={C.green} />
      <path d="M12 52h40" stroke={C.ink} strokeWidth="2.6" opacity=".18" strokeLinecap="round" />
    </g>
  );
}

/* App Store — a storefront: scalloped awning over a shop window */
function AppStore({ id }) {
  return (
    <g>
      <defs><Grad id={id + '-b'} from="#FFFFFF" to="#E4EAF4" /></defs>
      <path d="M24.5 27v-3.5a7.5 7.5 0 0 1 15 0V27" fill="none" stroke={C.ink} strokeWidth="3.4" strokeLinecap="round" />
      <Drop o=".22"><rect x="14" y="26" width="36" height="25" rx="5" /></Drop>
      <rect x="14" y="26" width="36" height="25" rx="5" fill={`url(#${id}-b)`} stroke={C.paperEdge} strokeWidth="1" />
      <path d="M15.6 27.6h32.8" stroke={W} strokeWidth="1.8" opacity=".75" strokeLinecap="round" />
      <path d="M32 33.5v10M27 38.5h10" stroke={C.indigo} strokeWidth="3.4" strokeLinecap="round" />
    </g>
  );
}

function Settings({ id }) {
  const rail = (y) => <rect key={'r' + y} x="12" y={y - 2.2} width="40" height="4.4" rx="2.2" fill={C.ink} opacity=".22" />;
  const knob = (x, y) => (
    <g key={'k' + x + y}>
      <circle cx={x} cy={y} r="7.2" fill={C.ink} />
      <circle cx={x} cy={y - 1} r="7.2" fill={W} opacity=".14" />
      <circle cx={x} cy={y} r="2.6" fill={W} opacity=".55" />
    </g>
  );
  return (
    <g>
      <Drop o=".18">
        <g>
          <circle cx="41" cy="19" r="7.2" /><circle cx="23" cy="32" r="7.2" /><circle cx="45" cy="45" r="7.2" />
        </g>
      </Drop>
      {[19, 32, 45].map(rail)}
      <rect x="12" y="16.8" width="29" height="4.4" rx="2.2" fill={C.indigo} />
      <rect x="12" y="29.8" width="11" height="4.4" rx="2.2" fill={C.indigo} />
      <rect x="12" y="42.8" width="33" height="4.4" rx="2.2" fill={C.indigo} />
      {knob(41, 19)}{knob(23, 32)}{knob(45, 45)}
    </g>
  );
}

function Brand({ id }) {
  return (
    <g>
      <Drop o=".18">
        <g><circle cx="25" cy="25" r="11" /><circle cx="39" cy="25" r="11" /><circle cx="25" cy="39" r="11" /><circle cx="39" cy="39" r="11" /></g>
      </Drop>
      <circle cx="25" cy="25" r="11" fill={C.coral} />
      <circle cx="39" cy="25" r="11" fill={C.gold} opacity=".95" />
      <circle cx="25" cy="39" r="11" fill={C.sky} opacity=".95" />
      <circle cx="39" cy="39" r="11" fill={W} opacity=".95" />
    </g>
  );
}

/* Wallpaper — a framed landscape: sun behind a hill, inside a card */
function Wallpaper({ id }) {
  return (
    <g>
      <defs>
        <Grad id={id + '-sky'} from="#BFE0F6" to="#8FC6EE" />
        <clipPath id={id + '-clip'}><rect x="13" y="16" width="38" height="30" rx="3" /></clipPath>
      </defs>
      <Drop><rect x="9" y="12" width="46" height="38" rx="5" /></Drop>
      <rect x="9" y="12" width="46" height="38" rx="5" fill={W} />
      <rect x="13" y="16" width="38" height="30" rx="3" fill={'url(#' + id + '-sky)'} />
      <g clipPath={'url(#' + id + '-clip)'}>
        <circle cx="24" cy="26" r="6" fill={C.gold} />
        <path d="M13 46l11-13 9 10 7-7 11 10z" fill={C.green} opacity=".9" />
        <path d="M13 46l14-9 24 9z" fill={C.green} />
      </g>
    </g>
  );
}

/* ---------- dock utilities ---------- */

/* Sign in — a key. Access, not a dashboard. */
function SignIn({ id }) {
  return (
    <g>
      <Drop><circle cx="25" cy="24" r="13" /></Drop>
      <circle cx="25" cy="24" r="13" fill="none" stroke={W} strokeWidth="7" />
      <circle cx="25" cy="24" r="5" fill={C.gold} />
      <Drop o=".18"><rect x="31" y="32" width="7.4" height="24" rx="3.7" transform="rotate(-45 34.7 44)" /></Drop>
      <rect x="31" y="32" width="7.4" height="24" rx="3.7" transform="rotate(-45 34.7 44)" fill={W} />
      <rect x="37" y="40" width="12" height="6.6" rx="3.3" transform="rotate(45 43 43.3)" fill={W} />
      <rect x="43" y="46" width="10" height="6.6" rx="3.3" transform="rotate(45 48 49.3)" fill={W} />
    </g>
  );
}

/* Pricing — coins, because a page about money should say money. */
function Coins({ id }) {
  return (
    <g>
      <Drop><ellipse cx="32" cy="46" rx="19" ry="7" /></Drop>
      <ellipse cx="32" cy="46" rx="19" ry="7" fill={W} />
      <rect x="13" y="38" width="38" height="8" fill={W} />
      <ellipse cx="32" cy="38" rx="19" ry="7" fill={W} />
      <ellipse cx="32" cy="38" rx="19" ry="7" fill={C.gold} opacity=".2" />
      <Drop o=".18"><ellipse cx="32" cy="30" rx="19" ry="7" /></Drop>
      <ellipse cx="32" cy="30" rx="19" ry="7" fill={W} />
      <rect x="13" y="22" width="38" height="8" fill={W} />
      <ellipse cx="32" cy="22" rx="19" ry="7" fill={W} />
      <ellipse cx="32" cy="22" rx="19" ry="7" fill={C.gold} opacity=".28" />
      <ellipse cx="32" cy="22" rx="10" ry="3.4" fill={C.ink} opacity=".16" />
    </g>
  );
}

/* About — a sheet of prose. The invoice icon's coin belongs on an invoice. */
function Document({ id }) {
  return (
    <g>
      <Drop><path d="M15 7h21l13 13v33a4 4 0 01-4 4H19a4 4 0 01-4-4V11a4 4 0 014-4z" /></Drop>
      <path d="M15 7h21l13 13v33a4 4 0 01-4 4H19a4 4 0 01-4-4V11a4 4 0 014-4z" fill={W} />
      <path d="M36 7l13 13H39.5A3.5 3.5 0 0136 16.5z" fill={C.ink} opacity=".22" />
      <rect x="21" y="28" width="22" height="3.6" rx="1.8" fill={C.ink} opacity=".45" />
      <rect x="21" y="35" width="22" height="3.6" rx="1.8" fill={C.ink} opacity=".3" />
      <rect x="21" y="42" width="14" height="3.6" rx="1.8" fill={C.ink} opacity=".2" />
    </g>
  );
}

/* Welcome — a rose, opening. An invitation, not a function. */
function Rose({ id }) {
  return (
    <g>
      {/* two leaves, behind */}
      <path d="M32 50c-7 0-13-4-15-10 7-2 13 1 15 6z" fill={W} opacity=".42" />
      <path d="M32 50c7 0 13-4 15-10-7-2-13 1-15 6z" fill={W} opacity=".42" />
      <Drop><circle cx="32" cy="28" r="17" /></Drop>
      <circle cx="32" cy="28" r="17" fill={W} />
      {/* the bloom, as three nested turns */}
      <path d="M32 41c-7.2 0-13-5.8-13-13S24.8 15 32 15s13 5.8 13 13c0 4-3.2 7.2-7.2 7.2S30.6 32 30.6 28" fill="none" stroke={C.coral} strokeWidth="3.4" strokeLinecap="round" opacity=".9" />
      <path d="M32 35.6c-4.2 0-7.6-3.4-7.6-7.6S27.8 20.4 32 20.4s7.6 3.4 7.6 7.6" fill="none" stroke={C.coral} strokeWidth="3.2" strokeLinecap="round" opacity=".62" />
      <circle cx="32" cy="28" r="3" fill={C.coral} />
    </g>
  );
}

/* All apps — a grid of tiles, one of them lit */
function Drawer({ id }) {
  const t = (x, y, fill, o) => <rect key={x + '-' + y} x={x} y={y} width="17" height="17" rx="5" fill={fill} opacity={o} />;
  return (
    <g>
      {t(13, 13, W, 0.92)}
      {t(34, 13, W, 0.6)}
      {t(13, 34, W, 0.6)}
      {t(34, 34, C.indigo, 1)}
      <rect x="34" y="34" width="17" height="17" rx="5" fill={W} opacity=".14" />
    </g>
  );
}

/* Search — one bold magnifier */
function Search({ id }) {
  return (
    <g>
      <Drop o=".18"><g><circle cx="29" cy="29" r="12.5" /><rect x="37.5" y="38.5" width="16" height="6" rx="3" transform="rotate(45 37.5 38.5)" /></g></Drop>
      <path d="M39.4 39.4l8.6 8.6" stroke={W} strokeWidth="6" strokeLinecap="round" />
      <circle cx="29" cy="29" r="12.5" fill="none" stroke={W} strokeWidth="5.4" />
      <circle cx="29" cy="29" r="9.8" fill={W} opacity=".16" />
    </g>
  );
}

/* Windows — three panes, overlapping */
function Panes({ id }) {
  return (
    <g>
      <rect x="20" y="11" width="32" height="20" rx="4" fill={W} opacity=".4" />
      <rect x="15" y="19" width="34" height="21" rx="4" fill={W} opacity=".62" />
      <Drop><rect x="10" y="28" width="36" height="24" rx="4.5" /></Drop>
      <rect x="10" y="28" width="36" height="24" rx="4.5" fill={W} />
      <rect x="10" y="28" width="36" height="6.5" rx="4.5" fill={C.ink} opacity=".12" />
      <circle cx="15.5" cy="31.5" r="1.6" fill={C.ink} opacity=".3" />
    </g>
  );
}

/* ---------- store apps ---------- */

/* Expense Tracker — a wallet with a receipt behind it and a coin at the clasp */
function Expenses({ id }) {
  return (
    <g>
      <path d="M23 12h18v18H23z" fill={W} opacity=".5" />
      <path d="M23 30h18l-3 3-3-3-3 3-3-3-3 3z" fill={W} opacity=".5" />
      <Drop><rect x="10" y="26" width="44" height="24" rx="5" /></Drop>
      <rect x="10" y="26" width="44" height="24" rx="5" fill={W} />
      <path d="M10 31a5 5 0 015-5h34a5 5 0 015 5v3H10z" fill={C.ink} opacity=".1" />
      <circle cx="44" cy="38" r="5.4" fill={C.gold} />
      <circle cx="44" cy="38" r="2.2" fill={W} opacity=".65" />
    </g>
  );
}

/* Rate Calculator — a card carrying a bold per-cent mark over a slider */
function Rate({ id }) {
  return (
    <g>
      <Drop><rect x="11" y="13" width="42" height="38" rx="5" /></Drop>
      <rect x="11" y="13" width="42" height="38" rx="5" fill={W} />
      <circle cx="24" cy="26" r="4.6" fill="none" stroke={C.gold} strokeWidth="3.2" />
      <circle cx="40" cy="34" r="4.6" fill="none" stroke={C.gold} strokeWidth="3.2" />
      <path d="M42.5 22L21.5 38" stroke={C.gold} strokeWidth="3.2" strokeLinecap="round" />
      <rect x="17" y="43" width="30" height="3.4" rx="1.7" fill={C.ink} opacity=".12" />
      <circle cx="37" cy="44.7" r="4" fill={C.gold} />
    </g>
  );
}

/* Client Revenue — ranked bars, longest first */
function Revenue({ id }) {
  return (
    <g>
      <Drop o=".13"><rect x="9" y="14" width="46" height="36" rx="5" /></Drop>
      <rect x="9" y="14" width="46" height="36" rx="5" fill={W} opacity=".95" />
      <circle cx="18" cy="23" r="3.4" fill={C.gold} />
      <rect x="24" y="20.6" width="24" height="4.8" rx="2.4" fill={C.green} />
      <circle cx="18" cy="32" r="3.4" fill={C.green} opacity=".45" />
      <rect x="24" y="29.6" width="17" height="4.8" rx="2.4" fill={C.green} opacity=".55" />
      <circle cx="18" cy="41" r="3.4" fill={C.green} opacity=".3" />
      <rect x="24" y="38.6" width="11" height="4.8" rx="2.4" fill={C.green} opacity=".35" />
    </g>
  );
}

/* Project Estimator — a ruler across a project card */
function Estimator({ id }) {
  return (
    <g>
      <rect x="17" y="12" width="30" height="20" rx="4" fill={W} opacity=".5" />
      <Drop><rect x="8" y="28" width="48" height="18" rx="5" /></Drop>
      <rect x="8" y="28" width="48" height="18" rx="5" fill={W} />
      <path d="M18 28v7M28 28v10M38 28v7M48 28v10" stroke={C.coral} strokeWidth="2.6" strokeLinecap="round" opacity=".65" />
    </g>
  );
}

/* Calendar — a month body with a coloured header and a date grid */
function CalendarIcon({ id }) {
  const dot = (x, y, on) => <circle key={x + '-' + y} cx={x} cy={y} r="2.4" fill={on ? C.coral : C.ink} opacity={on ? 1 : 0.16} />;
  return (
    <g>
      <rect x="19" y="7" width="5" height="10" rx="2.5" fill={C.ink} opacity=".45" />
      <rect x="40" y="7" width="5" height="10" rx="2.5" fill={C.ink} opacity=".45" />
      <Drop o=".14"><rect x="10" y="11" width="44" height="42" rx="5" /></Drop>
      <rect x="10" y="11" width="44" height="42" rx="5" fill={C.paper} stroke={C.paperEdge} strokeWidth="1" />
      <path d="M10 16a5 5 0 015-5h34a5 5 0 015 5v6H10z" fill={C.coral} />
      {[0, 1, 2, 3].map((c) => dot(19 + c * 9, 31, false))}
      {[0, 1, 2, 3].map((c) => dot(19 + c * 9, 40, c === 2))}
      {[0, 1, 2, 3].map((c) => dot(19 + c * 9, 48, false))}
    </g>
  );
}

/* Sticky Notes — a fanned stack, front sheet with a turned corner */
function Sticky({ id }) {
  return (
    <g>
      <rect x="14" y="14" width="34" height="34" rx="4" fill={W} opacity=".4" transform="rotate(-8 32 32)" />
      <rect x="17" y="15" width="33" height="33" rx="4" fill={W} opacity=".62" transform="rotate(5 32 32)" />
      <Drop><path d="M14 18a4 4 0 014-4h28a4 4 0 014 4v20l-8 8H18a4 4 0 01-4-4z" /></Drop>
      <path d="M14 18a4 4 0 014-4h28a4 4 0 014 4v20l-8 8H18a4 4 0 01-4-4z" fill={W} />
      <path d="M50 38l-8 8v-5a3 3 0 013-3z" fill={C.ink} opacity=".14" />
      <rect x="20" y="23" width="20" height="3.2" rx="1.6" fill={C.gold} opacity=".7" />
      <rect x="20" y="30" width="14" height="3.2" rx="1.6" fill={C.gold} opacity=".45" />
    </g>
  );
}

/* Notes — a notebook: spine, ruled page, one tab */
function Notes({ id }) {
  return (
    <g>
      <Drop><rect x="12" y="9" width="40" height="46" rx="5" /></Drop>
      <rect x="12" y="9" width="40" height="46" rx="5" fill={W} />
      <path d="M12 14a5 5 0 015-5h4v46h-4a5 5 0 01-5-5z" fill={C.indigo} />
      <rect x="26" y="19" width="20" height="3.6" rx="1.8" fill={C.ink} opacity=".22" />
      <rect x="26" y="27" width="20" height="3.6" rx="1.8" fill={C.ink} opacity=".15" />
      <rect x="26" y="35" width="13" height="3.6" rx="1.8" fill={C.ink} opacity=".15" />
      <path d="M43 45h9v10l-4.5-3.4L43 55z" fill={C.coral} />
    </g>
  );
}

/* Client Directory — tabbed index cards with an avatar on the front one */
function Directory({ id }) {
  return (
    <g>
      <path d="M16 16h13l3 4h16v8H16z" fill={W} opacity=".45" />
      <Drop><path d="M12 24h16l3 4h21a4 4 0 014 4v16a4 4 0 01-4 4H12a4 4 0 01-4-4V28a4 4 0 014-4z" /></Drop>
      <path d="M12 24h16l3 4h21a4 4 0 014 4v16a4 4 0 01-4 4H12a4 4 0 01-4-4V28a4 4 0 014-4z" fill={W} />
      <circle cx="23" cy="39" r="5.4" fill={C.sky} />
      <path d="M15.6 50c1-3.9 3.8-6 7.4-6s6.4 2.1 7.4 6z" fill={C.sky} opacity=".65" />
      <rect x="34" y="35" width="14" height="3.2" rx="1.6" fill={C.sky} opacity=".45" />
      <rect x="34" y="41" width="10" height="3.2" rx="1.6" fill={C.sky} opacity=".28" />
    </g>
  );
}

/* Calculator — a dark display over a key grid */
function Calculator({ id }) {
  const key = (x, y, on) => <rect key={x + '-' + y} x={x} y={y} width="8" height="7" rx="2.5" fill={on ? C.gold : C.ink} opacity={on ? 1 : 0.16} />;
  return (
    <g>
      <Drop><rect x="13" y="9" width="38" height="46" rx="6" /></Drop>
      <rect x="13" y="9" width="38" height="46" rx="6" fill={W} />
      <rect x="18" y="14" width="28" height="11" rx="3" fill={C.ink} opacity=".86" />
      <rect x="33" y="18" width="9" height="3" rx="1.5" fill={W} opacity=".55" />
      {[0, 1, 2].map((c) => key(18 + c * 10, 30, false))}
      {[0, 1, 2].map((c) => key(18 + c * 10, 39, c === 2))}
      {[0, 1].map((c) => key(18 + c * 10, 48, false))}
      <rect x="38" y="48" width="8" height="7" rx="2.5" fill={C.gold} opacity=".55" />
    </g>
  );
}

/* Desktop Clock — a face with ticks, on ink, so it reads apart from Time */
function ClockIcon({ id }) {
  return (
    <g>
      <Drop o=".22"><circle cx="32" cy="32" r="21" /></Drop>
      <circle cx="32" cy="32" r="21" fill={W} />
      <circle cx="32" cy="32" r="21" fill="none" stroke={C.ink} strokeWidth="1" opacity=".08" />
      <path d="M32 14v3.4M32 46.6V50M14 32h3.4M46.6 32H50" stroke={C.ink} strokeWidth="2.4" strokeLinecap="round" opacity=".3" />
      <path d="M32 32V21" stroke={C.ink} strokeWidth="3.4" strokeLinecap="round" />
      <path d="M32 32l8 5" stroke={C.ink} strokeWidth="3" strokeLinecap="round" opacity=".55" />
      <circle cx="32" cy="32" r="2.6" fill={C.coral} />
    </g>
  );
}

/* Weather — sun behind a bold cloud */
function Weather({ id }) {
  return (
    <g>
      <circle cx="42" cy="22" r="10" fill={C.gold} />
      <Drop><path d="M20 47a9.5 9.5 0 01-.6-19 13 13 0 0124.8 3.6A8 8 0 0143 47z" /></Drop>
      <path d="M20 47a9.5 9.5 0 01-.6-19 13 13 0 0124.8 3.6A8 8 0 0143 47z" fill={W} />
      <path d="M20 47a9.5 9.5 0 01-.6-19 13 13 0 015.6 1.4A9 9 0 0021 47z" fill={C.ink} opacity=".05" />
    </g>
  );
}

/* Quotes — one oversized mark, the whole silhouette */
function Quotes({ id }) {
  const mark = (dx) => (
    <path
      key={dx}
      d={'M' + dx + ' 20c-6.6 0-11.6 4.8-11.6 11.2 0 5.8 4.4 10 10.2 10 1 0 1.9-.1 2.6-.4-1 4.2-4.4 7.2-8.8 8.2l1.4 4.6c8.8-1.8 14.6-8.8 14.6-18.4 0-9.2-3.8-15.2-8.4-15.2z'}
      fill={W}
    />
  );
  return (
    <g>
      <g opacity=".95">{mark(20)}</g>
      <g opacity=".58">{mark(43)}</g>
    </g>
  );
}

/* Mileage Log — a route with a pin at its end */
function Mileage({ id }) {
  return (
    <g>
      <path d="M16 50c0-8 8-9 14-11s10-4 10-9-4-7-8-7" stroke={W} strokeWidth="5" strokeLinecap="round" fill="none" opacity=".55" strokeDasharray="0.1 9" />
      <path d="M16 50c0-8 8-9 14-11s10-4 10-9-4-7-8-7" stroke={W} strokeWidth="5" strokeLinecap="round" fill="none" opacity=".28" />
      <Drop><circle cx="16" cy="50" r="4.5" /></Drop>
      <circle cx="16" cy="50" r="4.5" fill={W} />
      <Drop><path d="M32 8a11 11 0 00-11 11c0 7.6 11 17 11 17s11-9.4 11-17A11 11 0 0032 8z" /></Drop>
      <path d="M32 8a11 11 0 00-11 11c0 7.6 11 17 11 17s11-9.4 11-17A11 11 0 0032 8z" fill={W} />
      <circle cx="32" cy="19" r="4.4" fill={C.coral} />
    </g>
  );
}

/* Payment Reminders — a bell, and one dot for what is waiting */
function Reminders({ id }) {
  return (
    <g>
      <Drop><path d="M32 9a13 13 0 0113 13v10l4 6v3H15v-3l4-6V22A13 13 0 0132 9z" /></Drop>
      <path d="M32 9a13 13 0 0113 13v10l4 6v3H15v-3l4-6V22A13 13 0 0132 9z" fill={W} />
      <path d="M26 44h12a6 6 0 01-12 0z" fill={W} opacity=".8" />
      <circle cx="45" cy="17" r="6.5" fill={C.gold} />
      <circle cx="45" cy="17" r="2.6" fill={W} opacity=".7" />
    </g>
  );
}

/* Tax Set-aside — a jar with coins put by */
function Tax({ id }) {
  return (
    <g>
      <rect x="21" y="10" width="22" height="7" rx="3.5" fill={W} opacity=".75" />
      <Drop><path d="M18 20h28a3 3 0 013 3v25a5 5 0 01-5 5H20a5 5 0 01-5-5V23a3 3 0 013-3z" /></Drop>
      <path d="M18 20h28a3 3 0 013 3v25a5 5 0 01-5 5H20a5 5 0 01-5-5V23a3 3 0 013-3z" fill={W} />
      <path d="M15 38h34v10a5 5 0 01-5 5H20a5 5 0 01-5-5z" fill={C.gold} opacity=".95" />
      <circle cx="26" cy="30" r="4.4" fill={C.gold} opacity=".6" />
      <circle cx="37" cy="31" r="3.4" fill={C.gold} opacity=".4" />
    </g>
  );
}

/* Focus Timer — one ring, mostly complete, and a still centre */
function Focus({ id }) {
  return (
    <g>
      <circle cx="32" cy="32" r="19" fill="none" stroke={W} strokeWidth="6" opacity=".28" />
      <path d="M32 13a19 19 0 0113.4 32.4" fill="none" stroke={W} strokeWidth="6" strokeLinecap="round" />
      <circle cx="32" cy="32" r="7" fill={W} />
      <circle cx="32" cy="32" r="7" fill={C.indigo} opacity=".12" />
    </g>
  );
}

/* Mailbox — an envelope, flap folded toward the light */
function Shield({ id }) {
  return (
    <g>
      <Drop><path d="M32 11l17 6v15c0 11-7 18-17 21-10-3-17-10-17-21V17z" /></Drop>
      <path d="M32 11l17 6v15c0 11-7 18-17 21-10-3-17-10-17-21V17z" fill={W} />
      <path d="M32 16.5l12 4.3V32c0 8.4-5 13.8-12 16.2z" fill={C.ink} opacity=".13" />
      <path d="M24.5 31.5l5.5 5.5 10-10.5" stroke={C.ink} strokeWidth="3.4" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity=".8" />
    </g>
  );
}

/* Support — a life ring. The one object in the set that means "someone will
   come and get you", which is the promise the window makes. */
function SupportIcon() {
  return (
    <g>
      <Drop><circle cx="32" cy="32" r="21" /></Drop>
      <circle cx="32" cy="32" r="21" fill={W} />
      <circle cx="32" cy="32" r="9" fill={C.ink} opacity=".15" />
      <g stroke={C.coral} strokeWidth="5" strokeLinecap="round" opacity=".9">
        <path d="M24.9 24.9l-7 -7" />
        <path d="M39.1 24.9l7 -7" />
        <path d="M39.1 39.1l7 7" />
        <path d="M24.9 39.1l-7 7" />
      </g>
      <circle cx="32" cy="32" r="21" fill="none" stroke={C.ink} strokeWidth="1" opacity=".1" />
    </g>
  );
}

/* Privacy — a padlock, shut. Shield is the staff console; this is the door. */
function PrivacyIcon() {
  return (
    <g>
      <path d="M22.5 31v-7a9.5 9.5 0 0119 0v7" fill="none" stroke={W} strokeWidth="5" strokeLinecap="round" opacity=".8" />
      <Drop><rect x="14" y="29" width="36" height="26" rx="6" /></Drop>
      <rect x="14" y="29" width="36" height="26" rx="6" fill={W} />
      <circle cx="32" cy="39.5" r="4.2" fill={C.ink} opacity=".42" />
      <rect x="29.9" y="41" width="4.2" height="8.5" rx="2.1" fill={C.ink} opacity=".42" />
    </g>
  );
}

/* Terms — the sheet, with a seal on it. An agreement rather than a memo. */
function TermsIcon() {
  return (
    <g>
      <Drop><path d="M16 7h20l12 12v34a4 4 0 01-4 4H20a4 4 0 01-4-4V11a4 4 0 014-4z" /></Drop>
      <path d="M16 7h20l12 12v34a4 4 0 01-4 4H20a4 4 0 01-4-4V11a4 4 0 014-4z" fill={W} />
      <path d="M36 7l12 12h-8.5A3.5 3.5 0 0136 15.5z" fill={C.ink} opacity=".22" />
      <rect x="22" y="27" width="20" height="3.4" rx="1.7" fill={C.ink} opacity=".4" />
      <rect x="22" y="34" width="20" height="3.4" rx="1.7" fill={C.ink} opacity=".27" />
      <rect x="22" y="41" width="12" height="3.4" rx="1.7" fill={C.ink} opacity=".19" />
      <path d="M38.5 51l-1.6 8.4 5.1-2.7 5.1 2.7L45.5 51z" fill={C.coral} opacity=".62" />
      <circle cx="42" cy="48.5" r="8" fill={C.coral} opacity=".92" />
      <circle cx="42" cy="48.5" r="4.4" fill={W} opacity=".32" />
    </g>
  );
}

function Mailbox({ id }) {
  return (
    <g>
      <Drop><rect x="9" y="17" width="46" height="32" rx="5" /></Drop>
      <rect x="9" y="17" width="46" height="32" rx="5" fill={W} />
      <path d="M9 22a5 5 0 015-5h36a5 5 0 015 5v1L32 39 9 23z" fill={C.sky} opacity=".22" />
      <path d="M10.5 20.5L32 36l21.5-15.5" stroke={C.sky} strokeWidth="3" fill="none" strokeLinecap="round" opacity=".85" />
    </g>
  );
}

/* ---- second-wave store apps ---- */

/* Terminal — a prompt on a dark screen */
function TerminalIcon() {
  return (
    <g>
      <rect x="9" y="12" width="46" height="40" rx="5" fill="#0E2417" />
      <path d="M9 17.5h46" stroke="#FFFFFF" strokeWidth="1.4" opacity=".14" />
      <path d="M16 26l6 6-6 6" stroke="#7BE07B" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M28 38h14" stroke="#7BE07B" strokeWidth="3.4" strokeLinecap="round" />
    </g>
  );
}

/* Late fee — a clock with a warning wedge */
function LateFeeIcon() {
  return (
    <g>
      <circle cx="30" cy="31" r="19" fill="#FFFFFF" />
      <path d="M30 20v12l8 5" stroke="#8A3A34" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M45 40l10 16H35z" fill="#F0D183" />
      <path d="M45 46v4M45 53v.1" stroke="#5A4212" strokeWidth="2.6" strokeLinecap="round" />
    </g>
  );
}

/* Income goal — a target with a pin in it */
function GoalIcon() {
  return (
    <g>
      <circle cx="32" cy="34" r="19" fill="#FFFFFF" />
      <circle cx="32" cy="34" r="12" fill="#4F5CB2" />
      <circle cx="32" cy="34" r="5" fill="#FFFFFF" />
      <path d="M32 34L50 14" stroke="#2A2F5E" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M45 11l8-2-2 8z" fill="#F0D183" />
    </g>
  );
}

/* Tax — a plain classical building */
function TaxIcon() {
  return (
    <g>
      <path d="M32 11l22 11H10z" fill="#FFFFFF" />
      <rect x="13" y="24" width="38" height="4" rx="1.4" fill="#FFFFFF" />
      <g fill="#FFFFFF">
        <rect x="17" y="30" width="6" height="16" rx="1.6" />
        <rect x="29" y="30" width="6" height="16" rx="1.6" />
        <rect x="41" y="30" width="6" height="16" rx="1.6" />
      </g>
      <rect x="11" y="48" width="42" height="5" rx="1.8" fill="#FFFFFF" />
    </g>
  );
}

/* Reminder — a bell with a clapper */
function ReminderIcon() {
  return (
    <g>
      <path d="M32 12a13 13 0 0 1 13 13v10l4 6H15l4-6V25a13 13 0 0 1 13-13z" fill="#FFFFFF" />
      <path d="M26 45a6 6 0 0 0 12 0z" fill="#FFFFFF" />
      <circle cx="32" cy="10" r="3.2" fill="#8A6A18" />
      <path d="M22 27a10 10 0 0 1 8-9" stroke="#FFF1C9" strokeWidth="2.4" strokeLinecap="round" fill="none" opacity=".8" />
    </g>
  );
}

/* Stopwatch — a circle, a crown and one hand */
function StopwatchIcon() {
  return (
    <g>
      <rect x="27" y="8" width="10" height="6" rx="2" fill="#FFFFFF" />
      <circle cx="32" cy="35" r="20" fill="#FFFFFF" />
      <circle cx="32" cy="35" r="15" fill="#2C6E9E" />
      <path d="M32 35V23" stroke="#FFFFFF" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M32 35l8 6" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="35" r="2.4" fill="#FFFFFF" />
      <rect x="45" y="14" width="7" height="5" rx="2" fill="#FFFFFF" transform="rotate(38 48 16)" />
    </g>
  );
}

/* Checklist — a sheet with two ticks */
function ChecklistIcon() {
  return (
    <g>
      <rect x="13" y="9" width="38" height="46" rx="5" fill="#FFFFFF" />
      <path d="M19 20l4 4 7-8" stroke="#3D7A4E" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M19 35l4 4 7-8" stroke="#3D7A4E" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d="M34 21h11M34 36h11M19 49h26" stroke="#C7D8CB" strokeWidth="3" strokeLinecap="round" />
    </g>
  );
}

/* Bookmarks — a ribbon marker */
function BookmarkIcon() {
  return (
    <g>
      <path d="M17 9h30a3 3 0 0 1 3 3v43l-18-13-18 13V12a3 3 0 0 1 3-3z" fill="#FFFFFF" />
      <path d="M25 21h14" stroke="#2C6E9E" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M25 30h9" stroke="#9EC4DE" strokeWidth="3.4" strokeLinecap="round" />
    </g>
  );
}

/* Time zone — a globe with a meridian and a clock hand */
function TimeZoneIcon() {
  return (
    <g>
      <circle cx="32" cy="32" r="20" fill="#FFFFFF" />
      <path d="M12 32h40" stroke="#4F5CB2" strokeWidth="2.6" />
      <ellipse cx="32" cy="32" rx="9" ry="20" fill="none" stroke="#4F5CB2" strokeWidth="2.6" />
      <circle cx="44" cy="44" r="12" fill="#3C4795" />
      <path d="M44 44v-6M44 44l4 3" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
    </g>
  );
}

/* Units — a ruler with ticks */
function UnitsIcon() {
  return (
    <g>
      <rect x="7" y="22" width="50" height="20" rx="4" fill="#FFFFFF" transform="rotate(-8 32 32)" />
      <g transform="rotate(-8 32 32)" stroke="#8C7F63" strokeWidth="2.6" strokeLinecap="round">
        <path d="M16 24v7M24 24v11M32 24v7M40 24v11M48 24v7" />
      </g>
    </g>
  );
}

/* Currency — two coins and an arrow between */
function CurrencyIcon() {
  return (
    <g>
      <circle cx="23" cy="24" r="13" fill="#FFFFFF" />
      <path d="M23 17v14M20 20h5a2.6 2.6 0 0 1 0 5h-4a2.6 2.6 0 0 0 0 5h5" stroke="#3D7A4E" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      <circle cx="41" cy="41" r="13" fill="#F0D183" />
      <path d="M41 34v14M37 38h7M37 44h7" stroke="#7A5E16" strokeWidth="2.6" strokeLinecap="round" />
    </g>
  );
}

/* World clock — three stacked clock faces */
function WorldClockIcon() {
  return (
    <g>
      <circle cx="24" cy="22" r="12" fill="#FFFFFF" />
      <path d="M24 22v-6M24 22l4 3" stroke="#2C6E9E" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="42" cy="34" r="12" fill="#FFFFFF" opacity=".92" />
      <path d="M42 34v-6M42 34l4 3" stroke="#2C6E9E" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="26" cy="45" r="12" fill="#FFFFFF" opacity=".84" />
      <path d="M26 45v-6M26 45l4 3" stroke="#2C6E9E" strokeWidth="2.6" strokeLinecap="round" />
    </g>
  );
}

/* Solitaire — three layered cards, the top one face up */
function GSolitaire({ id }) {
  return (
    <g>
      <defs>
        <Grad id={id + '-face'} from={W} to="#E3E9EF" />
        <Grad id={id + '-back'} from="#8E98EE" to="#4F5CB2" />
      </defs>
      <Drop><rect x="11" y="21" width="25" height="33" rx="4" transform="rotate(-16 23.5 37.5)" /></Drop>
      <rect x="11" y="21" width="25" height="33" rx="4" fill={'url(#' + id + '-back)'} transform="rotate(-16 23.5 37.5)" />
      <rect x="18" y="18" width="25" height="34" rx="4" fill={'url(#' + id + '-back)'} opacity=".9" transform="rotate(-7 30.5 35)" />
      <Drop><rect x="26" y="14" width="27" height="36" rx="4" /></Drop>
      <rect x="26" y="14" width="27" height="36" rx="4" fill={'url(#' + id + '-face)'} />
      <path d="M39.5 22c3 3.7 5.6 5.7 5.6 8.6 0 2.2-1.9 3.7-3.9 3.7-.8 0-1.4-.2-1.7-.5.2 1.7.9 3 1.9 3.7h-3.8c1-.7 1.7-2 1.9-3.7-.3.3-.9.5-1.7.5-2 0-3.9-1.5-3.9-3.7 0-2.9 2.6-4.9 5.6-8.6z" fill={INK} />
    </g>
  );
}

/* Minesweeper — a mine sitting on a grid */
function GMines({ id }) {
  return (
    <g>
      <defs>
        <Grad id={id + '-grid'} from={W} to="#E4DAC7" />
        <Grad id={id + '-mine'} from="#5F574C" to="#1B1815" />
      </defs>
      <Drop><rect x="10" y="10" width="44" height="44" rx="6" /></Drop>
      <rect x="10" y="10" width="44" height="44" rx="6" fill={'url(#' + id + '-grid)'} />
      <g stroke={INK} strokeWidth="1.4" opacity=".16">
        <path d="M25 11v42M39 11v42M11 25h42M11 39h42" />
      </g>
      <g stroke={INK} strokeWidth="3.6" strokeLinecap="round">
        <path d="M32 19v6M32 43v6M19 34h6M39 34h6M23 25l4 4M37 39l4 4M41 25l-4 4M27 39l-4 4" />
      </g>
      <circle cx="32" cy="34" r="11.5" fill={'url(#' + id + '-mine)'} />
      <circle cx="27.8" cy="29.8" r="3.1" fill={W} opacity=".45" />
    </g>
  );
}

/* Receipt Rush — receipts in flight, torn along the foot */
function GRush({ id }) {
  return (
    <g>
      <defs>
        <Grad id={id + '-paper'} from={W} to="#E9E1D0" />
      </defs>
      <rect x="7" y="28" width="19" height="26" rx="2.5" fill="#FFFFFF" opacity=".42" transform="rotate(-19 16.5 41)" />
      <rect x="18" y="19" width="19" height="26" rx="2.5" fill="#FFFFFF" opacity=".7" transform="rotate(-8 27.5 32)" />
      <g transform="rotate(7 38 33)">
        <Drop><path d="M27 13h23v34l-3.8-2.7L42.4 47l-3.8-2.7L34.8 47 31 44.3 27.2 47z" /></Drop>
        <path d="M27 13h23v34l-3.8-2.7L42.4 47l-3.8-2.7L34.8 47 31 44.3 27.2 47z" fill={'url(#' + id + '-paper)'} />
        <g stroke="#8A8272" strokeWidth="2.1" strokeLinecap="round">
          <path d="M31.5 20.5h14M31.5 26h14M31.5 31.5h8.5" />
        </g>
        <path d="M31.5 38.5h14" stroke="#4C7749" strokeWidth="3.2" strokeLinecap="round" />
      </g>
    </g>
  );
}

/* Widgets — panels of different heights, the way they sit on a desk */
function Widgets({ id }) {
  return (
    <g>
      <defs>
        <Grad id={id + '-a'} from={W} to="#E8E0CE" />
        <Grad id={id + '-b'} from={W} to="#DCD3BF" />
      </defs>
      <Drop><rect x="9" y="11" width="21" height="42" rx="5" /></Drop>
      <rect x="9" y="11" width="21" height="42" rx="5" fill={'url(#' + id + '-a)'} />
      <g stroke={INK} strokeWidth="2.6" strokeLinecap="round" opacity=".45">
        <path d="M14 19h11M14 25h8" />
      </g>
      <rect x="14" y="33" width="11" height="11" rx="2.5" fill={INK} opacity=".18" />
      <Drop><rect x="34" y="11" width="21" height="19" rx="5" /></Drop>
      <rect x="34" y="11" width="21" height="19" rx="5" fill={'url(#' + id + '-b)'} />
      <g stroke={INK} strokeWidth="2.6" strokeLinecap="round" opacity=".45">
        <path d="M39 18h11M39 23.5h7" />
      </g>
      <Drop><rect x="34" y="34" width="21" height="19" rx="5" /></Drop>
      <rect x="34" y="34" width="21" height="19" rx="5" fill={'url(#' + id + '-b)'} />
      <g stroke={INK} strokeWidth="2.6" strokeLinecap="round" opacity=".45">
        <path d="M39 41h11M39 46.5h7" />
      </g>
    </g>
  );
}

/* ---------- the drawn set ----------
   One object per tile, big and centred, in two or three flat planes: a paper
   body, a tinted shape behind or beside it, and at most one accent. Depth is
   the family's own — a soft drop under the body and a lit top edge — never a
   render. Everything sits in the same 64x64 box as the ground beneath it. */
const P = '#FFFFFF';
const A = {};
const lit = (d, o) => <path d={d} fill={W} opacity={o == null ? 0.5 : o} />;

/* --- core --- */
A.dashboard = () => (
  <g>
    <Drop><path d="M32 13 54 31v19a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V31z" /></Drop>
    <path d="M32 13 54 31v19a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4V31z" fill={P} />
    {lit('M32 13 54 31H10z', 0.34)}
    <path d="M26 54V41a6 6 0 0 1 12 0v13z" fill={C.gold} opacity=".34" />
  </g>
);
A.time = () => (
  <g>
    <Drop o=".3"><circle cx="32" cy="32" r="21" /></Drop>
    <circle cx="32" cy="32" r="21" fill={P} />
    <circle cx="32" cy="32" r="21" fill={W} opacity=".5" />
    <path d="M32 32V19" stroke={C.green} strokeWidth="3.4" strokeLinecap="round" />
    <path d="M32 32l9 7" stroke={C.green} strokeWidth="3.4" strokeLinecap="round" />
    <circle cx="32" cy="32" r="2.6" fill={C.green} />
  </g>
);
A.projects = () => (
  <g>
    <path d="M13 17h15l4 5h19a4 4 0 0 1 4 4v8H9V21a4 4 0 0 1 4-4z" fill={W} opacity=".45" />
    <Drop><path d="M9 26h46v20a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4z" /></Drop>
    <path d="M14 24h36a3 3 0 0 1 3 3v19a4 4 0 0 1-4 4H15a4 4 0 0 1-4-4V27a3 3 0 0 1 3-3z" fill={P} />
    {lit('M14 24h36a3 3 0 0 1 3 3v3H11v-3a3 3 0 0 1 3-3z', 0.55)}
  </g>
);
A.clients = () => (
  <g>
    <circle cx="41" cy="26" r="7.5" fill={W} opacity=".45" />
    <path d="M28 50c1.6-7.4 6.8-11.5 13-11.5S52.4 42.6 54 50z" fill={W} opacity=".45" />
    <Drop><circle cx="26" cy="25" r="9" /></Drop>
    <circle cx="26" cy="25" r="9" fill={P} />
    <Drop><path d="M10 51c1.9-8.8 8.1-13.7 16-13.7S40.1 42.2 42 51z" /></Drop>
    <path d="M10 51c1.9-8.8 8.1-13.7 16-13.7S40.1 42.2 42 51z" fill={P} />
  </g>
);
A.invoices = () => (
  <g>
    <Drop><path d="M15 11h23l11 11v31a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V14a3 3 0 0 1 3-3z" /></Drop>
    <path d="M15 11h23l11 11v31a3 3 0 0 1-3 3H15a3 3 0 0 1-3-3V14a3 3 0 0 1 3-3z" fill={P} />
    <path d="M38 11l11 11H38z" fill={C.gold} opacity=".4" />
    <rect x="19" y="28" width="16" height="3.4" rx="1.7" fill={C.gold} opacity=".75" />
    <rect x="19" y="36" width="23" height="3.4" rx="1.7" fill={C.gold} opacity=".6" />
    <rect x="19" y="44" width="23" height="3.4" rx="1.7" fill={C.gold} opacity=".45" />
  </g>
);
A.reports = () => (
  <g>
    <Drop><rect x="13" y="34" width="10" height="19" rx="3" /></Drop>
    <rect x="13" y="34" width="10" height="19" rx="3" fill={P} opacity=".62" />
    <Drop><rect x="27" y="25" width="10" height="28" rx="3" /></Drop>
    <rect x="27" y="25" width="10" height="28" rx="3" fill={P} opacity=".82" />
    <Drop><rect x="41" y="13" width="10" height="40" rx="3" /></Drop>
    <rect x="41" y="13" width="10" height="40" rx="3" fill={P} />
  </g>
);
A.appstore = () => (
  <g>
    <path d="M24 22a8 8 0 0 1 16 0v4h-4v-4a4 4 0 0 0-8 0v4h-4z" fill={W} opacity=".5" />
    <Drop><rect x="13" y="23" width="38" height="31" rx="7" /></Drop>
    <rect x="13" y="23" width="38" height="31" rx="7" fill={P} />
    <path d="M27 45l8-14" stroke={C.sky} strokeWidth="3.4" strokeLinecap="round" />
    <path d="M37 45l-3.4-6" stroke={C.sky} strokeWidth="3.4" strokeLinecap="round" />
    <path d="M24 40h13" stroke={C.sky} strokeWidth="3.4" strokeLinecap="round" />
  </g>
);
A.settings = () => (
  <g>
    <Drop><path d="M32 11l4 1 2.5 4.6 5.2-.6 2.8 3.9-2.2 4.8 3.4 4-1.6 4.6-5 1.6-1 5.2-4.4 2.2-4.1-3.2-4.1 3.2-4.4-2.2-1-5.2-5-1.6L15 28.7l3.4-4-2.2-4.8 2.8-3.9 5.2.6L26.7 12z" /></Drop>
    <path d="M32 11l4 1 2.5 4.6 5.2-.6 2.8 3.9-2.2 4.8 3.4 4-1.6 4.6-5 1.6-1 5.2-4.4 2.2-4.1-3.2-4.1 3.2-4.4-2.2-1-5.2-5-1.6L15 28.7l3.4-4-2.2-4.8 2.8-3.9 5.2.6L26.7 12z" fill={P} />
    <circle cx="32" cy="28" r="7" fill={INK} opacity=".18" />
    <rect x="19" y="45" width="26" height="7" rx="3.5" fill={P} opacity=".45" />
  </g>
);
A.brand = () => (
  <g>
    <Drop><path d="M31 11h17a5 5 0 0 1 5 5v17a5 5 0 0 1-1.5 3.5L36 52a5 5 0 0 1-7 0L12 35a5 5 0 0 1 0-7l15.5-15.5A5 5 0 0 1 31 11z" /></Drop>
    <path d="M31 11h17a5 5 0 0 1 5 5v17a5 5 0 0 1-1.5 3.5L36 52a5 5 0 0 1-7 0L12 35a5 5 0 0 1 0-7l15.5-15.5A5 5 0 0 1 31 11z" fill={P} />
    {lit('M31 11h17a5 5 0 0 1 5 5v17z', 0.42)}
    <circle cx="41" cy="23" r="4.2" fill={C.coral} />
  </g>
);
A.widgets = () => (
  <g>
    <Drop><rect x="11" y="11" width="19" height="19" rx="5" /></Drop>
    <rect x="11" y="11" width="19" height="19" rx="5" fill={P} />
    <rect x="34" y="11" width="19" height="19" rx="5" fill={P} opacity=".62" />
    <rect x="11" y="34" width="19" height="19" rx="5" fill={P} opacity=".62" />
    <Drop><rect x="34" y="34" width="19" height="19" rx="5" /></Drop>
    <rect x="34" y="34" width="19" height="19" rx="5" fill={P} />
  </g>
);
A.drawer = () => (
  <g>
    {[[13, 13], [27, 13], [41, 13], [13, 27], [27, 27], [41, 27], [13, 41], [27, 41], [41, 41]].map((q, i) => (
      <rect key={i} x={q[0]} y={q[1]} width="10" height="10" rx="3" fill={P} opacity={i % 2 ? 0.62 : 1} />
    ))}
  </g>
);
A.search = () => (
  <g>
    <Drop o=".3"><circle cx="29" cy="28" r="15" /></Drop>
    <circle cx="29" cy="28" r="15" fill="none" stroke={P} strokeWidth="5" />
    <circle cx="29" cy="28" r="12.5" fill={W} opacity=".22" />
    <path d="M40 39l10 10" stroke={P} strokeWidth="6" strokeLinecap="round" />
  </g>
);
A.mission = () => (
  <g>
    <Drop><rect x="10" y="14" width="27" height="20" rx="4" /></Drop>
    <rect x="10" y="14" width="27" height="20" rx="4" fill={P} />
    <rect x="10" y="14" width="27" height="5" rx="2" fill={INK} opacity=".16" />
    <Drop><rect x="27" y="30" width="27" height="20" rx="4" /></Drop>
    <rect x="27" y="30" width="27" height="20" rx="4" fill={P} />
    <rect x="27" y="30" width="27" height="5" rx="2" fill={INK} opacity=".16" />
  </g>
);
A.welcome = () => (
  <g>
    <Drop o=".3"><circle cx="32" cy="32" r="19" /></Drop>
    <circle cx="32" cy="32" r="19" fill={P} />
    <path d="M32 20a12 12 0 0 1 0 24 12 12 0 0 1 0-24z" fill={C.coral} opacity=".5" />
    <circle cx="32" cy="32" r="6" fill={C.coral} />
  </g>
);
A.document = () => (
  <g>
    <Drop><path d="M16 10h20l12 12v32a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3V13a3 3 0 0 1 3-3z" /></Drop>
    <path d="M16 10h20l12 12v32a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3V13a3 3 0 0 1 3-3z" fill={P} />
    <path d="M36 10l12 12H36z" fill={INK} opacity=".14" />
    <rect x="20" y="30" width="16" height="3.2" rx="1.6" fill={INK} opacity=".2" />
    <rect x="20" y="38" width="22" height="3.2" rx="1.6" fill={INK} opacity=".14" />
  </g>
);
A.pricing = () => (
  <g>
    <Drop><ellipse cx="32" cy="44" rx="18" ry="6.5" /></Drop>
    <ellipse cx="32" cy="44" rx="18" ry="6.5" fill={P} opacity=".6" />
    <ellipse cx="32" cy="36" rx="18" ry="6.5" fill={P} opacity=".8" />
    <Drop><ellipse cx="32" cy="27" rx="18" ry="6.5" /></Drop>
    <ellipse cx="32" cy="27" rx="18" ry="6.5" fill={P} />
  </g>
);

A.trash = () => (
  <g>
    <path d="M26 13h12l2 4H24z" fill={P} opacity=".55" />
    <rect x="13" y="17" width="38" height="7" rx="3.5" fill={P} />
    <Drop><path d="M17 26h30l-2.6 24a5 5 0 0 1-5 4.4H24.6a5 5 0 0 1-5-4.4z" /></Drop>
    <path d="M17 26h30l-2.6 24a5 5 0 0 1-5 4.4H24.6a5 5 0 0 1-5-4.4z" fill={P} />
    <path d="M26 33v14M32 33v14M38 33v14" stroke={INK} strokeWidth="2.6" strokeLinecap="round" opacity=".22" />
  </g>
);

/* --- add-ons --- */
A.clock = () => (
  <g>
    <Drop o=".3"><circle cx="32" cy="32" r="20" /></Drop>
    <circle cx="32" cy="32" r="20" fill={P} />
    <path d="M32 32V18" stroke={INK} strokeWidth="3" strokeLinecap="round" />
    <path d="M32 32l8 8" stroke={C.coral} strokeWidth="3" strokeLinecap="round" />
    <circle cx="32" cy="32" r="2.4" fill={INK} />
  </g>
);
A.focus = () => (
  <g>
    <Drop o=".3"><circle cx="32" cy="36" r="18" /></Drop>
    <circle cx="32" cy="36" r="18" fill={P} />
    <circle cx="32" cy="36" r="18" fill={W} opacity=".45" />
    <path d="M32 36V25" stroke={C.coral} strokeWidth="3.2" strokeLinecap="round" />
    <path d="M32 36l7 5" stroke={INK} strokeWidth="3" strokeLinecap="round" opacity=".55" />
    <circle cx="32" cy="36" r="2.4" fill={INK} opacity=".6" />
    <path d="M32 18c-4-5-10-6-13-4.5 2.5 4 7 6 11 5.5M32 18c4-5 10-6 13-4.5-2.5 4-7 6-11 5.5" fill={C.green} />
    <rect x="30" y="12" width="4" height="8" rx="2" fill={C.green} />
  </g>
);
A.stopwatch = () => (
  <g>
    <rect x="27" y="8" width="10" height="6" rx="2" fill={INK} opacity=".55" />
    <Drop o=".3"><circle cx="32" cy="35" r="18" /></Drop>
    <circle cx="32" cy="35" r="18" fill={P} />
    <circle cx="32" cy="35" r="14.5" fill="none" stroke={INK} strokeWidth="2" opacity=".3" />
    <path d="M32 35l8-8" stroke={C.coral} strokeWidth="3" strokeLinecap="round" />
    <circle cx="32" cy="35" r="2.2" fill={INK} />
  </g>
);
A.worldclock = () => (
  <g>
    <Drop o=".3"><circle cx="30" cy="30" r="19" /></Drop>
    <circle cx="30" cy="30" r="19" fill={P} />
    <path d="M17 22c5 3 9 2 12 5s-1 7 1 10 6 1 8-3 4-4 6-3" stroke={C.green} strokeWidth="4" strokeLinecap="round" fill="none" opacity=".75" />
    <circle cx="44" cy="44" r="10" fill={P} />
    <circle cx="44" cy="44" r="10" fill={W} opacity=".4" />
    <path d="M44 38v6l4 3" stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none" />
  </g>
);
A.calculator = () => (
  <g>
    <Drop><rect x="13" y="10" width="38" height="44" rx="6" /></Drop>
    <rect x="13" y="10" width="38" height="44" rx="6" fill={INK} opacity=".55" />
    <rect x="18" y="15" width="28" height="11" rx="3" fill={INK} />
    <text x="43" y="24" textAnchor="end" fill={P} style={{ fontFamily: 'var(--font-sans)', fontSize: 9, fontWeight: 700 }}>0</text>
    {[[18, 30], [30, 30], [18, 40], [30, 40]].map((q, i) => (
      <rect key={i} x={q[0]} y={q[1]} width="10" height="8" rx="2.5" fill={P} opacity=".92" />
    ))}
    <rect x="42" y="30" width="9" height="18" rx="2.5" fill={C.gold} />
  </g>
);
A.weather = () => (
  <g>
    <circle cx="42" cy="24" r="8" fill={C.gold} />
    <Drop><path d="M22 46a10 10 0 0 1-.6-20 13 13 0 0 1 24.3 3A9 9 0 0 1 44 46z" /></Drop>
    <path d="M22 46a10 10 0 0 1-.6-20 13 13 0 0 1 24.3 3A9 9 0 0 1 44 46z" fill={P} />
  </g>
);
A.bookmarks = () => (
  <g>
    <Drop><path d="M20 10h24a3 3 0 0 1 3 3v41l-15-11-15 11V13a3 3 0 0 1 3-3z" /></Drop>
    <path d="M20 10h24a3 3 0 0 1 3 3v41l-15-11-15 11V13a3 3 0 0 1 3-3z" fill={C.coral} />
    {lit('M20 10h24a3 3 0 0 1 3 3v4H17v-4a3 3 0 0 1 3-3z', 0.3)}
  </g>
);
A.units = () => (
  <g>
    <Drop><rect x="10" y="14" width="17" height="17" rx="4" /></Drop>
    <rect x="10" y="14" width="17" height="17" rx="4" fill={C.green} />
    <Drop><rect x="37" y="33" width="17" height="17" rx="4" /></Drop>
    <rect x="37" y="33" width="17" height="17" rx="4" fill={P} />
    <path d="M31 24h14M45 24l-4-4M45 24l-4 4" stroke={P} strokeWidth="2.6" strokeLinecap="round" fill="none" />
    <path d="M33 40H19M19 40l4-4M19 40l4 4" stroke={P} strokeWidth="2.6" strokeLinecap="round" fill="none" />
  </g>
);
A.estimator = () => (
  <g>
    <Drop><rect x="12" y="10" width="34" height="44" rx="5" /></Drop>
    <rect x="12" y="10" width="34" height="44" rx="5" fill={P} />
    <rect x="18" y="18" width="20" height="3.4" rx="1.7" fill={INK} opacity=".2" />
    <rect x="18" y="26" width="22" height="3.4" rx="1.7" fill={INK} opacity=".14" />
    <rect x="18" y="34" width="14" height="3.4" rx="1.7" fill={INK} opacity=".14" />
    <Drop o=".3"><circle cx="45" cy="44" r="10" /></Drop>
    <circle cx="45" cy="44" r="10" fill={C.green} />
    <path d="M41 41h8M41 45h8M41 49h4" stroke={P} strokeWidth="2" strokeLinecap="round" />
  </g>
);
A.quotes = () => (
  <g>
    <Drop><path d="M14 11h30l7 7v35a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3V14a3 3 0 0 1 3-3z" /></Drop>
    <path d="M14 11h30l7 7v35a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3V14a3 3 0 0 1 3-3z" fill={P} />
    <path d="M20 38v-8a7 7 0 0 1 7-7v4a3 3 0 0 0-3 3h3v8zM33 38v-8a7 7 0 0 1 7-7v4a3 3 0 0 0-3 3h3v8z" fill={INK} opacity=".7" />
  </g>
);
A.solitaire = () => (
  <g>
    <Drop><rect x="30" y="14" width="22" height="32" rx="4" transform="rotate(10 41 30)" /></Drop>
    <rect x="30" y="14" width="22" height="32" rx="4" transform="rotate(10 41 30)" fill={C.coral} />
    <Drop><rect x="12" y="14" width="24" height="34" rx="4" /></Drop>
    <rect x="12" y="14" width="24" height="34" rx="4" fill={P} />
    <path d="M24 22c4 5 7 6 7 9a3.4 3.4 0 0 1-5.6 2.4l.8 3.6h-4.4l.8-3.6A3.4 3.4 0 0 1 17 31c0-3 3-4 7-9z" fill={INK} opacity=".8" />
  </g>
);
A.mines = () => (
  <g>
    <Drop><rect x="11" y="11" width="42" height="42" rx="6" /></Drop>
    <rect x="11" y="11" width="42" height="42" rx="6" fill={P} />
    {[[16, 16], [30, 16], [16, 30], [30, 44], [44, 30]].map((q, i) => (
      <rect key={i} x={q[0]} y={q[1]} width="12" height="12" rx="3" fill={INK} opacity=".09" />
    ))}
    <path d="M31 20v13" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
    <path d="M31 20h9l-3 4 3 4h-9z" fill={C.coral} />
  </g>
);
A.terminal = () => (
  <g>
    <Drop><rect x="9" y="13" width="46" height="38" rx="6" /></Drop>
    <rect x="9" y="13" width="46" height="38" rx="6" fill={INK} opacity=".72" />
    <path d="M19 26l7 6-7 6" stroke={P} strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    <path d="M31 40h12" stroke={P} strokeWidth="3.2" strokeLinecap="round" />
  </g>
);
A.rush = () => (
  <g>
    <Drop><path d="M15 11h26a3 3 0 0 1 3 3v39l-5-3.5-5 3.5-5-3.5-5 3.5-5-3.5-5 3.5V14a3 3 0 0 1 3-3z" /></Drop>
    <path d="M15 11h26a3 3 0 0 1 3 3v39l-5-3.5-5 3.5-5-3.5-5 3.5-5-3.5-5 3.5V14a3 3 0 0 1 3-3z" fill={P} />
    <rect x="19" y="20" width="18" height="3" rx="1.5" fill={INK} opacity=".18" />
    <rect x="19" y="27" width="14" height="3" rx="1.5" fill={INK} opacity=".14" />
    <circle cx="45" cy="43" r="10" fill={C.gold} />
    <text x="45" y="47" textAnchor="middle" fill={P} style={{ fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: 700 }}>$</text>
  </g>
);
A.directory = () => (
  <g>
    <rect x="44" y="18" width="9" height="8" rx="2" fill={C.green} />
    <rect x="44" y="28" width="9" height="8" rx="2" fill={C.gold} />
    <Drop><rect x="11" y="13" width="34" height="38" rx="5" /></Drop>
    <rect x="11" y="13" width="34" height="38" rx="5" fill={P} />
    <circle cx="28" cy="27" r="6" fill={INK} opacity=".7" />
    <path d="M18 44c1.2-5.4 5.2-8.4 10-8.4s8.8 3 10 8.4z" fill={INK} opacity=".7" />
  </g>
);
A.mailbox = () => (
  <g>
    <Drop><rect x="9" y="18" width="46" height="30" rx="5" /></Drop>
    <rect x="9" y="18" width="46" height="30" rx="5" fill={C.sky} />
    <path d="M9 22l23 15 23-15" fill="none" stroke={P} strokeWidth="3.4" strokeLinejoin="round" />
    <circle cx="49" cy="19" r="8" fill={C.coral} />
  </g>
);
A.reminders = () => (
  <g>
    <Drop><path d="M32 10a13 13 0 0 1 13 13v11l4 6H15l4-6V23a13 13 0 0 1 13-13z" /></Drop>
    <path d="M32 10a13 13 0 0 1 13 13v11l4 6H15l4-6V23a13 13 0 0 1 13-13z" fill={P} />
    <path d="M27 44h10a5 5 0 0 1-10 0z" fill={P} />
    <circle cx="47" cy="17" r="8" fill={C.coral} />
  </g>
);
A.timezone = () => (
  <g>
    <Drop o=".3"><circle cx="30" cy="30" r="19" /></Drop>
    <circle cx="30" cy="30" r="19" fill={C.sky} />
    <path d="M16 23c5 2 9 1 12 4s-1 7 1 10 6 1 8-3 4-4 6-3" stroke={C.green} strokeWidth="4.4" strokeLinecap="round" fill="none" />
    <circle cx="45" cy="44" r="10" fill={P} />
    <path d="M45 38v6l4 3" stroke={INK} strokeWidth="2.4" strokeLinecap="round" fill="none" />
  </g>
);
A.currency = () => (
  <g>
    <path d="M18 17a19 19 0 0 1 28 3" stroke={P} strokeWidth="3" strokeLinecap="round" fill="none" opacity=".7" />
    <path d="M46 47a19 19 0 0 1-28-3" stroke={P} strokeWidth="3" strokeLinecap="round" fill="none" opacity=".7" />
    <Drop o=".3"><circle cx="24" cy="32" r="12" /></Drop>
    <circle cx="24" cy="32" r="12" fill={P} />
    <text x="24" y="37" textAnchor="middle" fill={C.green} style={{ fontFamily: 'var(--font-sans)', fontSize: 14, fontWeight: 700 }}>$</text>
    <Drop o=".3"><circle cx="42" cy="36" r="11" /></Drop>
    <circle cx="42" cy="36" r="11" fill={INK} opacity=".75" />
    <text x="42" y="41" textAnchor="middle" fill={P} style={{ fontFamily: 'var(--font-sans)', fontSize: 13, fontWeight: 700 }}>€</text>
  </g>
);
A.expenses = () => (
  <g>
    <Drop><path d="M15 11h27a3 3 0 0 1 3 3v39l-4.5-3.5-4.5 3.5-4.5-3.5L27 53l-4.5-3.5L18 53l-3-2V14a3 3 0 0 1 3-3z" /></Drop>
    <path d="M15 11h27a3 3 0 0 1 3 3v39l-4.5-3.5-4.5 3.5-4.5-3.5L27 53l-4.5-3.5L18 53l-3-2V14a3 3 0 0 1 3-3z" fill={P} />
    <rect x="20" y="20" width="19" height="3.2" rx="1.6" fill={INK} opacity=".18" />
    <rect x="20" y="28" width="13" height="3.2" rx="1.6" fill={INK} opacity=".14" />
    <circle cx="45" cy="43" r="10" fill={C.gold} />
    <text x="45" y="47" textAnchor="middle" fill={P} style={{ fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: 700 }}>$</text>
  </g>
);
A.rate = () => (
  <g>
    <Drop><rect x="12" y="11" width="34" height="42" rx="6" /></Drop>
    <rect x="12" y="11" width="34" height="42" rx="6" fill={INK} opacity=".72" />
    <rect x="17" y="16" width="24" height="8" rx="2.5" fill={P} opacity=".9" />
    {[0, 1, 2].map((r) => [0, 1, 2].map((c) => (
      <rect key={r + '-' + c} x={17 + c * 8.5} y={28 + r * 7.5} width="6.5" height="5.5" rx="2" fill={P} opacity=".8" />
    )))}
    <circle cx="46" cy="43" r="11" fill={C.violet} />
    <text x="46" y="48" textAnchor="middle" fill={P} style={{ fontFamily: 'var(--font-sans)', fontSize: 13, fontWeight: 700 }}>%</text>
  </g>
);
A.revenue = () => (
  <g>
    <path d="M44 10l3.5 4 3.5-4v8h-7z" fill={C.gold} />
    <Drop><rect x="12" y="34" width="11" height="19" rx="3" /></Drop>
    <rect x="12" y="34" width="11" height="19" rx="3" fill={C.sky} />
    <Drop><rect x="26" y="26" width="11" height="27" rx="3" /></Drop>
    <rect x="26" y="26" width="11" height="27" rx="3" fill={C.green} />
    <Drop><rect x="40" y="18" width="11" height="35" rx="3" /></Drop>
    <rect x="40" y="18" width="11" height="35" rx="3" fill={C.gold} />
  </g>
);
A.mileage = () => (
  <g>
    <Drop><path d="M10 18l14-5 16 5 14-5v33l-14 5-16-5-14 5z" /></Drop>
    <path d="M10 18l14-5 16 5 14-5v33l-14 5-16-5-14 5z" fill={P} />
    <path d="M24 13v33M40 18v33" stroke={C.sky} strokeWidth="2.4" opacity=".45" />
    <circle cx="40" cy="24" r="9" fill={C.coral} />
    <circle cx="40" cy="24" r="3.4" fill={P} />
    <path d="M40 33l-5-7h10z" fill={C.coral} />
  </g>
);
A.tax = () => (
  <g>
    <circle cx="32" cy="13" r="7" fill={C.gold} />
    <text x="32" y="17.5" textAnchor="middle" fill={P} style={{ fontFamily: 'var(--font-sans)', fontSize: 9, fontWeight: 700 }}>$</text>
    <path d="M22 27l-4-6 9 2z" fill={C.coral} />
    <Drop><path d="M16 36c0-8 7-13 16-13s16 5 16 13v5a5 5 0 0 1-5 5H21a5 5 0 0 1-5-5z" /></Drop>
    <path d="M16 36c0-8 7-13 16-13s16 5 16 13v5a5 5 0 0 1-5 5H21a5 5 0 0 1-5-5z" fill={C.coral} />
    <path d="M23 46v5M41 46v5" stroke={C.coral} strokeWidth="4" strokeLinecap="round" />
    <rect x="26" y="21" width="12" height="3.2" rx="1.6" fill={INK} opacity=".25" />
    <ellipse cx="46" cy="35" rx="4" ry="5" fill={P} opacity=".5" />
    <circle cx="40" cy="33" r="2.2" fill={P} />
  </g>
);
A.latefee = () => (
  <g>
    <Drop o=".3"><circle cx="30" cy="31" r="19" /></Drop>
    <circle cx="30" cy="31" r="19" fill={P} />
    <path d="M30 31V19" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
    <path d="M30 31l8 6" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
    <circle cx="46" cy="44" r="10" fill={C.coral} />
    <text x="46" y="49" textAnchor="middle" fill={P} style={{ fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: 700 }}>%</text>
  </g>
);
A.goal = () => (
  <g>
    <Drop o=".3"><circle cx="32" cy="33" r="20" /></Drop>
    <circle cx="32" cy="33" r="20" fill={C.coral} />
    <circle cx="32" cy="33" r="14" fill={P} />
    <circle cx="32" cy="33" r="8" fill={C.coral} />
    <circle cx="32" cy="33" r="3" fill={P} />
    <path d="M32 33L52 13" stroke={INK} strokeWidth="3" strokeLinecap="round" opacity=".75" />
    <path d="M46 13h7v7" fill="none" stroke={C.sky} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
  </g>
);
A.taxcalc = () => (
  <g>
    <Drop><rect x="11" y="11" width="30" height="40" rx="4" /></Drop>
    <rect x="11" y="11" width="30" height="40" rx="4" fill={P} />
    <text x="26" y="27" textAnchor="middle" fill={INK} style={{ fontFamily: 'var(--font-sans)', fontSize: 11, fontWeight: 700 }}>TAX</text>
    <rect x="16" y="33" width="20" height="3" rx="1.5" fill={INK} opacity=".16" />
    <rect x="16" y="40" width="14" height="3" rx="1.5" fill={INK} opacity=".12" />
    <Drop><rect x="33" y="28" width="21" height="26" rx="4" /></Drop>
    <rect x="33" y="28" width="21" height="26" rx="4" fill={INK} opacity=".75" />
    <rect x="36" y="31" width="15" height="6" rx="2" fill={P} opacity=".85" />
    {[0, 1].map((r) => [0, 1, 2].map((c) => (
      <rect key={r + '-' + c} x={36 + c * 5.2} y={40 + r * 6} width="4" height="4" rx="1.4" fill={P} opacity=".7" />
    )))}
  </g>
);
A.calendar = () => (
  <g>
    <path d="M21 8v7M43 8v7" stroke={INK} strokeWidth="3.4" strokeLinecap="round" opacity=".45" />
    <Drop><rect x="10" y="13" width="44" height="40" rx="5" /></Drop>
    <rect x="10" y="13" width="44" height="40" rx="5" fill={P} />
    <path d="M10 18a5 5 0 0 1 5-5h34a5 5 0 0 1 5 5v6H10z" fill={C.coral} />
    {[0, 1, 2].map((r) => [0, 1, 2, 3, 4].map((c) => (
      <rect key={r + '-' + c} x={15 + c * 7.4} y={29 + r * 7} width="5.4" height="5" rx="1.6" fill={INK} opacity={r === 2 && c === 2 ? 0 : 0.12} />
    )))}
    <rect x="29.8" y="43" width="5.4" height="5" rx="1.6" fill={C.coral} />
  </g>
);
A.sticky = () => (
  <g>
    <Drop><path d="M11 11h42v30L41 53H11z" /></Drop>
    <path d="M11 11h42v30L41 53H11z" fill={C.gold} />
    <path d="M53 41L41 53V41z" fill={INK} opacity=".18" />
    {lit('M11 11h42v5H11z', 0.35)}
  </g>
);
A.notes = () => (
  <g>
    <Drop><path d="M13 10h26l12 12v32a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3V13a3 3 0 0 1 3-3z" /></Drop>
    <path d="M13 10h26l12 12v32a3 3 0 0 1-3 3H13a3 3 0 0 1-3-3V13a3 3 0 0 1 3-3z" fill={P} />
    <path d="M39 10l12 12H39z" fill={INK} opacity=".13" />
    {[0, 1, 2, 3].map((i) => (
      <rect key={i} x="17" y={30 + i * 7} width={i === 3 ? 14 : 26} height="3.2" rx="1.6" fill={INK} opacity=".15" />
    ))}
  </g>
);
A.checklist = () => (
  <g>
    <Drop><rect x="11" y="10" width="42" height="44" rx="5" /></Drop>
    <rect x="11" y="10" width="42" height="44" rx="5" fill={P} />
    {[0, 1, 2].map((i) => (
      <g key={i}>
        <path d={'M18 ' + (24 + i * 11) + 'l3.5 3.5L28 ' + (19 + i * 11)} fill="none" stroke={C.green} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="32" y={21 + i * 11} width="14" height="3.4" rx="1.7" fill={INK} opacity=".14" />
      </g>
    ))}
  </g>
);
A.reminder = () => (
  <g>
    <Drop><path d="M30 11a12 12 0 0 1 12 12v10l4 6H14l4-6V23a12 12 0 0 1 12-12z" /></Drop>
    <path d="M30 11a12 12 0 0 1 12 12v10l4 6H14l4-6V23a12 12 0 0 1 12-12z" fill={C.gold} />
    <path d="M25 42h10a5 5 0 0 1-10 0z" fill={C.gold} />
    <circle cx="46" cy="43" r="10" fill={C.green} />
    <path d="M41.5 43l3 3 6-6" fill="none" stroke={P} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
  </g>
);
Object.keys(A).forEach((k) => { const F = A[k]; A[k] = F; });

/* ---------- the registry ---------- */
const ART = {
  admin: Shield,
  signin: SignIn,
  pricing: Coins,
  document: Document,
  welcome: Rose,
  dashboard: Overview,
  time: Time,
  projects: Projects,
  clients: Clients,
  invoices: Invoices,
  reports: Reports,
  settings: Settings,
  appstore: AppStore,
  brand: Brand,
  wallpaper: Wallpaper,
  drawer: Drawer,
  search: Search,
  mission: Panes,
  /* detail windows borrow their parent's composition */
  projectDetail: Projects,
  clientDetail: Clients,
  invoicePreview: Invoices,
  createInvoice: Invoices,
  /* store apps */
  'addon:terminal': TerminalIcon,
  'addon:latefee': LateFeeIcon,
  'addon:goal': GoalIcon,
  'addon:taxcalc': TaxIcon,
  'addon:reminder': ReminderIcon,
  'addon:stopwatch': StopwatchIcon,
  'addon:checklist': ChecklistIcon,
  'addon:bookmarks': BookmarkIcon,
  'addon:timezone': TimeZoneIcon,
  'addon:units': UnitsIcon,
  'addon:currency': CurrencyIcon,
  'addon:worldclock': WorldClockIcon,
  'addon:expenses': Expenses,
  'addon:rate': Rate,
  'addon:revenue': Revenue,
  'addon:estimator': Estimator,
  'addon:calendar': CalendarIcon,
  'addon:sticky': Sticky,
  'addon:notes': Notes,
  'addon:directory': Directory,
  'addon:calculator': Calculator,
  'addon:clock': ClockIcon,
  'addon:weather': Weather,
  'addon:quotes': Quotes,
  support: SupportIcon,
  privacy: PrivacyIcon,
  terms: TermsIcon,
  'addon:mileage': Mileage,
  'addon:reminders': Reminders,
  'addon:tax': Tax,
  'addon:focus': Focus,
  'addon:mailbox': Mailbox,
  'addon:solitaire': GSolitaire,
  'addon:mines': GMines,
  'addon:rush': GRush,
  widgets: Widgets,
};
Object.assign(ART, A, {
  projectDetail: A.projects,
  clientDetail: A.clients,
  invoicePreview: A.invoices,
  createInvoice: A.invoices,
});
/* the store addresses apps by bare id, the desktop by window key */
Object.keys(A).forEach((k) => { ART['addon:' + k] = A[k]; });
Object.keys(ART).forEach((k) => {
  if (k.indexOf('addon:') === 0) ART[k.slice(6)] = ART[k];
});

/* Grounds by app. Assigned so that colour alone separates the things a
   freelancer confuses — Projects gold against Invoices paper, Time indigo
   against Clock ink — and so no two neighbours on the dock share one. */
const TILE = {
  admin: 'ink',
  signin: 'ink',
  pricing: 'gold',
  document: 'slate',
  welcome: 'coral',
  dashboard: 'indigo',
  time: 'teal',
  projects: 'gold',
  clients: 'coral',
  invoices: 'green',
  reports: 'paper',
  settings: 'paper',
  appstore: 'sky',
  brand: 'paper',
  wallpaper: 'paper',
  drawer: 'ink',
  search: 'indigo',
  mission: 'ink',
  projectDetail: 'gold',
  clientDetail: 'coral',
  invoicePreview: 'green',
  createInvoice: 'green',
  'addon:expenses': 'teal',
  'addon:rate': 'gold',
  'addon:revenue': 'paper',
  'addon:estimator': 'coral',
  'addon:calendar': 'paper',
  'addon:sticky': 'gold',
  'addon:notes': 'paper',
  'addon:directory': 'paper',
  'addon:calculator': 'gold',
  'addon:clock': 'ink',
  'addon:weather': 'sky',
  'addon:quotes': 'violet',
  'addon:mileage': 'teal',
  'addon:reminders': 'coral',
  'addon:tax': 'paper',
  'addon:focus': 'indigo',
  'addon:mailbox': 'sky',
  /* games carry deeper grounds than the working apps, which is the point */
  'addon:solitaire': 'green',
  'addon:mines': 'ink',
  'addon:rush': 'indigo',
  widgets: 'green',
};
/* the grounds the drawn set was coloured against */
Object.assign(TILE, {
  dashboard: 'amber', time: 'emerald', projects: 'blue', clients: 'purple',
  invoices: 'orange', reports: 'red', appstore: 'blue',
  settings: 'grey', brand: 'pink', widgets: 'sea', trash: 'slate',
  projectDetail: 'blue', clientDetail: 'purple', invoicePreview: 'orange', createInvoice: 'orange',
  clock: 'periwinkle', focus: 'red', stopwatch: 'mist', worldclock: 'blue',
  calculator: 'ink', weather: 'sky', bookmarks: 'cream', units: 'mint',
  estimator: 'periwinkle', quotes: 'cream', solitaire: 'emerald', mines: 'mist',
  terminal: 'ink', rush: 'sky', directory: 'blue', mailbox: 'mist',
  reminders: 'gold', timezone: 'purple', currency: 'emerald', expenses: 'coral',
  rate: 'periwinkle', revenue: 'cream', mileage: 'sky', tax: 'mint',
  latefee: 'blush', goal: 'sky', taxcalc: 'mint', calendar: 'mist',
  sticky: 'gold', notes: 'cream', reminder: 'periwinkle', checklist: 'mint',
  support: 'teal', privacy: 'ocean', terms: 'slate',
});
Object.keys(TILE).forEach((k) => { if (k.indexOf('addon:') !== 0) TILE['addon:' + k] = TILE[k]; });
Object.keys(TILE).forEach((k) => {
  if (k.indexOf('addon:') === 0) TILE[k.slice(6)] = TILE[k];
});

/* A plain rounded square, in the app's own corner language rather than a
   platform superellipse. One path, so every icon, mask and clip follows. */
const R = 13;
const SQUIRCLE = 'M' + R + ' 0h' + (64 - 2 * R) + 'a' + R + ' ' + R + ' 0 0 1 ' + R + ' ' + R + 'v' + (64 - 2 * R) + 'a' + R + ' ' + R + ' 0 0 1 -' + R + ' ' + R + 'h-' + (64 - 2 * R) + 'a' + R + ' ' + R + ' 0 0 1 -' + R + ' -' + R + 'V' + R + 'a' + R + ' ' + R + ' 0 0 1 ' + R + ' -' + R + 'z';

let seq = 0;

/* AppIcon — the icon for an app, or null when there is no art for it, so a
   caller can fall back to its Lucide glyph rather than render a hole. */
/* bumped whenever a supplied icon is replaced under the same filename */
/* 384px WebP, one file per icon. 92px is the largest an icon is ever drawn,
   so this stays sharp past 4× — well beyond a 6K retina panel. A DPI ladder
   was tried and removed: WebP on smooth gradient art is dominated by entropy
   rather than resolution, so a 128px tier saved barely 2 KB and tripled the
   asset count. Bump ART_V when replacing art under the same filename. */
const ART_V = 8;

const SUPPLIED_CORE = ['dashboard', 'time', 'projects', 'clients', 'invoices', 'reports', 'appstore', 'settings', 'brand', 'widgets', 'drawer', 'search', 'mission'];
const SUPPLIED_APPS = [
  'expenses', 'rate', 'revenue', 'estimator', 'calendar', 'sticky', 'notes', 'directory',
  'calculator', 'clock', 'mailbox', 'weather', 'quotes', 'mileage', 'reminders', 'tax', 'focus',
  'terminal', 'latefee', 'goal', 'taxcalc', 'reminder', 'stopwatch', 'checklist', 'bookmarks',
  'timezone', 'units', 'currency', 'worldclock', 'solitaire', 'mines', 'rush',
];
/* the landing page's three: supplied artwork replaces the drawn Rose,
   Document and Coins for these keys */
const SUPPLIED_LANDING = ['welcome', 'document', 'pricing'];
/* The seven core apps are supplied artwork (October 2026): cut out of their
   white page, so each file carries its own rounded tile and a transparent
   corner, and a part of the art may stand a little past the tile's edge (the
   Projects folder, the App Store bag). Detail windows wear their parent's
   icon. Everything else is still drawn. */
const SUPPLIED = {
  dashboard: 'dashboard', time: 'time', projects: 'projects', clients: 'clients',
  invoices: 'invoices', reports: 'reports', appstore: 'appstore',
  projectDetail: 'projects', clientDetail: 'clients', invoicePreview: 'invoices', createInvoice: 'invoices',
};

/* THE FLAT SET (October 2026). Every app icon is a flat tile and a Phosphor
   glyph (MIT, copied in as paths so nothing loads from outside), drawn in one
   of three ways so the dock does not read as one stamp repeated:

     solid  a strong tile and the filled glyph in one colour
     duo    a strong tile, the glyph's line in one colour and its body in a
            second, so the icon carries two colours on its ground
     soft   a pale tile, the glyph's line in a strong colour and its body in a
            lighter one of the same family

   The icon colours are their own set, wider than the interface palette: the
   palette keeps the screens calm, and the icons are where the desk is
   allowed to be colourful. A key here wins over the drawn art and the
   supplied files below, which stay as the way back. */
const FC = {
  green: '#1DCB78', emerald: '#0B8F57', mint: '#C8F4DE', lime: '#B6E64B', teal: '#14A3A0', cyan: '#22B8E0',
  blue: '#3B7BF6', navy: '#1F3B8C', sky: '#D2EAFF', skymid: '#9CCBFA', violet: '#7357F6', lilac: '#E7E0FF',
  violetsoft: '#B9A8FF', pink: '#F2559A', blush: '#FFE1EC', pinksoft: '#FF9EC4', red: '#EE4A3D', orange: '#FF7A1F',
  peach: '#FFE6D2', peachmid: '#FFB98A', yellow: '#FDCA41', cream: '#FFF3C9', ink: '#111216', black: '#000000',
  white: '#FFFFFF', slate: '#5B6672', grey: '#EDF1F3', silver: '#C9D0D6',
};
/* [design, tile, line colour, body colour, glyph] */
const FLAT = {
  /* the seven core apps, in dock order: no two neighbours alike */
  dashboard: ['duo', 'blue', 'white', 'yellow', 'squares-four'],
  clients: ['solid', 'pink', 'white', null, 'users'],
  projects: ['duo', 'yellow', 'black', 'white', 'folder-simple'],
  time: ['soft', 'mint', 'emerald', 'green', 'clock'],
  invoices: ['duo', 'green', 'black', 'mint', 'receipt'],
  reports: ['solid', 'violet', 'white', null, 'chart-bar'],
  appstore: ['duo', 'black', 'white', 'green', 'storefront'],
  /* the desk's own */
  drawer: ['solid', 'ink', 'white', null, 'dots-nine'],
  search: ['soft', 'sky', 'navy', 'blue', 'magnifying-glass'],
  mission: ['duo', 'orange', 'white', 'peach', 'browsers'],
  trash: ['soft', 'grey', 'slate', 'silver', 'trash'],
  settings: ['duo', 'slate', 'white', 'silver', 'gear-six'],
  brand: ['duo', 'pink', 'white', 'yellow', 'paint-brush'],
  wallpaper: ['duo', 'cyan', 'white', 'lime', 'image'],
  widgets: ['soft', 'lilac', 'violet', 'violetsoft', 'layout'],
  support: ['duo', 'red', 'white', 'blush', 'lifebuoy'],
  privacy: ['solid', 'navy', 'white', null, 'lock-simple'],
  terms: ['soft', 'grey', 'ink', 'silver', 'file-text'],
  document: ['soft', 'grey', 'ink', 'silver', 'file-text'],
  admin: ['duo', 'ink', 'white', 'green', 'shield-check'],
  signin: ['solid', 'blue', 'white', null, 'sign-in'],
  pricing: ['duo', 'yellow', 'black', 'orange', 'coins'],
  welcome: ['duo', 'violet', 'white', 'pinksoft', 'sparkle'],
  /* the store */
  expenses: ['duo', 'orange', 'white', 'yellow', 'wallet'],
  rate: ['soft', 'blush', 'pink', 'pinksoft', 'tag'],
  revenue: ['duo', 'navy', 'yellow', 'blue', 'trophy'],
  estimator: ['soft', 'cream', 'orange', 'yellow', 'clipboard-text'],
  calendar: ['duo', 'red', 'white', 'blush', 'calendar-blank'],
  sticky: ['solid', 'yellow', 'black', null, 'note'],
  notes: ['soft', 'peach', 'orange', 'peachmid', 'notebook'],
  directory: ['duo', 'teal', 'white', 'mint', 'address-book'],
  calculator: ['solid', 'ink', 'orange', null, 'calculator'],
  clock: ['soft', 'sky', 'blue', 'skymid', 'watch'],
  mailbox: ['duo', 'blue', 'white', 'sky', 'envelope-simple'],
  weather: ['duo', 'sky', 'navy', 'yellow', 'cloud-sun'],
  quotes: ['solid', 'violet', 'white', null, 'quotes'],
  mileage: ['duo', 'teal', 'white', 'yellow', 'car-simple'],
  reminders: ['duo', 'yellow', 'black', 'orange', 'bell-ringing'],
  tax: ['soft', 'blush', 'pink', 'pinksoft', 'piggy-bank'],
  focus: ['duo', 'red', 'white', 'pinksoft', 'target'],
  terminal: ['solid', 'ink', 'green', null, 'terminal-window'],
  latefee: ['soft', 'peach', 'red', 'peachmid', 'hourglass-medium'],
  goal: ['duo', 'green', 'white', 'yellow', 'flag'],
  taxcalc: ['soft', 'lilac', 'violet', 'violetsoft', 'percent'],
  reminder: ['duo', 'orange', 'white', 'yellow', 'alarm'],
  stopwatch: ['solid', 'cyan', 'white', null, 'timer'],
  checklist: ['duo', 'green', 'white', 'emerald', 'list-checks'],
  bookmarks: ['solid', 'pink', 'white', null, 'bookmark-simple'],
  timezone: ['duo', 'navy', 'white', 'cyan', 'globe-hemisphere-west'],
  units: ['soft', 'cream', 'ink', 'yellow', 'ruler'],
  currency: ['duo', 'emerald', 'white', 'lime', 'currency-circle-dollar'],
  worldclock: ['duo', 'blue', 'white', 'cyan', 'globe'],
  solitaire: ['soft', 'grey', 'red', 'silver', 'club'],
  mines: ['solid', 'ink', 'yellow', null, 'bomb'],
  rush: ['duo', 'violet', 'yellow', 'pink', 'lightning'],
};
/* detail windows wear their parent's icon */
const FLAT_ALIAS = { projectDetail: 'projects', clientDetail: 'clients', invoicePreview: 'invoices', createInvoice: 'invoices' };
const FLAT_GLYPH = {
  "squares-four": "M120,56v48a16,16,0,0,1-16,16H56a16,16,0,0,1-16-16V56A16,16,0,0,1,56,40h48A16,16,0,0,1,120,56Zm80-16H152a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V56A16,16,0,0,0,200,40Zm-96,96H56a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V152A16,16,0,0,0,104,136Zm96,0H152a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V152A16,16,0,0,0,200,136Z",
  "clock": "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm56,112H128a8,8,0,0,1-8-8V72a8,8,0,0,1,16,0v48h48a8,8,0,0,1,0,16Z",
  "folder-simple": "M232,88V200.89A15.13,15.13,0,0,1,216.89,216H40a16,16,0,0,1-16-16V64A16,16,0,0,1,40,48H93.33a16.12,16.12,0,0,1,9.6,3.2L130.67,72H216A16,16,0,0,1,232,88Z",
  "users": "M164.47,195.63a8,8,0,0,1-6.7,12.37H10.23a8,8,0,0,1-6.7-12.37,95.83,95.83,0,0,1,47.22-37.71,60,60,0,1,1,66.5,0A95.83,95.83,0,0,1,164.47,195.63Zm87.91-.15a95.87,95.87,0,0,0-47.13-37.56A60,60,0,0,0,144.7,54.59a4,4,0,0,0-1.33,6A75.83,75.83,0,0,1,147,150.53a4,4,0,0,0,1.07,5.53,112.32,112.32,0,0,1,29.85,30.83,23.92,23.92,0,0,1,3.65,16.47,4,4,0,0,0,3.95,4.64h60.3a8,8,0,0,0,7.73-5.93A8.22,8.22,0,0,0,252.38,195.48Z",
  "receipt": "M216,40H40A16,16,0,0,0,24,56V208a8,8,0,0,0,11.58,7.15L64,200.94l28.42,14.21a8,8,0,0,0,7.16,0L128,200.94l28.42,14.21a8,8,0,0,0,7.16,0L192,200.94l28.42,14.21A8,8,0,0,0,232,208V56A16,16,0,0,0,216,40ZM176,144H80a8,8,0,0,1,0-16h96a8,8,0,0,1,0,16Zm0-32H80a8,8,0,0,1,0-16h96a8,8,0,0,1,0,16Z",
  "chart-bar": "M232,208a8,8,0,0,1-8,8H32a8,8,0,0,1,0-16h8V136a8,8,0,0,1,8-8H72a8,8,0,0,1,8,8v64H96V88a8,8,0,0,1,8-8h32a8,8,0,0,1,8,8V200h16V40a8,8,0,0,1,8-8h40a8,8,0,0,1,8,8V200h8A8,8,0,0,1,232,208Z",
  "storefront": "M231.69,93.81,217.35,43.6A16.07,16.07,0,0,0,202,32H54A16.07,16.07,0,0,0,38.65,43.6L24.31,93.81A7.94,7.94,0,0,0,24,96v16a40,40,0,0,0,16,32v72a8,8,0,0,0,8,8H208a8,8,0,0,0,8-8V144a40,40,0,0,0,16-32V96A7.94,7.94,0,0,0,231.69,93.81ZM88,112a24,24,0,0,1-35.12,21.26,7.88,7.88,0,0,0-1.82-1.06A24,24,0,0,1,40,112v-8H88Zm64,0a24,24,0,0,1-48,0v-8h48Zm64,0a24,24,0,0,1-11.07,20.2,8.08,8.08,0,0,0-1.8,1.05A24,24,0,0,1,168,112v-8h48Z",
  "gear-six": "M237.94,107.21a8,8,0,0,0-3.89-5.4l-29.83-17-.12-33.62a8,8,0,0,0-2.83-6.08,111.91,111.91,0,0,0-36.72-20.67,8,8,0,0,0-6.46.59L128,41.85,97.88,25a8,8,0,0,0-6.47-.6A111.92,111.92,0,0,0,54.73,45.15a8,8,0,0,0-2.83,6.07l-.15,33.65-29.83,17a8,8,0,0,0-3.89,5.4,106.47,106.47,0,0,0,0,41.56,8,8,0,0,0,3.89,5.4l29.83,17,.12,33.63a8,8,0,0,0,2.83,6.08,111.91,111.91,0,0,0,36.72,20.67,8,8,0,0,0,6.46-.59L128,214.15,158.12,231a7.91,7.91,0,0,0,3.9,1,8.09,8.09,0,0,0,2.57-.42,112.1,112.1,0,0,0,36.68-20.73,8,8,0,0,0,2.83-6.07l.15-33.65,29.83-17a8,8,0,0,0,3.89-5.4A106.47,106.47,0,0,0,237.94,107.21ZM128,168a40,40,0,1,1,40-40A40,40,0,0,1,128,168Z",
  "paint-brush": "M232,32a8,8,0,0,0-8-8c-44.08,0-89.31,49.71-114.43,82.63A60,60,0,0,0,32,164c0,30.88-19.54,44.73-20.47,45.37A8,8,0,0,0,16,224H92a60,60,0,0,0,57.37-77.57C182.3,121.31,232,76.08,232,32ZM124.42,113.55q5.14-6.66,10.09-12.55A76.23,76.23,0,0,1,155,121.49q-5.9,4.94-12.55,10.09A60.54,60.54,0,0,0,124.42,113.55Zm42.7-2.68a92.57,92.57,0,0,0-22-22c31.78-34.53,55.75-45,69.9-47.91C212.17,55.12,201.65,79.09,167.12,110.87Z",
  "image": "M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40ZM156,88a12,12,0,1,1-12,12A12,12,0,0,1,156,88Zm60,112H40V160.69l46.34-46.35a8,8,0,0,1,11.32,0h0L165,181.66a8,8,0,0,0,11.32-11.32l-17.66-17.65L173,138.34a8,8,0,0,1,11.31,0L216,170.07V200Z",
  "layout": "M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40ZM40,56H216V96H40ZM216,200H112V112H216v88Z",
  "dots-nine": "M208,32H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM76,192a12,12,0,1,1,12-12A12,12,0,0,1,76,192Zm0-52a12,12,0,1,1,12-12A12,12,0,0,1,76,140Zm0-52A12,12,0,1,1,88,76,12,12,0,0,1,76,88Zm52,104a12,12,0,1,1,12-12A12,12,0,0,1,128,192Zm0-52a12,12,0,1,1,12-12A12,12,0,0,1,128,140Zm0-52a12,12,0,1,1,12-12A12,12,0,0,1,128,88Zm52,104a12,12,0,1,1,12-12A12,12,0,0,1,180,192Zm0-52a12,12,0,1,1,12-12A12,12,0,0,1,180,140Zm0-52a12,12,0,1,1,12-12A12,12,0,0,1,180,88Z",
  "magnifying-glass": "M168,112a56,56,0,1,1-56-56A56,56,0,0,1,168,112Zm61.66,117.66a8,8,0,0,1-11.32,0l-50.06-50.07a88,88,0,1,1,11.32-11.31l50.06,50.06A8,8,0,0,1,229.66,229.66ZM112,184a72,72,0,1,0-72-72A72.08,72.08,0,0,0,112,184Z",
  "browsers": "M216,40H72A16,16,0,0,0,56,56V72H40A16,16,0,0,0,24,88V200a16,16,0,0,0,16,16H184a16,16,0,0,0,16-16V184h16a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40ZM184,88v16H40V88Zm32,80H200V88a16,16,0,0,0-16-16H72V56H216Z",
  "trash": "M216,48H176V40a24,24,0,0,0-24-24H104A24,24,0,0,0,80,40v8H40a8,8,0,0,0,0,16h8V208a16,16,0,0,0,16,16H192a16,16,0,0,0,16-16V64h8a8,8,0,0,0,0-16ZM112,168a8,8,0,0,1-16,0V104a8,8,0,0,1,16,0Zm48,0a8,8,0,0,1-16,0V104a8,8,0,0,1,16,0Zm0-120H96V40a8,8,0,0,1,8-8h48a8,8,0,0,1,8,8Z",
  "lifebuoy": "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24ZM96,128a32,32,0,1,1,32,32A32,32,0,0,1,96,128Zm88.28-67.6L155.79,88.9a47.84,47.84,0,0,0-55.58,0L71.72,60.4a87.83,87.83,0,0,1,112.56,0ZM71.72,195.6l28.49-28.5a47.84,47.84,0,0,0,55.58,0l28.49,28.5a87.83,87.83,0,0,1-112.56,0Z",
  "lock-simple": "M208,80H176V56a48,48,0,0,0-96,0V80H48A16,16,0,0,0,32,96V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V96A16,16,0,0,0,208,80ZM96,56a32,32,0,0,1,64,0V80H96Z",
  "file-text": "M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,176H96a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Zm0-32H96a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Zm-8-56V44l44,44Z",
  "shield-check": "M208,40H48A16,16,0,0,0,32,56v56c0,52.72,25.52,84.67,46.93,102.19,23.06,18.86,46,25.26,47,25.53a8,8,0,0,0,4.2,0c1-.27,23.91-6.67,47-25.53C198.48,196.67,224,164.72,224,112V56A16,16,0,0,0,208,40Zm-34.32,69.66-56,56a8,8,0,0,1-11.32,0l-24-24a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32Z",
  "sign-in": "M141.66,133.66l-40,40A8,8,0,0,1,88,168V136H24a8,8,0,0,1,0-16H88V88a8,8,0,0,1,13.66-5.66l40,40A8,8,0,0,1,141.66,133.66ZM200,32H136a8,8,0,0,0,0,16h56V208H136a8,8,0,0,0,0,16h64a8,8,0,0,0,8-8V40A8,8,0,0,0,200,32Z",
  "coins": "M184,89.57V84c0-25.08-37.83-44-88-44S8,58.92,8,84v40c0,20.89,26.25,37.49,64,42.46V172c0,25.08,37.83,44,88,44s88-18.92,88-44V132C248,111.3,222.58,94.68,184,89.57ZM56,146.87C36.41,141.4,24,132.39,24,124V109.93c8.16,5.78,19.09,10.44,32,13.57Zm80-23.37c12.91-3.13,23.84-7.79,32-13.57V124c0,8.39-12.41,17.4-32,22.87Zm-16,71.37C100.41,189.4,88,180.39,88,172v-4.17c2.63.1,5.29.17,8,.17,3.88,0,7.67-.13,11.39-.35A121.92,121.92,0,0,0,120,171.41Zm0-44.62A163,163,0,0,1,96,152a163,163,0,0,1-24-1.75V126.46A183.74,183.74,0,0,0,96,128a183.74,183.74,0,0,0,24-1.54Zm64,48a165.45,165.45,0,0,1-48,0V174.4a179.48,179.48,0,0,0,24,1.6,183.74,183.74,0,0,0,24-1.54ZM232,172c0,8.39-12.41,17.4-32,22.87V171.5c12.91-3.13,23.84-7.79,32-13.57Z",
  "sparkle": "M208,144a15.78,15.78,0,0,1-10.42,14.94L146,178l-19,51.62a15.92,15.92,0,0,1-29.88,0L78,178l-51.62-19a15.92,15.92,0,0,1,0-29.88L78,110l19-51.62a15.92,15.92,0,0,1,29.88,0L146,110l51.62,19A15.78,15.78,0,0,1,208,144ZM152,48h16V64a8,8,0,0,0,16,0V48h16a8,8,0,0,0,0-16H184V16a8,8,0,0,0-16,0V32H152a8,8,0,0,0,0,16Zm88,32h-8V72a8,8,0,0,0-16,0v8h-8a8,8,0,0,0,0,16h8v8a8,8,0,0,0,16,0V96h8a8,8,0,0,0,0-16Z",
  "wallet": "M216,64H56a8,8,0,0,1,0-16H192a8,8,0,0,0,0-16H56A24,24,0,0,0,32,56V184a24,24,0,0,0,24,24H216a16,16,0,0,0,16-16V80A16,16,0,0,0,216,64Zm-36,80a12,12,0,1,1,12-12A12,12,0,0,1,180,144Z",
  "tag": "M243.31,136,144,36.69A15.86,15.86,0,0,0,132.69,32H40a8,8,0,0,0-8,8v92.69A15.86,15.86,0,0,0,36.69,144L136,243.31a16,16,0,0,0,22.63,0l84.68-84.68a16,16,0,0,0,0-22.63ZM84,96A12,12,0,1,1,96,84,12,12,0,0,1,84,96Z",
  "trophy": "M232,64H208V48a8,8,0,0,0-8-8H56a8,8,0,0,0-8,8V64H24A16,16,0,0,0,8,80V96a40,40,0,0,0,40,40h3.65A80.13,80.13,0,0,0,120,191.61V216H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16H136V191.58c31.94-3.23,58.44-25.64,68.08-55.58H208a40,40,0,0,0,40-40V80A16,16,0,0,0,232,64ZM48,120A24,24,0,0,1,24,96V80H48v32q0,4,.39,8ZM232,96a24,24,0,0,1-24,24h-.5a81.81,81.81,0,0,0,.5-8.9V80h24Z",
  "clipboard-text": "M200,32H163.74a47.92,47.92,0,0,0-71.48,0H56A16,16,0,0,0,40,48V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V48A16,16,0,0,0,200,32Zm-72,0a32,32,0,0,1,32,32H96A32,32,0,0,1,128,32Zm32,128H96a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Zm0-32H96a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Z",
  "calendar-blank": "M208,32H184V24a8,8,0,0,0-16,0v8H88V24a8,8,0,0,0-16,0v8H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32Zm0,48H48V48H72v8a8,8,0,0,0,16,0V48h80v8a8,8,0,0,0,16,0V48h24Z",
  "note": "M208,32H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H156.69A15.92,15.92,0,0,0,168,219.31L219.31,168A15.92,15.92,0,0,0,224,156.69V48A16,16,0,0,0,208,32ZM96,88h64a8,8,0,0,1,0,16H96a8,8,0,0,1,0-16Zm32,80H96a8,8,0,0,1,0-16h32a8,8,0,0,1,0,16ZM96,136a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Zm64,68.69V160h44.7Z",
  "notebook": "M208,32H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM80,208H48V48H80Zm96-56H112a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Zm0-32H112a8,8,0,0,1,0-16h64a8,8,0,0,1,0,16Z",
  "address-book": "M160,112a24,24,0,1,1-24-24A24,24,0,0,1,160,112Zm64-72V216a16,16,0,0,1-16,16H64a16,16,0,0,1-16-16V192H32a8,8,0,0,1,0-16H48V136H32a8,8,0,0,1,0-16H48V80H32a8,8,0,0,1,0-16H48V40A16,16,0,0,1,64,24H208A16,16,0,0,1,224,40ZM190.4,163.2A67.88,67.88,0,0,0,163,141.51a40,40,0,1,0-53.94,0A67.88,67.88,0,0,0,81.6,163.2a8,8,0,1,0,12.8,9.6,52,52,0,0,1,83.2,0,8,8,0,1,0,12.8-9.6Z",
  "calculator": "M200,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V40A16,16,0,0,0,200,24ZM88,200a12,12,0,1,1,12-12A12,12,0,0,1,88,200Zm0-40a12,12,0,1,1,12-12A12,12,0,0,1,88,160Zm40,40a12,12,0,1,1,12-12A12,12,0,0,1,128,200Zm0-40a12,12,0,1,1,12-12A12,12,0,0,1,128,160Zm40,40a12,12,0,1,1,12-12A12,12,0,0,1,168,200Zm0-40a12,12,0,1,1,12-12A12,12,0,0,1,168,160Zm16-56a8,8,0,0,1-8,8H80a8,8,0,0,1-8-8V64a8,8,0,0,1,8-8h96a8,8,0,0,1,8,8Z",
  "watch": "M175.3,63.53l-6.24-34.38A16,16,0,0,0,153.32,16H102.68A16,16,0,0,0,86.94,29.15L80.7,63.53a79.9,79.9,0,0,0,0,128.94l6.24,34.38A16,16,0,0,0,102.68,240h50.64a16,16,0,0,0,15.74-13.15l6.24-34.38a79.9,79.9,0,0,0,0-128.94ZM102.68,32h50.64l3.91,21.55a79.75,79.75,0,0,0-58.46,0Zm50.64,192H102.68l-3.91-21.55a79.75,79.75,0,0,0,58.46,0ZM168,136H128a8,8,0,0,1-8-8V88a8,8,0,0,1,16,0v32h32a8,8,0,0,1,0,16Z",
  "envelope-simple": "M224,48H32a8,8,0,0,0-8,8V192a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A8,8,0,0,0,224,48Zm-8,144H40V74.19l82.59,75.71a8,8,0,0,0,10.82,0L216,74.19V192Z",
  "cloud-sun": "M164,72a76.2,76.2,0,0,0-20.26,2.73,55.63,55.63,0,0,0-9.41-11.54l9.51-13.57a8,8,0,1,0-13.11-9.18L121.22,54A55.9,55.9,0,0,0,96,48c-.59,0-1.16,0-1.74,0L91.37,31.71a8,8,0,1,0-15.75,2.77L78.5,50.82A56.1,56.1,0,0,0,55.23,65.67L41.61,56.14a8,8,0,1,0-9.17,13.11L46,78.77A55.55,55.55,0,0,0,40,104c0,.57,0,1.15,0,1.72L23.71,108.6a8,8,0,0,0,1.38,15.88,8.24,8.24,0,0,0,1.39-.12l16.32-2.88a55.74,55.74,0,0,0,5.86,12.42A52,52,0,0,0,84,224h80a76,76,0,0,0,0-152ZM92.92,120.76a52.14,52.14,0,0,0-31,4.17,40,40,0,0,1,66.62-44.17A76.26,76.26,0,0,0,92.92,120.76Z",
  "quotes": "M116,72v88a48.05,48.05,0,0,1-48,48,8,8,0,0,1,0-16,32,32,0,0,0,32-32v-8H40a16,16,0,0,1-16-16V72A16,16,0,0,1,40,56h60A16,16,0,0,1,116,72ZM216,56H156a16,16,0,0,0-16,16v64a16,16,0,0,0,16,16h60v8a32,32,0,0,1-32,32,8,8,0,0,0,0,16,48.05,48.05,0,0,0,48-48V72A16,16,0,0,0,216,56Z",
  "car-simple": "M240,104H229.2L201.42,41.5A16,16,0,0,0,186.8,32H69.2a16,16,0,0,0-14.62,9.5L26.8,104H16a8,8,0,0,0,0,16h8v80a16,16,0,0,0,16,16H64a16,16,0,0,0,16-16v-8h96v8a16,16,0,0,0,16,16h24a16,16,0,0,0,16-16V120h8a8,8,0,0,0,0-16ZM44.31,104,69.2,48H186.8l24.89,56Z",
  "bell-ringing": "M224,71.1a8,8,0,0,1-10.78-3.42,94.13,94.13,0,0,0-33.46-36.91,8,8,0,1,1,8.54-13.54,111.46,111.46,0,0,1,39.12,43.09A8,8,0,0,1,224,71.1ZM35.71,72a8,8,0,0,0,7.1-4.32A94.13,94.13,0,0,1,76.27,30.77a8,8,0,1,0-8.54-13.54A111.46,111.46,0,0,0,28.61,60.32,8,8,0,0,0,35.71,72Zm186.1,103.94A16,16,0,0,1,208,200H167.2a40,40,0,0,1-78.4,0H48a16,16,0,0,1-13.79-24.06C43.22,160.39,48,138.28,48,112a80,80,0,0,1,160,0C208,138.27,212.78,160.38,221.81,175.94ZM150.62,200H105.38a24,24,0,0,0,45.24,0Z",
  "piggy-bank": "M226,88.08c-.4-1-.82-2-1.25-3a87.93,87.93,0,0,0-30.17-37H216a8,8,0,0,0,0-16H112a88.12,88.12,0,0,0-87.72,81A32,32,0,0,0,0,144a8,8,0,0,0,16,0,16,16,0,0,1,8.57-14.16A87.69,87.69,0,0,0,46,178.22l12.56,35.16A16,16,0,0,0,73.64,224H86.36a16,16,0,0,0,15.07-10.62l1.92-5.38h57.3l1.92,5.38A16,16,0,0,0,177.64,224h12.72a16,16,0,0,0,15.07-10.62L221.64,168H224a24,24,0,0,0,24-24V112A24,24,0,0,0,226,88.08ZM152,72H112a8,8,0,0,1,0-16h40a8,8,0,0,1,0,16Zm28,56a12,12,0,1,1,12-12A12,12,0,0,1,180,128Z",
  "target": "M221.87,83.16A104.1,104.1,0,1,1,195.67,49l22.67-22.68a8,8,0,0,1,11.32,11.32L167.6,99.71h0l-37.71,37.71-23.95,23.95a40,40,0,0,0,62-35.67,8,8,0,1,1,16-.9,56,56,0,0,1-95.5,42.79h0a56,56,0,0,1,73.13-84.43L184.3,60.39a87.88,87.88,0,1,0,23.13,29.67,8,8,0,0,1,14.44-6.9Z",
  "terminal-window": "M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40Zm-91,94.25-40,32a8,8,0,1,1-10-12.5L107.19,128,75,102.25a8,8,0,1,1,10-12.5l40,32a8,8,0,0,1,0,12.5ZM176,168H136a8,8,0,0,1,0-16h40a8,8,0,0,1,0,16Z",
  "hourglass-medium": "M200,75.64V40a16,16,0,0,0-16-16H72A16,16,0,0,0,56,40V76a16.07,16.07,0,0,0,6.4,12.8L114.67,128,62.4,167.2A16.07,16.07,0,0,0,56,180v36a16,16,0,0,0,16,16H184a16,16,0,0,0,16-16V180.36a16.09,16.09,0,0,0-6.35-12.77L141.27,128l52.38-39.59A16.09,16.09,0,0,0,200,75.64ZM184,180.36V216H72V180l48-36v24a8,8,0,0,0,16,0V144.08Zm0-104.72L178.23,80H77.33L72,76V40H184Z",
  "flag": "M232,56V176a8,8,0,0,1-2.76,6c-15.28,13.23-29.89,18-43.82,18-18.91,0-36.57-8.74-53-16.85C105.87,170,82.79,158.61,56,179.77V224a8,8,0,0,1-16,0V56a8,8,0,0,1,2.77-6h0c36-31.18,68.31-15.21,96.79-1.12C167,62.46,190.79,74.2,218.76,50A8,8,0,0,1,232,56Z",
  "percent": "M176,172a12,12,0,1,1-12-12A12,12,0,0,1,176,172ZM92,96A12,12,0,1,0,80,84,12,12,0,0,0,92,96ZM224,48V208a16,16,0,0,1-16,16H48a16,16,0,0,1-16-16V48A16,16,0,0,1,48,32H208A16,16,0,0,1,224,48ZM64,84A28,28,0,1,0,92,56,28,28,0,0,0,64,84Zm128,88a28,28,0,1,0-28,28A28,28,0,0,0,192,172ZM189.66,66.34a8,8,0,0,0-11.32,0l-112,112a8,8,0,0,0,11.32,11.32l112-112A8,8,0,0,0,189.66,66.34Z",
  "alarm": "M61.66,37.66l-32,32A8,8,0,0,1,18.34,58.34l32-32A8,8,0,0,1,61.66,37.66Zm176,20.68-32-32a8,8,0,0,0-11.32,11.32l32,32a8,8,0,0,0,11.32-11.32ZM224,136a96,96,0,1,1-96-96A96.11,96.11,0,0,1,224,136Zm-32,0a8,8,0,0,0-8-8H136V80a8,8,0,0,0-16,0v56a8,8,0,0,0,8,8h56A8,8,0,0,0,192,136Z",
  "timer": "M128,40a96,96,0,1,0,96,96A96.11,96.11,0,0,0,128,40Zm45.66,61.66-40,40a8,8,0,0,1-11.32-11.32l40-40a8,8,0,0,1,11.32,11.32ZM96,16a8,8,0,0,1,8-8h48a8,8,0,0,1,0,16H104A8,8,0,0,1,96,16Z",
  "list-checks": "M208,32H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM117.66,149.66l-32,32a8,8,0,0,1-11.32,0l-16-16a8,8,0,0,1,11.32-11.32L80,164.69l26.34-26.35a8,8,0,0,1,11.32,11.32Zm0-64-32,32a8,8,0,0,1-11.32,0l-16-16A8,8,0,0,1,69.66,90.34L80,100.69l26.34-26.35a8,8,0,0,1,11.32,11.32ZM192,168H144a8,8,0,0,1,0-16h48a8,8,0,0,1,0,16Zm0-64H144a8,8,0,0,1,0-16h48a8,8,0,0,1,0,16Z",
  "bookmark-simple": "M184,32H72A16,16,0,0,0,56,48V224a8,8,0,0,0,12.24,6.78L128,193.43l59.77,37.35A8,8,0,0,0,200,224V48A16,16,0,0,0,184,32Z",
  "globe-hemisphere-west": "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm88,104a87.62,87.62,0,0,1-6.4,32.94l-44.7-27.49a15.92,15.92,0,0,0-6.24-2.23l-22.82-3.08a16.11,16.11,0,0,0-16,7.86h-8.72l-3.8-7.86a15.91,15.91,0,0,0-11-8.67l-8-1.73L96.14,104h16.71a16.06,16.06,0,0,0,7.73-2l12.25-6.76a16.62,16.62,0,0,0,3-2.14l26.91-24.34A15.93,15.93,0,0,0,166,49.1l-.36-.65A88.11,88.11,0,0,1,216,128ZM40,128a87.53,87.53,0,0,1,8.54-37.8l11.34,30.27a16,16,0,0,0,11.62,10l21.43,4.61L96.74,143a16.09,16.09,0,0,0,14.4,9h1.48l-7.23,16.23a16,16,0,0,0,2.86,17.37l.14.14L128,205.94l-1.94,10A88.11,88.11,0,0,1,40,128Z",
  "ruler": "M235.32,96,96,235.31a16,16,0,0,1-22.63,0L20.68,182.63a16,16,0,0,1,0-22.63l29.17-29.17a4,4,0,0,1,5.66,0l34.83,34.83a8,8,0,0,0,11.71-.43,8.18,8.18,0,0,0-.6-11.09L66.82,119.51a4,4,0,0,1,0-5.65l15-15a4,4,0,0,1,5.66,0l34.83,34.83a8,8,0,0,0,11.71-.43,8.18,8.18,0,0,0-.6-11.09L98.83,87.51a4,4,0,0,1,0-5.65l15-15a4,4,0,0,1,5.65,0l34.83,34.83a8,8,0,0,0,11.72-.43,8.18,8.18,0,0,0-.61-11.09L130.83,55.51a4,4,0,0,1,0-5.65L160,20.69a16,16,0,0,1,22.63,0l52.69,52.68A16,16,0,0,1,235.32,96Z",
  "currency-circle-dollar": "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm12,152h-4v8a8,8,0,0,1-16,0v-8H104a8,8,0,0,1,0-16h36a12,12,0,0,0,0-24H116a28,28,0,0,1,0-56h4V72a8,8,0,0,1,16,0v8h16a8,8,0,0,1,0,16H116a12,12,0,0,0,0,24h24a28,28,0,0,1,0,56Z",
  "globe": "M128,24h0A104,104,0,1,0,232,128,104.12,104.12,0,0,0,128,24Zm78.36,64H170.71a135.28,135.28,0,0,0-22.3-45.6A88.29,88.29,0,0,1,206.37,88ZM216,128a87.61,87.61,0,0,1-3.33,24H174.16a157.44,157.44,0,0,0,0-48h38.51A87.61,87.61,0,0,1,216,128ZM128,43a115.27,115.27,0,0,1,26,45H102A115.11,115.11,0,0,1,128,43ZM102,168H154a115.11,115.11,0,0,1-26,45A115.27,115.27,0,0,1,102,168Zm-3.9-16a140.84,140.84,0,0,1,0-48h59.88a140.84,140.84,0,0,1,0,48Zm50.35,61.6a135.28,135.28,0,0,0,22.3-45.6h35.66A88.29,88.29,0,0,1,148.41,213.6Z",
  "club": "M240,144a56,56,0,0,1-84.81,48h-4.44l8.91,29.7A8,8,0,0,1,152,232H104a8,8,0,0,1-7.66-10.3l8.91-29.7h-4.44A56,56,0,1,1,72,88c.78,0,1.55,0,2.33,0a56,56,0,1,1,107.34,0c.77,0,1.55,0,2.33,0A56.06,56.06,0,0,1,240,144Z",
  "bomb": "M248,32h0a8,8,0,0,0-8,8,52.66,52.66,0,0,1-3.57,17.39C232.38,67.22,225.7,72,216,72c-11.06,0-18.85-9.76-29.49-24.65C176,32.66,164.12,16,144,16c-16.39,0-29,8.89-35.43,25a66.07,66.07,0,0,0-3.9,15H88A16,16,0,0,0,72,72v9.59A88,88,0,0,0,112,248h1.59A88,88,0,0,0,152,81.59V72a16,16,0,0,0-16-16H120.88a46.76,46.76,0,0,1,2.69-9.37C127.62,36.78,134.3,32,144,32c11.06,0,18.85,9.76,29.49,24.65C184,71.34,195.88,88,216,88c16.39,0,29-8.89,35.43-25A68.69,68.69,0,0,0,256,40,8,8,0,0,0,248,32ZM111.89,209.32A8,8,0,0,1,104,216a8.52,8.52,0,0,1-1.33-.11,57.5,57.5,0,0,1-46.57-46.57,8,8,0,1,1,15.78-2.64,41.29,41.29,0,0,0,33.43,33.43A8,8,0,0,1,111.89,209.32Z",
  "lightning": "M213.85,125.46l-112,120a8,8,0,0,1-13.69-7l14.66-73.33L45.19,143.49a8,8,0,0,1-3-13l112-120a8,8,0,0,1,13.69,7L153.18,90.9l57.63,21.61a8,8,0,0,1,3,12.95Z"
  };
/* the duotone cut of the same glyphs: [body, line] */
const DUO_GLYPH = {
  "squares-four": ["M112,56v48a8,8,0,0,1-8,8H56a8,8,0,0,1-8-8V56a8,8,0,0,1,8-8h48A8,8,0,0,1,112,56Zm88-8H152a8,8,0,0,0-8,8v48a8,8,0,0,0,8,8h48a8,8,0,0,0,8-8V56A8,8,0,0,0,200,48Zm-96,96H56a8,8,0,0,0-8,8v48a8,8,0,0,0,8,8h48a8,8,0,0,0,8-8V152A8,8,0,0,0,104,144Zm96,0H152a8,8,0,0,0-8,8v48a8,8,0,0,0,8,8h48a8,8,0,0,0,8-8V152A8,8,0,0,0,200,144Z", "M200,136H152a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V152A16,16,0,0,0,200,136Zm0,64H152V152h48v48ZM104,40H56A16,16,0,0,0,40,56v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V56A16,16,0,0,0,104,40Zm0,64H56V56h48v48Zm96-64H152a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V56A16,16,0,0,0,200,40Zm0,64H152V56h48v48Zm-96,32H56a16,16,0,0,0-16,16v48a16,16,0,0,0,16,16h48a16,16,0,0,0,16-16V152A16,16,0,0,0,104,136Zm0,64H56V152h48v48Z"],
  "users": ["M136,108A52,52,0,1,1,84,56,52,52,0,0,1,136,108Z", "M117.25,157.92a60,60,0,1,0-66.5,0A95.83,95.83,0,0,0,3.53,195.63a8,8,0,1,0,13.4,8.74,80,80,0,0,1,134.14,0,8,8,0,0,0,13.4-8.74A95.83,95.83,0,0,0,117.25,157.92ZM40,108a44,44,0,1,1,44,44A44.05,44.05,0,0,1,40,108Zm210.14,98.7a8,8,0,0,1-11.07-2.33A79.83,79.83,0,0,0,172,168a8,8,0,0,1,0-16,44,44,0,1,0-16.34-84.87,8,8,0,1,1-5.94-14.85,60,60,0,0,1,55.53,105.64,95.83,95.83,0,0,1,47.22,37.71A8,8,0,0,1,250.14,206.7Z"],
  "folder-simple": ["M224,88V200.89a7.11,7.11,0,0,1-7.11,7.11H40a8,8,0,0,1-8-8V64a8,8,0,0,1,8-8H93.33a8,8,0,0,1,4.8,1.6L128,80h88A8,8,0,0,1,224,88Z", "M216,72H130.67L102.93,51.2a16.12,16.12,0,0,0-9.6-3.2H40A16,16,0,0,0,24,64V200a16,16,0,0,0,16,16H216.89A15.13,15.13,0,0,0,232,200.89V88A16,16,0,0,0,216,72Zm0,128H40V64H93.33L123.2,86.4A8,8,0,0,0,128,88h88Z"],
  "clock": ["M224,128a96,96,0,1,1-96-96A96,96,0,0,1,224,128Z", "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm64-88a8,8,0,0,1-8,8H128a8,8,0,0,1-8-8V72a8,8,0,0,1,16,0v48h48A8,8,0,0,1,192,128Z"],
  "receipt": ["M224,56V208l-32-16-32,16-32-16L96,208,64,192,32,208V56a8,8,0,0,1,8-8H216A8,8,0,0,1,224,56Z", "M72,104a8,8,0,0,1,8-8h96a8,8,0,0,1,0,16H80A8,8,0,0,1,72,104Zm8,40h96a8,8,0,0,0,0-16H80a8,8,0,0,0,0,16ZM232,56V208a8,8,0,0,1-11.58,7.15L192,200.94l-28.42,14.21a8,8,0,0,1-7.16,0L128,200.94,99.58,215.15a8,8,0,0,1-7.16,0L64,200.94,35.58,215.15A8,8,0,0,1,24,208V56A16,16,0,0,1,40,40H216A16,16,0,0,1,232,56Zm-16,0H40V195.06l20.42-10.22a8,8,0,0,1,7.16,0L96,199.06l28.42-14.22a8,8,0,0,1,7.16,0L160,199.06l28.42-14.22a8,8,0,0,1,7.16,0L216,195.06Z"],
  "chart-bar": ["M208,40V208H152V40Z", "M224,200h-8V40a8,8,0,0,0-8-8H152a8,8,0,0,0-8,8V80H96a8,8,0,0,0-8,8v40H48a8,8,0,0,0-8,8v64H32a8,8,0,0,0,0,16H224a8,8,0,0,0,0-16ZM160,48h40V200H160ZM104,96h40V200H104ZM56,144H88v56H56Z"],
  "storefront": ["M224,96v16a32,32,0,0,1-64,0V96H96v16a32,32,0,0,1-64,0V96L46.34,45.8A8,8,0,0,1,54,40H202a8,8,0,0,1,7.69,5.8Z", "M231.69,93.81,217.35,43.6A16.07,16.07,0,0,0,202,32H54A16.07,16.07,0,0,0,38.65,43.6L24.31,93.81A7.94,7.94,0,0,0,24,96v16a40,40,0,0,0,16,32v72a8,8,0,0,0,8,8H208a8,8,0,0,0,8-8V144a40,40,0,0,0,16-32V96A7.94,7.94,0,0,0,231.69,93.81ZM54,48H202l11.42,40H42.61Zm98,56v8a24,24,0,0,1-48,0v-8ZM51.06,132.2A24,24,0,0,1,40,112v-8H88v8a24,24,0,0,1-35.12,21.26A7.88,7.88,0,0,0,51.06,132.2ZM200,208H56V151.2a40.57,40.57,0,0,0,8,.8,40,40,0,0,0,32-16,40,40,0,0,0,64,0,40,40,0,0,0,32,16,40.57,40.57,0,0,0,8-.8Zm16-96a24,24,0,0,1-11.07,20.2,8.08,8.08,0,0,0-1.8,1.05A24,24,0,0,1,168,112v-8h48Z"],
  "gear-six": ["M230.1,108.76,198.25,90.62c-.64-1.16-1.31-2.29-2-3.41l-.12-36A104.61,104.61,0,0,0,162,32L130,49.89c-1.34,0-2.69,0-4,0L94,32A104.58,104.58,0,0,0,59.89,51.25l-.16,36c-.7,1.12-1.37,2.26-2,3.41l-31.84,18.1a99.15,99.15,0,0,0,0,38.46l31.85,18.14c.64,1.16,1.31,2.29,2,3.41l.12,36A104.61,104.61,0,0,0,94,224l32-17.87c1.34,0,2.69,0,4,0L162,224a104.58,104.58,0,0,0,34.08-19.25l.16-36c.7-1.12,1.37-2.26,2-3.41l31.84-18.1A99.15,99.15,0,0,0,230.1,108.76ZM128,168a40,40,0,1,1,40-40A40,40,0,0,1,128,168Z", "M128,80a48,48,0,1,0,48,48A48.05,48.05,0,0,0,128,80Zm0,80a32,32,0,1,1,32-32A32,32,0,0,1,128,160Zm109.94-52.79a8,8,0,0,0-3.89-5.4l-29.83-17-.12-33.62a8,8,0,0,0-2.83-6.08,111.91,111.91,0,0,0-36.72-20.67,8,8,0,0,0-6.46.59L128,41.85,97.88,25a8,8,0,0,0-6.47-.6A111.92,111.92,0,0,0,54.73,45.15a8,8,0,0,0-2.83,6.07l-.15,33.65-29.83,17a8,8,0,0,0-3.89,5.4,106.47,106.47,0,0,0,0,41.56,8,8,0,0,0,3.89,5.4l29.83,17,.12,33.63a8,8,0,0,0,2.83,6.08,111.91,111.91,0,0,0,36.72,20.67,8,8,0,0,0,6.46-.59L128,214.15,158.12,231a7.91,7.91,0,0,0,3.9,1,8.09,8.09,0,0,0,2.57-.42,112.1,112.1,0,0,0,36.68-20.73,8,8,0,0,0,2.83-6.07l.15-33.65,29.83-17a8,8,0,0,0,3.89-5.4A106.47,106.47,0,0,0,237.94,107.21Zm-15,34.91-28.57,16.25a8,8,0,0,0-3,3c-.58,1-1.19,2.06-1.81,3.06a7.94,7.94,0,0,0-1.22,4.21l-.15,32.25a95.89,95.89,0,0,1-25.37,14.3L134,199.13a8,8,0,0,0-3.91-1h-.19c-1.21,0-2.43,0-3.64,0a8.1,8.1,0,0,0-4.1,1l-28.84,16.1A96,96,0,0,1,67.88,201l-.11-32.2a8,8,0,0,0-1.22-4.22c-.62-1-1.23-2-1.8-3.06a8.09,8.09,0,0,0-3-3.06l-28.6-16.29a90.49,90.49,0,0,1,0-28.26L61.67,97.63a8,8,0,0,0,3-3c.58-1,1.19-2.06,1.81-3.06a7.94,7.94,0,0,0,1.22-4.21l.15-32.25a95.89,95.89,0,0,1,25.37-14.3L122,56.87a8,8,0,0,0,4.1,1c1.21,0,2.43,0,3.64,0a8,8,0,0,0,4.1-1l28.84-16.1A96,96,0,0,1,188.12,55l.11,32.2a8,8,0,0,0,1.22,4.22c.62,1,1.23,2,1.8,3.06a8.09,8.09,0,0,0,3,3.06l28.6,16.29A90.49,90.49,0,0,1,222.9,142.12Z"],
  "paint-brush": ["M224,32c0,32.81-31.64,67.43-58.64,91.05A84.39,84.39,0,0,0,133,90.64C156.57,63.64,191.19,32,224,32Z", "M232,32a8,8,0,0,0-8-8c-44.08,0-89.31,49.71-114.43,82.63A60,60,0,0,0,32,164c0,30.88-19.54,44.73-20.47,45.37A8,8,0,0,0,16,224H92a60,60,0,0,0,57.37-77.57C182.3,121.31,232,76.08,232,32ZM92,208H34.63C41.38,198.41,48,183.92,48,164a44,44,0,1,1,44,44Zm32.42-94.45q5.14-6.66,10.09-12.55A76.23,76.23,0,0,1,155,121.49q-5.9,4.94-12.55,10.09A60.54,60.54,0,0,0,124.42,113.55Zm42.7-2.68a92.57,92.57,0,0,0-22-22c31.78-34.53,55.75-45,69.9-47.91C212.17,55.12,201.65,79.09,167.12,110.87Z"],
  "image": ["M224,56V178.06l-39.72-39.72a8,8,0,0,0-11.31,0L147.31,164,97.66,114.34a8,8,0,0,0-11.32,0L32,168.69V56a8,8,0,0,1,8-8H216A8,8,0,0,1,224,56Z", "M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40Zm0,16V158.75l-26.07-26.06a16,16,0,0,0-22.63,0l-20,20-44-44a16,16,0,0,0-22.62,0L40,149.37V56ZM40,172l52-52,80,80H40Zm176,28H194.63l-36-36,20-20L216,181.38V200ZM144,100a12,12,0,1,1,12,12A12,12,0,0,1,144,100Z"],
  "layout": ["M104,104V208H40a8,8,0,0,1-8-8V104Z", "M216,40H40A16,16,0,0,0,24,56V200a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40Zm0,16V96H40V56ZM40,112H96v88H40Zm176,88H112V112H216v88Z"],
  "dots-nine": ["M224,48V208a16,16,0,0,1-16,16H48a16,16,0,0,1-16-16V48A16,16,0,0,1,48,32H208A16,16,0,0,1,224,48Z", "M72,60A12,12,0,1,1,60,48,12,12,0,0,1,72,60Zm56-12a12,12,0,1,0,12,12A12,12,0,0,0,128,48Zm68,24a12,12,0,1,0-12-12A12,12,0,0,0,196,72ZM60,116a12,12,0,1,0,12,12A12,12,0,0,0,60,116Zm68,0a12,12,0,1,0,12,12A12,12,0,0,0,128,116Zm68,0a12,12,0,1,0,12,12A12,12,0,0,0,196,116ZM60,184a12,12,0,1,0,12,12A12,12,0,0,0,60,184Zm68,0a12,12,0,1,0,12,12A12,12,0,0,0,128,184Zm68,0a12,12,0,1,0,12,12A12,12,0,0,0,196,184Z"],
  "magnifying-glass": ["M192,112a80,80,0,1,1-80-80A80,80,0,0,1,192,112Z", "M229.66,218.34,179.6,168.28a88.21,88.21,0,1,0-11.32,11.31l50.06,50.07a8,8,0,0,0,11.32-11.32ZM40,112a72,72,0,1,1,72,72A72.08,72.08,0,0,1,40,112Z"],
  "browsers": ["M224,56V168a8,8,0,0,1-8,8H192V88a8,8,0,0,0-8-8H64V56a8,8,0,0,1,8-8H216A8,8,0,0,1,224,56Z", "M216,40H72A16,16,0,0,0,56,56V72H40A16,16,0,0,0,24,88V200a16,16,0,0,0,16,16H184a16,16,0,0,0,16-16V184h16a16,16,0,0,0,16-16V56A16,16,0,0,0,216,40ZM40,88H184v16H40ZM184,200H40V120H184v80Zm32-32H200V88a16,16,0,0,0-16-16H72V56H216Z"],
  "trash": ["M200,56V208a8,8,0,0,1-8,8H64a8,8,0,0,1-8-8V56Z", "M216,48H176V40a24,24,0,0,0-24-24H104A24,24,0,0,0,80,40v8H40a8,8,0,0,0,0,16h8V208a16,16,0,0,0,16,16H192a16,16,0,0,0,16-16V64h8a8,8,0,0,0,0-16ZM96,40a8,8,0,0,1,8-8h48a8,8,0,0,1,8,8v8H96Zm96,168H64V64H192ZM112,104v64a8,8,0,0,1-16,0V104a8,8,0,0,1,16,0Zm48,0v64a8,8,0,0,1-16,0V104a8,8,0,0,1,16,0Z"],
  "lifebuoy": ["M195.88,195.88l-39.6-39.6a40,40,0,0,0,0-56.56l39.6-39.6A96,96,0,0,1,195.88,195.88ZM60.12,60.12a96,96,0,0,0,0,135.76l39.6-39.6a40,40,0,0,1,0-56.56Z", "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm39.1,131.79a47.84,47.84,0,0,0,0-55.58l28.5-28.49a87.83,87.83,0,0,1,0,112.56ZM96,128a32,32,0,1,1,32,32A32,32,0,0,1,96,128Zm88.28-67.6L155.79,88.9a47.84,47.84,0,0,0-55.58,0L71.72,60.4a87.83,87.83,0,0,1,112.56,0ZM60.4,71.72l28.5,28.49a47.84,47.84,0,0,0,0,55.58L60.4,184.28a87.83,87.83,0,0,1,0-112.56ZM71.72,195.6l28.49-28.5a47.84,47.84,0,0,0,55.58,0l28.49,28.5a87.83,87.83,0,0,1-112.56,0Z"],
  "lock-simple": ["M216,96V208a8,8,0,0,1-8,8H48a8,8,0,0,1-8-8V96a8,8,0,0,1,8-8H208A8,8,0,0,1,216,96Z", "M208,80H176V56a48,48,0,0,0-96,0V80H48A16,16,0,0,0,32,96V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V96A16,16,0,0,0,208,80ZM96,56a32,32,0,0,1,64,0V80H96ZM208,208H48V96H208V208Z"],
  "file-text": ["M208,88H152V32Z", "M213.66,82.34l-56-56A8,8,0,0,0,152,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V88A8,8,0,0,0,213.66,82.34ZM160,51.31,188.69,80H160ZM200,216H56V40h88V88a8,8,0,0,0,8,8h48V216Zm-32-80a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,136Zm0,32a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,168Z"],
  "shield-check": ["M216,56v56c0,96-88,120-88,120S40,208,40,112V56a8,8,0,0,1,8-8H208A8,8,0,0,1,216,56Z", "M208,40H48A16,16,0,0,0,32,56v56c0,52.72,25.52,84.67,46.93,102.19,23.06,18.86,46,25.26,47,25.53a8,8,0,0,0,4.2,0c1-.27,23.91-6.67,47-25.53C198.48,196.67,224,164.72,224,112V56A16,16,0,0,0,208,40Zm0,72c0,37.07-13.66,67.16-40.6,89.42A129.3,129.3,0,0,1,128,223.62a128.25,128.25,0,0,1-38.92-21.81C61.82,179.51,48,149.3,48,112l0-56,160,0ZM82.34,141.66a8,8,0,0,1,11.32-11.32L112,148.69l50.34-50.35a8,8,0,0,1,11.32,11.32l-56,56a8,8,0,0,1-11.32,0Z"],
  "sign-in": ["M200,40V216H40a16,16,0,0,1-16-16V56A16,16,0,0,1,40,40Z", "M141.66,133.66l-40,40a8,8,0,0,1-11.32-11.32L116.69,136H24a8,8,0,0,1,0-16h92.69L90.34,93.66a8,8,0,0,1,11.32-11.32l40,40A8,8,0,0,1,141.66,133.66ZM200,32H136a8,8,0,0,0,0,16h56V208H136a8,8,0,0,0,0,16h64a8,8,0,0,0,8-8V40A8,8,0,0,0,200,32Z"],
  "coins": ["M240,132c0,19.88-35.82,36-80,36-19.6,0-37.56-3.17-51.47-8.44h0C146.76,156.85,176,142,176,124V96.72h0C212.52,100.06,240,114.58,240,132ZM176,84c0-19.88-35.82-36-80-36S16,64.12,16,84s35.82,36,80,36S176,103.88,176,84Z", "M184,89.57V84c0-25.08-37.83-44-88-44S8,58.92,8,84v40c0,20.89,26.25,37.49,64,42.46V172c0,25.08,37.83,44,88,44s88-18.92,88-44V132C248,111.3,222.58,94.68,184,89.57ZM232,132c0,13.22-30.79,28-72,28-3.73,0-7.43-.13-11.08-.37C170.49,151.77,184,139,184,124V105.74C213.87,110.19,232,122.27,232,132ZM72,150.25V126.46A183.74,183.74,0,0,0,96,128a183.74,183.74,0,0,0,24-1.54v23.79A163,163,0,0,1,96,152,163,163,0,0,1,72,150.25Zm96-40.32V124c0,8.39-12.41,17.4-32,22.87V123.5C148.91,120.37,159.84,115.71,168,109.93ZM96,56c41.21,0,72,14.78,72,28s-30.79,28-72,28S24,97.22,24,84,54.79,56,96,56ZM24,124V109.93c8.16,5.78,19.09,10.44,32,13.57v23.37C36.41,141.4,24,132.39,24,124Zm64,48v-4.17c2.63.1,5.29.17,8,.17,3.88,0,7.67-.13,11.39-.35A121.92,121.92,0,0,0,120,171.41v23.46C100.41,189.4,88,180.39,88,172Zm48,26.25V174.4a179.48,179.48,0,0,0,24,1.6,183.74,183.74,0,0,0,24-1.54v23.79a165.45,165.45,0,0,1-48,0Zm64-3.38V171.5c12.91-3.13,23.84-7.79,32-13.57V172C232,180.39,219.59,189.4,200,194.87Z"],
  "sparkle": ["M194.82,151.43l-55.09,20.3-20.3,55.09a7.92,7.92,0,0,1-14.86,0l-20.3-55.09-55.09-20.3a7.92,7.92,0,0,1,0-14.86l55.09-20.3,20.3-55.09a7.92,7.92,0,0,1,14.86,0l20.3,55.09,55.09,20.3A7.92,7.92,0,0,1,194.82,151.43Z", "M197.58,129.06,146,110l-19-51.62a15.92,15.92,0,0,0-29.88,0L78,110l-51.62,19a15.92,15.92,0,0,0,0,29.88L78,178l19,51.62a15.92,15.92,0,0,0,29.88,0L146,178l51.62-19a15.92,15.92,0,0,0,0-29.88ZM137,164.22a8,8,0,0,0-4.74,4.74L112,223.85,91.78,169A8,8,0,0,0,87,164.22L32.15,144,87,123.78A8,8,0,0,0,91.78,119L112,64.15,132.22,119a8,8,0,0,0,4.74,4.74L191.85,144ZM144,40a8,8,0,0,1,8-8h16V16a8,8,0,0,1,16,0V32h16a8,8,0,0,1,0,16H184V64a8,8,0,0,1-16,0V48H152A8,8,0,0,1,144,40ZM248,88a8,8,0,0,1-8,8h-8v8a8,8,0,0,1-16,0V96h-8a8,8,0,0,1,0-16h8V72a8,8,0,0,1,16,0v8h8A8,8,0,0,1,248,88Z"],
  "wallet": ["M224,80V192a8,8,0,0,1-8,8H56a16,16,0,0,1-16-16V56A16,16,0,0,0,56,72H216A8,8,0,0,1,224,80Z", "M216,64H56a8,8,0,0,1,0-16H192a8,8,0,0,0,0-16H56A24,24,0,0,0,32,56V184a24,24,0,0,0,24,24H216a16,16,0,0,0,16-16V80A16,16,0,0,0,216,64Zm0,128H56a8,8,0,0,1-8-8V78.63A23.84,23.84,0,0,0,56,80H216Zm-48-60a12,12,0,1,1,12,12A12,12,0,0,1,168,132Z"],
  "tag": ["M237.66,153,153,237.66a8,8,0,0,1-11.31,0L42.34,138.34A8,8,0,0,1,40,132.69V40h92.69a8,8,0,0,1,5.65,2.34l99.32,99.32A8,8,0,0,1,237.66,153Z", "M243.31,136,144,36.69A15.86,15.86,0,0,0,132.69,32H40a8,8,0,0,0-8,8v92.69A15.86,15.86,0,0,0,36.69,144L136,243.31a16,16,0,0,0,22.63,0l84.68-84.68a16,16,0,0,0,0-22.63Zm-96,96L48,132.69V48h84.69L232,147.31ZM96,84A12,12,0,1,1,84,72,12,12,0,0,1,96,84Z"],
  "trophy": ["M200,48v63.1c0,39.7-31.75,72.6-71.45,72.9A72,72,0,0,1,56,112V48Z", "M232,64H208V48a8,8,0,0,0-8-8H56a8,8,0,0,0-8,8V64H24A16,16,0,0,0,8,80V96a40,40,0,0,0,40,40h3.65A80.13,80.13,0,0,0,120,191.61V216H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16H136V191.58c31.94-3.23,58.44-25.64,68.08-55.58H208a40,40,0,0,0,40-40V80A16,16,0,0,0,232,64ZM48,120A24,24,0,0,1,24,96V80H48v32q0,4,.39,8Zm144-8.9c0,35.52-29,64.64-64,64.9a64,64,0,0,1-64-64V56H192ZM232,96a24,24,0,0,1-24,24h-.5a81.81,81.81,0,0,0,.5-8.9V80h24Z"],
  "clipboard-text": ["M208,48V216a8,8,0,0,1-8,8H56a8,8,0,0,1-8-8V48a8,8,0,0,1,8-8H96a39.83,39.83,0,0,0-8,24v8h80V64a39.83,39.83,0,0,0-8-24h40A8,8,0,0,1,208,48Z", "M168,152a8,8,0,0,1-8,8H96a8,8,0,0,1,0-16h64A8,8,0,0,1,168,152Zm-8-40H96a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16Zm56-64V216a16,16,0,0,1-16,16H56a16,16,0,0,1-16-16V48A16,16,0,0,1,56,32H92.26a47.92,47.92,0,0,1,71.48,0H200A16,16,0,0,1,216,48ZM96,64h64a32,32,0,0,0-64,0ZM200,48H173.25A47.93,47.93,0,0,1,176,64v8a8,8,0,0,1-8,8H88a8,8,0,0,1-8-8V64a47.93,47.93,0,0,1,2.75-16H56V216H200Z"],
  "calendar-blank": ["M216,48V88H40V48a8,8,0,0,1,8-8H208A8,8,0,0,1,216,48Z", "M208,32H184V24a8,8,0,0,0-16,0v8H88V24a8,8,0,0,0-16,0v8H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM72,48v8a8,8,0,0,0,16,0V48h80v8a8,8,0,0,0,16,0V48h24V80H48V48ZM208,208H48V96H208V208Z"],
  "note": ["M216,160l-56,56V160Z", "M88,96a8,8,0,0,1,8-8h64a8,8,0,0,1,0,16H96A8,8,0,0,1,88,96Zm8,40h64a8,8,0,0,0,0-16H96a8,8,0,0,0,0,16Zm32,16H96a8,8,0,0,0,0,16h32a8,8,0,0,0,0-16ZM224,48V156.69A15.86,15.86,0,0,1,219.31,168L168,219.31A15.86,15.86,0,0,1,156.69,224H48a16,16,0,0,1-16-16V48A16,16,0,0,1,48,32H208A16,16,0,0,1,224,48ZM48,208H152V160a8,8,0,0,1,8-8h48V48H48Zm120-40v28.7L196.69,168Z"],
  "notebook": ["M80,40V216H48a8,8,0,0,1-8-8V48a8,8,0,0,1,8-8Z", "M184,112a8,8,0,0,1-8,8H112a8,8,0,0,1,0-16h64A8,8,0,0,1,184,112Zm-8,24H112a8,8,0,0,0,0,16h64a8,8,0,0,0,0-16Zm48-88V208a16,16,0,0,1-16,16H48a16,16,0,0,1-16-16V48A16,16,0,0,1,48,32H208A16,16,0,0,1,224,48ZM48,208H72V48H48Zm160,0V48H88V208H208Z"],
  "address-book": ["M208,32H64a8,8,0,0,0-8,8V216a8,8,0,0,0,8,8H208a8,8,0,0,0,8-8V40A8,8,0,0,0,208,32ZM136,144a32,32,0,1,1,32-32A32,32,0,0,1,136,144Z", "M83.19,174.4a8,8,0,0,0,11.21-1.6,52,52,0,0,1,83.2,0,8,8,0,1,0,12.8-9.6A67.88,67.88,0,0,0,163,141.51a40,40,0,1,0-53.94,0A67.88,67.88,0,0,0,81.6,163.2,8,8,0,0,0,83.19,174.4ZM112,112a24,24,0,1,1,24,24A24,24,0,0,1,112,112Zm96-88H64A16,16,0,0,0,48,40V64H32a8,8,0,0,0,0,16H48v40H32a8,8,0,0,0,0,16H48v40H32a8,8,0,0,0,0,16H48v24a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V40A16,16,0,0,0,208,24Zm0,192H64V40H208Z"],
  "calculator": ["M176,64v48H80V64Z", "M80,120h96a8,8,0,0,0,8-8V64a8,8,0,0,0-8-8H80a8,8,0,0,0-8,8v48A8,8,0,0,0,80,120Zm8-48h80v32H88ZM200,24H56A16,16,0,0,0,40,40V216a16,16,0,0,0,16,16H200a16,16,0,0,0,16-16V40A16,16,0,0,0,200,24Zm0,192H56V40H200ZM100,148a12,12,0,1,1-12-12A12,12,0,0,1,100,148Zm40,0a12,12,0,1,1-12-12A12,12,0,0,1,140,148Zm40,0a12,12,0,1,1-12-12A12,12,0,0,1,180,148Zm-80,40a12,12,0,1,1-12-12A12,12,0,0,1,100,188Zm40,0a12,12,0,1,1-12-12A12,12,0,0,1,140,188Zm40,0a12,12,0,1,1-12-12A12,12,0,0,1,180,188Z"],
  "watch": ["M200,128a72,72,0,1,1-72-72A72,72,0,0,1,200,128Z", "M208,128a79.94,79.94,0,0,0-32.7-64.47l-6.24-34.38A16,16,0,0,0,153.32,16H102.68A16,16,0,0,0,86.94,29.15L80.7,63.53a79.9,79.9,0,0,0,0,128.94l6.24,34.38A16,16,0,0,0,102.68,240h50.64a16,16,0,0,0,15.74-13.15l6.24-34.38A79.94,79.94,0,0,0,208,128ZM102.68,32h50.64l3.91,21.55a79.75,79.75,0,0,0-58.46,0ZM64,128a64,64,0,1,1,64,64A64.07,64.07,0,0,1,64,128Zm89.32,96H102.68l-3.91-21.55a79.75,79.75,0,0,0,58.46,0ZM120,128V88a8,8,0,0,1,16,0v32h32a8,8,0,0,1,0,16H128A8,8,0,0,1,120,128Z"],
  "envelope-simple": ["M224,56l-96,88L32,56Z", "M224,48H32a8,8,0,0,0-8,8V192a16,16,0,0,0,16,16H216a16,16,0,0,0,16-16V56A8,8,0,0,0,224,48ZM203.43,64,128,133.15,52.57,64ZM216,192H40V74.19l82.59,75.71a8,8,0,0,0,10.82,0L216,74.19V192Z"],
  "cloud-sun": ["M139.84,84.41v0a68.22,68.22,0,0,0-41.65,46v-.11a44.08,44.08,0,0,0-38.54,5h0a48,48,0,1,1,80.19-50.94Z", "M164,72a76.2,76.2,0,0,0-20.26,2.73,55.63,55.63,0,0,0-9.41-11.54l9.51-13.57a8,8,0,1,0-13.11-9.18L121.22,54A55.9,55.9,0,0,0,96,48c-.58,0-1.16,0-1.74,0L91.37,31.71a8,8,0,1,0-15.75,2.77L78.5,50.82A56.1,56.1,0,0,0,55.23,65.67L41.61,56.14a8,8,0,1,0-9.17,13.11L46,78.77A55.55,55.55,0,0,0,40,104c0,.57,0,1.15,0,1.72L23.71,108.6a8,8,0,0,0,1.38,15.88,8.24,8.24,0,0,0,1.39-.12l16.32-2.88a55.74,55.74,0,0,0,5.86,12.42A52,52,0,0,0,84,224h80a76,76,0,0,0,0-152ZM56,104a40,40,0,0,1,72.54-23.24,76.26,76.26,0,0,0-35.62,40,52.14,52.14,0,0,0-31,4.17A40,40,0,0,1,56,104ZM164,208H84a36,36,0,1,1,4.78-71.69c-.37,2.37-.63,4.79-.77,7.23a8,8,0,0,0,16,.92,58.91,58.91,0,0,1,1.88-11.81c0-.16.09-.32.12-.48A60.06,60.06,0,1,1,164,208Z"],
  "quotes": ["M108,72v72H40a8,8,0,0,1-8-8V72a8,8,0,0,1,8-8h60A8,8,0,0,1,108,72Zm108-8H156a8,8,0,0,0-8,8v64a8,8,0,0,0,8,8h68V72A8,8,0,0,0,216,64Z", "M100,56H40A16,16,0,0,0,24,72v64a16,16,0,0,0,16,16h60v8a32,32,0,0,1-32,32,8,8,0,0,0,0,16,48.05,48.05,0,0,0,48-48V72A16,16,0,0,0,100,56Zm0,80H40V72h60ZM216,56H156a16,16,0,0,0-16,16v64a16,16,0,0,0,16,16h60v8a32,32,0,0,1-32,32,8,8,0,0,0,0,16,48.05,48.05,0,0,0,48-48V72A16,16,0,0,0,216,56Zm0,80H156V72h60Z"],
  "car-simple": ["M224,112H32L61.89,44.75A8,8,0,0,1,69.2,40H186.8a8,8,0,0,1,7.31,4.75Z", "M240,104H229.2L201.42,41.5A16,16,0,0,0,186.8,32H69.2a16,16,0,0,0-14.62,9.5L26.8,104H16a8,8,0,0,0,0,16h8v80a16,16,0,0,0,16,16H64a16,16,0,0,0,16-16V184h96v16a16,16,0,0,0,16,16h24a16,16,0,0,0,16-16V120h8a8,8,0,0,0,0-16ZM69.2,48H186.8l24.89,56H44.31ZM216,200H192V176a8,8,0,0,0-8-8H72a8,8,0,0,0-8,8v24H40V120H216Z"],
  "bell-ringing": ["M208,192H48a8,8,0,0,1-6.88-12C47.71,168.6,56,147.81,56,112a72,72,0,0,1,144,0c0,35.82,8.3,56.6,14.9,68A8,8,0,0,1,208,192Z", "M224,71.1a8,8,0,0,1-10.78-3.42,94.13,94.13,0,0,0-33.46-36.91,8,8,0,1,1,8.54-13.54,111.46,111.46,0,0,1,39.12,43.09A8,8,0,0,1,224,71.1ZM35.71,72a8,8,0,0,0,7.1-4.32A94.13,94.13,0,0,1,76.27,30.77a8,8,0,1,0-8.54-13.54A111.46,111.46,0,0,0,28.61,60.32,8,8,0,0,0,35.71,72Zm186.1,103.94A16,16,0,0,1,208,200H167.2a40,40,0,0,1-78.4,0H48a16,16,0,0,1-13.79-24.06C43.22,160.39,48,138.28,48,112a80,80,0,0,1,160,0C208,138.27,212.78,160.38,221.81,175.94ZM150.62,200H105.38a24,24,0,0,0,45.24,0ZM208,184c-10.64-18.27-16-42.49-16-72a64,64,0,0,0-128,0c0,29.52-5.38,53.74-16,72Z"],
  "piggy-bank": ["M240,112v32a16,16,0,0,1-16,16h-8l-18.1,50.69a8,8,0,0,1-7.54,5.31H177.64a8,8,0,0,1-7.54-5.31L166.29,200H97.71L93.9,210.69A8,8,0,0,1,86.36,216H73.64a8,8,0,0,1-7.54-5.31L53,174a79.7,79.7,0,0,1-21-54h0a80,80,0,0,1,80-80h32a80,80,0,0,1,73.44,48.22,82.22,82.22,0,0,1,2.9,7.78H224A16,16,0,0,1,240,112Z", "M192,116a12,12,0,1,1-12-12A12,12,0,0,1,192,116ZM152,64H112a8,8,0,0,0,0,16h40a8,8,0,0,0,0-16Zm96,48v32a24,24,0,0,1-24,24h-2.36l-16.21,45.38A16,16,0,0,1,190.36,224H177.64a16,16,0,0,1-15.07-10.62L160.65,208h-57.3l-1.92,5.38A16,16,0,0,1,86.36,224H73.64a16,16,0,0,1-15.07-10.62L46,178.22a87.69,87.69,0,0,1-21.44-48.38A16,16,0,0,0,16,144a8,8,0,0,1-16,0,32,32,0,0,1,24.28-31A88.12,88.12,0,0,1,112,32H216a8,8,0,0,1,0,16H194.61a87.93,87.93,0,0,1,30.17,37c.43,1,.85,2,1.25,3A24,24,0,0,1,248,112Zm-16,0a8,8,0,0,0-8-8h-3.66a8,8,0,0,1-7.64-5.6A71.9,71.9,0,0,0,144,48H112A72,72,0,0,0,58.91,168.64a8,8,0,0,1,1.64,2.71L73.64,208H86.36l3.82-10.69A8,8,0,0,1,97.71,192h68.58a8,8,0,0,1,7.53,5.31L177.64,208h12.72l18.11-50.69A8,8,0,0,1,216,152h8a8,8,0,0,0,8-8Z"],
  "target": ["M176,128a48,48,0,1,1-48-48A48,48,0,0,1,176,128Z", "M221.87,83.16A104.1,104.1,0,1,1,195.67,49l22.67-22.68a8,8,0,0,1,11.32,11.32l-96,96a8,8,0,0,1-11.32-11.32l27.72-27.72a40,40,0,1,0,17.87,31.09,8,8,0,1,1,16-.9,56,56,0,1,1-22.38-41.65L184.3,60.39a87.88,87.88,0,1,0,23.13,29.67,8,8,0,0,1,14.44-6.9Z"],
  "terminal-window": ["M224,56V200a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V56a8,8,0,0,1,8-8H216A8,8,0,0,1,224,56Z", "M128,128a8,8,0,0,1-3,6.25l-40,32a8,8,0,1,1-10-12.5L107.19,128,75,102.25a8,8,0,1,1,10-12.5l40,32A8,8,0,0,1,128,128Zm48,24H136a8,8,0,0,0,0,16h40a8,8,0,0,0,0-16Zm56-96V200a16,16,0,0,1-16,16H40a16,16,0,0,1-16-16V56A16,16,0,0,1,40,40H216A16,16,0,0,1,232,56ZM216,200V56H40V200H216Z"],
  "hourglass-medium": ["M180.92,88,128,128,74.67,88Z", "M200,75.64V40a16,16,0,0,0-16-16H72A16,16,0,0,0,56,40V76a16.07,16.07,0,0,0,6.4,12.8L114.67,128,62.4,167.2A16.07,16.07,0,0,0,56,180v36a16,16,0,0,0,16,16H184a16,16,0,0,0,16-16V180.36a16.09,16.09,0,0,0-6.35-12.77L141.27,128l52.38-39.59A16.09,16.09,0,0,0,200,75.64ZM72,40H184V75.64L178.23,80H77.33L72,76Zm56,78L98.67,96h58.4Zm56,98H72V180l48-36v24a8,8,0,0,0,16,0V144.08l48,36.28Z"],
  "flag": ["M224,56V176c-64,55.43-112-55.43-176,0V56C112,.57,160,111.43,224,56Z", "M42.76,50A8,8,0,0,0,40,56V224a8,8,0,0,0,16,0V179.77c26.79-21.16,49.87-9.75,76.45,3.41,16.4,8.11,34.06,16.85,53,16.85,13.93,0,28.54-4.75,43.82-18a8,8,0,0,0,2.76-6V56A8,8,0,0,0,218.76,50c-28,24.23-51.72,12.49-79.21-1.12C111.07,34.76,78.78,18.79,42.76,50ZM216,172.25c-26.79,21.16-49.87,9.74-76.45-3.41-25-12.35-52.81-26.13-83.55-8.4V59.79c26.79-21.16,49.87-9.75,76.45,3.4,25,12.35,52.82,26.13,83.55,8.4Z"],
  "percent": ["M95.8,56.2a28,28,0,1,1-39.6,0A28,28,0,0,1,95.8,56.2Zm104,104a28,28,0,1,0,0,39.6A28,28,0,0,0,199.8,160.2Z", "M205.66,61.64l-144,144a8,8,0,0,1-11.32-11.32l144-144a8,8,0,0,1,11.32,11.31ZM50.54,101.44a36,36,0,0,1,50.92-50.91h0a36,36,0,0,1-50.92,50.91ZM56,76A20,20,0,1,0,90.14,61.84h0A20,20,0,0,0,56,76ZM216,180a36,36,0,1,1-10.54-25.46h0A35.76,35.76,0,0,1,216,180Zm-16,0a20,20,0,1,0-5.86,14.14A19.87,19.87,0,0,0,200,180Z"],
  "alarm": ["M216,136a88,88,0,1,1-88-88A88,88,0,0,1,216,136Z", "M128,40a96,96,0,1,0,96,96A96.11,96.11,0,0,0,128,40Zm0,176a80,80,0,1,1,80-80A80.09,80.09,0,0,1,128,216ZM61.66,37.66l-32,32A8,8,0,0,1,18.34,58.34l32-32A8,8,0,0,1,61.66,37.66Zm176,32a8,8,0,0,1-11.32,0l-32-32a8,8,0,0,1,11.32-11.32l32,32A8,8,0,0,1,237.66,69.66ZM184,128a8,8,0,0,1,0,16H128a8,8,0,0,1-8-8V80a8,8,0,0,1,16,0v48Z"],
  "timer": ["M216,136a88,88,0,1,1-88-88A88,88,0,0,1,216,136Z", "M128,40a96,96,0,1,0,96,96A96.11,96.11,0,0,0,128,40Zm0,176a80,80,0,1,1,80-80A80.09,80.09,0,0,1,128,216ZM173.66,90.34a8,8,0,0,1,0,11.32l-40,40a8,8,0,0,1-11.32-11.32l40-40A8,8,0,0,1,173.66,90.34ZM96,16a8,8,0,0,1,8-8h48a8,8,0,0,1,0,16H104A8,8,0,0,1,96,16Z"],
  "list-checks": ["M216,64V192H128V64Z", "M224,128a8,8,0,0,1-8,8H128a8,8,0,0,1,0-16h88A8,8,0,0,1,224,128ZM128,72h88a8,8,0,0,0,0-16H128a8,8,0,0,0,0,16Zm88,112H128a8,8,0,0,0,0,16h88a8,8,0,0,0,0-16ZM82.34,42.34,56,68.69,45.66,58.34A8,8,0,0,0,34.34,69.66l16,16a8,8,0,0,0,11.32,0l32-32A8,8,0,0,0,82.34,42.34Zm0,64L56,132.69,45.66,122.34a8,8,0,0,0-11.32,11.32l16,16a8,8,0,0,0,11.32,0l32-32a8,8,0,0,0-11.32-11.32Zm0,64L56,196.69,45.66,186.34a8,8,0,0,0-11.32,11.32l16,16a8,8,0,0,0,11.32,0l32-32a8,8,0,0,0-11.32-11.32Z"],
  "bookmark-simple": ["M192,48V224l-64-40L64,224V48a8,8,0,0,1,8-8H184A8,8,0,0,1,192,48Z", "M184,32H72A16,16,0,0,0,56,48V224a8,8,0,0,0,12.24,6.78L128,193.43l59.77,37.35A8,8,0,0,0,200,224V48A16,16,0,0,0,184,32Zm0,177.57-51.77-32.35a8,8,0,0,0-8.48,0L72,209.57V48H184Z"],
  "globe-hemisphere-west": ["M213.09,172.48a96,96,0,0,1-80.41,51.41l3.17-16.44a8,8,0,0,0-2-6.95l-19.74-20.33a8,8,0,0,1-1.44-8.69l13.7-30.74a8,8,0,0,1,8.38-4.67l22.82,3.08a8.11,8.11,0,0,1,3.12,1.11ZM116.71,95,129,88.24a7.46,7.46,0,0,0,1.5-1.07l26.91-24.33A8,8,0,0,0,159,53l-10.5-18.81A96.62,96.62,0,0,0,128,32,95.61,95.61,0,0,0,67.78,53.23L56,81.08A8,8,0,0,0,55.88,87l11.5,30.67a8,8,0,0,0,5.81,5l2.69.58L89.2,100a8,8,0,0,1,6.94-4h16.71A7.9,7.9,0,0,0,116.71,95Z", "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm88,104a87.62,87.62,0,0,1-6.4,32.94l-44.7-27.49a15.92,15.92,0,0,0-6.24-2.23l-22.82-3.08a16.11,16.11,0,0,0-16,7.86h-8.72l-3.8-7.86a15.91,15.91,0,0,0-11-8.67l-8-1.73L96.14,104h16.71a16.06,16.06,0,0,0,7.73-2l12.25-6.76a16.62,16.62,0,0,0,3-2.14l26.91-24.34A15.93,15.93,0,0,0,166,49.1l-.36-.65A88.11,88.11,0,0,1,216,128ZM143.31,41.34,152,56.9,125.09,81.24,112.85,88H96.14a16,16,0,0,0-13.88,8l-8.73,15.23L63.38,84.19,74.32,58.32a87.87,87.87,0,0,1,69-17ZM40,128a87.53,87.53,0,0,1,8.54-37.8l11.34,30.27a16,16,0,0,0,11.62,10l21.43,4.61L96.74,143a16.09,16.09,0,0,0,14.4,9h1.48l-7.23,16.23a16,16,0,0,0,2.86,17.37l.14.14L128,205.94l-1.94,10A88.11,88.11,0,0,1,40,128Zm102.58,86.78,1.13-5.81a16.09,16.09,0,0,0-4-13.9,1.85,1.85,0,0,1-.14-.14L120,174.74,133.7,144l22.82,3.08,45.72,28.12A88.18,88.18,0,0,1,142.58,214.78Z"],
  "ruler": ["M229.66,90.34,90.34,229.66a8,8,0,0,1-11.31,0L26.34,177a8,8,0,0,1,0-11.31L165.66,26.34a8,8,0,0,1,11.31,0L229.66,79A8,8,0,0,1,229.66,90.34Z", "M235.32,73.37,182.63,20.69a16,16,0,0,0-22.63,0L20.68,160a16,16,0,0,0,0,22.63l52.69,52.68a16,16,0,0,0,22.63,0L235.32,96A16,16,0,0,0,235.32,73.37ZM84.68,224,32,171.31l32-32,26.34,26.35a8,8,0,0,0,11.32-11.32L75.31,128,96,107.31l26.34,26.35a8,8,0,0,0,11.32-11.32L107.31,96,128,75.31l26.34,26.35a8,8,0,0,0,11.32-11.32L139.31,64l32-32L224,84.69Z"],
  "currency-circle-dollar": ["M224,128a96,96,0,1,1-96-96A96,96,0,0,1,224,128Z", "M128,24A104,104,0,1,0,232,128,104.11,104.11,0,0,0,128,24Zm0,192a88,88,0,1,1,88-88A88.1,88.1,0,0,1,128,216Zm40-68a28,28,0,0,1-28,28h-4v8a8,8,0,0,1-16,0v-8H104a8,8,0,0,1,0-16h36a12,12,0,0,0,0-24H116a28,28,0,0,1,0-56h4V72a8,8,0,0,1,16,0v8h16a8,8,0,0,1,0,16H116a12,12,0,0,0,0,24h24A28,28,0,0,1,168,148Z"],
  "globe": ["M224,128a96,96,0,1,1-96-96A96,96,0,0,1,224,128Z", "M128,24h0A104,104,0,1,0,232,128,104.12,104.12,0,0,0,128,24Zm88,104a87.61,87.61,0,0,1-3.33,24H174.16a157.44,157.44,0,0,0,0-48h38.51A87.61,87.61,0,0,1,216,128ZM102,168H154a115.11,115.11,0,0,1-26,45A115.27,115.27,0,0,1,102,168Zm-3.9-16a140.84,140.84,0,0,1,0-48h59.88a140.84,140.84,0,0,1,0,48ZM40,128a87.61,87.61,0,0,1,3.33-24H81.84a157.44,157.44,0,0,0,0,48H43.33A87.61,87.61,0,0,1,40,128ZM154,88H102a115.11,115.11,0,0,1,26-45A115.27,115.27,0,0,1,154,88Zm52.33,0H170.71a135.28,135.28,0,0,0-22.3-45.6A88.29,88.29,0,0,1,206.37,88ZM107.59,42.4A135.28,135.28,0,0,0,85.29,88H49.63A88.29,88.29,0,0,1,107.59,42.4ZM49.63,168H85.29a135.28,135.28,0,0,0,22.3,45.6A88.29,88.29,0,0,1,49.63,168Zm98.78,45.6a135.28,135.28,0,0,0,22.3-45.6h35.66A88.29,88.29,0,0,1,148.41,213.6Z"],
  "club": ["M232,144a48,48,0,0,1-88.07,26.44L160,224H96l16.07-53.56a48,48,0,1,1-23.9-71.65,48,48,0,1,1,79.66,0A48,48,0,0,1,232,144Z", "M184,88c-.78,0-1.56,0-2.33,0a56,56,0,1,0-107.34,0c-.78,0-1.55,0-2.33,0A56,56,0,1,0,96.54,194.35l-8.2,27.35A8,8,0,0,0,96,232h64a8,8,0,0,0,7.66-10.3l-8.2-27.35A56,56,0,1,0,184,88Zm0,96a40,40,0,0,1-33.4-18,8,8,0,0,0-14.33,6.71l13,43.26h-42.5l13-43.26A8,8,0,0,0,105.4,166a40,40,0,1,1-19.93-59.71,8,8,0,0,0,9.33-12,40,40,0,1,1,66.4,0,8,8,0,0,0,9.33,12A40,40,0,1,1,184,184Z"],
  "bomb": ["M192,160A80,80,0,1,1,80,86.66V72a8,8,0,0,1,8-8h48a8,8,0,0,1,8,8V86.66A80,80,0,0,1,192,160Z", "M248,32h0a8,8,0,0,0-8,8,52.66,52.66,0,0,1-3.57,17.39C232.38,67.22,225.7,72,216,72c-11.06,0-18.85-9.76-29.49-24.65C176,32.66,164.12,16,144,16c-16.39,0-29,8.89-35.43,25a66.07,66.07,0,0,0-3.9,15H88A16,16,0,0,0,72,72v9.59A88,88,0,0,0,112,248h1.59A88,88,0,0,0,152,81.59V72a16,16,0,0,0-16-16H120.88a46.76,46.76,0,0,1,2.69-9.37C127.62,36.78,134.3,32,144,32c11.06,0,18.85,9.76,29.49,24.65C184,71.34,195.88,88,216,88c16.39,0,29-8.89,35.43-25A68.69,68.69,0,0,0,256,40,8,8,0,0,0,248,32ZM140.8,94a72,72,0,1,1-57.6,0A8,8,0,0,0,88,86.66V72h48V86.66A8,8,0,0,0,140.8,94ZM111.89,209.32A8,8,0,0,1,104,216a8.52,8.52,0,0,1-1.33-.11,57.5,57.5,0,0,1-46.57-46.57,8,8,0,1,1,15.78-2.64,41.29,41.29,0,0,0,33.43,33.43A8,8,0,0,1,111.89,209.32Z"],
  "lightning": ["M96,240l16-80L48,136,160,16,144,96l64,24Z", "M215.79,118.17a8,8,0,0,0-5-5.66L153.18,90.9l14.66-73.33a8,8,0,0,0-13.69-7l-112,120a8,8,0,0,0,3,13l57.63,21.61L88.16,238.43a8,8,0,0,0,13.69,7l112-120A8,8,0,0,0,215.79,118.17ZM109.37,214l10.47-52.38a8,8,0,0,0-5-9.06L62,132.71l84.62-90.66L136.16,94.43a8,8,0,0,0,5,9.06l52.8,19.8Z"],
};

function flatOf(app) {
  const k = String(app || '').replace(/^addon:/, '');
  return FLAT[k] || FLAT[FLAT_ALIAS[k]] || null;
}

function AppIcon({ app, size, style, bare, lift, ground: groundProp, icon, tint }) {

  const key = ART[app] ? app : (ART['addon:' + app] ? 'addon:' + app : app);
  const Art = ART[key];
  const uid = React.useMemo(() => 'ic' + (seq += 1), []);
  /* After the one hook, so every AppIcon calls it whichever path it takes. */
  const flat = flatOf(app);
  if (flat) {
    const sf = size || 40;
    const design = flat[0];
    const tile = FC[flat[1]];
    const line = FC[flat[2]];
    const body = flat[3] ? FC[flat[3]] : line;
    /* pale tiles need an edge to hold their shape on a white card */
    const light = design === 'soft' || flat[1] === 'grey' || flat[1] === 'sky' || flat[1] === 'cream';
    /* bare (no tile): the glyph alone, in whichever colour reads on white */
    const bareInk = light || flat[2] === 'white' ? (flat[2] === 'white' ? tile : line) : line;
    const at = bare ? 'translate(6 6) scale(0.203125)' : 'translate(15 15) scale(0.1328125)';
    const duo = DUO_GLYPH[flat[4]];
    return (
      <svg
        width={sf}
        height={sf}
        viewBox="0 0 64 64"
        role="img"
        aria-hidden="true"
        style={Object.assign(
          { display: 'block', flex: '0 0 auto' },
          lift ? { filter: 'drop-shadow(0 ' + Math.max(1, Math.round(sf * 0.04)) + 'px ' + Math.max(2, Math.round(sf * 0.07)) + 'px rgb(0 0 0 / .12))' } : null,
          style
        )}
      >
        {bare ? null : <path d={SQUIRCLE} fill={tile} />}
        {!bare && light ? <path d={SQUIRCLE} fill="none" stroke="#000000" strokeOpacity=".07" strokeWidth="1" /> : null}
        {design === 'solid' || !duo ? (
          <path d={FLAT_GLYPH[flat[4]]} fill={bare ? bareInk : line} transform={at} />
        ) : (
          <g transform={at}>
            <path d={duo[0]} fill={bare ? bareInk : body} fillOpacity={bare ? 0.3 : 1} />
            <path d={duo[1]} fill={bare ? bareInk : line} />
          </g>
        )}
      </svg>
    );
  }
  const file = SUPPLIED[app] || SUPPLIED[key];
  if (file) {
    const s0 = size || 40;
    return (
      <span
        role="img"
        aria-hidden="true"
        style={Object.assign(
          {
            display: 'block', flex: '0 0 auto', width: s0, height: s0,
            backgroundImage: 'url("app/icons/' + file + '.webp?v=' + ART_V + '")',
            /* contained, not clipped: the file has its own transparent
               corners, and clipping would cut off art past the tile's edge */
            backgroundSize: 'contain', backgroundPosition: 'center', backgroundRepeat: 'no-repeat',
          },
          lift ? { filter: 'drop-shadow(0 ' + Math.max(1, Math.round(s0 * 0.045)) + 'px ' + Math.max(2, Math.round(s0 * 0.075)) + 'px rgb(var(--shadow-ink) / .085))' } : null,
          style
        )}
      />
    );
  }
  /* An app published from the store's own form has no drawn artwork, so its
     tile is its category glyph on its own stationery — the same object the
     rest of the catalog is, one step plainer. */
  if (!Art) {
    if (!icon) return null;
    const s1 = size || 40;
    const t = tint || 'lavender';
    const mask = 'url(https://unpkg.com/lucide-static@0.544.0/icons/' + icon + '.svg)';
    return (
      <span
        role="img"
        aria-hidden="true"
        style={Object.assign({
          display: 'flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto',
          width: s1, height: s1, borderRadius: Math.round(s1 * 0.225),
          background: 'var(--paper-' + t + ')',
          border: '1px solid var(--edge-' + t + ')',
          boxShadow: 'var(--highlight-soft)',
        }, style)}
      >
        <span style={{ width: Math.round(s1 * 0.48), height: Math.round(s1 * 0.48), background: 'var(--ink-' + t + ')', WebkitMaskImage: mask, maskImage: mask, WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', WebkitMaskPosition: 'center', maskPosition: 'center' }} />
      </span>
    );
  }
  const s = size || 40;
  const ground = groundProp || GROUNDS[TILE[key]] || GROUNDS.paper;
  /* pale grounds carry paper-coloured art, so the tile needs an edge of its
     own or the object floats free of it */
  const pale = (() => {
    const hex = String(ground[0] || '').replace('#', '');
    if (hex.length !== 6) return false;
    const v = (i) => parseInt(hex.slice(i, i + 2), 16);
    return (0.299 * v(0) + 0.587 * v(2) + 0.114 * v(4)) > 205;
  })();
  return (
    <svg
      width={s}
      height={s}
      viewBox="0 0 64 64"
      role="img"
      aria-hidden="true"
      style={Object.assign(
        { display: 'block', flex: '0 0 auto' },
        lift ? { filter: 'drop-shadow(0 ' + Math.max(1, Math.round(s * 0.045)) + 'px ' + Math.max(2, Math.round(s * 0.075)) + 'px rgb(var(--shadow-ink) / .085))' } : null,
        style
      )}
    >
      <defs>
        <Grad id={uid + '-tile'} from={ground[0]} to={ground[1]} x2={0} y2={1} />
      </defs>
      {bare ? null : (
        <React.Fragment>
          <path d={SQUIRCLE} fill={'url(#' + uid + '-tile)'} />
          {/* a hairline so a paper ground still has a silhouette on paper */}
          {pale ? <path d={SQUIRCLE} fill="none" stroke={INK} strokeWidth="1" opacity=".13" /> : null}
          {/* the top lip, and a shade along the foot: the only depth the ground
              itself carries */}
          <path d="M32 2.4c15.6 0 22.8.6 26 3 1.4 1.1 2.3 2.6 2.9 5.1-1.2-4-4.2-6-11-6.8C44.6 3 38.9 2.9 32 2.9s-12.6.1-17.9.8c-6.8.8-9.8 2.8-11 6.8.6-2.5 1.5-4 2.9-5.1 3.2-2.4 10.4-3 26-3z" fill={W} opacity={pale ? 0.4 : 0.17} />
          <path d="M32 61.6c-15.6 0-22.8-.6-26-3-1.4-1.1-2.3-2.6-2.9-5.1 1.2 4 4.2 6 11 6.8 5.3.7 11 .8 17.9.8s12.6-.1 17.9-.8c6.8-.8 9.8-2.8 11-6.8-.6 2.5-1.5 4-2.9 5.1-3.2 2.4-10.4 3-26 3z" fill={INK} opacity=".06" />
        </React.Fragment>
      )}
      <Art id={uid} />
    </svg>
  );
}

function hasIcon(app) { return !!(flatOf(app) || ART[app] || SUPPLIED[app]); }

Object.assign(window.IVICONS, { AppIcon: AppIcon, hasIcon: hasIcon });
})();

/* ===== avatars.jsx =====
   Sixteen predefined pictures, plus the user's own.

   They are image files: `app/avatars/av-01.png` … `av-16.png`, referenced by
   path, so swapping the artwork needs no code change. If a file is ever
   missing the tile falls back to a numbered placeholder on one of the
   stationery tints rather than a broken image.

   This is a personal picture. It appears in the menu bar, on the dashboard
   greeting and in Settings — and nowhere else. An invoice carries the user's
   BUSINESS name and logo, because that document belongs to their client
   relationship, not to their desk. */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const { Icon } = DS;

const COUNT = 16;
const DIR = 'app/avatars/';
const pad = (n) => (n < 10 ? '0' + n : String(n));

/* id -> { id, src, tint } — eight stationery tints cycled, so the grid reads
   as a set even while it is still placeholders. */
const TINTS = ['lavender', 'sky', 'sage', 'butter', 'peach', 'coral', 'cream', 'lavender'];
const LIST = [];
for (let i = 1; i <= COUNT; i += 1) {
  LIST.push({ id: 'av-' + pad(i), n: i, src: DIR + 'av-' + pad(i) + '.png', tint: TINTS[(i - 1) % TINTS.length] });
}
const byId = (id) => LIST.filter((a) => a.id === id)[0] || LIST[0];

/* A picture, at any size. `photo` wins when the user has uploaded one — their
   own face beats anything we can offer. */
function UserAvatar({ id, photo, size, round, style }) {
  const s = size || 32;
  const a = byId(id);
  const [failed, setFailed] = React.useState(false);
  const src = photo || a.src;

  const box = Object.assign({
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    width: s, height: s, flex: '0 0 auto', overflow: 'hidden',
    borderRadius: round ? '50%' : Math.round(s * 0.28),
    background: 'var(--paper-' + a.tint + ')',
    color: 'var(--ink-' + a.tint + ')',
    boxShadow: 'inset 0 0 0 1px rgb(var(--shadow-ink) / .1)',
  }, style);

  /* the placeholder: the slot number, and a mark small enough to read at 20px */
  if (failed || !src) {
    return (
      <span role="img" aria-label="Your picture" style={box}>
        {s >= 34 ? (
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: Math.round(s * 0.3), fontWeight: 'var(--fw-semibold)', fontVariantNumeric: 'tabular-nums', color: 'currentColor', opacity: 0.75 }}>{a.n}</span>
        ) : (
          <Icon name="user-round" size={Math.round(s * 0.55)} />
        )}
      </span>
    );
  }

  return (
    <span role="img" aria-label="Your picture" style={box}>
      <img
        src={src}
        alt=""
        onError={() => setFailed(true)}
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
      />
    </span>
  );
}

Object.assign(window.IVAV, {
  LIST: LIST,
  COUNT: COUNT,
  DIR: DIR,
  byId: byId,
  UserAvatar: UserAvatar,
  /* assigned once on first run, then remembered — a picture that changes on
     reload is not yours */
  pick: () => LIST[Math.floor(Math.random() * LIST.length)].id,
});
})();
