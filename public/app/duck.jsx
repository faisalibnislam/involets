/* ===== Baby Duck — one character, nineteen states =====

   A rigged SVG character rather than nineteen drawings. Every state is a set
   of numbers for the SAME parts — head, neck, body, wings, feet, beak, eyes,
   lids, brows, tail — so the duck is recognisably itself in all of them, and
   a change to the artwork applies everywhere at once.

   Three ideas hold it together:

   1. POSE is data. Each state is a sparse table of offsets from rest
      (degrees, user units, or 0–1 for lids and the bill). Nothing about a
      state is hand-drawn, so nothing can drift.

   2. MOTION is a function of time, layered on top of the pose — breathing,
      sway, wing flap — plus keyframe TRACKS for the sequences that have to
      happen in an order (dance, walk, hop, wave, celebrate, wake).

   3. The frame loop writes transforms straight to the DOM through refs.
      React renders the duck once; sixty times a second only attributes
      change. That is what makes it cheap enough to leave running on a desk.

   Nothing bounces (the design system forbids it): the approach to a new pose
   is exponential, so it settles rather than overshooting. Under
   prefers-reduced-motion the loop never starts and the duck holds its pose.  */

(function () {
const React = window.React;

/* ---------- material ----------
   One light, upper left. Every surface gets the same three steps: a lit face,
   a mid tone, and a shade on the lower right — the same model as the app's
   own icons, which is what keeps a character and an interface in one world. */
/* Flat fills and one dark outline, as drawn: no gradients on the character,
   a paler cream belly patch, orange bill and feet, and a warm brown line
   holding the whole silhouette. */
const C = {
  body: '#FBD75B',
  belly: '#FDECB4',
  line: '#5C4A3D',
  edge: '#C08E2E',         /* the quiet outline: the body's own colour, darkened */
  brow: '#8A6A4A',
  crease: '#C2702A',
  lit: '#FFF3C4',
  deep: '#EBBE3E',
  core: '#B98A1F',
  bill: '#F59B3C',
  billD: '#E0812B',
  mouth: '#A8442C',
  tongue: '#E2705A',
  foot: '#F59B3C',
  ink: '#463126',
  blush: '#F4998C',
  wing: '#FAD14A',
  spark: '#F7A93A',
  heart: '#EE5B52',
  anger: '#E8503C',
};
/* The outline carried the whole silhouette before; at a tenth of the ink it
   only has to define an edge, and the form is carried by light instead —
   one source upper left, a core shade on the far side, a lit top edge and a
   contact shadow. Ink: 0.4 × 28% against the old 1.05 × 100%. */
const LW = .4;
const EO = .28;            /* how much of that line actually shows */

/* ---------- the silhouette ----------
   One closed path from the crown to the feet, exactly as the sheet draws it:
   no head/body seam, a soft waist between the cheeks and the belly. Because
   it is one shape, the head cannot tilt on its own — so a tilt moves the FACE
   as a unit inside it, which is how flat character art does it anyway. */
const SILH = 'M50 6.4C63.6 6.4 74.8 16.4 75.8 30.6C76.4 40.6 74.6 47.6 72.6 51.4'
  + 'C75.8 56.8 77.6 63.6 77.6 70.8C77.6 81.6 65.6 89.6 50 89.6'
  + 'C34.4 89.6 22.4 81.6 22.4 70.8C22.4 63.6 24.2 56.8 27.4 51.4'
  + 'C25.4 47.6 23.6 40.6 24.2 30.6C25.2 16.4 36.4 6.4 50 6.4Z';
/* the cowlick, drawn behind the head so its base disappears into it */
/* Kept inside the viewBox: the cowlick used to reach y -5.6, so its tip was
   clipped in every card that held a duck. */
const CROWN = 'M43.6 12.4C39.8 7 41.4 1.8 47.4 -.2C49.8 2.4 51.2 5.2 51.8 7.8'
  + 'C53.9 5.8 56 5.2 58.4 6C56.4 9.6 53.2 11.8 49 13Z';
const BELLY = 'M50 56.4C59.6 56.4 67 63.4 67 72C67 80.6 59.6 86.8 50 86.8'
  + 'C40.4 86.8 33 80.6 33 72C33 63.4 40.4 56.4 50 56.4Z';



/* ---------- the rig at rest ----------
   Read this as the character's neutral standing pose. Everything else in the
   file is a deviation from it. */
const REST = {
  bob: 0,      /* whole body, vertical */
  sy: 1,       /* body squash and stretch */
  lean: 0,     /* whole body rotation, about the feet */
  hx: 0, hy: 0, hr: 0,   /* head offset and tilt, about the neck */
  beak: 0,     /* 0 closed … 1 wide open */
  smile: 0,    /* -1 frown … 1 happy bill */
  lid: 0,      /* 0 open … 1 closed */
  eye: 1,      /* eye scale */
  arc: 0,      /* closed-eye shape: 1 curves up (content), -1 down (asleep) */
  px: 0, py: 0,   /* gaze */
  bw: 0, br: 0,   /* brow height and rotation (inner end down when positive) */
  wl: 0, wr: 0,   /* wing rotation, about each shoulder */
  wrx: 0, wry: 0, /* right wing translation — for the wing-to-bill think pose */
  fl: 0, fr: 0,   /* feet */
  tail: 0,
  blush: 0,
  wink: 0,     /* the right eye only, shut on its own */
};

const lerp = (a, b, t) => a + (b - a) * t;
const mix = (base, over) => (over ? Object.assign({}, base, over) : base);
const add = (a, b) => {
  const out = Object.assign({}, a);
  Object.keys(b).forEach((k) => { out[k] = (out[k] || 0) + b[k]; });
  return out;
};

/* ---------- the state library ----------
   Nineteen states. Each one is an emotion the FACE carries and a posture the
   BODY carries — a mood that lives only in the eyes reads as a sticker, and
   one that lives only in the body reads as a mime. */
const POSE = {
  idle:        { smile: .12 },
  happy:       { lid: .34, eye: .95, smile: .9, beak: .14, bob: -1.4, hr: 4, hx: .6, lean: 2, wl: -16, wr: -6, blush: .34, tail: 8 },
  veryHappy:   { lid: .92, arc: 1, smile: 1, beak: .34, bob: -2.4, sy: 1.04, hr: -5, lean: -2.5, wl: -30, wr: -17, blush: .55, tail: 12 },
  excited:     { eye: 1.18, beak: .6, bob: -3.2, sy: 1.06, hy: -1.2, hx: 1.2, hr: 3, lean: 3.5, wl: -42, wr: -27, blush: .5, smile: .6, bw: -2, tail: 9 },
  curious:     { hr: 21, hx: 3, eye: 1.08, beak: .22, smile: .2, bw: -1.6, lean: 4.5, wl: -3, wr: -12, px: 1.4, py: -.9, tail: 6 },
  thinking:    { hr: -15, hx: -1.6, lean: -3.5, py: -2.4, px: -1.6, bw: -2, br: -5, beak: .08, smile: -.2, wl: 13, wr: 4, lid: .2, tail: -4 },
  confused:    { hr: -18, hx: 1.6, br: 11, bw: -1, eye: 1.05, beak: .2, smile: -.35, px: -1.6, lean: 4, wl: 11, wr: -7, tail: -7 },
  surprised:   { eye: 1.32, beak: .92, smile: -.15, hy: -3, hr: -4, bob: -1.2, lean: -7, wl: -31, wr: -36, bw: -3.2, tail: 4 },
  worried:     { eye: 1.12, br: 13, bw: -1, hr: 8, hx: -1.2, lean: 2.5, sy: .98, wl: 16, wr: 9, smile: -.62, beak: .06, py: .6 },
  sad:         { lid: .46, py: 2.2, bw: 1.2, br: -12, smile: -1, bob: 2, sy: .93, hy: 1.8, hr: 7, hx: -1.6, lean: 3, wl: 18, wr: 11, tail: -12 },
  sleepy:      { lid: .72, py: 1.2, hr: 12, hy: 2.2, hx: 1.2, lean: 3, beak: .34, smile: -.2, sy: .97, bob: 1.2, wl: 11, wr: 5 },
  tired:       { lid: .56, py: 1.2, hy: 2.4, hr: 5, lean: -2.5, bw: 1, sy: .95, bob: 1.4, wl: 9, wr: 4, smile: -.42, beak: .06 },
  proud:       { hy: -3, hx: 1.2, hr: -4, lean: -4.5, sy: 1.05, lid: .3, smile: .85, beak: .05, bw: -1, wl: -20, wr: -13, tail: 10 },
  mischievous: { lid: .52, br: 9, smile: 1, beak: .12, hr: -14, hx: 2, lean: 3, px: 2.2, py: 1, wl: 5, wr: -26, blush: .3, tail: 11 },
  celebrating: { eye: 1.14, smile: 1, blush: .55, hy: -1.4, hr: -3, lean: -2 },
  dancing:     { smile: .85, beak: .3, lid: .2, blush: .35 },
  walking:     { smile: .32, beak: .06, hx: 1, lean: 1.5 },
  waving:      { smile: .9, beak: .28, hr: -9, hx: 1, lean: -2.5, lid: .28, wl: -10, wr: -64, blush: .3, tail: 7 },
  sleeping:    { lid: 1, arc: -1, hy: 3.4, hr: 16, hx: -1.8, lean: 3.5, bob: 1.6, sy: .94, wl: 8, wr: 4, tail: -8, beak: .1, smile: .15 },
  embarrassed: { lid: .52, py: 1.6, hr: -11, hx: -1.4, lean: 3, blush: 1, smile: .34, beak: .1, wl: 17, wr: 11, bw: .6, sy: .98 },
  wink:        { wink: 1, lid: .1, smile: .85, beak: .3, hr: -5, lean: -2, blush: .4, wl: -18, wr: -8, tail: 8, bob: -1 },
  laughing:    { lid: .95, arc: 1, smile: 1, beak: .9, bob: -2, sy: 1.03, hr: -6, hy: -1, lean: -3, wl: -14, wr: -14, blush: .5, tail: 9 },
  angry:       { eye: 1.05, br: 22, bw: -.4, smile: -1, beak: .06, hr: 2, lean: -2, sy: 1.02, wl: 24, wr: 24, tail: -4, px: 0, py: -.4 },
  loving:      { lid: .92, arc: 1, smile: 1, beak: .18, blush: .9, bob: -1.6, hr: 5, lean: 2, wl: -12, wr: -20, tail: 11 },
  shocked:     { eye: 1.45, beak: 1.1, smile: -.25, lean: -9, bob: -1.2, hy: -2.8, hr: 3, wl: -46, wr: -38, bw: -4, py: -.4, tail: 5 },
};

/* what floats beside the duck, if anything */
const FX = {
  thinking: 'think', confused: 'query', sleeping: 'zzz', sleepy: 'zzz',
  excited: 'spark', celebrating: 'spark', veryHappy: 'spark', mischievous: 'spark',
  laughing: 'spark', angry: 'anger', loving: 'heart', wink: 'spark',
};

/* ---------- keyframe tracks ----------
   For the states that are a sequence rather than a pose. Times are seconds;
   the track loops. Everything between two keys is eased, so a track is a
   storyboard rather than a stop-motion. */
const ease = (t) => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function track(keys, t) {
  const span = keys[keys.length - 1][0];
  const time = span > 0 ? t % span : 0;
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] <= time) i += 1;
  const [t0, a] = keys[i];
  const [t1, b] = keys[i + 1];
  const f = t1 === t0 ? 0 : ease((time - t0) / (t1 - t0));
  const out = {};
  Object.keys(a).forEach((k) => { out[k] = a[k]; });
  Object.keys(b).forEach((k) => { out[k] = lerp(a[k] || 0, b[k], f); });
  Object.keys(a).forEach((k) => { if (!(k in b)) out[k] = lerp(a[k], 0, f); });
  return out;
}

/* The signature dance: look around, bounce, sway, flap, hop, two foot moves,
   wings out, and a held final pose before it starts again. */
const DANCE = [
  [0.00, { hr: 0 }],
  [0.16, { hr: -15, px: -1.6 }],
  [0.32, { hr: 15, px: 1.6 }],
  [0.46, { bob: -4, sy: .04, hr: 0 }],
  [0.62, { lean: 7, hr: -6, wl: -14 }],
  [0.80, { lean: -7, hr: 6, wr: -14 }],
  [0.94, { lean: 0, wl: -32, wr: -32, beak: .3 }],
  [1.12, { bob: -9, wl: -26, wr: -26, sy: .06, fl: -1, fr: 1 }],
  [1.24, { bob: 0, sy: -.07 }],
  [1.38, { fl: -2.4, fr: 1.2, lean: -2 }],
  [1.52, { fl: 1.2, fr: -2.4, lean: 2 }],
  [1.70, { wl: -58, wr: -58, bob: -2, beak: .5, lean: 0 }],
  [1.92, { wl: -30, wr: -30, lid: .2, smile: .15, bob: -1 }],
  [2.20, { hr: 0 }],
];

/* A waddle: the weight shifts onto each foot in turn, which is the whole
   reason a duck's walk reads as a duck's walk. */
const WALK = [
  [0.00, { fl: 0, fr: 0, lean: 0 }],
  [0.18, { fl: -2.6, fr: 1.4, lean: 3.5, bob: -1.4, hr: -3, tail: 5 }],
  [0.36, { fl: 0, fr: 0, lean: 0, bob: 0 }],
  [0.54, { fl: 1.4, fr: -2.6, lean: -3.5, bob: -1.4, hr: 3, tail: -5 }],
  [0.72, { fl: 0, fr: 0, lean: 0 }],
];

const HOP = [
  [0.00, { bob: 0, sy: 0 }],
  [0.12, { bob: 1, sy: -.1, fl: 0 }],
  [0.30, { bob: -13, sy: .08, wl: -34, wr: -34 }],
  [0.48, { bob: 0, sy: -.1 }],
  [0.62, { bob: 0, sy: 0 }],
  [1.10, { bob: 0, sy: 0 }],
];

const STRETCH = [
  [0.00, {}],
  [0.50, { sy: .09, bob: -2.5, hy: -3, wl: -70, wr: -70, lid: .7, beak: .5 }],
  [1.00, { sy: .02, bob: -1, hy: -1, wl: -20, wr: -20, lid: .3 }],
  [1.60, {}],
];

const SHAKE = [
  [0.00, {}],
  [0.08, { lean: 5, hr: -9, wl: -18, wr: -18 }],
  [0.16, { lean: -5, hr: 9, wl: -22, wr: -22 }],
  [0.24, { lean: 5, hr: -9 }],
  [0.32, { lean: -4, hr: 7 }],
  [0.44, {}],
  [1.20, {}],
];

const PEEK = [
  [0.00, { bob: 26, lid: .4 }],
  [0.40, { bob: 26 }],
  [0.80, { bob: 2, hr: 8, eye: .1, px: 1.4 }],
  [1.40, { bob: 0, hr: 6, eye: .08 }],
  [2.00, { bob: 0 }],
];

const WAKE = [
  [0.00, { lid: 1, arc: -1, hy: 3.2, hr: 13, bob: 1.5, sy: -.05 }],
  [0.45, { lid: .8, hy: 2.4, hr: 8, beak: .55, sy: -.03 }],
  [0.90, { lid: .3, hy: -1, hr: 2, sy: .06, wl: -52, wr: -52, bob: -1.5 }],
  [1.30, { lid: .1, eye: .05, smile: .7, wl: -12, wr: -12 }],
  [1.80, { smile: .5 }],
];

const CELEBRATE = [
  [0.00, { bob: 0, sy: -.08, wl: -10, wr: -10 }],
  [0.22, { bob: -14, sy: .08, wl: -54, wr: -54, beak: .8 }],
  [0.44, { bob: -2, sy: -.06, wl: -30, wr: -30, beak: .5 }],
  [0.64, { bob: -11, sy: .06, wl: -52, wr: -52, beak: .75 }],
  [0.86, { bob: 0, sy: -.04, wl: -26, wr: -26 }],
  [1.20, { bob: -1, wl: -22, wr: -22, lid: .35 }],
];

const TRACKS = {
  dancing: DANCE, walking: WALK, hop: HOP, stretch: STRETCH,
  shake: SHAKE, peek: PEEK, wake: WAKE, celebrating: CELEBRATE,
};

/* ---------- motion laid over a pose ----------
   Breathing is always on, because a character that holds perfectly still is
   an illustration. Everything else belongs to its state. */
function motion(state, t) {
  const breath = {
    sy: Math.sin(t * 1.25) * .014,
    bob: Math.sin(t * 1.25) * .55,
    lean: Math.sin(t * .41) * .7,
    hr: Math.sin(t * .33) * 1.1,
  };
  const T = TRACKS[state];
  if (T) return add(breath, track(T, t));
  if (state === 'waving') return add(breath, { wr: Math.sin(t * 7.5) * 17, hr: Math.sin(t * 7.5) * 1.6 });
  if (state === 'excited') return add(breath, { bob: -Math.abs(Math.sin(t * 5.2)) * 2.4, wl: Math.sin(t * 11) * 13, wr: -Math.sin(t * 11) * 13 });
  if (state === 'happy' || state === 'veryHappy') return add(breath, { bob: Math.sin(t * 3.1) * .9, sy: Math.sin(t * 3.1) * .01 });
  if (state === 'laughing') return add(breath, { bob: Math.abs(Math.sin(t * 4.6)) * -2.2, sy: Math.sin(t * 4.6) * .022, beak: Math.abs(Math.sin(t * 4.6)) * .18, hr: Math.sin(t * 4.6) * 1.8 });
  if (state === 'angry') return add({ sy: Math.sin(t * 2.4) * .016, bob: Math.sin(t * 2.4) * .5 }, { lean: Math.sin(t * 9) * .8 });
  if (state === 'loving') return add(breath, { bob: Math.sin(t * 2) * 1.1, hr: Math.sin(t * 1) * 2 });
  if (state === 'wink') return add(breath, { bob: Math.sin(t * 3) * .8 });
  if (state === 'proud') return add(breath, { bob: Math.sin(t * 1.6) * .5 });
  if (state === 'sleeping') return add({ sy: Math.sin(t * .8) * .022, bob: Math.sin(t * .8) * .9 }, { hy: Math.sin(t * .8) * .7, beak: (Math.sin(t * .8) + 1) * .06 });
  if (state === 'sleepy') return add(breath, { hy: (1 + Math.sin(t * .75)) * .9, lid: Math.sin(t * .75) * .08, beak: Math.max(0, Math.sin(t * .52)) * .45 });
  if (state === 'thinking') return add(breath, { hy: Math.sin(t * 1.7) * .5, hr: Math.sin(t * 1.7) * 1.2 });
  if (state === 'mischievous') return add(breath, { lean: Math.sin(t * 2.1) * 1.6 });
  if (state === 'curious') return add(breath, { hr: Math.sin(t * 1.4) * 1.4 });
  if (state === 'worried') return add(breath, { hr: Math.sin(t * 2.6) * 1.1 });
  return breath;
}

/* ---------- idle behaviour ----------
   The duck is alive, not looping: it does one small thing, then goes back to
   standing. Each behaviour is a short track chosen at random, spaced far
   enough apart that the desk stays calm. */
const IDLE_BEHAVIOURS = [
  { dur: 2.0, keys: [[0, {}], [.5, { hr: 15, px: 1.6, eye: .05 }], [1.2, { hr: 15, px: 1.6 }], [1.7, { hr: -12, px: -1.4 }], [2.0, {}]] },
  { dur: 1.1, keys: [[0, {}], [.35, { wl: -26, wr: -8, sy: .02 }], [.7, { wl: -6, wr: -26 }], [1.1, {}]] },
  { dur: 1.3, keys: [[0, {}], [.4, { hr: 12, hy: -1 }], [.9, { hr: 12, hy: -1, lid: .3 }], [1.3, {}]] },
  { dur: 1.6, keys: [[0, {}], [.5, { tail: 12, lean: 2 }], [.9, { tail: -10, lean: -2 }], [1.6, {}]] },
  { dur: 1.6, keys: STRETCH },
  { dur: 1.2, keys: [[0, {}], [.3, { bob: -6, sy: .05 }], [.55, { bob: 0, sy: -.07 }], [.8, { bob: 0, sy: 1 }], [1.2, {}]] },
];

/* ---------- geometry ----------
   Pivots are named once here and used by both the artwork and the frame loop,
   so a part can never rotate about a point it was not drawn around. */
/* Large glossy eyes set wide, brows always present, and a rounded bill low on
   the face — the sheet's proportions, stated once. */
const FACES = {
  a: { eyeL: [38.8, 29.6], eyeR: [61.2, 29.6], er: 5.05, bw: 11.6, btop: 38.6, bh: 7.6, brow: true, lip: true, blush: [30.8, 41.5, 5.2, 3.3], nose: .4 },
};

const P = {
  neck: [50, 57],
  headC: [50, 34],
  bodyC: [50, 74],
  shL: [30, 54.6], shR: [70, 54.6],
  hinge: [50, 45.5],
  eyeL: [39, 31], eyeR: [61, 31],
  tail: [33, 78],
};

let seq = 0;

/* One stylesheet for the whole cast, injected once: the floating marks beside
   the duck are the only thing here CSS is better at than the frame loop. */
function ensureStyle() {
  if (document.getElementById('iv-duck-rig')) return;
  const s = document.createElement('style');
  s.id = 'iv-duck-rig';
  s.textContent = [
    '@keyframes iv-duck-zzz{0%{opacity:0;transform:translate(0,0) scale(.7)}18%{opacity:.9}100%{opacity:0;transform:translate(7px,-16px) scale(1.15)}}',
    '@keyframes iv-duck-spark{0%{opacity:0;transform:scale(.4) rotate(0deg)}30%{opacity:1}100%{opacity:0;transform:scale(1.25) rotate(70deg)}}',
    '@keyframes iv-duck-think{0%,100%{opacity:.35;transform:translateY(0)}50%{opacity:1;transform:translateY(-1.5px)}}',
    '.iv-duck-zzz>*{animation:iv-duck-zzz 2.8s var(--ease-standard,linear) infinite}',
    '.iv-duck-zzz>*:nth-child(2){animation-delay:.9s}',
    '.iv-duck-zzz>*:nth-child(3){animation-delay:1.8s}',
    '.iv-duck-spark>*{animation:iv-duck-spark 1.5s ease-out infinite;transform-origin:center}',
    '.iv-duck-spark>*:nth-child(2){animation-delay:.5s}',
    '.iv-duck-spark>*:nth-child(3){animation-delay:1s}',
    '.iv-duck-think>*{animation:iv-duck-think 1.8s ease-in-out infinite}',
    '.iv-duck-think>*:nth-child(2){animation-delay:.25s}',
    '.iv-duck-think>*:nth-child(3){animation-delay:.5s}',
    '@media (prefers-reduced-motion: reduce){.iv-duck-zzz>*,.iv-duck-spark>*,.iv-duck-think>*{animation:none;opacity:.8}}',
  ].join('');
  document.head.appendChild(s);
}

/* ---------- the frame loop ---------- */
/* Bill geometry, solved rather than drawn. Returns the upper plate, the lower
   plate and the mouth opening, all in head space. */
function bill(v, F) {
  const open = Math.max(0, Math.min(1.2, v.beak));
  const sm = Math.max(-1, Math.min(1, v.smile));
  const hw = F.bw - open * .7 + Math.min(0, sm) * .9;  /* open or downturned, it narrows */
  const top = F.btop;
  const my = top + F.bh - sm * 1.1;      /* the corners: up for happy, down for sad */
  const mid = my + 2.6 + sm * 5.4 + open * .3;  /* …against a middle that goes the other way */
  const lx = 50 - hw + 1.3;
  const rx = 50 + hw - 1.3;
  const n = (x) => x.toFixed(2);
  /* the mouth line: the edge the two plates share, so it is written once */
  const lipR = 'Q' + n(50 + hw * .45) + ' ' + n(mid + .9) + ' 50 ' + n(mid)
    + 'Q' + n(50 - hw * .45) + ' ' + n(mid + .9) + ' ' + n(lx) + ' ' + n(my);
  const up = 'M' + n(50 - hw) + ' ' + n(top)
    + 'Q50 ' + n(top - 2.1) + ' ' + n(50 + hw) + ' ' + n(top)
    + 'C' + n(50 + hw + .8) + ' ' + n(top + 2.9) + ' ' + n(rx + 1.5) + ' ' + n(my - 1.4) + ' ' + n(rx) + ' ' + n(my)
    + lipR
    + 'C' + n(lx - 1.5) + ' ' + n(my - 1.4) + ' ' + n(50 - hw - .8) + ' ' + n(top + 2.9) + ' ' + n(50 - hw) + ' ' + n(top) + 'Z';
  /* The lower plate is the mouth line, and its return edge is that same line
     pushed down by however far the bill is open — so at open = 0 the plate has
     no area at all and a shut bill is a single form, whatever the smile is
     doing to the corners. */
  const d = open * 8.6;
  const low = 'M' + n(rx) + ' ' + n(my) + lipR
    + 'Q' + n(50 - hw * .45) + ' ' + n(mid + .9 + d) + ' 50 ' + n(mid + d)
    + 'Q' + n(50 + hw * .45) + ' ' + n(mid + .9 + d) + ' ' + n(rx) + ' ' + n(my) + 'Z';
  const gate = Math.min(1, open * 3.2);
  return { up: up, low: low, lip: 'M' + n(rx) + ' ' + n(my) + lipR, sheen: 'M' + n(50 - hw + 2.6) + ' ' + n(top + 1.4) + 'q' + n(hw - 2.6) + ' -1.2 ' + n((hw - 2.6) * 2) + ' 0',
    mx: 50, my: my + 2.4, mrx: Math.max(0, hw - 3.4) * gate, mry: open * 4.6 };
}

function apply(r, v, F) {
  const t = (el, s) => { if (el) el.setAttribute('transform', s); };
  const B = bill(v, F);
  if (r.billUp) r.billUp.setAttribute('d', B.up);
  if (r.billLow) r.billLow.setAttribute('d', B.low);
  if (r.billLip) r.billLip.setAttribute('d', B.lip);
  if (r.billSheen) r.billSheen.setAttribute('d', B.sheen);
  if (r.mouth) {
    r.mouth.setAttribute('cx', String(B.mx));
    r.mouth.setAttribute('cy', B.my.toFixed(2));
    r.mouth.setAttribute('rx', Math.max(0, B.mrx).toFixed(2));
    r.mouth.setAttribute('ry', Math.max(0, B.mry).toFixed(2));
  }
  if (r.tongue) {
    r.tongue.setAttribute('cx', String(B.mx));
    r.tongue.setAttribute('cy', (B.my + B.mry * .42).toFixed(2));
    r.tongue.setAttribute('rx', Math.max(0, B.mrx * .52).toFixed(2));
    r.tongue.setAttribute('ry', Math.max(0, B.mry * .42).toFixed(2));
  }
  t(r.all, 'translate(0 ' + (v.bob - 7).toFixed(2) + ') rotate(' + v.lean.toFixed(2) + ' 50 88)');
  t(r.body, 'translate(' + P.bodyC[0] + ' ' + P.bodyC[1] + ') scale(1 ' + v.sy.toFixed(3) + ') translate(' + -P.bodyC[0] + ' ' + -P.bodyC[1] + ')');
  t(r.head, 'translate(' + v.hx.toFixed(2) + ' ' + v.hy.toFixed(2) + ') rotate(' + v.hr.toFixed(2) + ' ' + P.neck[0] + ' ' + P.neck[1] + ')');
  t(r.wingL, 'rotate(' + (-v.wl).toFixed(2) + ' ' + P.shL[0] + ' ' + P.shL[1] + ')');
  t(r.wingR, 'translate(' + v.wrx.toFixed(2) + ' ' + v.wry.toFixed(2) + ') rotate(' + v.wr.toFixed(2) + ' ' + P.shR[0] + ' ' + P.shR[1] + ')');
  t(r.beak, 'rotate(' + (-v.smile * 2.2).toFixed(2) + ' 50 43) translate(0 ' + (Math.max(0, -v.smile) * 1.1 - Math.max(0, v.smile) * .5).toFixed(2) + ')');
  t(r.beakLower, 'translate(0 ' + (Math.max(0, v.beak) * 4.6).toFixed(2) + ')');
  t(r.footL, 'translate(' + v.fl.toFixed(2) + ' 0)');
  t(r.footR, 'translate(' + v.fr.toFixed(2) + ' 0)');
  t(r.tail, 'rotate(' + v.tail.toFixed(2) + ' ' + P.tail[0] + ' ' + P.tail[1] + ')');

  ['L', 'R'].forEach((side) => {
    const c = side === 'L' ? F.eyeL : F.eyeR;
    t(r['eye' + side], 'translate(' + c[0] + ' ' + c[1] + ') scale(1 ' + v.eye.toFixed(3) + ') translate(' + -c[0] + ' ' + -c[1] + ')');
    t(r['pup' + side], 'translate(' + v.px.toFixed(2) + ' ' + v.py.toFixed(2) + ')');
    const shutSide = side === 'R' ? Math.max(v.lid, v.wink) : v.lid;
    const win = r['clip' + side];
    if (win) win.setAttribute('y', (c[1] - F.er * 1.7 + shutSide * F.er * 3.55).toFixed(2));
    t(r['brow' + side], 'translate(0 ' + v.bw.toFixed(2) + ') rotate(' + (side === 'L' ? -v.br : v.br).toFixed(2) + ' ' + c[0] + ' ' + (c[1] - 7) + ')');
    const arcUp = r['arcU' + side];
    const arcDn = r['arcD' + side];
    const shut = Math.max(0, (shutSide - .74) / .26);
    if (arcUp) arcUp.setAttribute('opacity', String(shut * Math.max(0, v.arc)));
    if (arcDn) arcDn.setAttribute('opacity', String(shut * Math.max(0, -v.arc)));
    if (r['eye' + side]) r['eye' + side].setAttribute('opacity', String(1 - shut * Math.abs(v.arc)));
  });

  if (r.blush) r.blush.setAttribute('opacity', v.blush.toFixed(2));
  if (r.shadow) {
    r.shadow.setAttribute('transform', 'translate(50 96) scale(' + Math.max(.55, 1 - v.bob * -0.022).toFixed(3) + ' 1) translate(-50 -96)');
    r.shadow.setAttribute('opacity', Math.max(.126, .42 + v.bob * 0.019).toFixed(3));
  }
}

function useRig(state, refs, frozen, over, talk, F) {
  React.useEffect(() => {
    const target = mix(REST, POSE[state] || TRACKS[state] ? (POSE[state] || {}) : {});
    const still = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (frozen != null || still) {
      const t = frozen == null ? 0 : frozen;
      apply(refs.current, mix(add(mix(REST, POSE[state]), frozen == null ? {} : motion(state, t)), over), F);
      return undefined;
    }

    let raf = 0;
    let cur = Object.assign({}, target);
    let last = performance.now();
    const t0 = last;
    /* a blink is 110ms, and comes in singles and occasional doubles */
    let blinkAt = t0 + 900 + Math.random() * 2600;
    let blinkTil = 0;
    let blinkAgain = false;
    /* one small idle behaviour at a time, well spaced */
    let behAt = t0 + 2600 + Math.random() * 3400;
    let beh = null;
    let behT0 = 0;

    const tick = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = (now - t0) / 1000;

      let want = add(target, motion(state, t));

      if (state === 'idle') {
        if (!beh && now >= behAt) {
          beh = IDLE_BEHAVIOURS[Math.floor(Math.random() * IDLE_BEHAVIOURS.length)];
          behT0 = now;
        }
        if (beh) {
          const bt = (now - behT0) / 1000;
          if (bt >= beh.dur) { beh = null; behAt = now + 3200 + Math.random() * 4200; }
          else want = add(want, track(beh.keys.concat([[beh.dur, {}]]), bt));
        }
      } else if (beh) { beh = null; }

      /* blinking is its own clock: it happens to the duck whatever it is doing,
         except when the eyes are already shut */
      if (now >= blinkAt && want.lid < .7) {
        blinkTil = now + 110;
        blinkAgain = Math.random() < 0.22;
        blinkAt = now + 2200 + Math.random() * 4200;
      }
      if (now < blinkTil) want = Object.assign({}, want, { lid: 1, arc: 0 });
      else if (blinkAgain && now < blinkTil + 150) { /* the gap between a double */ }
      else if (blinkAgain && now < blinkTil + 260) { want = Object.assign({}, want, { lid: 1, arc: 0 }); }
      else if (blinkAgain && now >= blinkTil + 260) blinkAgain = false;

      /* exponential approach — settles, never overshoots */
      const k = 1 - Math.exp(-dt * (state === 'idle' ? 11 : 13));
      Object.keys(REST).forEach((key) => {
        const to = key in want ? want[key] : REST[key];
        cur[key] = lerp(cur[key] == null ? to : cur[key], to, key === 'lid' ? Math.min(1, k * 2.4) : k);
      });

      /* the mouth moves on its own clock while a line is being said, over
         whatever the bill is already doing for the mood */
      const out = mix(cur, over);
      if (talk && talk.current) {
        out.beak = Math.max(out.beak, .1 + (.5 + .5 * Math.sin(t * 13.5)) * .42 + Math.sin(t * 5.1) * .06);
      }
      apply(refs.current, out, F);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state, frozen, over && JSON.stringify(over), F]);
}

/* ---------- the artwork ----------
   Drawn once, in three planes: a contact shadow, the body group, the head
   group. Parts are separated exactly where the rig needs to move them and
   nowhere else, so the silhouette holds together at 24px. */
function Duck(props) {
  const state = (props && props.state) || 'idle';
  const size = (props && props.size) || 96;
  const crop = props && props.crop;           /* 'head' for the expression sheet */
  const frozen = props && props.t != null && props.t !== '' ? Number(props.t) : null;
  const over = (props && props.pose) || null;
  const refs = React.useRef({});
  const talk = React.useRef(false);
  talk.current = !!(props && props.talk);
  const id = React.useMemo(() => 'd' + (seq += 1), []);
  React.useEffect(ensureStyle, []);
  const F = FACES[(props && props.face) || 'a'] || FACES.a;
  useRig(state, refs, frozen, over, talk, F);
  const set = (k) => (el) => { refs.current[k] = el; };
  const head = crop === 'head';
  const fx = head ? null : ((props && props.fx) || FX[state]);
  const box = head ? { vb: '14 0 72 66', w: size, h: Math.round(size * 66 / 72) } : { vb: '0 0 100 100', w: size, h: size };

  const eye = (side) => {
    const c = side === 'L' ? F.eyeL : F.eyeR;
    const r = F.er;
    return (
      <g key={side}>
        <g clipPath={'url(#' + id + 'e' + side + ')'}>
          <g ref={set('eye' + side)}>
            <ellipse cx={c[0]} cy={c[1]} rx={r * .82} ry={r} fill={C.ink} />
            {/* two highlights, upper right and lower left, as drawn */}
            <g ref={set('pup' + side)}>
              <circle cx={c[0] + r * .26} cy={c[1] - r * .34} r={r * .34} fill="#FFFFFF" />
              <circle cx={c[0] - r * .34} cy={c[1] + r * .42} r={r * .16} fill="#FFFFFF" opacity=".85" />
            </g>
          </g>
        </g>
        {/* shut: a thick line, bulging up for content and down for asleep */}
        <path ref={set('arcU' + side)} opacity="0" d={'M' + (c[0] - r * .95).toFixed(2) + ' ' + (c[1] + r * .45).toFixed(2) + 'q' + (r * .95).toFixed(2) + ' ' + (-r * 1.5).toFixed(2) + ' ' + (r * 1.9).toFixed(2) + ' 0'} fill="none" stroke={C.ink} strokeWidth="1.9" strokeLinecap="round" />
        <path ref={set('arcD' + side)} opacity="0" d={'M' + (c[0] - r * .95).toFixed(2) + ' ' + (c[1] - r * .3).toFixed(2) + 'q' + (r * .95).toFixed(2) + ' ' + (r * 1.35).toFixed(2) + ' ' + (r * 1.9).toFixed(2) + ' 0'} fill="none" stroke={C.ink} strokeWidth="1.9" strokeLinecap="round" />
        <g ref={set('brow' + side)}>
          <path d={'M' + (c[0] - r * .8).toFixed(2) + ' ' + (c[1] - r - 2.6).toFixed(2) + 'q' + (r * .8).toFixed(2) + ' -2 ' + (r * 1.6).toFixed(2) + ' 0'} fill="none" stroke={C.brow} strokeWidth="1.15" strokeLinecap="round" opacity=".95" />
        </g>
      </g>
    );
  };

  const marks = {
    zzz: (
      <g className="iv-duck-zzz" fill={C.ink} opacity=".55" fontFamily="var(--font-sans, sans-serif)" fontWeight="700">
        <text x="76" y="22" fontSize="9">z</text>
        <text x="82" y="14" fontSize="7">z</text>
        <text x="88" y="8" fontSize="5.5">z</text>
      </g>
    ),
    spark: (
      <g className="iv-duck-spark" fill={C.spark} opacity=".95">
        <path d="M80 14q.8 4 4.6 4.8q-3.8 .8-4.6 4.8q-.8-4-4.6-4.8q3.8-.8 4.6-4.8z" />
        <path d="M17 24q.6 3 3.4 3.6q-2.8 .6-3.4 3.6q-.6-3-3.4-3.6q2.8-.6 3.4-3.6z" />
        <path d="M88 36q.5 2.4 2.8 2.9q-2.3 .5-2.8 2.9q-.5-2.4-2.8-2.9q2.3-.5 2.8-2.9z" />
      </g>
    ),
    heart: (
      <g className="iv-duck-spark" fill={C.heart}>
        <path d="M82 12c1.8-2.4 5.4-1.4 5.4 1.6 0 2.6-3 5-5.4 7.2-2.4-2.2-5.4-4.6-5.4-7.2 0-3 3.6-4 5.4-1.6z" />
        <path d="M17 26c1.3-1.7 3.9-1 3.9 1.2 0 1.9-2.2 3.6-3.9 5.2-1.7-1.6-3.9-3.3-3.9-5.2 0-2.2 2.6-2.9 3.9-1.2z" />
        <path d="M89 34c1-1.3 3-.8 3 .9 0 1.5-1.7 2.8-3 4-1.3-1.2-3-2.5-3-4 0-1.7 2-2.2 3-.9z" />
      </g>
    ),
    anger: (
      <g className="iv-duck-think" fill="none" stroke={C.anger} strokeWidth="1.9" strokeLinecap="round">
        <path d="M78 14q3-2.4 0-4.8" />
        <path d="M85 18q3-2.4 0-4.8" />
        <path d="M81.5 24q3-2.4 0-4.8" />
      </g>
    ),
    think: (
      <g className="iv-duck-think" fill={C.line}>
        <circle cx="82" cy="24" r="2" />
        <circle cx="87" cy="18" r="2.6" />
        <circle cx="93" cy="11" r="3.2" />
      </g>
    ),
    query: (
      <g className="iv-duck-think" fill={C.line}>
        <text x="80" y="22" fontSize="15" fontFamily="var(--font-serif, serif)">?</text>
      </g>
    ),
  };

  return (
    <svg
      width={box.w}
      height={box.h}
      viewBox={box.vb}
      role="img"
      aria-label={props && props.label ? props.label : 'Baby Duck'}
      style={Object.assign({ display: 'block', overflow: head ? 'hidden' : 'visible' }, (props && props.style) || {})}
    >
      <defs>
        <radialGradient id={id + 'g'} gradientUnits="userSpaceOnUse" cx="34" cy="20" r="74">
          <stop offset="0" stopColor={C.lit} />
          <stop offset=".34" stopColor="#FEE38A" />
          <stop offset=".68" stopColor={C.body} />
          <stop offset="1" stopColor={C.deep} />
        </radialGradient>
        <radialGradient id={id + 'p'} gradientUnits="userSpaceOnUse" cx="40" cy="58" r="42">
          <stop offset="0" stopColor="#FFF6D6" />
          <stop offset=".5" stopColor={C.belly} />
          <stop offset="1" stopColor="#F7DE97" />
        </radialGradient>
        <linearGradient id={id + 'k'} gradientUnits="userSpaceOnUse" x1="42" y1="36" x2="58" y2="52">
          <stop offset="0" stopColor="#FBC474" />
          <stop offset=".5" stopColor={C.bill} />
          <stop offset="1" stopColor="#DF7F27" />
        </linearGradient>
        <clipPath id={id + 'eL'}>
          <rect ref={set('clipL')} x={F.eyeL[0] - F.er * 1.7} y={F.eyeL[1] - F.er * 1.7} width={F.er * 3.4} height={F.er * 3.6} />
        </clipPath>
        <clipPath id={id + 'eR'}>
          <rect ref={set('clipR')} x={F.eyeR[0] - F.er * 1.7} y={F.eyeR[1] - F.er * 1.7} width={F.er * 3.4} height={F.er * 3.6} />
        </clipPath>
        <radialGradient id={id + 's'} cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor="#7A6748" stopOpacity=".5" />
          <stop offset=".58" stopColor="#7A6748" stopOpacity=".2" />
          <stop offset="1" stopColor="#7A6748" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* one soft contact shadow, flat, as drawn */}
      <ellipse ref={set('shadow')} cx="50" cy="96" rx="25" ry="3.8" fill={'url(#' + id + 's)'} opacity=".42" />

      <g ref={set('all')}>
        {/* feet: three toes, webbed, drawn under the body with no legs showing */}
        <g ref={set('footL')}>
          <path d="M30.2 85.8C33.8 83.6 45 83.6 48.6 85.8C50.4 89.8 49.2 93.6 45.8 96.4C44.4 94 42.8 92.5 41.2 91.8C39.6 92.5 38 94 36.6 96.4C33.2 93.6 28.4 89.8 30.2 85.8Z"
            fill={'url(#' + id + 'k)'} stroke={C.edge} strokeWidth={LW} strokeOpacity=".5" strokeLinejoin="round" />
        </g>
        <g ref={set('footR')}>
          <path d="M51.4 85.8C55 83.6 66.2 83.6 69.8 85.8C71.6 89.8 66.8 93.6 63.4 96.4C62 94 60.4 92.5 58.8 91.8C57.2 92.5 55.6 94 54.2 96.4C50.8 93.6 49.6 89.8 51.4 85.8Z"
            fill={'url(#' + id + 'k)'} stroke={C.edge} strokeWidth={LW} strokeOpacity=".5" strokeLinejoin="round" />
        </g>

        {/* the tail, behind the body so only its tip shows */}
        <g ref={set('tail')}>
          <path d="M28 74C22.4 73.4 18.6 70.4 16.6 65C20.6 65.8 24 67.4 26.8 69.8C28.4 71.2 28.6 72.6 28 74Z"
            fill={'url(#' + id + 'g)'} stroke={C.edge} strokeWidth={LW} strokeOpacity={EO} strokeLinejoin="round" />
        </g>

        {/* the crown, behind the head: its base disappears into the silhouette */}
        <path d={CROWN} fill={'url(#' + id + 'g)'} stroke={C.edge} strokeWidth={LW} strokeOpacity={EO} strokeLinejoin="round" />

        {/* head and body are ONE shape, so there is no seam between them */}
        <g ref={set('body')}>
          <path d={SILH} fill={'url(#' + id + 'g)'} stroke={C.edge} strokeWidth={LW} strokeOpacity={EO} strokeLinejoin="round" />
          {/* the turn of the form away from the light, hugging the inside of
              the right edge — authored to the silhouette so it needs no clip */}
          <path
            d="M73.2 48.6C75.9 53.8 77.6 60.8 77.6 70.8C77.6 79.6 69.8 86.4 58.4 88.8C68 84.2 73.2 77.4 73.2 69.4C73.2 62.2 71.6 54.8 69.4 49.6ZM75.7 32.6C76 40 74.6 45.4 72 49.6C73.4 44.2 73.8 38.6 73.2 32.8C72.5 25.6 69 18.6 62.2 13.4C70.4 18 75.3 24.6 75.7 32.6Z"
            fill={C.core} opacity=".13" />
          {/* and the edge the light actually hits */}
          <path d="M27.4 25.6C31.6 16.2 39.4 9.4 50 8" fill="none" stroke="#FFFFFF" strokeWidth="1.5" strokeOpacity=".42" strokeLinecap="round" />
          <path d={BELLY} fill={'url(#' + id + 'p)'} />
          {/* the belly reads as a raised pad: one soft shade along its top */}
          <path d="M34.4 66.4C37.4 59.6 43.2 55.6 50 55.6C56.8 55.6 62.6 59.6 65.6 66.4" fill="none" stroke={C.core} strokeWidth="2" strokeOpacity=".09" strokeLinecap="round" />
        </g>

        {/* wings — flat, outlined, two feather notches at the tip */}
        <g ref={set('wingL')}>
          <path d="M30.4 53.8C21 55.6 13.6 61.6 9.8 70.8C8.2 74.8 9.6 78 13.2 79.2C15.4 77 16.9 74.3 17.7 71.1C19.6 73.5 21.8 74.4 24.2 73.7C24.9 70.8 24.9 67.9 24.2 65.2C27 61.2 29 57.4 30.4 53.8Z"
            fill={'url(#' + id + 'g)'} stroke={C.edge} strokeWidth={LW} strokeOpacity={EO} strokeLinejoin="round" />
          <path d="M26.8 59.8C21 62.6 16.4 67.2 13.4 73.6" fill="none" stroke="#FFFFFF" strokeWidth="1.2" strokeOpacity=".3" strokeLinecap="round" />
        </g>
        <g ref={set('wingR')}>
          <path d="M69.6 53.8C79 55.6 86.4 61.6 90.2 70.8C91.8 74.8 90.4 78 86.8 79.2C84.6 77 83.1 74.3 82.3 71.1C80.4 73.5 78.2 74.4 75.8 73.7C75.1 70.8 75.1 67.9 75.8 65.2C73 61.2 71 57.4 69.6 53.8Z"
            fill={'url(#' + id + 'g)'} stroke={C.edge} strokeWidth={LW} strokeOpacity={EO} strokeLinejoin="round" />
          <path d="M78 62.6C81.4 65.6 83.8 69.2 85.2 73.4" fill="none" stroke={C.core} strokeWidth="1.2" strokeOpacity=".12" strokeLinecap="round" />
        </g>

        {/* the face: one group, so a head tilt moves all of it together */}
        <g ref={set('head')}>
          <g ref={set('blush')} opacity="0">
            <ellipse cx={F.blush[0]} cy={F.blush[1]} rx={F.blush[2]} ry={F.blush[3]} fill={C.blush} />
            <ellipse cx={100 - F.blush[0]} cy={F.blush[1]} rx={F.blush[2]} ry={F.blush[3]} fill={C.blush} />
          </g>

          {/* the bill: two plates sharing one mouth line, both solved per
              frame, so a smile, a frown, an open mouth and talking are all
              the same object at different values */}
          <g ref={set('beak')}>
            <ellipse ref={set('mouth')} cx="50" cy="46" rx="8" ry="0" fill={C.mouth} />
            <ellipse ref={set('tongue')} cx="50" cy="48.4" rx="4.4" ry="0" fill={C.tongue} />
            <g ref={set('beakLower')}>
              <path ref={set('billLow')} d="" fill={C.billD} stroke={C.edge} strokeWidth={LW} strokeOpacity=".45" strokeLinejoin="round" />
            </g>
            <path ref={set('billUp')} d="" fill={'url(#' + id + 'k)'} stroke={C.edge} strokeWidth={LW} strokeOpacity=".5" strokeLinejoin="round" />
            <path ref={set('billSheen')} d="" fill="none" stroke="#FFFFFF" strokeWidth="1.1" strokeOpacity=".4" strokeLinecap="round" />
            <path ref={set('billLip')} d="" fill="none" stroke={C.crease} strokeWidth=".9" strokeOpacity=".95" strokeLinecap="round" />
          </g>

          {eye('L')}
          {eye('R')}
        </g>
      </g>

      {fx && marks[fx] ? marks[fx] : null}
    </svg>
  );
}


/* ---------- the sheets ----------
   A specification page wants a hundred cells of the same character, and a
   hundred separate mounts is a hundred React roots — enough to lock a tab.
   These render one grid per mount instead. The page keeps every heading and
   every paragraph in its own markup; only the generated cells live here. */
const T = {
  /* 11px uppercase at the system's own label tracking — its one sanctioned
     use of the smallest step */
  eyebrow: { fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-secondary)' },
  label: { fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)', textAlign: 'center' },
  note: { fontFamily: 'var(--font-sans)', fontSize: 11, lineHeight: 1.4, color: 'var(--text-muted)', textAlign: 'center', textWrap: 'pretty' },
  card: { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, padding: '12px 8px 11px', borderRadius: 'var(--radius-md)', background: 'var(--surface-paper)', border: '1px solid var(--border-hairline)', boxShadow: 'var(--highlight-soft), var(--shadow-xs)' },
};
const grid = (min, gap) => ({ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(' + min + 'px, 1fr))', gap: gap || 12 });

function Faces({ items }) {
  return (
    <div style={grid(132)}>
      {(items || []).map((f, i) => (
        <div key={f.key + i} style={T.card}>
          <Duck size={104} state={f.key} t={0} />
          <span style={T.label}>{f.label}</span>
          <span style={T.note}>{f.note}</span>
        </div>
      ))}
    </div>
  );
}

function Poses({ items }) {
  return (
    <div style={grid(132)}>
      {(items || []).map((p, i) => (
        <div key={p.key + i} style={Object.assign({}, T.card, { gap: 4, background: 'var(--surface-card)', padding: '34px 8px 12px' })}>
          <Duck size={122} state={p.key} t={p.t} />
          <span style={T.label}>{p.label}</span>
        </div>
      ))}
    </div>
  );
}

/* The one sheet that is alive: nineteen states at the size they appear on the
   desk, which is the only test that counts. */
function Library({ items }) {
  return (
    <div style={grid(248)}>
      {(items || []).map((l) => (
        <div key={l.key} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 16px 12px 8px', borderRadius: 'var(--radius-md)', background: 'var(--surface-paper)', border: '1px solid var(--border-hairline)', boxShadow: 'var(--highlight-soft), var(--shadow-xs)' }}>
          <Duck size={84} state={l.key} />
          <span style={{ minWidth: 0 }}>
            <span style={{ display: 'block', fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-md)', fontWeight: 'var(--fw-semibold)', color: 'var(--text-title)' }}>{l.label}</span>
            <span style={{ display: 'block', marginTop: 1, fontFamily: 'var(--font-sans)', fontSize: 11, lineHeight: 1.4, color: 'var(--text-muted)', textWrap: 'pretty' }}>{l.trigger}</span>
          </span>
        </div>
      ))}
    </div>
  );
}

function Boards({ items }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {(items || []).map((b) => (
        <div key={b.title} style={{ padding: '18px 20px 16px', borderRadius: 'var(--radius-card)', background: 'var(--surface-card)', border: '1px solid var(--border-hairline)', boxShadow: 'var(--highlight-soft), var(--shadow-xs)' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
            <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'var(--fs-title-sm)', fontWeight: 'var(--fw-medium)', color: 'var(--text-title)' }}>{b.title}</span>
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--accent)', whiteSpace: 'nowrap' }}>{b.dur}</span>
            <span style={{ flex: '1 1 200px', minWidth: 0, fontFamily: 'var(--font-sans)', fontSize: 'var(--fs-body-sm)', color: 'var(--text-muted)', textWrap: 'pretty' }}>{b.note}</span>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {b.frames.map((f, i) => (
              <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3, width: 102, padding: '18px 5px 9px', borderRadius: 'var(--radius-md)', background: 'var(--surface-sunken)' }}>
                <Duck size={84} state={f.state} t={f.t} pose={f.pose} />
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, letterSpacing: '.06em', fontVariantNumeric: 'tabular-nums', fontWeight: 'var(--fw-semibold)', color: 'var(--text-secondary)' }}>{f.at}</span>
                <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, lineHeight: 1.35, color: 'var(--text-muted)', textAlign: 'center' }}>{f.cap}</span>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Construction({ items }) {
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      {(items || []).map((c, i) => (
        <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, width: 100 }}>
          <Duck size={96} state={c.key} t={0} pose={c.pose} />
          <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, lineHeight: 1.35, fontWeight: 'var(--fw-medium)', color: 'var(--text-secondary)', textAlign: 'center' }}>{c.label}</span>
        </div>
      ))}
    </div>
  );
}

function Sampler({ face, title, note }) {
  const row = ['idle', 'happy', 'sad', 'surprised', 'curious', 'sleepy'];
  return (
    <div style={{ fontFamily: 'var(--font-sans)', padding: 26, display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <span style={{ display: 'block', fontSize: 'var(--fs-label-sm)', letterSpacing: 'var(--ls-label-sm)', textTransform: 'uppercase', fontWeight: 'var(--fw-semibold)', color: 'var(--text-muted)' }}>{title}</span>
        <span style={{ display: 'block', marginTop: 4, fontSize: 'var(--fs-body-md)', lineHeight: 'var(--lh-body-md)', color: 'var(--text-secondary)', textWrap: 'pretty', maxWidth: 460 }}>{note}</span>
      </div>
      <div style={{ display: 'flex', gap: 24, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', width: 230, height: 230, borderRadius: 'var(--radius-card)', background: 'var(--surface-paper)', border: '1px solid var(--border-hairline)', boxShadow: 'var(--highlight-soft), var(--shadow-xs)' }}>
          <Duck size={210} face={face} state="idle" talk={false} />
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'center', width: 230, height: 230, borderRadius: 'var(--radius-card)', background: 'var(--surface-paper)', border: '1px solid var(--border-hairline)', boxShadow: 'var(--highlight-soft), var(--shadow-xs)' }}>
          <Duck size={210} face={face} state="happy" talk />
        </div>
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {row.map((k) => (
          <div key={k} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, width: 112, padding: '10px 6px 8px', borderRadius: 'var(--radius-md)', background: 'var(--surface-paper)', border: '1px solid var(--border-hairline)' }}>
            <Duck size={104} face={face} state={k} t={0} />
            <span style={{ fontFamily: 'var(--font-sans)', fontSize: 11, color: 'var(--text-muted)' }}>{k}</span>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 14, alignItems: 'flex-end', padding: '14px 16px', borderRadius: 'var(--radius-md)', background: 'var(--surface-sunken)' }}>
        <Duck size={84} face={face} state="idle" />
        <Duck size={84} face={face} state="happy" talk />
        <Duck size={56} face={face} state="idle" />
        <Duck size={34} face={face} state="idle" />
        <span style={{ fontSize: 11, color: 'var(--text-muted)', paddingBottom: 8 }}>at desk size, and smaller</span>
      </div>
    </div>
  );
}

const STATES = Object.keys(POSE);
/* the nineteen the character sheet is built on, in sheet order */
const SHEET = ['idle', 'happy', 'wink', 'excited', 'laughing', 'curious', 'thinking', 'confused', 'surprised', 'worried', 'sad', 'angry', 'sleepy', 'tired', 'proud', 'mischievous', 'loving', 'veryHappy', 'celebrating', 'dancing', 'walking', 'waving', 'sleeping'];
const SEQUENCES = ['hop', 'stretch', 'shake', 'peek', 'wake'];

/* A loader, for hosts that need the module present before the app asks for it. */
function Loader() { React.useEffect(ensureStyle, []); return null; }

/* ---------- the material, exported ----------
   The spec page printed this palette and the line's width by hand, and every
   change to the drawing quietly falsified the card. It reads them from here
   now, in the order the form is actually built up. */
const SWATCHES = [
  { name: 'Body', hex: C.body, note: 'the flat ground' },
  { name: 'Lit', hex: C.lit, note: 'gradient, upper left' },
  { name: 'Deep', hex: C.deep, note: 'gradient, far edge' },
  { name: 'Core', hex: C.core, note: 'the shade on the far flank' },
  { name: 'Edge', hex: C.edge, note: 'the line, at 28%' },
  { name: 'Belly', hex: C.belly, note: 'the raised pad' },
  { name: 'Bill', hex: C.bill, note: 'gradient, upper plate' },
  { name: 'Bill deep', hex: C.billD, note: 'the lower plate' },
  { name: 'Crease', hex: C.crease, note: 'the mouth line' },
  { name: 'Mouth', hex: C.mouth, note: 'behind the bill' },
  { name: 'Eye', hex: C.ink, note: 'the oval' },
  { name: 'Brow', hex: C.brow, note: 'most of the expression' },
  { name: 'Blush', hex: C.blush, note: 'the cheeks' },
  { name: 'Tongue', hex: C.tongue, note: 'inside an open bill' },
  { name: 'Shadow', hex: '#7A6748', note: 'the contact shadow' },
];

window.IVDUCK = {
  MATERIAL: { lineWidth: LW, lineOpacity: EO, lightAt: [34, 20], swatches: SWATCHES },
  SWATCHES: SWATCHES,
  Duck: Duck,
  Loader: Loader,
  Faces: Faces,
  Sampler: Sampler,
  FACES: FACES,
  Poses: Poses,
  Library: Library,
  Boards: Boards,
  Construction: Construction,
  STATES: STATES,
  SHEET: SHEET,
  SEQUENCES: SEQUENCES,
  POSE: POSE,
  REST: REST,
  TRACKS: TRACKS,
  PIVOTS: P,
  COLOURS: C,
  FX: FX,
  /* What the desk shows when something happens. The keys are the event names
     the app already says things about, so a reaction and a line always agree. */
  FOR_EVENT: {
    timerStart: 'proud', timerStop: 'happy', timerLong: 'thinking',
    created: 'celebrating', paid: 'veryHappy', sent: 'happy', viewed: 'curious',
    earnings: 'proud', record: 'dancing', deleted: 'sad', unpaid: 'worried',
    installed: 'excited', oops: 'confused',
    welcome: 'waving', poke: 'mischievous', look: 'curious',
    greet: 'wink', joke: 'laughing', thanks: 'loving', blocked: 'angry',
    idleLong: 'sleepy', asleep: 'sleeping', waking: 'wake',
  },
  /* How long a reaction is held before the duck goes back to standing. */
  HOLD: { dancing: 4600, celebrating: 3400, wake: 2000, waving: 2600, mischievous: 2400 },
};
})();
