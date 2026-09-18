/* Involets — The desktop assistant — window.IVASSIST.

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


/* ===== assistant.jsx =====
   The Desktop Assistant: a small character that lives on the desk and
   occasionally says something about what just happened.

   Two decisions shape the whole thing.

   First, it is NOT an assistant in the chatbot sense. It has no input, asks
   nothing, and cannot be talked to. It reacts. That keeps it honest — nothing
   here pretends to be intelligent — and it keeps it calm, because a thing you
   cannot converse with never demands a reply.

   Second, the characters are drawn as SVG objects with the same lighting model
   as the app icons: one light from the upper left, a lit top edge, ink shade
   on the lower right, and a soft contact shadow on the desk. They read as
   little vinyl toys rather than illustrations, which is what makes five
   different animals belong to one product.

   Everything about it is optional and every escape route the brief asks for is
   here: off entirely, always-on-top, hide for 30 minutes, an hour, or the rest
   of today. */
(function () {
const DS = window.DaylineDesignSystem_8d2489;
const { Icon, IconButton } = DS;

/* ---------- the cast ----------
   Each character is one function drawing into a 64×64 box, standing on the
   ground line at y=58. Shared parts (the shadow, the eye) are helpers so the
   family stays consistent and a change of eye shape is one edit. */

const INK = '#2A241C';
const LIT = 'rgba(255,255,255,.55)';

function Ground() {
  return <ellipse cx="32" cy="59" rx="17" ry="3.4" fill={INK} opacity=".16" />;
}

/* Eyes are the whole personality: a dark oval with one specular dot, always
   looking slightly toward the light. */
function Eyes({ y, gap, r }) {
  const ry = r || 4.6;
  const g = gap || 7.5;
  return (
    <g>
      <ellipse cx={32 - g} cy={y} rx={ry * 0.78} ry={ry} fill={INK} />
      <ellipse cx={32 + g} cy={y} rx={ry * 0.78} ry={ry} fill={INK} />
      <circle cx={32 - g - 1.1} cy={y - 1.6} r="1.25" fill="#FFFFFF" opacity=".9" />
      <circle cx={32 + g - 1.1} cy={y - 1.6} r="1.25" fill="#FFFFFF" opacity=".9" />
    </g>
  );
}

function Smile({ y, w }) {
  const half = (w || 9) / 2;
  return <path d={'M' + (32 - half) + ' ' + y + ' Q32 ' + (y + 3.6) + ' ' + (32 + half) + ' ' + y} stroke={INK} strokeWidth="1.7" strokeLinecap="round" fill="none" />;
}

/* Robot — a rounded steel body, one antenna, a lit visor */
function Robot({ id }) {
  return (
    <g>
      <Ground />
      <defs>
        <linearGradient id={id + '-b'} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#C9D2EC" /><stop offset="1" stopColor="#93A0C6" />
        </linearGradient>
        <linearGradient id={id + '-v'} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3C4795" /><stop offset="1" stopColor="#232A5E" />
        </linearGradient>
      </defs>
      {/* antenna */}
      <path d="M32 16v-5" stroke="#7F8CB4" strokeWidth="2" strokeLinecap="round" />
      <circle cx="32" cy="9" r="3" fill="#F0D183" />
      <circle cx="31" cy="8" r="1" fill="#FFFFFF" opacity=".8" />
      {/* body */}
      <rect x="13" y="15" width="38" height="34" rx="11" fill={'url(#' + id + '-b)'} />
      <path d="M20 16.5h24" stroke={LIT} strokeWidth="1.6" strokeLinecap="round" />
      {/* visor */}
      <rect x="19" y="22" width="26" height="16" rx="8" fill={'url(#' + id + '-v)'} />
      <ellipse cx="26" cy="30" rx="2.6" ry="3.2" fill="#DDE3FA" />
      <ellipse cx="38" cy="30" rx="2.6" ry="3.2" fill="#DDE3FA" />
      <path d="M20.5 25.5q6-3 12 0" stroke="#FFFFFF" strokeWidth="1.4" opacity=".22" fill="none" />
      {/* arms and feet */}
      <rect x="8" y="27" width="6" height="13" rx="3" fill="#A6B1D2" />
      <rect x="50" y="27" width="6" height="13" rx="3" fill="#8C99C0" />
      <rect x="19" y="47" width="10" height="9" rx="3.5" fill="#8C99C0" />
      <rect x="35" y="47" width="10" height="9" rx="3.5" fill="#7F8CB4" />
    </g>
  );
}

/* Duck — a butter-yellow body, one flat bill, a tail flick */
function Duck({ id }) {
  return (
    <g>
      <g data-part="shadow"><Ground /></g>
      <defs>
        <linearGradient id={id + '-b'} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FBE9AE" /><stop offset="1" stopColor="#E8C063" />
        </linearGradient>
        <linearGradient id={id + '-w'} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#F6DE9B" /><stop offset="1" stopColor="#DDB258" />
        </linearGradient>
      </defs>

      {/* the far wing, behind the body, so a beat reads as depth rather than
          two shapes sliding on one plane */}
      <g data-part="wing-far" style={{ transformOrigin: '22px 40px' }}>
        <path d="M22 38c-6 1-9 5-8 9 4 2 9 0 12-4z" fill="#DDB258" />
      </g>

      <g data-part="feet">
        <path d="M24 55l-4 3h9zM40 55l-4 3h9z" fill="#E88F3F" />
      </g>

      <g data-part="body" style={{ transformOrigin: '32px 52px' }}>
        <path d="M14 44c0-9 8-15 17-15s17 5 17 14c0 8-7 13-17 13s-17-4-17-12z" fill={'url(#' + id + '-b)'} />
        <path d="M13 36c-4-3-6-2-7 1 2 3 5 4 8 3z" fill="#E0B455" />
      </g>

      {/* the near wing, in front, with its own origin at the shoulder */}
      <g data-part="wing-near" style={{ transformOrigin: '44px 40px' }}>
        <path d="M42 37c6 1 10 5 9 10-5 2-10-1-13-5z" fill={'url(#' + id + '-w)'} />
        <path d="M44 41c2 .6 4 1.8 5 3.2" stroke="#C9963F" strokeWidth="1" strokeLinecap="round" fill="none" opacity=".7" />
      </g>

      {/* head, beak and eyes travel together and lag behind the body */}
      <g data-part="head" style={{ transformOrigin: '32px 34px' }}>
        <circle cx="32" cy="22" r="13" fill={'url(#' + id + '-b)'} />
        <path d="M23 15q9-6 18 0" stroke={LIT} strokeWidth="1.8" strokeLinecap="round" fill="none" />
        <g data-part="eyes"><Eyes y={21} gap={5.4} r={3.9} /></g>
        <g data-part="beak" style={{ transformOrigin: '28px 29px' }}>
          <path d="M28 27h8a4 4 0 0 1 0 5h-8a3 3 0 0 1 0-5z" fill="#E88F3F" />
          <path d="M28.5 28.6h7" stroke="#C9742C" strokeWidth="1" strokeLinecap="round" />
        </g>
      </g>
    </g>
  );
}

/* Accountant — oversized glasses, a tiny briefcase, a calculator held up */
function Accountant({ id }) {
  return (
    <g>
      <Ground />
      <defs>
        <linearGradient id={id + '-s'} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5C688E" /><stop offset="1" stopColor="#3D4763" />
        </linearGradient>
      </defs>
      {/* suit */}
      <path d="M20 56V40a12 12 0 0 1 24 0v16z" fill={'url(#' + id + '-s)'} />
      <path d="M32 34l5 4-5 18-5-18z" fill="#FFFDF9" />
      <path d="M32 38l2.4 2-2.4 3-2.4-3z" fill="#A64D47" />
      {/* head */}
      <circle cx="32" cy="24" r="12" fill="#F2C9A0" />
      <path d="M21 19q11-8 22 0" stroke="#8E6A46" strokeWidth="5" strokeLinecap="round" fill="none" />
      {/* the glasses are the character */}
      <circle cx="26" cy="25" r="6.4" fill="#DDE3FA" opacity=".62" stroke={INK} strokeWidth="1.7" />
      <circle cx="38" cy="25" r="6.4" fill="#DDE3FA" opacity=".62" stroke={INK} strokeWidth="1.7" />
      <path d="M32.4 25h-.8" stroke={INK} strokeWidth="1.7" />
      <circle cx="26" cy="25" r="2.1" fill={INK} />
      <circle cx="38" cy="25" r="2.1" fill={INK} />
      <Smile y={33} w={7} />
      {/* calculator held out */}
      <rect x="41" y="38" width="14" height="17" rx="2.5" fill="#E3DACA" stroke={INK} strokeWidth="1" transform="rotate(9 48 46)" />
      <rect x="43" y="40" width="10" height="4" rx="1" fill="#2A3A2E" transform="rotate(9 48 46)" />
      <g transform="rotate(9 48 46)" fill={INK} opacity=".55">
        <circle cx="45" cy="47.5" r="1" /><circle cx="48" cy="47.5" r="1" /><circle cx="51" cy="47.5" r="1" />
        <circle cx="45" cy="51" r="1" /><circle cx="48" cy="51" r="1" /><circle cx="51" cy="51" r="1" />
      </g>
      {/* briefcase on the ground */}
      <rect x="8" y="45" width="13" height="11" rx="2" fill="#8E6A46" />
      <path d="M12 45v-2a3 3 0 0 1 5 0v2" stroke="#8E6A46" strokeWidth="1.6" fill="none" />
      <rect x="8" y="49" width="13" height="1.6" fill="#6B4F33" />
    </g>
  );
}

/* Cat — a sitting cat with a curled tail and one ear folded */
function Cat({ id }) {
  return (
    <g>
      <Ground />
      <defs>
        <linearGradient id={id + '-f'} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F6D9C0" /><stop offset="1" stopColor="#DEAF88" />
        </linearGradient>
      </defs>
      {/* tail, curled around the front */}
      <path d="M47 52q9 1 7-8" stroke="#DEAF88" strokeWidth="5" strokeLinecap="round" fill="none" />
      {/* body */}
      <path d="M18 56q0-16 14-16t14 16z" fill={'url(#' + id + '-f)'} />
      <path d="M27 56q0-8 5-8t5 8z" fill="#FBEDE0" />
      {/* head */}
      <circle cx="32" cy="26" r="14" fill={'url(#' + id + '-f)'} />
      {/* ears — one upright, one folded, which is where the charm is */}
      <path d="M20 16l1 9 8-5z" fill="#DEAF88" />
      <path d="M44 16l-1 9-8-5z" fill="#DEAF88" />
      <path d="M21.5 18l.6 5.2 4.4-2.8z" fill="#E9A0A0" />
      <path d="M42.5 18l-.6 5.2-4.4-2.8z" fill="#E9A0A0" />
      <path d="M22 18q10-7 20 0" stroke={LIT} strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <Eyes y={26} gap={6.2} r={4.2} />
      {/* nose, mouth, whiskers */}
      <path d="M30.6 31h2.8L32 33z" fill="#C97C6C" />
      <path d="M32 33q-2.4 2.4-4.4.4M32 33q2.4 2.4 4.4.4" stroke={INK} strokeWidth="1.4" strokeLinecap="round" fill="none" />
      <g stroke={INK} strokeWidth=".9" opacity=".5" strokeLinecap="round">
        <path d="M22 30h-6M22 33h-6M42 30h6M42 33h6" />
      </g>
    </g>
  );
}

/* Superhero — a cape, a chest emblem, hands on hips */
function Superhero({ id }) {
  return (
    <g>
      <Ground />
      <defs>
        <linearGradient id={id + '-c'} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#C4564E" /><stop offset="1" stopColor="#9B3A34" />
        </linearGradient>
        <linearGradient id={id + '-s'} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5C67C6" /><stop offset="1" stopColor="#3C4795" />
        </linearGradient>
      </defs>
      {/* cape, blown to one side */}
      <path d="M22 32q-11 8-9 22h13zM42 32q11 8 9 22H38z" fill={'url(#' + id + '-c)'} />
      {/* body */}
      <path d="M22 56V40a10 10 0 0 1 20 0v16z" fill={'url(#' + id + '-s)'} />
      <path d="M25 41q7-4 14 0" stroke={LIT} strokeWidth="1.6" strokeLinecap="round" fill="none" />
      {/* emblem: a bolt, because this one is allowed to be a bit silly */}
      <path d="M33 40l-4 7h3l-1.6 6 5.6-8h-3z" fill="#F0D183" />
      {/* fists on hips */}
      <circle cx="18" cy="46" r="4" fill="#F2C9A0" />
      <circle cx="46" cy="46" r="4" fill="#F2C9A0" />
      {/* head and mask */}
      <circle cx="32" cy="24" r="12" fill="#F2C9A0" />
      <path d="M20 22a12 12 0 0 1 24 0l-4 4H24z" fill="#3C4795" />
      <path d="M22 20q10-7 20 0" stroke={LIT} strokeWidth="1.7" strokeLinecap="round" fill="none" />
      <Eyes y={25} gap={5.6} r={3.6} />
      <Smile y={31} w={8} />
      {/* boots */}
      <rect x="22" y="52" width="8" height="5" rx="2" fill="#C4564E" />
      <rect x="34" y="52" width="8" height="5" rx="2" fill="#A6443E" />
    </g>
  );
}

/* The duck is the assistant. There is no cast to choose from any more, so
   there is no character picker either — in the settings, in its own menu, or
   in the admin console. */
const CAST = {
  duck: { label: 'Duck', art: Duck },
};
const CAST_ORDER = ['duck'];

let seq = 0;
function Character({ who, size, mood, state, talk }) {
  const uid = React.useMemo(() => 'as' + (seq += 1), []);
  /* The duck is a rig in its own module, loaded beside the app. Until it
     arrives the flat drawing stands in, and this watches for it rather than
     waiting on a render that might not come. */
  const [, nudge] = React.useReducer((x) => x + 1, 0);
  React.useEffect(() => {
    if (window.IVDUCK || who !== 'duck') return undefined;
    const t = setInterval(() => { if (window.IVDUCK) { clearInterval(t); nudge(); } }, 160);
    return () => clearInterval(t);
  }, [who]);
  const c = CAST[who] || CAST.duck;
  const Art = c.art;
  const s = size || 64;
  if (who === 'duck' && window.IVDUCK) {
    return <window.IVDUCK.Duck size={s} state={state || (mood === 'happy' ? 'happy' : 'idle')} talk={!!talk} />;
  }
  return (
    <svg width={s} height={s} viewBox="0 0 64 64" role="img" aria-label={c.label} style={{ display: 'block', overflow: 'visible' }}>
      <Art id={uid} />
      {/* happy is two extra marks on the same drawing rather than a second
          character: a smile under the beak and a blush on each cheek */}
      {mood === 'happy' ? (
        <g>
          <path d="M27 41.5c1.6 1.7 3.2 2.5 5 2.5s3.4-.8 5-2.5" stroke="#8A5A18" strokeWidth="1.6" strokeLinecap="round" fill="none" opacity=".75" />
          <ellipse cx="21.5" cy="38.5" rx="3.1" ry="2.1" fill="#F08A7A" opacity=".5" />
          <ellipse cx="42.5" cy="38.5" rx="3.1" ry="2.1" fill="#F08A7A" opacity=".5" />
        </g>
      ) : null}
    </svg>
  );
}

/* ---------- what it says ----------
   Lines are grouped by cause. Event lines fire once, on the thing happening;
   idle lines are drawn at random when nothing has happened for a while, and
   never repeat twice in a row. Nothing here is a metric or a judgement — the
   assistant notices, it does not grade. */
const IDLE_LINES = [
  'It is suspiciously quiet around here.',
  'You got this. One task at a time.',
  'The timer is right there when you need it.',
  'Everything is where you left it.',
  'A good desk is a calm desk.',
  'I am just going to stand here, if that is alright.',
  'Two hours of real work beats eight of nearly working.',
  'Nothing is on fire. I checked.',
  'Your desk looks good today.',
  'Whatever you are on, it is probably billable.',
  'I like it when the numbers add up.',
  'Take the break. The work waits.',
  'Right. What are we doing.',
  'Tell me when to start the clock.',
];

/* What the duck can notice on its own. Each returns a line and the state to
   say it in; the caller picks one of whatever applies. */
const NUDGES = [
  { kind: 'worried', when: (IV) => IV.invoices.filter((i) => i.status === 'overdue').length, say: (IV, n) => (n === 1 ? 'One invoice is past its date.' : n + ' invoices are past their date.') },
  { kind: 'curious', when: (IV) => IV.projects.reduce((s2, p) => s2 + IV.unbilledValue(p), 0), say: (IV, v) => 'There is ' + IV.business.currency + Math.round(v).toLocaleString('en-US') + ' sitting unbilled.' },
  { kind: 'curious', when: (IV) => IV.invoices.filter((i) => i.status === 'draft').length, say: (IV, n) => (n === 1 ? 'That draft invoice is still a draft.' : n + ' invoices are still drafts.') },
  { kind: 'veryHappy', when: (IV) => (IV.invoices.length && !IV.invoices.some((i) => i.status === 'sent' || i.status === 'overdue') ? 1 : 0), say: () => 'Everything you have sent has been paid.' },
  { kind: 'proud', when: (IV) => IV.entries.filter((e) => e.day === 'today').reduce((s2, e) => s2 + e.minutes, 0), say: (IV, m) => 'That is ' + (m >= 60 ? Math.floor(m / 60) + 'h ' : '') + (m % 60) + 'm on the board today.' },
  { kind: 'curious', when: (IV) => (IV.entries.filter((e) => e.day === 'today').length ? 0 : 1), say: () => 'Nothing tracked today yet.' },
  { kind: 'happy', when: (IV) => IV.projects.filter((p) => !p.archived).length, say: (IV, n) => n + ' projects on the go. Steady.' },
  { kind: 'happy', when: (IV) => IV.clients.length, say: (IV, n) => (n === 1 ? 'One client on the books.' : n + ' clients on the books.') },
  { kind: 'loving', when: (IV) => (IV.clients.length && IV.invoices.length && !IV.invoices.some((i) => i.status === 'sent' || i.status === 'overdue') ? IV.clients.length : 0), say: (IV, n) => (n === 1 ? 'Your client is square with you.' : 'All ' + n + ' clients are square with you.') },
];

function nudgeFor(IV) {
  if (!IV || !IV.invoices) return null;
  const live = [];
  NUDGES.forEach((n) => {
    let v = 0;
    try { v = n.when(IV); } catch (e) { v = 0; }
    if (v) live.push({ text: n.say(IV, v), kind: n.kind });
  });
  return live.length ? live[Math.floor(Math.random() * live.length)] : null;
}

function lineFor(kind, ctx) {
  const n = (ctx && ctx.unpaid) || 0;
  const map = {
    unpaid: n === 1 ? 'You have one unpaid invoice.' : 'You have ' + n + ' unpaid invoices.',
    paid: 'CHA-CHING!',
    created: 'Fresh invoice!',
    sent: 'Nice. Another invoice sent.',
    viewed: ctx && ctx.id ? ctx.id + ' was just viewed.' : 'Someone opened your invoice.',
    earnings: ctx && ctx.month ? 'You have earned ' + ctx.month + ' this month.' : null,
    deleted: 'Gone.',
    timerStart: 'Clock is running.',
    timerStop: ctx && ctx.dur ? 'Logged ' + ctx.dur + '. Nice work.' : 'Time logged.',
    installed: ctx && ctx.name ? ctx.name + ' is on your desk now.' : 'Installed.',
    record: 'Best month yet. Genuinely.',
  };
  return map[kind] || null;
}

/* What a poke gets. It escalates: the third time in a row is not the first
   time, and the duck's state agrees with what it says. Keeping a count is the
   difference between a reaction and an animation. */
const POKES = [
  [['Hello to you too.', 'greet'], ['That tickles.', 'joke'], ['I am right here.', 'look']],
  [['Twice, now.', 'joke'], ['You have my attention.', 'curious'], ['Still here.', 'wink']],
  [
    ['This is becoming a habit.', 'mischievous'],
    ['We are both avoiding the timer, I think.', 'thinking'],
    ['I could do this all afternoon.', 'dancing'],
    ['Fine. One dance, then back to work.', 'dancing'],
  ],
];

/* ---------- the assistant on the desk ---------- */
function Assistant({ settings, bubble, ctx, onSettings, bounds, onDismissBubble }) {
  const s = settings || {};
  const [pos, setPos] = React.useState(s.pos || { x: null, y: null });
  const [hover, setHover] = React.useState(false);
  const [menu, setMenu] = React.useState(false);
  const [idle, setIdle] = React.useState(null);
  /* A poke's own line, held apart from the chatter so one never cuts the
     other off, and a count so the duck can notice it is being prodded. */
  const [poke, setPoke] = React.useState(null);
  const pokes = React.useRef({ n: 0, at: 0 });
  const [squash, setSquash] = React.useState(false);
  const bubbleRef = React.useRef(null);
  const [shift, setShift] = React.useState(0);
  const drag = React.useRef(null);
  const menuRef = React.useRef(null);

  /* Chatter: only when nothing else is being said, and never the same line
     twice running. Two in three are about the desk rather than the weather,
     and whatever it says, it says in the matching state. */
  const [idleKind, setIdleKind] = React.useState(null);
  React.useEffect(() => {
    if (bubble || poke) return undefined;
    const t = setInterval(() => {
      const obs = Math.random() < 0.66 ? nudgeFor(window.IV) : null;
      setIdle((prev) => {
        if (obs && obs.text !== prev) { setIdleKind(obs.kind); return obs.text; }
        let next = IDLE_LINES[Math.floor(Math.random() * IDLE_LINES.length)];
        if (next === prev) next = IDLE_LINES[(IDLE_LINES.indexOf(next) + 1) % IDLE_LINES.length];
        setIdleKind(null);
        return next;
      });
      setTimeout(() => { setIdle(null); setIdleKind(null); }, 6200);
    }, s.chat === 'quiet' ? 999000 : s.chat === 'normal' ? 46000 : 20000);
    return () => clearInterval(t);
  }, [bubble, poke, s.chat]);

  React.useEffect(() => {
    if (!menu) return undefined;
    const away = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenu(false); };
    const key = (e) => { if (e.key === 'Escape') setMenu(false); };
    window.addEventListener('pointerdown', away, true);
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('pointerdown', away, true); window.removeEventListener('keydown', key); };
  }, [menu]);

  const B = bounds || { w: 1200, h: 700 };
  const at = { x: pos.x == null ? B.w - 132 : pos.x, y: pos.y == null ? B.h - 214 : pos.y };

  const down = (e) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    drag.current = { dx: e.clientX - at.x, dy: e.clientY - at.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    if (!drag.current) return;
    setPos({
      x: Math.max(4, Math.min(B.w - 96, e.clientX - drag.current.dx)),
      y: Math.max(4, Math.min(B.h - 96, e.clientY - drag.current.dy)),
    });
  };
  const up = (e) => {
    const moved = drag.current && (Math.abs(e.clientX - drag.current.dx - at.x) > 3 || Math.abs(e.clientY - drag.current.dy - at.y) > 3);
    drag.current = null;
    if (moved || (e.target.closest && e.target.closest('button'))) return;
    /* Poked rather than dragged. A run of pokes escalates, and a pause of
       twelve seconds starts the run again — otherwise the duck would still be
       sulking about something you did this morning. */
    const now = Date.now();
    const p = pokes.current;
    p.n = now - p.at < 12000 ? p.n + 1 : 1;
    p.at = now;
    const tier = POKES[Math.min(p.n, POKES.length) - 1];
    const line = tier[Math.floor(Math.random() * tier.length)];
    const D = window.IVDUCK;
    const want = (D && D.FOR_EVENT[line[1]]) || line[1];
    put(want);
    setPoke({ text: line[0], at: now });
    /* the physical half: a squash on contact that springs back */
    setSquash(true);
    setTimeout(() => setSquash(false), 160);
    clearTimeout(pokeTimer.current);
    pokeTimer.current = setTimeout(() => {
      setPoke(null);
      if (duckRef.current === want) put('idle');
    }, (D && D.HOLD && D.HOLD[want]) || 3200);
  };
  const pokeTimer = React.useRef(0);
  React.useEffect(() => () => clearTimeout(pokeTimer.current), []);

  /* A poke is the most recent thing that happened, so it speaks first. */
  const say = poke || bubble || (idle ? { text: idle } : null);

  /* ---------- the duck's state ----------
     Three things move it: an event (held for a beat, then released), the
     pointer passing over it, and how long the desk has been untouched. */
  const [duck, setDuck] = React.useState('idle');
  const duckRef = React.useRef('idle');
  const put = (next) => {
    const D = window.IVDUCK;
    const at = (D && D.FOR_EVENT[next]) || next;
    duckRef.current = next;
    setDuck(at);
  };

  React.useEffect(() => {
    const D = window.IVDUCK;
    if (!D || !bubble || !bubble.kind) return undefined;
    const want = D.FOR_EVENT[bubble.kind];
    if (!want) return undefined;
    put(want);
    const t = setTimeout(() => put('idle'), (D.HOLD && D.HOLD[want]) || 3000);
    return () => clearTimeout(t);
  }, [bubble && bubble.at]);

  /* an observation is said in its own state too, for as long as it is up */
  React.useEffect(() => {
    if (!idleKind) return undefined;
    put(idleKind);
    const t = setTimeout(() => put('idle'), 5200);
    return () => clearTimeout(t);
  }, [idleKind, idle]);

  React.useEffect(() => {
    let a = 0;
    let b = 0;
    let c = 0;
    const rest = ['idle', 'sleepy', 'sleeping'];
    const arm = () => {
      clearTimeout(a); clearTimeout(b); clearTimeout(c);
      if (duckRef.current === 'sleepy' || duckRef.current === 'sleeping') {
        put('wake');
        c = setTimeout(() => { if (duckRef.current === 'wake') put('idle'); }, 2000);
      }
      a = setTimeout(() => { if (rest.indexOf(duckRef.current) !== -1) put('sleepy'); }, 600000);
      b = setTimeout(() => { if (rest.indexOf(duckRef.current) !== -1) put('sleeping'); }, 1800000);
    };
    arm();
    const opts = { passive: true };
    ['pointerdown', 'keydown', 'wheel'].forEach((e) => window.addEventListener(e, arm, opts));
    return () => {
      clearTimeout(a); clearTimeout(b); clearTimeout(c);
      ['pointerdown', 'keydown', 'wheel'].forEach((e) => window.removeEventListener(e, arm, opts));
    };
  }, []);

  /* Which way the bubble and the menu open, decided from where the character
     actually is rather than assumed. 96 is the character's own width. */
  const deskW = (bounds && bounds.w) || 1280;
  const deskH = (bounds && bounds.h) || 800;
  const BUBBLE = 200, MENU = 208, ME = 96;
  /* The bubble hugs its line rather than holding a fixed 200px box, so a
     three-word remark is a three-word bubble. It stays centred on the
     character; what the desk constrains is how wide it may grow — twice the
     smaller gap to an edge, so a centred bubble can never overhang one. */
  const bubbleMax = Math.min(BUBBLE, deskW - 16);
  const bubbleAbove = at.y > 120;
  /* the menu opens up instead of down when the character is near the foot */
  const menuUp = at.y + 22 + 300 > deskH;
  const menuRight = at.x + ME / 2 < deskW / 2;

  React.useEffect(() => {
    const el = bubbleRef.current;
    if (!say || !el) { if (shift !== 0) setShift(0); return; }
    const w = el.offsetWidth;
    const centre = at.x + ME / 2;
    const left = centre - w / 2;
    const right = left + w;
    const next = left < 8 ? Math.round(8 - left) : right > deskW - 8 ? Math.round(deskW - 8 - right) : 0;
    if (next !== shift) setShift(next);
  }, [say && say.text, at.x, deskW, shift]);

  const item = (label, icon, onSelect, checked) => (
    <button
      key={label}
      type="button"
      onClick={() => { setMenu(false); onSelect(); }}
      style={{ display: 'flex', alignItems: 'center', gap: 9, width: '100%', minHeight: 32, padding: '0 10px', border: 'none', borderRadius: 'var(--radius-xs)', background: 'transparent', textAlign: 'left', cursor: 'pointer', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-body)' }}
      onMouseEnter={(e) => { e.currentTarget.style.background = 'color-mix(in oklab, var(--accent) 16%, transparent)'; }}
      onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
    >
      <Icon name={icon} size={15} color="var(--text-muted)" />
      <span style={{ flex: 1, minWidth: 0 }}>{label}</span>
      {checked ? <Icon name="check" size={14} color="var(--accent)" /> : null}
    </button>
  );

  return (
    <div
      data-part="assistant"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onMouseEnter={() => {
        setHover(true);
        /* a glance when the pointer arrives, and only from standing — a
           reaction in progress is more important than being looked at */
        if (duckRef.current === 'idle') put('look');
      }}
      onMouseLeave={() => { setHover(false); if (duckRef.current === 'look') put('idle'); }}
      style={{
        position: 'absolute', left: at.x, top: at.y, zIndex: s.onTop === false
          ? (window.IVC && window.IVC.Z ? window.IVC.Z.widget + 10 : 30)
          : (window.IVC && window.IVC.Z ? window.IVC.Z.assistant : 510),
        width: 96, touchAction: 'none', cursor: 'grab', userSelect: 'none',
      }}
    >
      {/* what it is saying, above its head */}
      {say ? (
        <div
          ref={bubbleRef}
          onPointerDown={(e) => { e.stopPropagation(); if (onDismissBubble) onDismissBubble(); }}
          style={{
            position: 'absolute', left: ME / 2, transform: 'translateX(calc(-50% + ' + shift + 'px))',
            width: 'max-content', maxWidth: bubbleMax,
            ...(bubbleAbove ? { bottom: 84 } : { top: 84 }),
            padding: '9px 12px', textAlign: 'center',
            background: 'var(--surface-raised)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-md)',
            boxShadow: 'var(--highlight-soft), var(--shadow-md)',
            fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', lineHeight: 1.45,
            color: 'var(--text-body)', textWrap: 'pretty', cursor: 'pointer',
            animation: 'iv-toast-in var(--dur-base) var(--ease-out-soft) both',
          }}
        >
          {say.text}
          {/* the tail stays under the character even when the bubble has been
              pushed sideways, because it is the character it points at */}
          <span style={{ position: 'absolute', left: 'calc(50% - ' + shift + 'px)', marginLeft: -4.5, ...(bubbleAbove ? { bottom: -5 } : { top: -5 }), width: 9, height: 9, background: 'var(--surface-raised)', borderRight: '1px solid var(--border-subtle)', borderBottom: '1px solid var(--border-subtle)', transform: 'rotate(45deg)' }} />
        </div>
      ) : null}

      {/* the ⋯ button, on hover only, so the character is unadorned at rest */}
      <span style={{ position: 'absolute', top: -6, right: -4, opacity: hover || menu ? 1 : 0, transition: 'opacity var(--dur-fast) var(--ease-standard)', pointerEvents: hover || menu ? 'auto' : 'none' }}>
        <IconButton icon="ellipsis" label="Assistant options" variant="secondary" size="sm" onClick={() => setMenu((v) => !v)} />
      </span>

      {menu ? (
        <div
          ref={menuRef}
          role="menu"
          style={{ position: 'absolute', ...(menuUp ? { bottom: 22 } : { top: 22 }), ...(menuRight ? { left: 0 } : { right: 0 }), width: MENU, maxHeight: Math.max(200, deskH - 60), overflowY: 'auto', padding: 5, zIndex: 3, background: 'var(--surface-raised)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', boxShadow: 'var(--highlight-soft), var(--shadow-float)', animation: 'iv-toast-in var(--dur-fast) var(--ease-out-soft) both' }}
        >
          {item('Always on top', 'arrow-up-to-line', () => onSettings({ onTop: !(s.onTop !== false) }), s.onTop !== false)}
          <div style={{ display: 'none' }} />
          <div style={{ display: 'none', padding: '5px 10px 3px', fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>Character</div>

          <div style={{ height: 1, margin: '4px 6px', background: 'var(--border-hairline)' }} />
          {item('Hide for 30 minutes', 'clock', () => onSettings({ hideUntil: Date.now() + 30 * 60000 }))}
          {item('Hide for 1 hour', 'clock', () => onSettings({ hideUntil: Date.now() + 60 * 60000 }))}
          {item('Hide for today', 'moon', () => onSettings({ hideUntil: 'today' }))}
          {item('Hide completely', 'eye-off', () => onSettings({ on: false }))}
        </div>
      ) : null}

      <span
        style={{
          display: 'block', transformOrigin: '50% 100%',
          transform: squash ? 'scale(1.06, .9)' : 'none',
          transition: 'transform ' + (squash ? '120ms' : '320ms') + ' var(--ease-settle)',
        }}
      >
        <Character who={s.who || 'duck'} size={84} state={duck} talk={!!say} />
      </span>
    </div>
  );
}

Object.assign(window.IVASSIST, {
  Assistant: Assistant,
  Character: Character,
  CAST: CAST,
  CAST_ORDER: CAST_ORDER,
  lineFor: lineFor,
  IDLE_LINES: IDLE_LINES,
  nudgeFor: nudgeFor,
});
})();
