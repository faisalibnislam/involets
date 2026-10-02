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

function AppIcon({ app, size, style, bare, lift, ground: groundProp, icon, tint }) {
  const key = ART[app] ? app : (ART['addon:' + app] ? 'addon:' + app : app);
  const Art = ART[key];
  const uid = React.useMemo(() => 'ic' + (seq += 1), []);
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

function hasIcon(app) { return !!(ART[app] || SUPPLIED[app]); }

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
