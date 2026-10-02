/* The desk's app icons, drawn inline for the site.
 *
 * Read straight out of public/app/involets-icons.jsx at build time (the
 * tile colours FC, the light tiles FC_LIGHT, the FLAT table and the duotone
 * glyphs DUO_GLYPH), so the drawn desk on the home page and the live desk
 * wear one set of icons and cannot drift apart. Each object is a plain
 * literal in that file; it is cut out by name and evaluated on its own.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(ROOT, 'public/app/involets-icons.jsx'), 'utf8');

function literal(name) {
  const at = SRC.indexOf('const ' + name + ' = ');
  if (at === -1) throw new Error('involets-icons.jsx has no ' + name);
  const open = SRC.indexOf('{', at);
  let depth = 0;
  for (let i = open; i < SRC.length; i += 1) {
    const ch = SRC[i];
    if (ch === '/' && SRC[i + 1] === '*') { i = SRC.indexOf('*/', i + 2) + 1; continue; }
    if (ch === '"' || ch === "'") { i = SRC.indexOf(ch, i + 1); continue; }
    if (ch === '{') depth += 1;
    if (ch === '}') { depth -= 1; if (depth === 0) return new Function('return ' + SRC.slice(open, i + 1))(); }
  }
  throw new Error('unbalanced ' + name);
}

const FC = literal('FC');
const FC_LIGHT = literal('FC_LIGHT');
const FLAT = literal('FLAT');
const DUO = literal('DUO_GLYPH');
const R = 13;
const SQUIRCLE = 'M' + R + ' 0h' + (64 - 2 * R) + 'a' + R + ' ' + R + ' 0 0 1 ' + R + ' ' + R + 'v' + (64 - 2 * R) + 'a' + R + ' ' + R + ' 0 0 1 -' + R + ' ' + R + 'h-' + (64 - 2 * R) + 'a' + R + ' ' + R + ' 0 0 1 -' + R + ' -' + R + 'V' + R + 'a' + R + ' ' + R + ' 0 0 1 ' + R + ' -' + R + 'z';

/* An app's icon as an inline <svg>, the same drawing AppIcon makes. */
export function iconSvg(key, size) {
  const f = FLAT[key];
  if (!f) throw new Error('no icon for ' + key);
  const ink = FC_LIGHT[f[0]] ? '#111216' : '#FFFFFF';
  const g = DUO[f[1]];
  return `<svg class="app-img" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true"><path d="${SQUIRCLE}" fill="${FC[f[0]]}"/><g transform="translate(14 14) scale(0.140625)"><path d="${g[0]}" fill="${ink}" fill-opacity=".35"/><path d="${g[1]}" fill="${ink}"/></g></svg>`;
}
