/* Package the extension into something a person can actually install.
 *
 * It was a folder inside public/, which meant two wrong things at once: the
 * source was served as part of the website, and there was nothing to download
 * — you had to know to clone the repo and point Load unpacked at a
 * subdirectory. It lives at extension/ now, and this produces the zip the
 * /extension page offers.
 *
 * The checks are the point. A manifest that names a file which is not there,
 * or an icon of the wrong size, fails at chrome://extensions with a message
 * that does not say which — so it fails here instead, where it says exactly.
 *
 *   node scripts/build-extension.mjs
 */

import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const run = promisify(execFile);
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'extension');
const OUT = path.join(ROOT, 'public', 'involets-extension.zip');

const manifest = JSON.parse(await readFile(path.join(SRC, 'manifest.json'), 'utf8'));
const problems = [];

/* Manifest V2 has been unloadable in Chrome since 2024. */
if (manifest.manifest_version !== 3) problems.push('manifest_version must be 3');

/* Every path the manifest names has to exist, or the load fails with a
   message that does not name the file. */
const referenced = [
  manifest.action?.default_popup,
  manifest.background?.service_worker,
  ...Object.values(manifest.action?.default_icon || {}),
  ...Object.values(manifest.icons || {}),
].filter(Boolean);

for (const rel of [...new Set(referenced)]) {
  try { await stat(path.join(SRC, rel)); }
  catch { problems.push(`manifest names ${rel}, which is not in extension/`); }
}

/* An icon whose real dimensions differ from its key is silently rescaled or
   rejected depending on the surface, which is worse than either. */
for (const [size, rel] of Object.entries(manifest.icons || {})) {
  try {
    const buf = await readFile(path.join(SRC, rel));
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    if (w !== Number(size) || h !== Number(size)) {
      problems.push(`${rel} is ${w}x${h}, declared as ${size}x${size}`);
    }
  } catch { /* the missing-file check above already reported it */ }
}

/* The popup cannot use inline script under the extension CSP; it has to load
   a file. This is the mistake that produces a blank popup and no error.
   Guarded, because a popup the manifest names but that does not exist is
   already reported above and must not crash the report on its way out. */
try {
  const popup = await readFile(path.join(SRC, manifest.action.default_popup), 'utf8');
  if (/<script(?![^>]*\ssrc=)[^>]*>[\s\S]*?\S[\s\S]*?<\/script>/i.test(popup)) {
    problems.push('popup has an inline <script>; the extension CSP forbids it');
  }
} catch { /* reported by the missing-file check */ }

if (problems.length) {
  console.error('The extension would not load:\n');
  problems.forEach((p) => console.error('  - ' + p));
  process.exit(1);
}

await mkdir(path.dirname(OUT), { recursive: true });
/* -r from inside extension/, so the zip has no wrapping directory — Chrome
   wants the manifest at the root of the archive. */
await run('zip', ['-qr', OUT, '.', '-x', '.*', '__MACOSX/*'], { cwd: SRC });

const { size } = await stat(OUT);
console.log(`involets-extension.zip  ${(size / 1024).toFixed(1)} KB  (v${manifest.version})`);
console.log(`  ${[...new Set(referenced)].length} referenced files present, icons the size they claim`);
