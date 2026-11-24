/* The one version number, for every platform at once.
 *
 *   node scripts/version.mjs prepare
 *       what has changed since the last release, and what a small or a big
 *       update would make; changes nothing
 *   node scripts/version.mjs release patch  --summary "…" [--added "…"] [--improved "…"] [--fixed "…"] [--breaking "…"]
 *   node scripts/version.mjs release update --summary "…" …
 *   node scripts/version.mjs release major --major-authorized --summary "…" …
 *       make the release: work out the number, record it, write it everywhere
 *   node scripts/version.mjs tag
 *       once the release is committed: tag that commit v<version>
 *   node scripts/version.mjs next patch|update|major
 *       say what that release would make; changes nothing
 *   node scripts/version.mjs
 *       write version.json's number everywhere again, and CHANGELOG.md
 *   node scripts/version.mjs --check
 *       fail if any platform disagrees, or the number or the history is wrong
 *
 * Involets has one number, MAJOR.UPDATE.PATCH (the rules are in
 * scripts/lib/version.mjs, tested by version.test.mjs), and every platform
 * ships with it. It changes only through `release`, and only when the owner
 * asks for a release: an ordinary commit, a fix or a feature never moves it.
 * Nobody types the new number; the kind of release decides it, and one that
 * is invalid, already released or not above the current one is refused. A
 * major release needs --major-authorized, which is passed only when the owner
 * has asked for a major release in so many words; when they ask for a release
 * without saying which, Claude Code reads `prepare` and picks patch or update
 * (patch when in doubt), never major.
 *
 * version.json holds the current number; releases.json every release, newest
 * first (version, date, type, summary, added, improved, fixed, breaking, and
 * the commit or tag), which CHANGELOG.md is written from. A release writes
 * every file or none. The number goes into each platform's own file:
 *
 *   public/app/involets-chrome.jsx   APP_VERSION, shown in About Involets
 *   extension/manifest.json          version_name as written; version as plain
 *                                    integers (1.14.07 becomes 1.14.7), because
 *                                    Chrome compares that one, refuses a leading
 *                                    zero and allows at most 65535 a part
 *   macos/build.sh                   reads version_name for CFBundleShortVersionString
 *   ios/project.yml                  MARKETING_VERSION
 *   ios-native/project.yml           MARKETING_VERSION (the native iPhone and
 *                                    iPad app, November 2026; android-native/
 *                                    and macos-native/ read version.json)
 *   android/app/build.gradle.kts     versionName
 *
 * The site's footer reads version.json itself (site/layout.mjs), and its pages
 * are committed, so a release rebuilds them (scripts/build-site.mjs) and
 * --check compares the home page's footer. The stores'
 * hidden build numbers (CFBundleVersion, versionCode) are the time of the
 * build and are nobody's to read; they only ever go up, and Sparkle compares
 * those, not this. */
import { readFile, writeFile, rename, mkdtemp, rm } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  KINDS, KIND_NAMES, validateVersion, compareVersions, nextVersion, incrementPatch, incrementUpdate, refuse, chromeVersion,
} from './lib/version.mjs';

/* INVOLETS_ROOT lets the tests run this against a copy */
const ROOT = process.env.INVOLETS_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = (rel) => path.join(ROOT, rel);

const TARGETS = (version) => [
  ['public/app/involets-chrome.jsx', /const APP_VERSION = '[^']*';/, `const APP_VERSION = '${version}';`],
  ['extension/manifest.json', /"version": "[^"]*",(\s*)"version_name": "[^"]*",|"version": "[^"]*",/,
    `"version": "${chromeVersion(version)}",$1"version_name": "${version}",`],
  ['ios/project.yml', /MARKETING_VERSION: "[^"]*"/, `MARKETING_VERSION: "${version}"`],
  ['ios-native/project.yml', /MARKETING_VERSION: "[^"]*"/, `MARKETING_VERSION: "${version}"`],
  ['android/app/build.gradle.kts', /versionName = "[^"]*"/, `versionName = "${version}"`],
];

class Refused extends Error {}
const readJSON = async (rel) => JSON.parse(await readFile(at(rel), 'utf8'));
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trimEnd();
const gitOk = (...args) => { try { return git(...args); } catch { return null; } };

/* Problems with the history: newest first, strictly descending, no version
   twice, each entry complete. */
function historyProblems(releases, current) {
  const out = [];
  if (!releases.length) return ['releases.json has no releases'];
  if (releases[0].version !== current) out.push(`version.json says ${current} but the newest release is ${releases[0].version}`);
  releases.forEach((r, i) => {
    if (!validateVersion(r.version)) out.push(`release ${i + 1}: "${r.version}" is not a version`);
    else if (i && validateVersion(releases[i - 1].version) && compareVersions(releases[i - 1].version, r.version) <= 0)
      out.push(`${releases[i - 1].version} is listed above ${r.version} but is not newer`);
    if (!/^\d{4}-\d{2}-\d{2}/.test(r.date || '')) out.push(`${r.version}: no date`);
    if (!KINDS.includes(r.type)) out.push(`${r.version}: type must be ${KINDS.join(', ')}`);
    if (!r.summary && !['added', 'improved', 'fixed', 'breaking'].some((k) => (r[k] || []).length)) out.push(`${r.version}: says nothing about what changed`);
  });
  return out;
}

/* The new text of each platform file for `version`: [path, before, after].
   A Vercel build is given no ios/ or android/ (.vercelignore), so --check
   passes skipMissing and compares what is there; a release needs them all. */
async function platformFiles(version, { skipMissing = false } = {}) {
  const out = [];
  for (const [rel, find, replace] of TARGETS(version)) {
    if (skipMissing && !existsSync(at(rel))) continue;
    const was = await readFile(at(rel), 'utf8');
    if (!find.test(was)) throw new Refused(`${rel}: no version found to write`);
    /* the manifest's first form has a $1 (the gap between the two keys); the
       second does not, so give it the manifest's own two-space indent */
    out.push([rel, was, was.replace(find, (...m) => replace.replace('$1', m[1] ?? '\n  '))]);
  }
  return out;
}

/* Writes every file or none: each is written into one staging folder first,
   then all are renamed into place; if a rename fails, the ones already moved
   are put back as they were. */
async function writeAll(files) {
  const changed = files.filter(([, was, now]) => was !== now);
  const stage = await mkdtemp(at('.release-'));
  const staged = (i) => path.join(stage, String(i));
  const done = [];
  try {
    for (const [i, [, , now]] of changed.entries()) await writeFile(staged(i), now);
    for (const [i, [rel, was]] of changed.entries()) { await rename(staged(i), at(rel)); done.push([rel, was]); }
  } catch (e) {
    for (const [rel, was] of done) await writeFile(at(rel), was);
    throw e;
  } finally {
    await rm(stage, { recursive: true, force: true });
  }
  return changed.map(([rel]) => rel);
}

function changelog(releases) {
  const section = (title, items) => (items && items.length ? `\n${title}:\n\n${items.map((c) => `- ${c}`).join('\n')}\n` : '');
  return '# Changelog\n\n'
    + 'Every release of Involets, newest first. Written by `node scripts/version.mjs` from\n'
    + '`releases.json`; change that file, never this one.\n'
    + releases.map((r) => {
      const when = r.date.length > 10 ? r.date.slice(0, 16).replace('T', ' ') + ' UTC' : r.date;
      const ref = [r.tag && `tag \`${r.tag}\``, r.commit && `commit \`${r.commit}\``].filter(Boolean).join(', ');
      return `\n## Version ${r.version} — ${KIND_NAMES[r.type]}\n\n${when}${ref ? ` · ${ref}` : ''}\n`
        + (r.summary ? `\n${r.summary}\n` : '')
        + section('Added', r.added) + section('Improved', r.improved) + section('Fixed', r.fixed)
        + section('Breaking changes', r.breaking);
    }).join('');
}

/* --name value pairs, repeatable */
function options(args) {
  const o = { added: [], improved: [], fixed: [], breaking: [], flags: new Set() };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--major-authorized') { o.flags.add(a); continue; }
    const m = a.match(/^--(summary|added|improved|fixed|breaking)$/);
    if (!m) throw new Refused(`What is "${a}"? Use --summary, --added, --improved, --fixed, --breaking.`);
    const v = (args[++i] || '').trim();
    if (!v) throw new Refused(`${a} needs some words after it`);
    if (m[1] === 'summary') o.summary = v; else o[m[1]].push(v);
  }
  return o;
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  const stored = await readJSON('version.json');
  const { releases } = await readJSON('releases.json');
  const current = stored.version;

  if (cmd === 'next') {
    const kind = rest[0];
    if (!KINDS.includes(kind)) throw new Refused(`Say which kind: ${KINDS.join(', ')}.`);
    console.log(nextVersion(current, kind, { majorAuthorized: kind === 'major' }) + (kind === 'major' ? ' (only on the owner\'s explicit instruction)' : ''));
    return;
  }

  if (cmd === 'prepare') {
    const last = releases[0];
    const since = last.tag && gitOk('rev-parse', '-q', '--verify', `refs/tags/${last.tag}`) ? last.tag : last.commit;
    console.log(`Current version: ${current} (${KIND_NAMES[last.type]}, ${last.date.slice(0, 10)})`);
    console.log(`A small update would make ${incrementPatch(current)}; a big update ${incrementUpdate(current)}.`);
    const log = since && gitOk('log', '--format=%h %s', `${since}..HEAD`);
    console.log(log === null || !since ? '\nThe last release has no commit or tag to compare against.' : log ? `\nCommits since ${current}:\n${log}` : `\nNothing has been committed since ${current}.`);
    const dirty = gitOk('status', '--porcelain');
    if (dirty) console.log('\nNot committed yet:\n' + dirty);
    return;
  }

  if (cmd === 'release') {
    const [kind, ...args] = rest;
    if (!KINDS.includes(kind)) throw new Refused(`Say which kind of release: ${KINDS.join(', ')}.`);
    const o = options(args);
    if (kind === 'major' && !o.flags.has('--major-authorized')) throw new Refused('A major release needs the owner\'s explicit instruction: pass --major-authorized only then.');
    if (kind !== 'major' && o.flags.has('--major-authorized')) throw new Refused('--major-authorized belongs to a major release only.');
    if (!o.summary && !o.added.length && !o.improved.length && !o.fixed.length && !o.breaking.length)
      throw new Refused('Say what changed: --summary, and --added, --improved, --fixed or --breaking for each item.');
    const problems = historyProblems(releases, current);
    if (problems.length) throw new Refused(problems.join('\n'));
    const version = nextVersion(current, kind, { majorAuthorized: o.flags.has('--major-authorized') });
    const why = refuse(version, current, releases.map((r) => r.version));
    if (why) throw new Refused(why);
    const tag = `v${version}`;
    if (gitOk('rev-parse', '-q', '--verify', `refs/tags/${tag}`)) throw new Refused(`The tag ${tag} already exists.`);
    const entry = {
      version, date: new Date().toISOString(), type: kind,
      ...(o.summary ? { summary: o.summary } : {}),
      ...Object.fromEntries(['added', 'improved', 'fixed', 'breaking'].filter((k) => o[k].length).map((k) => [k, o[k]])),
      tag,
    };
    const all = [entry, ...releases];
    const read = async (rel) => readFile(at(rel), 'utf8');
    /* everything is worked out before anything is written */
    const files = [
      ...(await platformFiles(version)),
      ['releases.json', await read('releases.json'), JSON.stringify({ releases: all }, null, 2) + '\n'],
      ['CHANGELOG.md', await read('CHANGELOG.md').catch(() => ''), changelog(all)],
      ['version.json', await read('version.json'), JSON.stringify({ ...stored, version }, null, 2) + '\n'],
    ];
    for (const rel of await writeAll(files)) console.log(`${rel}: ${version}`);
    /* the site's pages carry the number in their footer; they are rebuilt
       after the version files, and --check notices if that did not happen */
    if (existsSync(at('scripts/build-site.mjs'))) {
      const site = spawnSync(process.execPath, [at('scripts/build-site.mjs')], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
      if (site.status !== 0) throw new Refused(`${version} is written, but the site was not rebuilt: run node scripts/build-site.mjs.`);
      console.log(`the site's pages: ${version}`);
    }
    console.log(`\n${current} -> ${version}, ${KIND_NAMES[kind].toLowerCase()}. Commit it, then: node scripts/version.mjs tag`);
    return;
  }

  if (cmd === 'tag') {
    const last = releases[0];
    const tag = last.tag || `v${current}`;
    if (gitOk('status', '--porcelain')) throw new Refused('Commit the release first: the tag goes on a commit with nothing left over.');
    const committed = JSON.parse(git('show', 'HEAD:version.json')).version;
    if (committed !== current) throw new Refused(`The last commit has version ${committed}, not ${current}.`);
    if (gitOk('rev-parse', '-q', '--verify', `refs/tags/${tag}`)) throw new Refused(`The tag ${tag} already exists.`);
    git('tag', '-a', tag, '-m', `Involets ${current} (${KIND_NAMES[last.type]})`);
    console.log(`Tagged ${git('rev-parse', '--short', 'HEAD')} ${tag}. It reaches GitHub only when pushed (git push origin ${tag}).`);
    return;
  }

  if (cmd === '--check') {
    const problems = historyProblems(releases, current);
    if (!validateVersion(current)) problems.push(`version.json: "${current}" is not a version`);
    if ((await readFile(at('CHANGELOG.md'), 'utf8').catch(() => '')) !== changelog(releases))
      problems.push('CHANGELOG.md is not what releases.json says; run node scripts/version.mjs');
    if (!problems.length) for (const [rel, was, now] of await platformFiles(current, { skipMissing: true })) if (was !== now) problems.push(`${rel} is not ${current}`);
    const home = await readFile(at('public/index.html'), 'utf8').catch(() => null);
    if (home !== null && !home.includes(`Version ${current}<`)) problems.push(`the site's footer is not ${current}: run node scripts/build-site.mjs`);
    if (problems.length) throw new Refused(problems.join('\n'));
    console.log(`every platform is ${current}`);
    return;
  }

  if (!cmd) {
    if (!validateVersion(current)) throw new Refused(`version.json: "${current}" is not a version`);
    const files = [...(await platformFiles(current)), ['CHANGELOG.md', await readFile(at('CHANGELOG.md'), 'utf8').catch(() => ''), changelog(releases)]];
    for (const rel of await writeAll(files)) console.log(`${rel}: written`);
    return;
  }

  throw new Refused('The number is never typed in. Use: prepare, release patch|update|major, tag, next, --check (scripts/version.mjs says how).');
}

main().catch((e) => {
  console.error(e instanceof Refused ? e.message : e.stack || String(e));
  process.exit(1);
});
