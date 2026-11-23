/* The native Android app's drawings, written from the site's own:
 *
 *   node android-native/scripts/assets.mjs
 *
 * - The Lucide icons the screens use (node_modules/lucide-static), as vector
 *   drawables that keep Lucide's stroke: 2 wide, round ends and joins, drawn
 *   in black and tinted by whatever draws them (Compose's Icon tints).
 * - The desk's app icons (FLAT in public/app/involets-icons.jsx): each app's
 *   Phosphor duotone glyph, read out of that file, as `app_<name>`; the round
 *   tile under it is drawn in Compose (AppTile) in the desk's own colour.
 * - The wordmark and the mark (public/app/logo), filled black, tinted too.
 * - Google's four-colour G, which its brand rules ask for unchanged.
 * - The launcher icon: public/icons/icon.svg taken apart into an adaptive
 *   icon, its gradient as the background and the white mark as the
 *   foreground, with a monochrome layer for themed icons; the same mark is
 *   the status bar icon.
 *
 * VectorDrawable knows paths only, so circles, rectangles, lines and
 * polylines are written as paths here. The output is committed
 * (app/src/main/res/drawable) so Gradle needs nothing else; run this again
 * when an icon is added to ICONS or a drawing changes. Lucide comes from the
 * repository's node_modules (`npm install` at the root), or LUCIDE=<dir>. */
import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const RES = path.join(ROOT, 'android-native', 'app', 'src', 'main', 'res');
const LUCIDE = process.env.LUCIDE || path.join(ROOT, 'node_modules/lucide-static/icons');

export const ICONS = [
  'chevron-left', 'chevron-right', 'chevron-down', 'chevron-up', 'play', 'square', 'ellipsis', 'ellipsis-vertical', 'plus',
  'clock', 'timer', 'calendar', 'calendar-days', 'folder-plus', 'cloud-off', 'log-out', 'x', 'check', 'building-2', 'user',
  'scan-qr-code', 'external-link', 'trash-2', 'pencil', 'refresh-cw', 'circle-alert', 'mail', 'key-round', 'house', 'bell',
  'search', 'share', 'send', 'circle-check', 'undo-2', 'archive', 'file-text', 'download', 'minus', 'chevrons-up-down',
  'lock', 'image', 'paperclip', 'arrow-up', 'list-filter', 'rotate-ccw', 'users', 'folder', 'receipt-text',
  'circle-dollar-sign', 'arrow-right', 'arrow-left', 'layout-grid', 'triangle-alert', 'repeat', 'settings', 'globe',
  'archive-restore', 'circle-plus', 'circle-minus', 'arrow-up-right', 'copy', 'eye', 'phone', 'link', 'palette',
  'life-buoy', 'store', 'shield-check', 'smartphone', 'tablet', 'monitor', 'laptop', 'wallet', 'bell-ring', 'hash',
  'chart-column', 'menu', 'keyboard',
];

/* app id → its Phosphor glyph, as FLAT names them (the tile colour is in Kotlin) */
export const APPS = {
  dashboard: 'squares-four', time: 'clock', projects: 'folder-simple', clients: 'users', invoices: 'receipt',
  reports: 'chart-bar', search: 'magnifying-glass', brand: 'paint-brush', support: 'lifebuoy', settings: 'gear-six',
  trash: 'trash', appstore: 'handbag', wallpaper: 'image',
};

const attrs = (s) => Object.fromEntries([...s.matchAll(/([\w:-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));
const n = (v) => Number(v || 0);

/* One SVG shape as path data. */
function shapeToPath(tag, a) {
  switch (tag) {
    case 'path': return a.d;
    case 'circle': {
      const [cx, cy, r] = [n(a.cx), n(a.cy), n(a.r)];
      return `M${cx - r},${cy}a${r},${r} 0 1,0 ${2 * r},0a${r},${r} 0 1,0 ${-2 * r},0`;
    }
    case 'ellipse': {
      const [cx, cy, rx, ry] = [n(a.cx), n(a.cy), n(a.rx), n(a.ry)];
      return `M${cx - rx},${cy}a${rx},${ry} 0 1,0 ${2 * rx},0a${rx},${ry} 0 1,0 ${-2 * rx},0`;
    }
    case 'rect': {
      const [x, y, w, h] = [n(a.x), n(a.y), n(a.width), n(a.height)];
      const rx = Math.min(n(a.rx || a.ry), w / 2), ry = Math.min(n(a.ry || a.rx), h / 2);
      if (!rx) return `M${x},${y}h${w}v${h}h${-w}z`;
      return `M${x + rx},${y}h${w - 2 * rx}a${rx},${ry} 0 0,1 ${rx},${ry}v${h - 2 * ry}a${rx},${ry} 0 0,1 ${-rx},${ry}`
        + `h${-(w - 2 * rx)}a${rx},${ry} 0 0,1 ${-rx},${-ry}v${-(h - 2 * ry)}a${rx},${ry} 0 0,1 ${rx},${-ry}z`;
    }
    case 'line': return `M${n(a.x1)},${n(a.y1)}L${n(a.x2)},${n(a.y2)}`;
    case 'polyline':
    case 'polygon': {
      const pts = a.points.trim().split(/[\s,]+/).map(Number);
      let d = `M${pts[0]},${pts[1]}`;
      for (let i = 2; i < pts.length; i += 2) d += `L${pts[i]},${pts[i + 1]}`;
      return tag === 'polygon' ? d + 'z' : d;
    }
    default: return null;
  }
}

function shapes(svg) {
  return [...svg.matchAll(/<(path|circle|ellipse|rect|line|polyline|polygon)\b([^>]*?)\/?>/g)]
    .map((m) => ({ tag: m[1], a: attrs(m[2]) }))
    .map((s) => ({ ...s, d: shapeToPath(s.tag, s.a) }))
    .filter((s) => s.d);
}

const HEAD = '<!-- Written by android-native/scripts/assets.mjs. Do not edit by hand. -->';
const vector = (w, h, vw, vh, body, extra = '') =>
  `<?xml version="1.0" encoding="utf-8"?>\n${HEAD}\n`
  + `<vector xmlns:android="http://schemas.android.com/apk/res/android"${extra}\n    android:width="${w}dp" android:height="${h}dp"\n`
  + `    android:viewportWidth="${vw}" android:viewportHeight="${vh}">\n${body}</vector>\n`;

const DRAW = path.join(RES, 'drawable');
await mkdir(DRAW, { recursive: true });
await mkdir(path.join(RES, 'mipmap-anydpi-v26'), { recursive: true });
/* start clean: what this script wrote before and no longer writes goes */
for (const f of await readdir(DRAW)) {
  const text = await readFile(path.join(DRAW, f), 'utf8').catch(() => '');
  if (text.includes(HEAD)) await rm(path.join(DRAW, f));
}

const stroke = (svg, color) => shapes(svg).map((s) =>
  `  <path android:pathData="${s.d}"\n      android:strokeColor="${color}" android:strokeWidth="2"\n`
  + `      android:strokeLineCap="round" android:strokeLineJoin="round" android:fillColor="#00000000"/>\n`).join('');

/* Lucide: stroked, 24 by 24. */
for (const name of ICONS) {
  const svg = await readFile(path.join(LUCIDE, name + '.svg'), 'utf8');
  await writeFile(path.join(DRAW, 'ic_' + name.replace(/-/g, '_') + '.xml'), vector(24, 24, 24, 24, stroke(svg, '#FF000000')));
}

/* The widget's and the notification's marks, white: a launcher draws a
   RemoteViews layout and does not always tint. */
for (const [name, file] of [['play', 'ic_white_play'], ['square', 'ic_white_stop'], ['plus', 'ic_white_plus']]) {
  const svg = await readFile(path.join(LUCIDE, name + '.svg'), 'utf8');
  await writeFile(path.join(DRAW, file + '.xml'), vector(24, 24, 24, 24, stroke(svg, '#FFFFFFFF')));
}

/* The desk's app glyphs: duotone, the body at 35% of the ink. */
{
  const src = await readFile(path.join(ROOT, 'public/app/involets-icons.jsx'), 'utf8');
  const table = (name) => {
    const at = src.indexOf('const ' + name + ' = {');
    const end = src.indexOf('\n};', at);
    return new Function('return ' + src.slice(src.indexOf('{', at), end + 2))();
  };
  const flat = table('FLAT_GLYPH');
  const duo = table('DUO_GLYPH');
  for (const [app, glyph] of Object.entries(APPS)) {
    const body = duo[glyph]
      ? `  <path android:pathData="${duo[glyph][0]}" android:fillColor="#59000000"/>\n  <path android:pathData="${duo[glyph][1]}" android:fillColor="#FF000000"/>\n`
      : `  <path android:pathData="${flat[glyph]}" android:fillColor="#FF000000"/>\n`;
    await writeFile(path.join(DRAW, 'app_' + app + '.xml'), vector(24, 24, 256, 256, body));
  }
}

/* The logo: filled. */
const logo = async (file) => {
  const svg = (await readFile(path.join(ROOT, 'public/app/logo', file), 'utf8')).replace(/<metadata>[\s\S]*?<\/metadata>/g, '');
  const box = attrs(svg.match(/<svg\b([^>]*)>/)[1]).viewBox.split(/\s+/).map(Number);
  return { box, paths: shapes(svg) };
};
const fill = (paths, color) => paths.map((s) =>
  `  <path android:pathData="${s.d}" android:fillColor="${color}"${s.a['fill-rule'] === 'evenodd' ? ' android:fillType="evenOdd"' : ''}/>\n`).join('');

const full = await logo('involets-full.svg');
await writeFile(path.join(DRAW, 'wordmark.xml'),
  vector(Math.round(24 * full.box[2] / full.box[3]), 24, full.box[2], full.box[3], fill(full.paths, '#FF000000')));
const mark = await logo('involets-mark.svg');
await writeFile(path.join(DRAW, 'mark.xml'), vector(24, 24, mark.box[2], mark.box[3], fill(mark.paths, '#FF000000')));

/* Google's G, in its own colours. */
await writeFile(path.join(DRAW, 'google_g.xml'), vector(18, 18, 48, 48,
  '  <path android:fillColor="#EA4335" android:pathData="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>\n'
  + '  <path android:fillColor="#4285F4" android:pathData="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>\n'
  + '  <path android:fillColor="#FBBC05" android:pathData="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>\n'
  + '  <path android:fillColor="#34A853" android:pathData="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>\n'));

/* The launcher icon. An adaptive icon is 108dp, of which the launcher shows
   at most the middle 72 and may cut it to a 66dp circle, so the mark is drawn
   58dp wide in the middle of it. The background is icon.svg's own gradient. */
const iconSvg = await readFile(path.join(ROOT, 'public/icons/icon.svg'), 'utf8');
const stops = [...iconSvg.matchAll(/<stop offset="([^"]+)" stop-color="([^"]+)"/g)].map((m) => ({ offset: m[1], color: m[2] }));
await writeFile(path.join(DRAW, 'ic_launcher_background.xml'),
  `<?xml version="1.0" encoding="utf-8"?>\n${HEAD}\n`
  + `<vector xmlns:android="http://schemas.android.com/apk/res/android" xmlns:aapt="http://schemas.android.com/aapt"\n`
  + `    android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">\n`
  + `  <path android:pathData="M0,0h108v108h-108z">\n    <aapt:attr name="android:fillColor">\n`
  + `      <gradient android:type="linear" android:startX="0" android:startY="0" android:endX="0" android:endY="108">\n`
  + stops.map((s) => `        <item android:offset="${Number(s.offset)}" android:color="${s.color}"/>\n`).join('')
  + `      </gradient>\n    </aapt:attr>\n  </path>\n</vector>\n`);

const markWide = 58;
const scale = markWide / mark.box[2];
const tx = (108 - mark.box[2] * scale) / 2, ty = (108 - mark.box[3] * scale) / 2;
const group = (color) => `  <group android:translateX="${tx.toFixed(3)}" android:translateY="${ty.toFixed(3)}" android:scaleX="${scale.toFixed(5)}" android:scaleY="${scale.toFixed(5)}">\n`
  + fill(mark.paths, color).replace(/^/gm, '  ').replace(/  $/, '') + '  </group>\n';
await writeFile(path.join(DRAW, 'ic_launcher_foreground.xml'), vector(108, 108, 108, 108, group('#FFFFFFFF')));
await writeFile(path.join(DRAW, 'ic_launcher_monochrome.xml'), vector(108, 108, 108, 108, group('#FF000000')));
const adaptive = `<?xml version="1.0" encoding="utf-8"?>\n${HEAD}\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n`
  + `  <background android:drawable="@drawable/ic_launcher_background"/>\n  <foreground android:drawable="@drawable/ic_launcher_foreground"/>\n`
  + `  <monochrome android:drawable="@drawable/ic_launcher_monochrome"/>\n</adaptive-icon>\n`;
await writeFile(path.join(RES, 'mipmap-anydpi-v26', 'ic_launcher.xml'), adaptive);
await writeFile(path.join(RES, 'mipmap-anydpi-v26', 'ic_launcher_round.xml'), adaptive);

/* The status bar's icon: the mark alone, white on nothing, as Android asks. */
await writeFile(path.join(DRAW, 'ic_stat_involets.xml'), vector(24, 24, mark.box[2], mark.box[3], fill(mark.paths, '#FFFFFFFF')));

console.log(`res/drawable: ${ICONS.length} icons, ${Object.keys(APPS).length} app glyphs, wordmark, mark, google_g, launcher icon, status icon`);
