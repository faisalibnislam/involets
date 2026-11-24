/* npm test (node --test scripts/version.test.mjs) */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, copyFileSync, readFileSync, writeFileSync, chmodSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  validateVersion, parseVersion, formatVersion, compareVersions,
  incrementPatch, incrementUpdate, incrementMajor, nextVersion, refuse, chromeVersion,
} from './lib/version.mjs';

/* ------------------------------------------------------------ the rules */

test('formatting', () => {
  assert.equal(formatVersion(1, 0, 0), '1.0.00');
  assert.equal(formatVersion(1, 0, 9), '1.0.09');
  assert.equal(formatVersion(1, 0, 10), '1.0.10');
  assert.equal(formatVersion(1, 10, 100), '1.10.100');
  assert.equal(formatVersion(1, 100, 1000), '1.100.1000');
  assert.equal(formatVersion('10', '1000', '10000'), '10.1000.10000');
  assert.equal(formatVersion(12345678901234567890n, 0n, 5n), '12345678901234567890.0.05');
});

test('negative, fractional and non-numeric parts are refused', () => {
  for (const bad of [[-1, 0, 0], [1, -1, 0], [1, 0, -1], [1.5, 0, 0], [1, 0, 0.5], [1, 'x', 0], [1, 0, NaN], [1, 0, null], [1, 0, '1e3']])
    assert.throws(() => formatVersion(...bad), String(bad));
});

test('validation', () => {
  for (const v of ['1.0.00', '1.0.01', '1.0.09', '1.0.10', '1.10.100', '1.100.1000', '10.1000.10000', '2.0.00', '1.14.07', '0.0.00', '1.9.99'])
    assert.ok(validateVersion(v), v);
  for (const v of ['1.0.1', '1.0.001', '1.01.00', '01.0.00', '1.0.010', '1.0', '1.0.00.1', 'v1.0.00', ' 1.0.00', '1.0.00 ', '1.-1.00', '1.a.00', '1.0.0x', '', null, undefined, 100])
    assert.ok(!validateVersion(v), String(v));
  assert.throws(() => parseVersion('1.0.1'));
});

test('a small update increases PATCH only, with no rollover', () => {
  assert.equal(incrementPatch('1.0.00'), '1.0.01');
  assert.equal(incrementPatch('1.0.09'), '1.0.10');
  assert.equal(incrementPatch('1.0.99'), '1.0.100');
  assert.equal(incrementPatch('1.9.99'), '1.9.100');
  assert.equal(incrementPatch('1.10.100'), '1.10.101');
  assert.equal(incrementPatch('1.100.999'), '1.100.1000');
  assert.equal(incrementPatch('1.14.07'), '1.14.08');
});

test('a big update increases UPDATE and keeps PATCH, with no rollover', () => {
  assert.equal(incrementUpdate('1.0.00'), '1.1.00');
  assert.equal(incrementUpdate('1.0.05'), '1.1.05');
  assert.equal(incrementUpdate('1.9.99'), '1.10.99');
  assert.equal(incrementUpdate('1.10.100'), '1.11.100');
  assert.equal(incrementUpdate('1.99.999'), '1.100.999');
  assert.equal(incrementUpdate('2.100.1000'), '2.101.1000');
  assert.equal(incrementUpdate('1.14.07'), '1.15.07');
});

test('a major release resets UPDATE and PATCH, and only when authorized', () => {
  const yes = { authorized: true };
  assert.equal(incrementMajor('1.0.00', yes), '2.0.00');
  assert.equal(incrementMajor('1.5.25', yes), '2.0.00');
  assert.equal(incrementMajor('1.9.99', yes), '2.0.00');
  assert.equal(incrementMajor('1.100.1000', yes), '2.0.00');
  assert.equal(incrementMajor('9.999.9999', yes), '10.0.00');
  assert.throws(() => incrementMajor('1.0.00'), /explicit instruction/);
  assert.throws(() => incrementMajor('1.0.00', { authorized: 'yes' }), /explicit instruction/);
  assert.throws(() => nextVersion('1.0.00', 'major'), /explicit instruction/);
  assert.equal(nextVersion('1.0.00', 'major', { majorAuthorized: true }), '2.0.00');
});

test('non-major releases never change MAJOR', () => {
  for (const v of ['1.0.00', '1.9.99', '1.99.999', '3.100.1000'])
    for (const kind of ['patch', 'update']) assert.equal(parseVersion(nextVersion(v, kind)).major, parseVersion(v).major);
  assert.throws(() => nextVersion('1.0.00', 'minor'));
});

test('large numbers stay exact', () => {
  const big = '1.9007199254740993.99999999999999999999';
  assert.equal(incrementPatch(big), '1.9007199254740993.100000000000000000000');
  assert.equal(incrementUpdate(big), '1.9007199254740994.99999999999999999999');
  assert.ok(compareVersions('1.9007199254740993.00', '1.9007199254740992.00') > 0);
});

test('comparing is numeric across digit lengths, never string order', () => {
  assert.ok(compareVersions('1.10.00', '1.9.99') > 0);
  assert.ok(compareVersions('1.0.100', '1.0.99') > 0);
  assert.ok(compareVersions('1.0.10', '1.0.09') > 0);
  assert.ok(compareVersions('10.0.00', '9.999.9999') > 0);
  assert.equal(compareVersions('1.14.07', '1.14.07'), 0);
  assert.ok(compareVersions('1.0.00', '1.0.01') < 0);
  const list = ['1.10.00', '1.2.00', '1.0.100', '1.9.99', '1.0.10', '1.0.09', '10.0.00'];
  assert.deepEqual([...list].sort(compareVersions), ['1.0.09', '1.0.10', '1.0.100', '1.2.00', '1.9.99', '1.10.00', '10.0.00']);
  assert.notDeepEqual([...list].sort(), [...list].sort(compareVersions));
  assert.throws(() => compareVersions('1.0.1', '1.0.00'));
});

test('refuse stops invalid numbers, duplicates and downgrades', () => {
  assert.equal(refuse('1.14.08', '1.14.07', ['1.14.07']), null);
  assert.match(refuse('1.14.8', '1.14.07'), /not a version/);
  assert.match(refuse('1.14.07', '1.14.07', ['1.14.07']), /already been released/);
  assert.match(refuse('1.13.00', '1.14.07'), /not above/);
});

test('Chrome gets plain integers and its own ceiling', () => {
  assert.equal(chromeVersion('1.14.07'), '1.14.7');
  assert.equal(chromeVersion('2.0.00'), '2.0.0');
  assert.equal(chromeVersion('1.10.100'), '1.10.100');
  assert.equal(chromeVersion('1.0.65535'), '1.0.65535');
  assert.throws(() => chromeVersion('1.0.65536'), /65535/);
});

/* ------------------------------------------------- the release command */

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '..');
const FILES = ['version.json', 'releases.json', 'CHANGELOG.md', 'scripts/version.mjs', 'scripts/lib/version.mjs',
  'public/app/involets-chrome.jsx', 'extension/manifest.json', 'ios/project.yml', 'ios-native/project.yml', 'android/app/build.gradle.kts'];
const WHO = { GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' };

/* a copy of the repository's version files in a git repository of its own */
function sandbox() {
  const dir = mkdtempSync(path.join(tmpdir(), 'involets-version-'));
  for (const f of FILES) { mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); copyFileSync(path.join(REPO, f), path.join(dir, f)); }
  const g = (...a) => execFileSync('git', a, { cwd: dir, stdio: 'ignore', env: { ...process.env, ...WHO } });
  g('init', '-q'); g('add', '-A'); g('commit', '-qm', 'start');
  const run = (...args) => spawnSync(process.execPath, [path.join(dir, 'scripts/version.mjs'), ...args], {
    encoding: 'utf8', env: { ...process.env, ...WHO, INVOLETS_ROOT: dir },
  });
  const read = (f) => readFileSync(path.join(dir, f), 'utf8');
  const version = () => JSON.parse(read('version.json')).version;
  const snapshot = () => Object.fromEntries(FILES.map((f) => [f, read(f)]));
  return { dir, run, read, version, snapshot, g, done: () => rmSync(dir, { recursive: true, force: true }) };
}

test('ordinary commands never change the version', (t) => {
  const s = sandbox(); t.after(s.done);
  const before = s.snapshot();
  for (const args of [[], ['--check'], ['prepare'], ['next', 'patch'], ['next', 'update'], ['next', 'major']])
    assert.equal(s.run(...args).status, 0, args.join(' '));
  assert.deepEqual(s.snapshot(), before);
  /* the number cannot be typed in */
  assert.notEqual(s.run('9.9.99').status, 0);
  assert.deepEqual(s.snapshot(), before);
});

test('a small and a big update release, recorded and written everywhere', (t) => {
  const s = sandbox(); t.after(s.done);
  const start = s.version();
  const history = JSON.parse(s.read('releases.json')).releases;
  let r = s.run('release', 'patch', '--summary', 'Fixes', '--fixed', 'A snapping issue');
  assert.equal(r.status, 0, r.stderr);
  const v1 = incrementPatch(start);
  assert.equal(s.version(), v1);
  assert.ok(s.read('public/app/involets-chrome.jsx').includes(`const APP_VERSION = '${v1}';`));
  const manifest = JSON.parse(s.read('extension/manifest.json'));
  assert.equal(manifest.version_name, v1);
  assert.equal(manifest.version, chromeVersion(v1));
  assert.ok(s.read('ios/project.yml').includes(`MARKETING_VERSION: "${v1}"`));
  assert.ok(s.read('ios-native/project.yml').includes(`MARKETING_VERSION: "${v1}"`));
  assert.ok(s.read('android/app/build.gradle.kts').includes(`versionName = "${v1}"`));
  const after = JSON.parse(s.read('releases.json')).releases;
  assert.equal(after[0].version, v1);
  assert.equal(after[0].type, 'patch');
  assert.match(after[0].date, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/);
  assert.deepEqual(after[0].fixed, ['A snapping issue']);
  assert.equal(after[0].tag, `v${v1}`);
  assert.deepEqual(after.slice(1), history, 'the history before it is kept as it was');
  assert.ok(s.read('CHANGELOG.md').includes(`## Version ${v1} — Small update`));
  assert.equal(s.run('--check').status, 0);

  r = s.run('release', 'update', '--added', 'Material library', '--improved', 'Selection');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(s.version(), incrementUpdate(v1));
  assert.equal(parseVersion(s.version()).patch, parseVersion(v1).patch, 'a big update keeps PATCH');
});

test('a major release needs the explicit flag', (t) => {
  const s = sandbox(); t.after(s.done);
  const start = s.version();
  const before = s.snapshot();
  const r = s.run('release', 'major', '--summary', 'Next generation');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /explicit instruction/);
  assert.deepEqual(s.snapshot(), before);
  assert.notEqual(s.run('release', 'patch', '--major-authorized', '--summary', 'x').status, 0, 'the flag cannot ride on a small update');
  assert.notEqual(s.run('release', 'update', '--major-authorized', '--summary', 'x').status, 0, 'nor on a big one');
  assert.deepEqual(s.snapshot(), before);
  const ok = s.run('release', 'major', '--major-authorized', '--summary', 'Next generation', '--breaking', 'Old API removed');
  assert.equal(ok.status, 0, ok.stderr);
  const p = parseVersion(s.version());
  assert.equal(p.major, parseVersion(start).major + 1n);
  assert.equal(p.update, 0n);
  assert.equal(p.patch, 0n);
});

test('a release that cannot finish changes nothing', (t) => {
  const s = sandbox(); t.after(s.done);
  let before = s.snapshot();
  assert.notEqual(s.run('release', 'patch').status, 0, 'nothing said about what changed');
  assert.deepEqual(s.snapshot(), before);
  writeFileSync(path.join(s.dir, 'ios/project.yml'), 'nothing here\n');
  before = s.snapshot();
  assert.notEqual(s.run('release', 'patch', '--summary', 'x').status, 0, 'a file the version cannot go into');
  assert.deepEqual(s.snapshot(), before);
});

test('a file that cannot be replaced puts the others back', (t) => {
  if (process.getuid && process.getuid() === 0) return t.skip('root ignores read-only folders');
  const s = sandbox(); t.after(s.done);
  const before = s.snapshot();
  /* the Android file is renamed after the others; a read-only folder makes that fail */
  const folder = path.join(s.dir, 'android/app');
  chmodSync(folder, 0o555);
  try {
    assert.notEqual(s.run('release', 'patch', '--summary', 'x').status, 0);
  } finally { chmodSync(folder, 0o755); }
  assert.deepEqual(s.snapshot(), before);
});

test('a duplicate tag or a history out of step is refused', (t) => {
  const s = sandbox(); t.after(s.done);
  const real = s.version();
  writeFileSync(path.join(s.dir, 'version.json'), JSON.stringify({ version: '1.0.00' }) + '\n');
  let before = s.snapshot();
  assert.notEqual(s.run('release', 'patch', '--summary', 'x').status, 0, 'version.json behind the history');
  assert.deepEqual(s.snapshot(), before);
  writeFileSync(path.join(s.dir, 'version.json'), JSON.stringify({ version: real }, null, 2) + '\n');
  s.g('tag', `v${incrementPatch(real)}`);
  before = s.snapshot();
  const r = s.run('release', 'patch', '--summary', 'x');
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /already exists/);
  assert.deepEqual(s.snapshot(), before);
});

test('tag goes on the committed release, once', (t) => {
  const s = sandbox(); t.after(s.done);
  assert.equal(s.run('release', 'patch', '--summary', 'x').status, 0);
  const v = s.version();
  assert.notEqual(s.run('tag').status, 0, 'refused before the release is committed');
  s.g('commit', '-qam', 'release');
  const r = s.run('tag');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(execFileSync('git', ['tag'], { cwd: s.dir, encoding: 'utf8' }).trim(), `v${v}`);
  assert.notEqual(s.run('tag').status, 0, 'no second tag');
});

test('the repository itself is consistent', () => {
  const r = spawnSync(process.execPath, [path.join(REPO, 'scripts/version.mjs'), '--check'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
});

test('--check works on what a Vercel build is given, without ios/ or android/', (t) => {
  const s = sandbox(); t.after(s.done);
  rmSync(path.join(s.dir, 'ios'), { recursive: true });
  rmSync(path.join(s.dir, 'android'), { recursive: true });
  const r = s.run('--check');
  assert.equal(r.status, 0, r.stderr);
  assert.notEqual(s.run('release', 'patch', '--summary', 'x').status, 0, 'a release still needs every platform');
});
