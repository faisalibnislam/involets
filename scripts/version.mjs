/* The one version number, for every platform at once.
 *
 *   node scripts/version.mjs            write version.json's number everywhere
 *   node scripts/version.mjs 1.13.01    set it, then write it everywhere
 *   node scripts/version.mjs --check    fail if any platform disagrees
 *
 * Involets has one number, #.#.## (the first a once-in-a-while big release,
 * the second a big change, the last two a minor release), and the desk, the
 * Chrome extension, the Mac app, the iPhone and iPad app and the Android app
 * all ship with it together. version.json holds it; this writes it into each
 * platform's own file:
 *
 *   public/app/involets-chrome.jsx   APP_VERSION, shown in About Involets
 *   extension/manifest.json          version_name as written; version without
 *                                    leading zeros (1.13.00 becomes 1.13.0),
 *                                    because Chrome compares that one and
 *                                    refuses a part written with a leading zero
 *   macos/build.sh                   reads version_name for CFBundleShortVersionString
 *   ios/project.yml                  MARKETING_VERSION
 *   android/app/build.gradle.kts     versionName
 *
 * The site's footer reads version.json itself (site/layout.mjs). The stores'
 * hidden build numbers (CFBundleVersion, versionCode) are the time of the
 * build and are nobody's to read; they only ever go up. */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FORMAT = /^\d+\.\d+\.\d{2}$/;

const arg = process.argv[2];
const check = arg === '--check';
const file = path.join(ROOT, 'version.json');
const stored = JSON.parse(await readFile(file, 'utf8'));
const version = arg && !check ? arg : stored.version;
if (!FORMAT.test(version)) {
  console.error(`"${version}" is not #.#.## (for example 1.13.00).`);
  process.exit(1);
}
/* what Chrome compares: each part as a plain integer */
const chrome = version.split('.').map((n) => String(Number(n))).join('.');

const targets = [
  ['public/app/involets-chrome.jsx', /const APP_VERSION = '[^']*';/, `const APP_VERSION = '${version}';`],
  ['extension/manifest.json', /"version": "[^"]*",(\s*)"version_name": "[^"]*",|"version": "[^"]*",/,
    `"version": "${chrome}",$1"version_name": "${version}",`],
  ['ios/project.yml', /MARKETING_VERSION: "[^"]*"/, `MARKETING_VERSION: "${version}"`],
  ['android/app/build.gradle.kts', /versionName = "[^"]*"/, `versionName = "${version}"`],
];

let wrong = 0;
for (const [rel, find, replace] of targets) {
  const p = path.join(ROOT, rel);
  const was = await readFile(p, 'utf8');
  if (!find.test(was)) { console.error(`${rel}: no version found to write`); process.exit(1); }
  /* the manifest's first form has a $1 (the gap between the two keys); the
     second does not, so give it the manifest's own two-space indent */
  const now = was.replace(find, (...m) => replace.replace('$1', m[1] ?? '\n  '));
  if (now === was) continue;
  if (check) { console.error(`${rel} is not ${version}`); wrong += 1; continue; }
  await writeFile(p, now);
  console.log(`${rel}: ${version}`);
}
if (check) {
  if (wrong) process.exit(1);
  console.log(`every platform is ${version}`);
} else if (version !== stored.version) {
  await writeFile(file, JSON.stringify({ ...stored, version }, null, 2) + '\n');
  console.log(`version.json: ${version}`);
}
