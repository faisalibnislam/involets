#!/usr/bin/env node
/* Writes public/downloads/mac.json, the file the Mac app reads to learn
 * whether there is a newer version (Updater.swift).
 *
 *   node macos/release.mjs
 *
 * Run by build.sh --dmg after the disk image is made, and on its own when
 * only macos/release.json has changed. That file is the part a person edits:
 *
 *   minimum  the oldest app the website still works with. Raise it when a
 *            change to the desk or its API would break older Mac apps: every
 *            app below it tells its owner it must update, in the panel, in an
 *            alert and in the menu bar.
 *   notes    a sentence about the release, shown when the app asks to update.
 *
 * The version, size and checksum come from the disk image itself. When the
 * image has not changed since the last run (the same checksum), the version
 * already published is kept, so raising `minimum` needs no rebuild.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const dmg = path.join(root, 'public/downloads/Involets.dmg');
const out = path.join(root, 'public/downloads/mac.json');
const app = path.join(here, 'build/Involets.app/Contents/Info.plist');

if (!existsSync(dmg)) { console.error('No public/downloads/Involets.dmg: run macos/build.sh --dmg first.'); process.exit(1); }

const release = JSON.parse(readFileSync(path.join(here, 'release.json'), 'utf8'));
const sha256 = createHash('sha256').update(readFileSync(dmg)).digest('hex');
const before = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : null;

let version;
if (before && before.sha256 === sha256) {
  version = before.version;
} else {
  if (!existsSync(app)) { console.error('The disk image changed but macos/build/Involets.app is missing, so its version is unknown.'); process.exit(1); }
  version = execFileSync('/usr/libexec/PlistBuddy', ['-c', 'Print CFBundleShortVersionString', app], { encoding: 'utf8' }).trim();
}

const manifest = {
  version,
  minimum: release.minimum || version,
  url: '/downloads/Involets.dmg',
  sha256,
  size: statSync(dmg).size,
  released: before && before.sha256 === sha256 && before.released ? before.released : new Date().toISOString().slice(0, 10),
  notes: release.notes || '',
};
writeFileSync(out, JSON.stringify(manifest, null, 2) + '\n');
console.log('public/downloads/mac.json: ' + version + ' (minimum ' + manifest.minimum + ')');
