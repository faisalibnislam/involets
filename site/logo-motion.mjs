/* The logo in motion: two reveals built from the current artwork.
 *
 *   logoMotion('signature')   the full logo, 1.8 s
 *   logoMotion('short')       the symbol alone, 0.6 s
 *
 * Each returns an inline <svg> that IS the finished logo: the paths are read
 * out of public/app/logo/*.svg at build time, never copied, so a change to
 * the artwork arrives here by itself. site/logo-motion.js moves it, by
 * uncovering each ring with a mask and lifting the letters into place; at
 * the last frame every mask and transform is taken off again, so what is left
 * is the file. Without the script the logo simply stands there, complete.
 *
 * Used by /brand only (site/brand.mjs). To use it on another page: put the
 * markup in the body, load /site/logo-motion.js in the head, then
 * IVLogoMotion.mount(svg).play().
 *
 * THE MOVEMENT. Three of the symbol's rings are open and run three quarters of
 * a turn, each from a quarter hour (12, 3 and 9 o'clock); the fourth is
 * closed. So every ring is swept clockwise like a clock hand, and the closed
 * one, the only full turn, finishes last.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (name) => {
  const src = fs.readFileSync(path.join(ROOT, 'public/app/logo', name), 'utf8');
  const box = /viewBox="([^"]+)"/.exec(src)[1];
  const paths = [...src.matchAll(/<path[^>]*\sd="([^"]+)"[^>]*\sfill="([^"]+)"/g)].map((m) => ({ d: m[1], fill: m[2] }));
  return { box, paths };
};
const FULL = read('involets-full.svg');
const MARK = read('involets-mark.svg');
if (FULL.paths.length !== 12 || MARK.paths.length !== 4) throw new Error('The logo artwork changed shape: check site/logo-motion.mjs against it.');

/* The rings, in the order the artwork draws them: centre, where the hand
   starts (degrees, 0 at 3 o'clock) and how far it turns. */
const RINGS = [
  { name: 'Top left', cx: 73.3, cy: 73.8, from: -90, sweep: 270 },
  { name: 'Bottom left', cx: 73.3, cy: 221.63, from: 180, sweep: 270 },
  { name: 'Top right', cx: 220.72, cy: 74.3, from: 0, sweep: 270 },
  { name: 'Bottom right', cx: 220.85, cy: 221.35, from: -90, sweep: 360 },
];

const SWEEP = [0.45, 0.05, 0.25, 1];     /* a hand that sets off gently and settles */
const RISE = [0.22, 0.61, 0.36, 1];      /* the site's own --ease-standard */

/* Milliseconds. rings: [start, length] in artwork order. */
export const REVEALS = {
  signature: {
    duration: 1800,
    rings: [[0, 760], [280, 760], [140, 760], [420, 1380]],
    letters: { start: 700, step: 97, length: 420, rise: 28 },
  },
  short: {
    duration: 600,
    rings: [[0, 460], [60, 460], [30, 460], [90, 510]],
    letters: null,
  },
};

let serial = 0;
export function logoMotion(kind, { cls = '', attrs = '' } = {}) {
  const r = REVEALS[kind];
  const art = kind === 'signature' ? FULL : MARK;
  const letters = art.paths.slice(0, -4), rings = art.paths.slice(-4);
  const id = 'lm' + (serial += 1);
  const tracks = {
    duration: r.duration,
    rings: r.rings.map(([at, len], i) => ({ at, len, sweep: RINGS[i].sweep, ease: SWEEP })),
    letters: letters.map((_, i) => ({ at: r.letters.start + i * r.letters.step, len: r.letters.length, rise: r.letters.rise, ease: RISE })),
  };
  const [, , w, h] = art.box.split(' ');
  return `<svg class="lm ${cls}" viewBox="${art.box}" width="${w}" height="${h}" fill="none" role="img" aria-label="Involets" data-logo-motion="${JSON.stringify(tracks).replace(/"/g, '&quot;')}"${attrs ? ' ' + attrs : ''}>`
    + `<defs>${RINGS.map((k, i) => `<mask id="${id}-${i}" maskUnits="userSpaceOnUse" x="-20" y="-20" width="340" height="340"><circle cx="${k.cx}" cy="${k.cy}" r="53.8" stroke="#fff" stroke-width="50" pathLength="360" transform="rotate(${k.from} ${k.cx} ${k.cy})"/></mask>`).join('')}</defs>`
    + letters.map((p) => `<g data-letter><path d="${p.d}" fill="${p.fill}"/></g>`).join('')
    + rings.map((p, i) => `<g data-ring="${id}-${i}"><path d="${p.d}" fill="${p.fill}"/></g>`).join('')
    + '</svg>';
}

/* The same timings as bars, for the chart under a player. */
export function lanes(kind) {
  const r = REVEALS[kind], out = [];
  [0, 2, 1, 3].forEach((i) => out.push({ label: RINGS[i].name + ' ring', at: r.rings[i][0], len: r.rings[i][1], full: RINGS[i].sweep === 360 }));
  if (r.letters) out.push({ label: 'Eight letters', at: r.letters.start, len: 7 * r.letters.step + r.letters.length });
  return out;
}
