/* The one version number, for every platform at once.
 *
 *   node scripts/version.mjs release patch "What changed" ["More" …]
 *   node scripts/version.mjs release update "…"     a big change
 *   node scripts/version.mjs release major "…"      a new generation
 *   node scripts/version.mjs next patch             say what that would make, change nothing
 *   node scripts/version.mjs                        write version.json's number everywhere again
 *   node scripts/version.mjs --check                fail if any platform disagrees, or the
 *                                                   number or the history is wrong
 *
 * Involets has one number, #.#.## (MAJOR.UPDATE.PATCH; the rules and the
 * arithmetic are in scripts/lib/version.mjs, tested by version.test.mjs), and
 * the desk, the Chrome extension, the Mac app, the iPhone and iPad app and the
 * Android app all ship with it together. It changes only here, only through
 * `release`, and only when the owner calls a release: an ordinary commit never
 * moves it. Nobody types the new number; the kind of release decides it, and a
 * number that is invalid, already released or not above the current one is
 * refused.
 *
 * version.json holds the current number; releases.json every release, newest
 * first (version, date, type, changes), which CHANGELOG.md is written from.
 * This writes the number into each platform's own file:
 *
 *   public/app/involets-chrome.jsx   APP_VERSION, shown in About Involets
 *   extension/manifest.json          version_name as written; version without
 *                                    leading zeros (2.0.00 becomes 2.0.0),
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
import { KINDS, isReleased, compare, next, kindOf, refuse, chromeVersion } from './lib/version.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VERSION_FILE = path.join(ROOT, 'version.json');
const RELEASES_FILE = path.join(ROOT, 'releases.json');
const CHANGELOG_FILE = path.join(ROOT, 'CHANGELOG.md');

const TARGETS = (version) => [
  ['public/app/involets-chrome.jsx', /const APP_VERSION = '[^']*';/, `const APP_VERSION = '${version}';`],
  ['extension/manifest.json', /"version": "[^"]*",(\s*)"version_name": "[^"]*",|"version": "[^"]*",/,
    `"version": "${chromeVersion(version)}",$1"version_name": "${version}",`],
  ['ios/project.yml', /MARKETING_VERSION: "[^"]*"/, `MARKETING_VERSION: "${version}"`],
  ['android/app/build.gradle.kts', /versionName = "[^"]*"/, `versionName = "${version}"`],
];

const fail = (why) => { console.error(why); process.exit(1); };
const readJSON = async (p) => JSON.parse(await readFile(p, 'utf8'));

/* Problems with the history itself: newest first, strictly descending, every
   entry complete, and every version #.#.## (or an old one from before the
   rule, LAST_BEFORE_RULE). */
function historyProblems(releases, current) {
  const out = [];
  if (!releases.length) return ['releases.json has no releases'];
  if (releases[0].version !== current) out.push(`version.json says ${current} but the newest release is ${releases[0].version}`);
  releases.forEach((r, i) => {
    if (!r.version || !/^\d{4}-\d{2}-\d{2}$/.test(r.date || '') || !KINDS.includes(r.type) || !(r.changes || []).length)
      out.push(`release ${i + 1} (${r.version || '?'}) needs a version, a date, a type and changes`);
    else if (!isReleased(r.version)) out.push(`${r.version} is not #.#.##`);
    else if (i && compare(releases[i - 1].version, r.version) <= 0) out.push(`${releases[i - 1].version} is listed above ${r.version} but is not newer`);
  });
  return out;
}

/* Writes the number into every platform; with check, only reports. */
async function sync(version, check) {
  let wrong = 0;
  for (const [rel, find, replace] of TARGETS(version)) {
    const p = path.join(ROOT, rel);
    const was = await readFile(p, 'utf8');
    if (!find.test(was)) fail(`${rel}: no version found to write`);
    /* the manifest's first form has a $1 (the gap between the two keys); the
       second does not, so give it the manifest's own two-space indent */
    const now = was.replace(find, (...m) => replace.replace('$1', m[1] ?? '\n  '));
    if (now === was) continue;
    if (check) { console.error(`${rel} is not ${version}`); wrong += 1; continue; }
    await writeFile(p, now);
    console.log(`${rel}: ${version}`);
  }
  return wrong;
}

function changelog(releases) {
  const kind = { major: 'Major release', update: 'Big update', patch: 'Small update' };
  return '# Changelog\n\n'
    + 'Every release of Involets, newest first. Written by `node scripts/version.mjs` from\n'
    + '`releases.json`; edit that file, not this one.\n'
    + releases.map((r) => `\n## ${r.version} (${r.date})\n\n${kind[r.type]}\n\n${r.changes.map((c) => `- ${c}`).join('\n')}\n`).join('');
}

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const [cmd, ...rest] = process.argv.slice(2);
const stored = await readJSON(VERSION_FILE);
const { releases } = await readJSON(RELEASES_FILE);
const current = stored.version;

if (cmd === 'next') {
  const kind = rest[0];
  if (!KINDS.includes(kind)) fail(`Say which kind: ${KINDS.join(', ')}.`);
  console.log(next(current, kind));
} else if (cmd === 'release') {
  const [kind, ...changes] = rest;
  if (!KINDS.includes(kind)) fail(`Say which kind of release: ${KINDS.join(', ')}.`);
  const notes = changes.map((c) => c.trim()).filter(Boolean);
  if (!notes.length) fail('Say what changed: each change is its own argument, in quotes.');
  const problems = historyProblems(releases, current);
  if (problems.length) fail(problems.join('\n'));
  const version = next(current, kind);
  const why = refuse(version, current, releases.map((r) => r.version));
  if (why) fail(why);
  /* the type recorded is what the step was: a patch that carried is an update or a major */
  const type = kindOf(current, version);
  const entry = { version, date: today(), type, changes: notes };
  await sync(version, false);
  await writeFile(RELEASES_FILE, JSON.stringify({ releases: [entry, ...releases] }, null, 2) + '\n');
  await writeFile(VERSION_FILE, JSON.stringify({ ...stored, version }, null, 2) + '\n');
  await writeFile(CHANGELOG_FILE, changelog([entry, ...releases]));
  console.log(`version.json: ${current} -> ${version} (${type === kind ? kind : `${kind}, which carries into a ${type}`})`);
} else if (cmd === '--check') {
  const problems = historyProblems(releases, current);
  if ((await readFile(CHANGELOG_FILE, 'utf8').catch(() => '')) !== changelog(releases)) problems.push('CHANGELOG.md is not what releases.json says; run node scripts/version.mjs');
  const wrong = await sync(current, true);
  if (problems.length || wrong) fail(problems.join('\n') || 'the platforms disagree');
  console.log(`every platform is ${current}`);
} else if (!cmd) {
  await sync(current, false);
  await writeFile(CHANGELOG_FILE, changelog(releases));
} else {
  fail(`The number is never typed in: use "release patch|update|major" with what changed (scripts/version.mjs says how).`);
}
