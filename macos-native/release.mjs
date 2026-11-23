#!/usr/bin/env node
/* Writes mac.json, the file the Mac app reads to learn whether there is a
 * newer version and what the oldest working one is (Updater.swift), and
 * appcast.xml beside it, the feed Sparkle installs from — for the native app,
 * into macos-native/build/downloads/, NEVER into public/downloads/: that
 * folder is what every Mac user's app reads on the next deploy, and
 * publishing this app there is the owner's decision (README, "Releasing").
 *
 *   node macos-native/release.mjs
 *
 * Run by build.sh --dmg after the disk image is made. macos-native/release.json
 * is the part a person edits (a copy of macos/release.json):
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
 *
 * The appcast carries the image's EdDSA signature, made by Sparkle's own
 * sign_update with the private key in this Mac's Keychain (account
 * "involets"); an app with Sparkle installs nothing whose signature does not
 * match the public key in its Info.plist. `minimum` becomes the item's
 * criticalUpdate, so Sparkle too says an older app must update.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const dir = path.resolve(here, process.env.DOWNLOADS || 'build/downloads');
const dmg = path.join(dir, 'Involets.dmg');
const out = path.join(dir, 'mac.json');
const app = path.join(here, 'build/Involets.app/Contents/Info.plist');
const appcast = path.join(dir, 'appcast.xml');
const signer = path.join(here, '.build/artifacts/sparkle/Sparkle/bin/sign_update');

if (path.relative(root, dir).startsWith('public')) { console.error('release.mjs never writes into public/: that is every Mac user\'s feed.'); process.exit(1); }
if (!existsSync(dmg)) { console.error('No macos-native/build/downloads/Involets.dmg: run macos-native/build.sh --dmg first.'); process.exit(1); }

const release = JSON.parse(readFileSync(path.join(here, 'release.json'), 'utf8'));
const sha256 = createHash('sha256').update(readFileSync(dmg)).digest('hex');
const before = existsSync(out) ? JSON.parse(readFileSync(out, 'utf8')) : null;

let version;
if (before && before.sha256 === sha256) {
  version = before.version;
} else {
  if (!existsSync(app)) { console.error('The disk image changed but macos-native/build/Involets.app is missing, so its version is unknown.'); process.exit(1); }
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
console.log(path.relative(here, out) + ': ' + version + ' (minimum ' + manifest.minimum + ')');

/* Sparkle's feed: one item, the image above. UPDATE_BASE names another site
   for trying an update locally (README); never commit a feed made with it. */
const BASE = process.env.UPDATE_BASE || 'https://www.involets.com';
if (!existsSync(signer)) { console.error('No ' + path.relative(root, signer) + ': run macos-native/build.sh first, which fetches Sparkle.'); process.exit(1); }
const signed = execFileSync(signer, ['--account', 'involets', dmg], { encoding: 'utf8' }).trim();
if (!/sparkle:edSignature="[^"]+" length="\d+"/.test(signed)) { console.error('sign_update did not sign the image: ' + signed); process.exit(1); }
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const xml = `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:sparkle="http://www.andymatuschak.org/xml-namespaces/sparkle">
  <channel>
    <title>Involets for Mac</title>
    <link>https://www.involets.com/mac</link>
    <language>en</language>
    <item>
      <title>Involets ${esc(version)}</title>
      <pubDate>${new Date(manifest.released + 'T12:00:00Z').toUTCString()}</pubDate>
      <sparkle:version>${esc(version)}</sparkle:version>
      <sparkle:shortVersionString>${esc(version)}</sparkle:shortVersionString>
      <sparkle:minimumSystemVersion>26.0</sparkle:minimumSystemVersion>
      <sparkle:criticalUpdate sparkle:version="${esc(manifest.minimum)}"></sparkle:criticalUpdate>
      <description><![CDATA[<p>${esc(manifest.notes)}</p>]]></description>
      <enclosure url="${esc(BASE)}/downloads/Involets.dmg" ${signed} type="application/octet-stream"/>
    </item>
  </channel>
</rss>
`;
writeFileSync(appcast, xml);
console.log(path.relative(here, appcast) + ': ' + version + ', signed');
