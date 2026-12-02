#!/usr/bin/env node
/* Tell Bing, Yandex, Seznam and the other IndexNow engines which pages of the
 * site changed, so they crawl them now instead of whenever they next pass by.
 * Bing's index also feeds ChatGPT's and Copilot's search.
 *
 *   node scripts/indexnow.mjs                    every page in the sitemap
 *   node scripts/indexnow.mjs --since 2026-12-01 pages whose lastmod is that day or later
 *   node scripts/indexnow.mjs --dry              list what would be sent
 *
 * Run it after a deploy that changed the site is live: the engines fetch the
 * key file (public/<KEY>.txt) from www.involets.com to check the request is
 * ours, so it must already be served. Send only pages that changed; resending
 * the whole site every time teaches the engines to ignore the pings.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HOST = 'www.involets.com';
const KEY = '37085580910ece1fb27dade0c79be6f7';

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const sinceAt = args.indexOf('--since');
const since = sinceAt >= 0 ? args[sinceAt + 1] : '';
if (sinceAt >= 0 && !/^\d{4}-\d{2}-\d{2}$/.test(since || '')) {
  console.error('--since takes a date: YYYY-MM-DD');
  process.exit(1);
}

if (!fs.existsSync(path.join(ROOT, 'public', KEY + '.txt'))) {
  console.error('public/' + KEY + '.txt is missing: the engines could not verify the request');
  process.exit(1);
}

const xml = fs.readFileSync(path.join(ROOT, 'public', 'sitemap.xml'), 'utf8');
const urls = [...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g)]
  .filter((m) => !since || (m[2] || '') >= since)
  .map((m) => m[1]);

if (!urls.length) { console.log('nothing to send'); process.exit(0); }
if (dry) { console.log(urls.join('\n') + '\n' + urls.length + ' pages'); process.exit(0); }

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls }),
});
/* 200 and 202 both mean accepted (202: the key is still being checked) */
console.log(`IndexNow: ${res.status} ${res.statusText} for ${urls.length} pages`);
if (res.status !== 200 && res.status !== 202) {
  console.error(await res.text());
  process.exit(1);
}
